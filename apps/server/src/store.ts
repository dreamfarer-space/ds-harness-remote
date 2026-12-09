import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { accountDeviceDescriptorSchema, type AccountDeviceDescriptor } from '@dsh-remote/protocol'
import { z } from 'zod'

const TOKEN_SERIALIZE_CHUNK_SIZE = 512
const TOUCH_DEBOUNCE_MS = 250

export class ApiError extends Error {
  constructor(readonly code: string, readonly status = 400) { super(code) }
}
export const hash = (value: string): string => createHash('sha256').update(value).digest('hex')
export const secret = (): string => randomBytes(32).toString('base64url')
export const equal = (left: string, right: string): boolean => timingSafeEqual(Buffer.from(hash(left)), Buffer.from(hash(right)))
const tokenSchema = z.object({
  kind: z.enum(['access', 'refresh']), deviceId: z.string(), expires: z.number(), used: z.boolean(),
  recovery: z.object({ nonce: z.string().regex(/^[A-Za-z0-9_-]{43}$/), accessExpires: z.number().int().positive() }).optional(),
})
const savedDeviceSchema = z.object({ descriptor: accountDeviceDescriptorSchema, revoked: z.boolean(), lastSeenAt: z.number() })
const stateSchema = z.object({ version: z.literal(1), account: z.string(), salt: z.string(), verifier: z.string(), devices: z.record(z.string(), savedDeviceSchema), tokens: z.record(z.string(), tokenSchema) })
type SavedDevice = z.infer<typeof savedDeviceSchema>
type SavedToken = z.infer<typeof tokenSchema>
type IssuedTokens = { accessToken: string; refreshToken: string; accessTokenExpiresAt: number; refreshTokenExpiresAt: number }

// Domain-separated HMACs keyed by the presented bearer, NOT its stored digest.
// The nonce alone cannot recover credentials from a copy of state.json.
function successor(token: string, nonce: string, deviceId: string) {
  const derive = (kind: string) => createHmac('sha256', token)
    .update(JSON.stringify(['ds-harness-remote/refresh/v1', deviceId, nonce, kind])).digest('base64url')
  return { accessToken: derive('access'), refreshToken: derive('refresh') }
}

/** Single-process store. Only token digests and public identities reach disk. */
export class Store {
  private state: z.infer<typeof stateSchema>
  private writeQueue: Promise<void> = Promise.resolve()
  private touchTimer: ReturnType<typeof setTimeout> | undefined
  private touchDirty = false
  onInvalidate: (id: string) => void = () => {}
  onPersistError: (error: unknown) => void = error => console.error('Store background save failed:', error)
  constructor(private readonly file: string, readonly account: string, password: string) {
    const previous = existsSync(file) ? stateSchema.parse(JSON.parse(readFileSync(file, 'utf8'))) : undefined
    const salt = previous?.salt ?? secret()
    const verifier = scryptSync(password, salt, 32).toString('hex')
    this.state = previous ?? { version: 1, account, salt, verifier, devices: {}, tokens: {} }
    if (this.state.account !== account) this.state.devices = {}
    if (this.state.account !== account || !equal(this.state.verifier, verifier)) this.state.tokens = {}
    Object.assign(this.state, { account, verifier })
    this.saveSync()
  }
  private saveSync(): void {
    mkdirSync(dirname(this.file), { recursive: true, mode: 0o700 })
    const tmp = `${this.file}.tmp`
    writeFileSync(tmp, JSON.stringify(this.state), { mode: 0o600 })
    renameSync(tmp, this.file)
  }
  private save(): Promise<void> {
    return this.saveAsync()
  }
  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.writeQueue.then(fn, fn)
    this.writeQueue = run.then(() => undefined, () => undefined)
    return run
  }
  private async saveAsync(): Promise<void> {
    const hadPendingTouch = this.touchDirty
    if (this.touchTimer) {
      clearTimeout(this.touchTimer)
      this.touchTimer = undefined
    }
    this.touchDirty = false
    try {
      const header = JSON.stringify({
        version: this.state.version,
        account: this.state.account,
        salt: this.state.salt,
        verifier: this.state.verifier,
        devices: this.state.devices,
      })
      const tokens = this.state.tokens
      const tokenKeys = Object.keys(tokens)
      const parts: string[] = [header.slice(0, -1), ',"tokens":{']
      for (let i = 0; i < tokenKeys.length; i += TOKEN_SERIALIZE_CHUNK_SIZE) {
        if (i > 0) await new Promise<void>(resolve => setImmediate(resolve))
        const end = Math.min(i + TOKEN_SERIALIZE_CHUNK_SIZE, tokenKeys.length)
        const chunk: string[] = []
        for (let j = i; j < end; j++) {
          const key = tokenKeys[j]!
          const value = tokens[key]
          if (value === undefined) continue
          chunk.push(`${JSON.stringify(key)}:${JSON.stringify(value)}`)
        }
        if (chunk.length > 0) {
          if (parts.length > 2) parts.push(',')
          parts.push(chunk.join(','))
        }
      }
      parts.push('}}')
      const payload = parts.join('')
      await mkdir(dirname(this.file), { recursive: true, mode: 0o700 })
      const tmp = `${this.file}.tmp`
      await writeFile(tmp, payload, { mode: 0o600 })
      await rename(tmp, this.file)
    } catch (error) {
      if (hadPendingTouch) this.touchDirty = true
      throw error
    }
  }
  get(id: string): SavedDevice {
    const d = Object.hasOwn(this.state.devices, id) ? this.state.devices[id] : undefined
    if (!d) throw new ApiError('DEVICE_NOT_FOUND', 404)
    if (d.revoked) throw new ApiError('DEVICE_REVOKED', 403)
    return d
  }
  list(): SavedDevice[] { return Object.values(this.state.devices).filter(d => !d.revoked) }
  async register(descriptor: AccountDeviceDescriptor, options?: { allowExisting?: boolean }): Promise<IssuedTokens> {
    return this.enqueue(async () => {
      const allowExisting = options?.allowExisting ?? true
      const old = Object.hasOwn(this.state.devices, descriptor.deviceId) ? this.state.devices[descriptor.deviceId] : undefined
      if (old?.revoked) throw new ApiError('DEVICE_REVOKED', 403)
      if (old && !allowExisting) throw new ApiError('INVALID_MESSAGE', 409)
      if (old && (old.descriptor.identityKey !== descriptor.identityKey || old.descriptor.role !== descriptor.role)) throw new ApiError('PEER_IDENTITY_MISMATCH', 409)
      if (Object.values(this.state.devices).some(d => d.descriptor.deviceId !== descriptor.deviceId && d.descriptor.identityKey === descriptor.identityKey)) {
        throw new ApiError(allowExisting ? 'PEER_IDENTITY_MISMATCH' : 'INVALID_MESSAGE', 409)
      }
      if (!old && this.list().length >= 256) throw new ApiError('RATE_LIMITED', 429)
      this.state.devices[descriptor.deviceId] = { descriptor, revoked: false, lastSeenAt: old ? old.lastSeenAt : 0 }
      let issued: IssuedTokens
      try {
        issued = await this.issue(descriptor.deviceId, undefined, undefined, old ? descriptor.deviceId : undefined)
      } catch (error) {
        if (old) this.state.devices[descriptor.deviceId] = old
        else delete this.state.devices[descriptor.deviceId]
        throw error
      }
      if (old) this.onInvalidate(descriptor.deviceId)
      return issued
    })
  }
  private async issue(
    deviceId: string,
    refreshTokenExpiresAt = Date.now() + 30 * 86400_000,
    previous?: { token: string; record: SavedToken },
    excludeDeviceId?: string,
  ): Promise<IssuedTokens> {
    const now = Date.now()
    const tokens: Record<string, SavedToken> = {}
    let tokenCount = 0
    for (const key in this.state.tokens) {
      if (!Object.hasOwn(this.state.tokens, key)) continue
      const value = this.state.tokens[key]!
      if (value.expires <= now) continue
      if (excludeDeviceId && value.deviceId === excludeDeviceId) continue
      tokens[key] = value
      tokenCount++
    }
    if (tokenCount + 2 > 16384) throw new ApiError('RATE_LIMITED', 429)
    const accessTokenExpiresAt = now + 60 * 60_000
    const nonce = secret()
    const { accessToken, refreshToken } = previous
      ? successor(previous.token, nonce, deviceId)
      : { accessToken: secret(), refreshToken: secret() }
    if (previous) tokens[hash(previous.token)] = {
      ...previous.record, used: true, recovery: { nonce, accessExpires: accessTokenExpiresAt },
    }
    tokens[hash(accessToken)] = { kind: 'access', deviceId, expires: accessTokenExpiresAt, used: false }
    tokens[hash(refreshToken)] = { kind: 'refresh', deviceId, expires: refreshTokenExpiresAt, used: false }
    const before = this.state.tokens
    this.state.tokens = tokens
    // Commit consumption, recovery metadata and the successor together. A failed
    // write must leave the previous token usable both in memory and after restart.
    try { await this.save() } catch (error) { this.state.tokens = before; throw error }
    return { accessToken, refreshToken, accessTokenExpiresAt, refreshTokenExpiresAt }
  }
  authenticate(token: string): SavedDevice {
    const record = this.state.tokens[hash(token)]
    if (!record || record.kind !== 'access') throw new ApiError('AUTH_INVALID', 401)
    if (record.expires <= Date.now()) throw new ApiError('TOKEN_EXPIRED', 401)
    return this.get(record.deviceId)
  }
  async refresh(deviceId: string, token: string): Promise<IssuedTokens> {
    return this.enqueue(async () => {
      this.get(deviceId)
      const record = this.state.tokens[hash(token)]
      if (!record || record.kind !== 'refresh' || record.deviceId !== deviceId) throw new ApiError('AUTH_INVALID', 401)
      if (record.expires <= Date.now()) throw new ApiError('TOKEN_EXPIRED', 401)
      if (!record.used) return this.issue(deviceId, record.expires, { token, record })
      // Legacy consumed tokens have no recovery record. Reject them without
      // invalidating credentials that may already be in use by this device.
      if (!record.recovery) throw new ApiError('AUTH_INVALID', 401)
      const pair = successor(token, record.recovery.nonce, deviceId)
      const next = this.state.tokens[hash(pair.refreshToken)]
      if (!next || next.kind !== 'refresh' || next.deviceId !== deviceId || next.expires !== record.expires) {
        throw new ApiError('INTERNAL_ERROR', 503)
      }
      if (next.used) throw new ApiError('AUTH_INVALID', 401)
      const access = this.state.tokens[hash(pair.accessToken)]
      if (access ? access.kind !== 'access' || access.deviceId !== deviceId || access.expires !== record.recovery.accessExpires
        : record.recovery.accessExpires > Date.now()) throw new ApiError('INTERNAL_ERROR', 503)
      // Return the original expiry, including an expired access bearer. The
      // recovered, still-valid refresh token can then rotate normally.
      return { ...pair, accessTokenExpiresAt: record.recovery.accessExpires, refreshTokenExpiresAt: next.expires }
    })
  }
  async invalidate(deviceId: string): Promise<void> {
    await this.enqueue(async () => {
      const beforeTokens = this.state.tokens
      const nextTokens: Record<string, SavedToken> = {}
      for (const key in beforeTokens) {
        if (!Object.hasOwn(beforeTokens, key)) continue
        const value = beforeTokens[key]!
        if (value.deviceId !== deviceId) nextTokens[key] = value
      }
      this.state.tokens = nextTokens
      try {
        await this.save()
      } catch (error) {
        this.state.tokens = beforeTokens
        throw error
      }
      this.onInvalidate(deviceId)
    })
  }
  async revoke(id: string): Promise<void> {
    await this.enqueue(async () => {
      const device = this.get(id)
      const beforeRevoked = device.revoked
      const beforeTokens = this.state.tokens
      const nextTokens: Record<string, SavedToken> = {}
      for (const key in beforeTokens) {
        if (!Object.hasOwn(beforeTokens, key)) continue
        const value = beforeTokens[key]!
        if (value.deviceId !== id) nextTokens[key] = value
      }
      device.revoked = true
      this.state.tokens = nextTokens
      try {
        await this.save()
      } catch (error) {
        device.revoked = beforeRevoked
        this.state.tokens = beforeTokens
        throw error
      }
      this.onInvalidate(id)
    })
  }
  async rename(id: string, name: string): Promise<void> {
    await this.enqueue(async () => {
      const device = this.get(id)
      const beforeName = device.descriptor.name
      device.descriptor.name = name
      try {
        await this.save()
      } catch (error) {
        device.descriptor.name = beforeName
        throw error
      }
    })
  }
  touch(id: string, clientVersion?: string, harnessVersion?: string): void {
    const d = this.get(id)
    d.lastSeenAt = Date.now()
    if (clientVersion) d.descriptor.clientVersion = clientVersion.slice(0, 64)
    if (d.descriptor.role === 'host' && harnessVersion) d.descriptor.harnessVersion = harnessVersion.slice(0, 64)
    this.touchDirty = true
    if (!this.touchTimer) {
      this.touchTimer = setTimeout(() => {
        this.touchTimer = undefined
        if (!this.touchDirty) return
        this.enqueue(async () => {
          if (!this.touchDirty) return
          await this.save()
        }).catch(error => {
          this.onPersistError(error)
        })
      }, TOUCH_DEBOUNCE_MS)
      this.touchTimer.unref()
    }
  }
  async flush(): Promise<void> {
    if (this.touchTimer) {
      clearTimeout(this.touchTimer)
      this.touchTimer = undefined
    }
    if (this.touchDirty) {
      await this.enqueue(async () => {
        if (!this.touchDirty) return
        await this.save()
      })
      return
    }
    await this.writeQueue
  }
}
