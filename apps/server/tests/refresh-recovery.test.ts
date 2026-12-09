import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import { generateKeyPair } from '../../../packages/crypto/src/index.js'
import { Store, hash, secret } from '../src/store.js'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'

const account = 'owner@example.com', password = 'test-only-password'
let dir: string, file: string, store: Store, now: number
const descriptor = () => ({
  deviceId: randomUUID(), name: 'test', identityKey: generateKeyPair().publicKey,
  role: 'client' as const, platform: 'linux', clientVersion: '0.6.3',
})
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'refresh-recovery-')); file = join(dir, 'state.json')
  now = Date.now()
  vi.spyOn(Date, 'now').mockImplementation(() => now)
  store = new Store(file, account, password)
})
afterEach(async () => {
  await store.flush().catch(() => {})
  vi.restoreAllMocks()
  rmSync(dir, { recursive: true, force: true })
})
const saved = () => JSON.parse(readFileSync(file, 'utf8'))
function rewrite(change: (state: ReturnType<typeof saved>) => void) {
  const state = saved(); change(state); writeFileSync(file, JSON.stringify(state))
  store = new Store(file, account, password)
}

it('recovers after the access bearer expires and is pruned without extending refresh lifetime', async () => {
  const d = descriptor(), original = await store.register(d), rotated = await store.refresh(d.deviceId, original.refreshToken)
  now += 2 * 60 * 60_000
  await store.register(descriptor()) // normal expiry cleanup removes the old access bearer
  store = new Store(file, account, password)
  expect(await store.refresh(d.deviceId, original.refreshToken)).toEqual(rotated)
  expect(() => store.authenticate(rotated.accessToken)).toThrow()
  const next = await store.refresh(d.deviceId, rotated.refreshToken)
  expect(next.refreshTokenExpiresAt).toBe(original.refreshTokenExpiresAt)
  expect(store.authenticate(next.accessToken).descriptor.deviceId).toBe(d.deviceId)
  now = original.refreshTokenExpiresAt
  await expect(store.refresh(d.deviceId, original.refreshToken)).rejects.toThrow('TOKEN_EXPIRED')
  await expect(store.refresh(d.deviceId, next.refreshToken)).rejects.toThrow('TOKEN_EXPIRED')
})

it('keeps revoke, registration, account and device boundaries on recoverable tokens', async () => {
  await runScenarios(['revoke', 'register', 'password', 'account', 'other-device', 'invalid-token'].map(kind => ({
    name: kind, run: async () => {
      const path = join(dir, kind + '.json'), d = descriptor(), other = descriptor()
      let s = new Store(path, account, password)
      const old = await s.register(d), pair = await s.refresh(d.deviceId, old.refreshToken)
      const unrelated = await s.register(other)
      if (kind === 'revoke') await s.revoke(d.deviceId)
      if (kind === 'register') {
        const replacement = await s.register(d)
        expect(s.authenticate(replacement.accessToken).descriptor.deviceId).toBe(d.deviceId)
      }
      if (kind === 'password') s = new Store(path, account, 'changed-password')
      if (kind === 'account') s = new Store(path, 'different@example.com', password)
      const target = kind === 'other-device' ? other.deviceId : d.deviceId
      const token = kind === 'invalid-token' ? secret() : old.refreshToken
      await expect(s.refresh(target, token)).rejects.toThrow()
      if (kind === 'other-device' || kind === 'invalid-token') {
        expect(await s.refresh(d.deviceId, old.refreshToken)).toEqual(pair)
        expect(s.authenticate(unrelated.accessToken).descriptor.deviceId).toBe(other.deviceId)
      } else expect(() => s.authenticate(pair.accessToken)).toThrow()
    },
  })))
})

it('rotates legacy unused tokens but rejects legacy consumed tokens without revoking the successor', async () => {
  const d = descriptor(), old = await store.register(d)
  // Old state has no optional recovery field; it remains readable.
  store = new Store(file, account, password)
  const pair = await store.refresh(d.deviceId, old.refreshToken)
  rewrite(state => { delete state.tokens[hash(old.refreshToken)].recovery })
  await expect(store.refresh(d.deviceId, old.refreshToken)).rejects.toThrow('AUTH_INVALID')
  expect(store.authenticate(pair.accessToken).descriptor.deviceId).toBe(d.deviceId)
  expect((await store.refresh(d.deviceId, pair.refreshToken)).refreshToken).not.toBe(pair.refreshToken)
})

it('does not consume a refresh token on failed persistence or exhausted storage', async () => {
  const d = descriptor(), old = await store.register(d), before = readFileSync(file, 'utf8')
  mkdirSync(file + '.tmp') // force writeFile to fail, even when running as root
  await expect(store.refresh(d.deviceId, old.refreshToken)).rejects.toThrow()
  expect(readFileSync(file, 'utf8')).toBe(before)
  rmSync(file + '.tmp', { recursive: true })
  const pair = await store.refresh(d.deviceId, old.refreshToken)
  expect(await store.refresh(d.deviceId, old.refreshToken)).toEqual(pair)
  rewrite(state => {
    const count = Object.keys(state.tokens).length
    for (let i = count; i < 16383; i++) state.tokens[hash('filler-' + i)] = {
      kind: 'access', deviceId: d.deviceId, expires: now + 60_000, used: false,
    }
  })
  await expect(store.refresh(d.deviceId, pair.refreshToken)).rejects.toThrow('RATE_LIMITED')
  expect(saved().tokens[hash(pair.refreshToken)].used).toBe(false)
  now += 60_001 // fillers expire, retry uses the unconsumed token
  expect((await store.refresh(d.deviceId, pair.refreshToken)).refreshToken).not.toBe(pair.refreshToken)
})

it('fails closed on damaged recovery metadata without revoking valid credentials', async () => {
  await runScenarios(['nonce', 'missing-successor', 'wrong-device', 'missing-access'].map(kind => ({
    name: kind, run: async () => {
      const d = descriptor(), old = await store.register(d), pair = await store.refresh(d.deviceId, old.refreshToken)
      rewrite(state => {
        if (kind === 'nonce') state.tokens[hash(old.refreshToken)].recovery.nonce = secret()
        if (kind === 'missing-successor') delete state.tokens[hash(pair.refreshToken)]
        if (kind === 'wrong-device') state.tokens[hash(pair.refreshToken)].deviceId = randomUUID()
        if (kind === 'missing-access') delete state.tokens[hash(pair.accessToken)]
      })
      try { await store.refresh(d.deviceId, old.refreshToken); expect.unreachable() }
      catch (error) { expect(error).toMatchObject({ code: 'INTERNAL_ERROR', status: 503 }) }
      if (kind !== 'missing-access') expect(store.authenticate(pair.accessToken).descriptor.deviceId).toBe(d.deviceId)
      expect(saved().tokens[hash(old.refreshToken)]).toBeDefined()
    },
  })))
})

describe('serialized async store persistence', () => {
  it('serializes concurrent mutations in FIFO order and recovers idempotently on concurrent refresh', async () => {
    const d = descriptor()
    const initial = await store.register(d)
    const saveSpy = vi.spyOn(store as unknown as { saveAsync: () => Promise<void> }, 'saveAsync')

    const [firstRefresh, secondRefresh] = await Promise.all([
      store.refresh(d.deviceId, initial.refreshToken),
      store.refresh(d.deviceId, initial.refreshToken),
    ])
    expect(secondRefresh).toEqual(firstRefresh)
    expect(saveSpy).toHaveBeenCalledTimes(1)

    const results = await Promise.allSettled([
      store.rename(d.deviceId, 'first-name'),
      store.rename(d.deviceId, 'second-name'),
      store.revoke(d.deviceId),
      store.rename(d.deviceId, 'after-revoke'),
    ])
    expect(results[0]).toEqual({ status: 'fulfilled', value: undefined })
    expect(results[1]).toEqual({ status: 'fulfilled', value: undefined })
    expect(results[2]).toEqual({ status: 'fulfilled', value: undefined })
    expect(results[3]?.status).toBe('rejected')
    if (results[3]?.status === 'rejected') {
      expect(results[3].reason).toMatchObject({ code: 'DEVICE_REVOKED', status: 403 })
    }
    const persisted = saved().devices[d.deviceId]
    expect(persisted.descriptor.name).toBe('second-name')
    expect(persisted.revoked).toBe(true)
  })

  it('persists register and re-register in a single save and invokes onInvalidate only after save succeeds', async () => {
    const events: string[] = []
    const origSaveAsync = (store as unknown as { saveAsync: () => Promise<void> }).saveAsync.bind(store)
    const saveSpy = vi.spyOn(store as unknown as { saveAsync: () => Promise<void> }, 'saveAsync')
      .mockImplementation(async () => {
        await origSaveAsync()
        events.push('saveAsync:resolved')
      })
    store.onInvalidate = id => events.push(`onInvalidate:${id}`)

    const d = descriptor()
    const first = await store.register(d)
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(events).toEqual(['saveAsync:resolved'])

    events.length = 0
    saveSpy.mockClear()
    const second = await store.register({ ...d, name: 're-registered' })
    expect(saveSpy).toHaveBeenCalledTimes(1)
    expect(events).toEqual(['saveAsync:resolved', `onInvalidate:${d.deviceId}`])
    expect(() => store.authenticate(first.accessToken)).toThrow('AUTH_INVALID')
    expect(store.authenticate(second.accessToken).descriptor.name).toBe('re-registered')
  })

  it('coalesces rapid touch updates, cancels pending timer on durable saves, and persists on flush', async () => {
    const d = descriptor()
    await store.register(d)
    const saveSpy = vi.spyOn(store as unknown as { saveAsync: () => Promise<void> }, 'saveAsync')

    now += 100
    store.touch(d.deviceId, '1.0.0')
    now += 100
    store.touch(d.deviceId, '1.0.1')
    now += 100
    store.touch(d.deviceId, '1.0.2')

    expect(store.get(d.deviceId).lastSeenAt).toBe(now)
    expect(store.get(d.deviceId).descriptor.clientVersion).toBe('1.0.2')
    expect(saveSpy).toHaveBeenCalledTimes(0)

    await store.flush()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const reloaded = new Store(file, account, password)
    expect(reloaded.get(d.deviceId).lastSeenAt).toBe(now)
    expect(reloaded.get(d.deviceId).descriptor.clientVersion).toBe('1.0.2')

    // A durable mutation cancels a pending touch timer and persists both updates in one save.
    saveSpy.mockClear()
    now += 500
    store.touch(d.deviceId, '1.0.3')
    await store.rename(d.deviceId, 'renamed-after-touch')
    await store.flush()
    expect(saveSpy).toHaveBeenCalledTimes(1)
    const afterDurable = new Store(file, account, password)
    expect(afterDurable.get(d.deviceId).descriptor.name).toBe('renamed-after-touch')
    expect(afterDurable.get(d.deviceId).descriptor.clientVersion).toBe('1.0.3')
    expect(afterDurable.get(d.deviceId).lastSeenAt).toBe(now)
  })

  it('catches background debounced touch save errors without poisoning writeQueue', async () => {
    const d = descriptor()
    await store.register(d)
    const persistError = vi.fn()
    store.onPersistError = persistError

    mkdirSync(file + '.tmp')
    try {
      now += 100
      store.touch(d.deviceId, '2.0.0')
      await vi.waitFor(() => {
        expect(persistError).toHaveBeenCalledTimes(1)
      }, { timeout: 2000 })
    } finally {
      rmSync(file + '.tmp', { recursive: true, force: true })
    }

    await store.rename(d.deviceId, 'recovered-after-touch-error')
    expect(saved().devices[d.deviceId].descriptor.name).toBe('recovered-after-touch-error')
    expect(saved().devices[d.deviceId].descriptor.clientVersion).toBe('2.0.0')
  })

  it('rolls back in-memory state on failed writes without invoking onInvalidate or poisoning writeQueue', async () => {
    const d = descriptor()
    const initial = await store.register(d)
    const invalidated = vi.fn()
    store.onInvalidate = invalidated
    const beforeDisk = readFileSync(file, 'utf8')

    mkdirSync(file + '.tmp')
    try {
      const fresh = descriptor()
      await expect(store.register(fresh)).rejects.toThrow()
      expect(() => store.get(fresh.deviceId)).toThrow('DEVICE_NOT_FOUND')

      await expect(store.register({ ...d, name: 'failed-reregister' })).rejects.toThrow()
      expect(store.get(d.deviceId).descriptor.name).toBe(d.name)
      expect(store.authenticate(initial.accessToken).descriptor.deviceId).toBe(d.deviceId)

      await expect(store.rename(d.deviceId, 'failed-rename')).rejects.toThrow()
      expect(store.get(d.deviceId).descriptor.name).toBe(d.name)

      await expect(store.invalidate(d.deviceId)).rejects.toThrow()
      expect(store.authenticate(initial.accessToken).descriptor.deviceId).toBe(d.deviceId)

      await expect(store.revoke(d.deviceId)).rejects.toThrow()
      expect(store.get(d.deviceId).revoked).toBe(false)
      expect(store.authenticate(initial.accessToken).descriptor.deviceId).toBe(d.deviceId)

      expect(invalidated).not.toHaveBeenCalled()
      expect(readFileSync(file, 'utf8')).toBe(beforeDisk)
    } finally {
      rmSync(file + '.tmp', { recursive: true, force: true })
    }

    // Subsequent mutations succeed cleanly after the failure clears.
    await store.rename(d.deviceId, 'after-rollback')
    expect(store.get(d.deviceId).descriptor.name).toBe('after-rollback')
    await store.revoke(d.deviceId)
    expect(invalidated).toHaveBeenCalledWith(d.deviceId)
  })

  it('keeps event-loop delay below 10 ms at 16,384 tokens during async persistence', async () => {
    const d = descriptor()
    const other = descriptor()
    await store.register(d)
    await store.register(other)
    // Seed 16,382 active tokens for `other` so re-registering `d` keeps the store at the 16,384-token cap.
    rewrite(state => {
      state.tokens = {}
      for (let i = 0; i < 16382; i++) {
        state.tokens[hash(`other-filler-${i}`)] = {
          kind: 'access', deviceId: other.deviceId, expires: now + 3_600_000, used: false,
        }
      }
    })
    // Warm up once before measuring.
    await store.register(d)

    const monitor = monitorEventLoopDelay({ resolution: 1 })
    monitor.enable()
    try {
      await store.register({ ...d, name: 'at-16384-cap' })
      await store.rename(d.deviceId, 'renamed-at-cap')
    } finally {
      monitor.disable()
    }

    expect(Object.keys(saved().tokens).length).toBe(16384)
    expect(monitor.max / 1e6).toBeLessThan(10)
  })
})
