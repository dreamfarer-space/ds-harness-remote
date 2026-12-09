import { chmod, mkdir, mkdtemp, open, realpath, symlink, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CodexWorkspaceBridge,
  CodexWorkspaceState,
  LIST_LSTAT_CONCURRENCY,
  MAX_LIST_ENTRIES,
  listWorkspaceDirectory,
  subprocessTerminalSpawner,
  type RemoteTerminalProcess,
  type RemoteTerminalSpawner,
  type WorkspaceDirentLike,
  type WorkspaceStatsLike,
} from '../src/codex-workspace-bridge.js'

const signal = new AbortController().signal
const states: CodexWorkspaceState[] = []
function state(): CodexWorkspaceState { const value = new CodexWorkspaceState(); states.push(value); return value }
afterEach(async () => { await Promise.all(states.splice(0).map(value => value.dispose())) })

/** Pull frames as the Host publishes them, so ordering is observable. */
class FakeOutput implements AsyncIterable<string> {
  private values: string[] = []
  private waiters: Array<(value: IteratorResult<string>) => void> = []
  private ends: Array<() => void> = []
  private ended = false
  push(value: string): void {
    const waiter = this.waiters.shift()
    if (waiter) waiter({ done: false, value })
    else this.values.push(value)
  }
  onEnd(listener: () => void): void {
    if (this.ended) listener()
    else this.ends.push(listener)
  }
  end(): void {
    this.ended = true
    while (this.waiters.length) this.waiters.shift()!({ done: true, value: undefined as never })
    for (const listener of this.ends) listener()
    this.ends = []
  }
  next(): Promise<IteratorResult<string>> {
    const value = this.values.shift()
    if (value !== undefined) return Promise.resolve({ done: false, value })
    if (this.ended) return Promise.resolve({ done: true, value: undefined as never })
    return new Promise(resolve => this.waiters.push(resolve))
  }
  [Symbol.asyncIterator](): AsyncIterator<string> { return this }
}

function fakeSpawner() {
  const writes: string[] = []
  const outputs: FakeOutput[] = []
  const spawn: RemoteTerminalSpawner = async (): Promise<RemoteTerminalProcess> => {
    const output = new FakeOutput()
    outputs.push(output)
    // A real process reports its exit when the output stream closes.
    const completed = new Promise<{ exitCode: number | null }>(resolve => { output.onEnd(() => resolve({ exitCode: 0 })) })
    return {
      output,
      write: (data: string) => { writes.push(data) },
      resize: () => undefined,
      terminate: () => { output.end() },
      completed,
    }
  }
  return {
    spawn,
    writes,
    emit: (data: string) => outputs.at(-1)?.push(data),
    latest: () => outputs.at(-1),
  }
}

async function frame(stream: AsyncIterable<unknown> | undefined): Promise<Record<string, unknown>> {
  if (stream === undefined) throw new Error('stream was not opened')
  const next = await stream[Symbol.asyncIterator]().next()
  return next.value as Record<string, unknown>
}

describe('CodeX workspace and terminal bridge', () => {
  it('maps file calls to each thread cwd and rejects traversal', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-'))
    const other = await mkdtemp(join(process.cwd(), '.dsh-codex-other-'))
    await writeFile(join(root, 'hello.txt'), 'hello')
    await writeFile(join(other, 'secret.txt'), 'secret')
    await symlink(other, join(root, 'dirlink'), process.platform === 'win32' ? 'junction' : 'dir')
    const resolvedRoot = await realpath(root)
    const bridge = new CodexWorkspaceBridge(async thread => thread === 'one' ? root : other, () => true)
    await expect(bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, signal)).resolves.toMatchObject({ ok: true, value: { entries: [{ name: 'hello.txt' }] } })
    await expect(bridge.call('workspaceFiles/read', { args: { workspaceFileScopeId: 'codex:one', path: 'hello.txt', range: { offset: 0, limit: 5 } } }, signal)).resolves.toMatchObject({ ok: true, value: { text: 'hello', offset: 1, lines: 1, eof: true } })
    await expect(bridge.call('workspaceFiles/stat', { args: { workspaceFileScopeId: 'codex:one', path: 'hello.txt' } }, signal)).resolves.toMatchObject({ ok: true, value: { absolutePath: join(resolvedRoot, 'hello.txt'), version: expect.any(String), bytes: 5 } })
    await expect(bridge.call('workspaceFiles/readBytes', { args: { workspaceFileScopeId: 'codex:one', path: 'hello.txt', range: { offset: 1, length: 3 } } }, signal)).resolves.toMatchObject({ ok: true, value: { absolutePath: join(resolvedRoot, 'hello.txt'), version: expect.any(String), bytes: 5, offset: 1, data: 'ZWxs', eof: false } })
    await expect(bridge.call('workspaceFiles/readBytes', { args: { workspaceFileScopeId: 'codex:one', path: '../secret.txt' } }, signal)).rejects.toMatchObject({ code: 'CODEX_WORKSPACE_PATH_DENIED', details: { reason: 'outside-root' } })
    await expect(bridge.call('workspaceFiles/readBytes', { args: { workspaceFileScopeId: 'codex:one', path: join(other, 'secret.txt') } }, signal)).rejects.toMatchObject({ code: 'CODEX_WORKSPACE_PATH_DENIED', details: { reason: 'outside-root' } })
    await expect(bridge.call('workspaceFiles/readBytes', { args: { workspaceFileScopeId: 'codex:one', path: 'dirlink/secret.txt' } }, signal)).rejects.toMatchObject({ code: 'CODEX_WORKSPACE_PATH_DENIED', details: { reason: 'symlink' } })
    await expect(bridge.call('workspaceFiles/readBytes', { args: { workspaceFileScopeId: 'codex:one', path: 'missing.txt' } }, signal)).rejects.toMatchObject({ code: 'CODEX_WORKSPACE_PATH_DENIED', details: { reason: 'not-found' } })
    await expect(bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: 'hello.txt' } }, signal)).rejects.toMatchObject({ code: 'CODEX_WORKSPACE_PATH_DENIED', details: { reason: 'not-regular-file' } })
    await bridge.closeAll(); await rm(root, { recursive: true, force: true }); await rm(other, { recursive: true, force: true })
  })

  it('pages text by one-based line ranges and preserves line endings', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-text-'))
    const bridge = new CodexWorkspaceBridge(async () => root, () => true)
    const firstPage = '第一行🙂\r\n'.repeat(199) + '\r\n'
    const lastPage = '第 201 行\n最后一行'
    const read = (path: string, offset: number, limit = 200) =>
      bridge.call('workspaceFiles/read', { args: { workspaceFileScopeId: 'codex:one', path, range: { offset, limit } } }, signal)
    try {
      await writeFile(join(root, 'paged.txt'), firstPage + lastPage)
      await writeFile(join(root, 'terminated.txt'), '最后一行\r\n')
      await writeFile(join(root, 'empty.txt'), '')

      await expect(read('paged.txt', 1)).resolves.toMatchObject({
        ok: true, value: { text: firstPage, offset: 1, lines: 200, eof: false },
      })
      await expect(read('paged.txt', 201)).resolves.toMatchObject({
        ok: true, value: { text: lastPage, offset: 201, lines: 2, eof: true },
      })
      await expect(read('paged.txt', 203)).resolves.toMatchObject({
        ok: true, value: { text: '', offset: 203, lines: 0, eof: true },
      })
      await expect(read('terminated.txt', 1, 1)).resolves.toMatchObject({
        ok: true, value: { text: '最后一行\r\n', offset: 1, lines: 1, eof: true },
      })
      await expect(read('empty.txt', 1)).resolves.toMatchObject({
        ok: true, value: { text: '', offset: 1, lines: 0, eof: true },
      })
    } finally {
      await bridge.closeAll()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('reads bounded byte ranges of large files while keeping the whole-file text limit', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-download-'))
    const bridge = new CodexWorkspaceBridge(async () => root, () => true)
    const path = 'large.apk'
    const args = { workspaceFileScopeId: 'codex:one', path }
    const offset = 8 * 1024 * 1024 * 1024
    try {
      const file = await open(join(root, path), 'wx')
      try {
        await file.write(Buffer.from('end'), 0, 3, offset)
      } finally { await file.close() }
      await expect(bridge.call('workspaceFiles/read', { args }, signal))
        .rejects.toMatchObject({ code: 'CODEX_WORKSPACE_TOO_LARGE' })
      const stat = await bridge.call('workspaceFiles/stat', { args }, signal)
      expect(stat).toMatchObject({ ok: true, value: { bytes: offset + 3, version: expect.any(String) } })
      const tail = await bridge.call('workspaceFiles/readBytes', { args: { ...args, range: { offset, length: 512 } } }, signal)
      expect(tail).toMatchObject({ ok: true, value: {
        bytes: offset + 3, offset, data: Buffer.from('end').toString('base64'), eof: true,
      } })
      await expect(bridge.call('workspaceFiles/readBytes', { args: { ...args, range: { offset: offset + 3, length: 1 } } }, signal))
        .resolves.toMatchObject({ ok: true, value: { bytes: offset + 3, offset: offset + 3, data: '', eof: true } })
    } finally {
      await bridge.closeAll()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('returns stable errors for invalid or cwd-less threads', async () => {
    const bridge = new CodexWorkspaceBridge(async thread => thread === 'missing' ? undefined : '/does/not/exist', () => true)
    await expect(bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:missing', path: '.' } }, signal)).rejects.toMatchObject({ code: 'CODEX_WORKSPACE_UNAVAILABLE' })
    await expect(bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:', path: '.' } }, signal)).rejects.toMatchObject({ code: 'CODEX_SESSION_INVALID' })
    for (const endpoint of ['terminal/create', 'terminal/list', 'terminal/follow', 'terminal/retain']) {
      const payload = { args: { agentId: 'codex:one', workspaceFileScopeId: 'codex:other', id: 't1', request: { id: 't1' } } }
      const result = endpoint === 'terminal/follow' || endpoint === 'terminal/retain'
        ? bridge.open(endpoint, payload, signal) : bridge.call(endpoint, payload, signal)
      await expect(result).rejects.toMatchObject({ code: 'PERMISSION_DENIED' })
    }
    await bridge.closeAll()
  })

  it('answers the official terminal environment, shells and info shapes', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-'))
    const resolved = await realpath(root)
    const bridge = new CodexWorkspaceBridge(async () => root, () => true, state(), fakeSpawner().spawn)
    const environment = await bridge.call('terminal/environment', { args: { agentId: 'codex:one' } }, signal)
    expect(environment).toMatchObject({ ok: true, value: { cwd: resolved, maxInputBytes: expect.any(Number), maxCols: expect.any(Number), maxRows: expect.any(Number), scrollback: expect.any(Number) } })
    const shells = await bridge.call('terminal/shells', { args: { agentId: 'codex:one' } }, signal)
    expect(shells?.ok && shells.value).toEqual(expect.arrayContaining([{ path: expect.any(String), args: expect.any(Array), name: expect.any(String) }]))
    const created = await bridge.call('terminal/create', { args: { agentId: 'codex:one', request: { id: 't1', cols: 80, rows: 24 } } }, signal)
    expect(created).toMatchObject({
      ok: true,
      value: {
        id: 't1', title: expect.any(String), cwd: resolved, cols: 80, rows: 24, state: 'running', exitCode: null,
        shell: { path: expect.any(String), args: expect.any(Array), name: expect.any(String) },
      },
    })
    expect(created?.ok ? (created.value as Record<string, unknown>).controllerId : undefined).toBeUndefined()
    await bridge.closeAll(); await rm(root, { recursive: true, force: true })
  })

  it('keeps terminal contexts isolated per CodeX thread and returns void mutations', async () => {
    const one = await mkdtemp(join(tmpdir(), 'dsh-codex-one-'))
    const two = await mkdtemp(join(tmpdir(), 'dsh-codex-two-'))
    const provider = fakeSpawner()
    const bridge = new CodexWorkspaceBridge(async thread => thread === 'one' ? one : two, () => true, state(), provider.spawn)
    await bridge.call('terminal/create', { args: { agentId: 'codex:one', request: { id: 't1', cols: 80, rows: 24 } } }, signal)
    await expect(bridge.call('terminal/list', { args: { sessionId: 'codex:two' } }, signal)).resolves.toMatchObject({ ok: true, value: [] })
    await expect(bridge.call('terminal/write', { args: { agentId: 'codex:two', id: 't1', attachmentId: 'a1', data: 'x' } }, signal)).rejects.toMatchObject({ code: 'CODEX_TERMINAL_NOT_FOUND' })
    // Only a live attachment may mutate input or dimensions.
    const stream = await bridge.open('terminal/follow', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a1' } }, signal)
    await frame(stream)
    // Mutations resolve to void, and the stored title still changes.
    await expect(bridge.call('terminal/rename', { args: { agentId: 'codex:one', id: 't1', title: 'renamed' } }, signal)).resolves.toEqual({ ok: true })
    await expect(bridge.call('terminal/resize', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a1', cols: 100, rows: 30 } }, signal)).resolves.toEqual({ ok: true })
    await expect(bridge.call('terminal/write', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a1', data: 'ls\n' } }, signal)).resolves.toEqual({ ok: true })
    expect(provider.writes).toEqual(['ls\n'])
    await expect(bridge.call('terminal/list', { args: { sessionId: 'codex:one' } }, signal)).resolves.toMatchObject({ ok: true, value: [{ id: 't1', title: 'renamed', cols: 100, rows: 30 }] })
    await expect(bridge.call('terminal/close', { args: { agentId: 'codex:one', id: 't1' } }, signal)).resolves.toEqual({ ok: true })
    await expect(bridge.call('terminal/list', { args: { sessionId: 'codex:one' } }, signal)).resolves.toMatchObject({ ok: true, value: [] })
    await bridge.closeAll(); await rm(one, { recursive: true, force: true }); await rm(two, { recursive: true, force: true })
  })

  it('acknowledges retention, then replays a snapshot and ordered output to the new controller', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-'))
    const provider = fakeSpawner()
    const bridge = new CodexWorkspaceBridge(async () => root, () => true, state(), provider.spawn)
    await bridge.call('terminal/create', { args: { agentId: 'codex:one', request: { id: 't1', cols: 80, rows: 24 } } }, signal)

    const retention = await bridge.open('terminal/retain', { args: { sessionId: 'codex:one', id: 't1' } }, signal)
    await expect(frame(retention)).resolves.toEqual({ type: 'retained' })

    const first = await bridge.open('terminal/follow', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a1' } }, signal)
    const snapshot = await frame(first)
    expect(snapshot).toMatchObject({ type: 'snapshot', sequence: 0, screen: '', info: { id: 't1', controllerId: 'a1', state: 'running' } })

    provider.emit('one')
    await expect(frame(first)).resolves.toEqual({ type: 'output', sequence: 1, data: 'one' })
    provider.emit('two')
    await expect(frame(first)).resolves.toEqual({ type: 'output', sequence: 2, data: 'two' })

    // A second attachment takes input ownership and recovers from the journal.
    const second = await bridge.open('terminal/follow', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a2' } }, signal)
    await expect(frame(second)).resolves.toMatchObject({ type: 'snapshot', sequence: 2, screen: expect.stringContaining('onetwo'), info: { controllerId: 'a2' } })
    await expect(frame(first)).resolves.toMatchObject({ type: 'state', info: { controllerId: 'a2' } })

    await bridge.closeAll(); await rm(root, { recursive: true, force: true })
  })

  it('reports the exit state once the process ends', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-'))
    const provider = fakeSpawner()
    const bridge = new CodexWorkspaceBridge(async () => root, () => true, state(), provider.spawn)
    await bridge.call('terminal/create', { args: { agentId: 'codex:one', request: { id: 't1', cols: 80, rows: 24 } } }, signal)
    const stream = await bridge.open('terminal/follow', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a1' } }, signal)
    await frame(stream)
    provider.latest()?.end()
    await expect(frame(stream)).resolves.toMatchObject({ type: 'state', info: { state: 'exited', exitCode: 0 } })
    await bridge.closeAll(); await rm(root, { recursive: true, force: true })
  })

  it('drives a Host subprocess terminal through the PTY adapter', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-pty-'))
    const spawns: Record<string, unknown>[] = []
    const writes: string[] = []
    const resizes: number[][] = []
    const output = new PassThrough()
    let settle: (value: { exitCode: number | null }) => void = () => undefined
    const done = new Promise<{ exitCode: number | null }>(resolve => { settle = resolve })
    const handle = {
      output,
      write: async (data: string) => { writes.push(data) },
      resize: async (cols: number, rows: number) => { resizes.push([cols, rows]) },
      terminate: async () => { output.end(); settle({ exitCode: 0 }) },
      done,
    }
    const bridge = new CodexWorkspaceBridge(async () => root, () => true, state(),
      subprocessTerminalSpawner({
        terminalEnvironment: async () => ({ platform: 'posix', defaultShell: '/bin/bash' }),
        resolveExecutable: async file => { if (file !== '/bin/bash' && file !== 'bash') throw Object.assign(new Error(), { name: 'SubprocessExecutableNotFoundError' }); return '/bin/bash' },
        spawnTerminal: async spec => { spawns.push(spec); return handle },
      }))

    const allocation = new AbortController()
    await expect(bridge.call('terminal/create', { args: { agentId: 'codex:one', request: { id: 't1', cols: 90, rows: 30 } } }, allocation.signal))
      .resolves.toMatchObject({ ok: true, value: { id: 't1', cols: 90, rows: 30 } })
    expect(spawns).toEqual([{
      argv: ['/bin/bash', '-i'],
      cwd: await realpath(root),
      cols: 90,
      rows: 30,
      terminalType: 'xterm-256color',
      env: { DSH_SESSION_ID: 'codex:one' },
      shellActivity: true, graceMs: 1000, signal: expect.any(AbortSignal),
    }])
    allocation.abort()
    expect((spawns[0]!.signal as AbortSignal).aborted).toBe(false)

    const stream = await bridge.open('terminal/follow', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a1' } }, signal)
    await expect(frame(stream)).resolves.toMatchObject({ type: 'snapshot', sequence: 0, info: { controllerId: 'a1' } })
    output.write('ready\n')
    await expect(frame(stream)).resolves.toEqual({ type: 'output', sequence: 1, data: 'ready\n' })

    await bridge.call('terminal/write', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a1', data: 'ls\n' } }, signal)
    await bridge.call('terminal/resize', { args: { agentId: 'codex:one', id: 't1', attachmentId: 'a1', cols: 100, rows: 40 } }, signal)
    expect(writes).toEqual(['ls\n'])
    expect(resizes).toEqual([[100, 40]])
    await expect(frame(stream)).resolves.toMatchObject({ type: 'state', info: { cols: 100, rows: 40 } })
    await bridge.call('terminal/close', { args: { agentId: 'codex:one', id: 't1' } }, signal)
    await expect(frame(stream)).resolves.toMatchObject({ type: 'state', info: { state: 'exited' } })
    await bridge.closeAll(); await rm(root, { recursive: true, force: true })
  })
})

function fakeDirent(name: string, kind: 'dir' | 'file' | 'symlink' | 'unknown' | 'other'): WorkspaceDirentLike {
  return {
    name,
    isDirectory: () => kind === 'dir',
    isSymbolicLink: () => kind === 'symlink',
  }
}

function fakeStats(kind: 'dir' | 'file' | 'symlink' | 'other', size = 0): WorkspaceStatsLike {
  return {
    isSymbolicLink: () => kind === 'symlink',
    isDirectory: () => kind === 'dir',
    isFile: () => kind === 'file',
    size,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('workspaceFiles/list dirent fast paths and bounded lstat', () => {
  it('skips lstat for directories and POSIX symlinks while resolving files, DT_UNKNOWN, and other nodes in order', async () => {
    const entries: WorkspaceDirentLike[] = [
      fakeDirent('dir-a', 'dir'),
      fakeDirent('link-posix', 'symlink'),
      fakeDirent('file-a.txt', 'file'),
      fakeDirent('unknown-link', 'unknown'),
      fakeDirent('unknown-dir', 'unknown'),
      fakeDirent('unknown-file.bin', 'unknown'),
      fakeDirent('unknown-fifo', 'unknown'),
      fakeDirent('socket-node', 'other'),
      fakeDirent('dir-b', 'dir'),
    ]
    const statCalls: string[] = []
    const statMap: Record<string, WorkspaceStatsLike> = {
      'file-a.txt': fakeStats('file', 42),
      'unknown-link': fakeStats('symlink', 0),
      'unknown-dir': fakeStats('dir', 0),
      'unknown-file.bin': fakeStats('file', 128),
      'unknown-fifo': fakeStats('other', 0),
      'socket-node': fakeStats('other', 0),
    }

    const result = await listWorkspaceDirectory('/workspace', signal, {
      platform: 'linux',
      readDir: async () => entries,
      statEntry: async entryPath => {
        const name = entryPath.slice('/workspace'.length + 1)
        statCalls.push(name)
        const info = statMap[name]
        if (!info) throw new Error(`unexpected lstat for ${name}`)
        return info
      },
    })

    expect(statCalls).toEqual([
      'file-a.txt',
      'unknown-link',
      'unknown-dir',
      'unknown-file.bin',
      'unknown-fifo',
      'socket-node',
    ])
    expect(result).toEqual({
      truncated: false,
      entries: [
        { name: 'dir-a', type: 'directory' },
        { name: 'file-a.txt', type: 'file', size: 42 },
        { name: 'unknown-dir', type: 'directory' },
        { name: 'unknown-file.bin', type: 'file', size: 128 },
        { name: 'unknown-fifo', type: 'other' },
        { name: 'socket-node', type: 'other' },
        { name: 'dir-b', type: 'directory' },
      ],
    })
  })

  it('routes win32 isSymbolicLink dirents through lstat to keep non-symlink reparse points and omit true symlinks', async () => {
    const entries: WorkspaceDirentLike[] = [
      fakeDirent('plain-dir', 'dir'),
      fakeDirent('true-symlink', 'symlink'),
      fakeDirent('onedrive-file.docx', 'symlink'),
      fakeDirent('onedrive-folder', 'symlink'),
    ]
    const statCalls: string[] = []
    const statMap: Record<string, WorkspaceStatsLike> = {
      'true-symlink': fakeStats('symlink', 0),
      'onedrive-file.docx': fakeStats('file', 4096),
      'onedrive-folder': fakeStats('dir', 0),
    }

    const result = await listWorkspaceDirectory('/win-workspace', signal, {
      platform: 'win32',
      readDir: async () => entries,
      statEntry: async entryPath => {
        const name = entryPath.slice('/win-workspace'.length + 1)
        statCalls.push(name)
        const info = statMap[name]
        if (!info) throw new Error(`unexpected lstat for ${name}`)
        return info
      },
    })

    expect(statCalls).toEqual(['true-symlink', 'onedrive-file.docx', 'onedrive-folder'])
    expect(result).toEqual({
      truncated: false,
      entries: [
        { name: 'plain-dir', type: 'directory' },
        { name: 'onedrive-file.docx', type: 'file', size: 4096 },
        { name: 'onedrive-folder', type: 'directory' },
      ],
    })
  })

  it('bounds concurrent lstat calls and preserves readdir order even when lstat resolves out of order', async () => {
    const total = LIST_LSTAT_CONCURRENCY + 10
    const entries: WorkspaceDirentLike[] = Array.from({ length: total }, (_, i) => fakeDirent(`f-${i}.txt`, 'file'))
    let inFlight = 0
    let peakInFlight = 0
    const gates = new Map<string, ReturnType<typeof deferred<WorkspaceStatsLike>>>()

    const listing = listWorkspaceDirectory('/workspace', signal, {
      platform: 'linux',
      concurrency: LIST_LSTAT_CONCURRENCY,
      readDir: async () => entries,
      statEntry: async entryPath => {
        const name = entryPath.slice('/workspace'.length + 1)
        inFlight++
        if (inFlight > peakInFlight) peakInFlight = inFlight
        const gate = deferred<WorkspaceStatsLike>()
        gates.set(name, gate)
        try {
          return await gate.promise
        } finally {
          inFlight--
        }
      },
    })

    // Wait until the first batch of workers has dispatched.
    await vi.waitFor(() => {
      expect(gates.size).toBe(LIST_LSTAT_CONCURRENCY)
    })
    expect(peakInFlight).toBe(LIST_LSTAT_CONCURRENCY)

    // Resolve the first batch in reverse order so completions happen out of order.
    for (let i = LIST_LSTAT_CONCURRENCY - 1; i >= 0; i--) {
      gates.get(`f-${i}.txt`)!.resolve(fakeStats('file', i * 10))
    }

    await vi.waitFor(() => {
      expect(gates.size).toBe(total)
    })
    expect(peakInFlight).toBe(LIST_LSTAT_CONCURRENCY)

    for (let i = total - 1; i >= LIST_LSTAT_CONCURRENCY; i--) {
      gates.get(`f-${i}.txt`)!.resolve(fakeStats('file', i * 10))
    }

    const result = await listing
    expect(result.truncated).toBe(false)
    expect(result.entries).toEqual(
      Array.from({ length: total }, (_, i) => ({ name: `f-${i}.txt`, type: 'file', size: i * 10 })),
    )
  })

  it('handles pre-aborted and mid-flight aborted signals without extra lstat calls or unhandled rejections', async () => {
    const preAborted = new AbortController()
    preAborted.abort()
    const preReadDir = vi.fn(async () => [fakeDirent('a.txt', 'file')])
    const preStat = vi.fn(async () => fakeStats('file', 1))

    await expect(listWorkspaceDirectory('/workspace', preAborted.signal, {
      platform: 'linux',
      readDir: preReadDir,
      statEntry: preStat,
    })).rejects.toMatchObject({ name: 'AbortError' })
    expect(preReadDir).not.toHaveBeenCalled()
    expect(preStat).not.toHaveBeenCalled()

    const midController = new AbortController()
    const entries = Array.from({ length: 10 }, (_, i) => fakeDirent(`item-${i}.txt`, 'file'))
    const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
    const statCalls: string[] = []
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)

    try {
      const listing = listWorkspaceDirectory('/workspace', midController.signal, {
        platform: 'linux',
        concurrency: 2,
        readDir: async () => entries,
        statEntry: async entryPath => {
          statCalls.push(entryPath)
          const gate = deferred<WorkspaceStatsLike>()
          gates.push(gate)
          return gate.promise
        },
      })

      await vi.waitFor(() => {
        expect(gates.length).toBe(2)
      })

      midController.abort()
      await expect(listing).rejects.toMatchObject({ name: 'AbortError' })

      // Rejecting and resolving in-flight lstat calls after abort must neither
      // schedule remaining queued items nor emit unhandledRejection.
      gates[0]!.reject(Object.assign(new Error('late io failure'), { code: 'EIO' }))
      gates[1]!.resolve(fakeStats('file', 10))
      await new Promise(resolve => setTimeout(resolve, 20))

      expect(statCalls).toHaveLength(2)
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('stops scheduling remaining lstat calls when an lstat fails with ENOENT or EACCES', async () => {
    for (const code of ['ENOENT', 'EACCES'] as const) {
      const entries = Array.from({ length: 10 }, (_, i) => fakeDirent(`item-${i}.txt`, 'file'))
      const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
      const statCalls: string[] = []

      const listing = listWorkspaceDirectory('/workspace', signal, {
        platform: 'linux',
        concurrency: 2,
        readDir: async () => entries,
        statEntry: async entryPath => {
          statCalls.push(entryPath)
          const gate = deferred<WorkspaceStatsLike>()
          gates.push(gate)
          return gate.promise
        },
      })

      await vi.waitFor(() => {
        expect(gates.length).toBe(2)
      })

      const fsError = Object.assign(new Error(`failed: ${code}`), { code })
      gates[0]!.reject(fsError)
      gates[1]!.resolve(fakeStats('file', 10))

      await expect(listing).rejects.toMatchObject({ code })
      expect(statCalls).toHaveLength(2)
    }
  })

  it('lists mixed files, subdirectories, and omits directory links on a real filesystem', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-list-'))
    const outside = await mkdtemp(join(tmpdir(), 'dsh-codex-list-outside-'))
    const bridge = new CodexWorkspaceBridge(async () => root, () => true)
    try {
      await mkdir(join(root, 'subdir'))
      await writeFile(join(root, 'alpha.txt'), 'abcde')
      await writeFile(join(root, 'empty.txt'), '')
      await symlink(outside, join(root, 'linked-dir'), process.platform === 'win32' ? 'junction' : 'dir')

      const listed = await bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, signal)
      expect(listed?.ok).toBe(true)
      const value = listed?.ok ? listed.value as { path: string; entries: Array<{ name: string; type: string; size?: number }>; truncated: boolean } : undefined
      expect(value?.path).toBe('.')
      expect(value?.truncated).toBe(false)
      expect(value?.entries).toHaveLength(3)
      expect(value?.entries).toEqual(expect.arrayContaining([
        { name: 'subdir', type: 'directory' },
        { name: 'alpha.txt', type: 'file', size: 5 },
        { name: 'empty.txt', type: 'file', size: 0 },
      ]))
      expect(value?.entries.find(e => e.name === 'linked-dir')).toBeUndefined()
      expect(value?.entries.find(e => e.name === 'subdir')?.size).toBeUndefined()
    } finally {
      await bridge.closeAll()
      await rm(root, { recursive: true, force: true })
      await rm(outside, { recursive: true, force: true })
    }
  })

  it('enforces 500-entry truncation and exact-500 boundary on a real filesystem', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-trunc-'))
    const bridge = new CodexWorkspaceBridge(async () => root, () => true)
    try {
      const exactDir = join(root, 'exact')
      const overDir = join(root, 'over')
      await mkdir(exactDir)
      await mkdir(overDir)

      await Promise.all(Array.from({ length: MAX_LIST_ENTRIES }, (_, i) => writeFile(join(exactDir, `f-${String(i).padStart(3, '0')}.txt`), 'x')))
      await Promise.all(Array.from({ length: MAX_LIST_ENTRIES + 5 }, (_, i) => writeFile(join(overDir, `f-${String(i).padStart(3, '0')}.txt`), 'x')))

      const exactResult = await bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: 'exact' } }, signal)
      expect(exactResult?.ok).toBe(true)
      const exactValue = exactResult?.ok ? exactResult.value as { entries: unknown[]; truncated: boolean } : undefined
      expect(exactValue?.truncated).toBe(false)
      expect(exactValue?.entries).toHaveLength(MAX_LIST_ENTRIES)

      const overResult = await bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: 'over' } }, signal)
      expect(overResult?.ok).toBe(true)
      const overValue = overResult?.ok ? overResult.value as { entries: unknown[]; truncated: boolean } : undefined
      expect(overValue?.truncated).toBe(true)
      expect(overValue?.entries.length).toBeLessThanOrEqual(MAX_LIST_ENTRIES)
      expect(overValue?.entries).toHaveLength(MAX_LIST_ENTRIES)
    } finally {
      await bridge.closeAll()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('propagates AbortError for pre-aborted and mid-flight aborted calls while preserving ENOENT and IO error mapping', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-abort-'))
    const unreadable = join(root, 'unreadable')
    const bridge = new CodexWorkspaceBridge(async () => root, () => true)
    try {
      await writeFile(join(root, 'hello.txt'), 'hello')
      await mkdir(unreadable)

      // Pre-aborted signal rejects with AbortError, not CODEX_WORKSPACE_UNAVAILABLE.
      const preController = new AbortController()
      preController.abort()
      await expect(
        bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, preController.signal),
      ).rejects.toMatchObject({ name: 'AbortError' })

      // Mid-flight abort after safePath rejects with AbortError, not { reason: 'io' }.
      const midController = new AbortController()
      const bridgeWithSafePath = bridge as unknown as {
        safePath: (r: string, p: string, dir: boolean) => Promise<string>
      }
      const origSafePath = bridgeWithSafePath.safePath.bind(bridge)
      vi.spyOn(bridgeWithSafePath, 'safePath').mockImplementationOnce(async (r, p, dir) => {
        const resolved = await origSafePath(r, p, dir)
        midController.abort()
        return resolved
      })
      await expect(
        bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, midController.signal),
      ).rejects.toMatchObject({ name: 'AbortError' })

      // ENOENT inside fileCall try block still maps to CODEX_WORKSPACE_UNAVAILABLE { reason: 'not-found' }.
      vi.spyOn(bridgeWithSafePath, 'safePath').mockResolvedValueOnce(join(root, 'vanished-after-safepath'))
      await expect(
        bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, signal),
      ).rejects.toMatchObject({ code: 'CODEX_WORKSPACE_UNAVAILABLE', details: { reason: 'not-found' } })

      // EACCES inside fileCall try block still maps to CODEX_WORKSPACE_UNAVAILABLE { reason: 'io' }.
      if (process.platform !== 'win32' && process.getuid?.() !== 0) {
        await chmod(unreadable, 0o000)
        try {
          await expect(
            bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: 'unreadable' } }, signal),
          ).rejects.toMatchObject({ code: 'CODEX_WORKSPACE_UNAVAILABLE', details: { reason: 'io' } })
        } finally {
          await chmod(unreadable, 0o755)
        }
      }
    } finally {
      vi.restoreAllMocks()
      await bridge.closeAll()
      await rm(root, { recursive: true, force: true })
    }
  })
})
