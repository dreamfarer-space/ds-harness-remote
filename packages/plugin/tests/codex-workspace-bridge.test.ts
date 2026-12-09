import { lstat, mkdir, mkdtemp, open, readdir, realpath, rename, stat, symlink, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  CodexWorkspaceBridge,
  CodexWorkspaceState,
  DEFAULT_HOST_METADATA_IO_LIMITER,
  HOST_METADATA_IO_CONCURRENCY,
  LIST_LSTAT_CONCURRENCY,
  MAX_LIST_ENTRIES,
  WorkspaceBridge,
  WorkspaceBridgeState,
  WorkspaceMetadataIoLimiter,
  listWorkspaceDirectory,
  subprocessTerminalSpawner,
  type ListWorkspaceDirectoryOptions,
  type RemoteTerminalProcess,
  type RemoteTerminalSpawner,
  type WorkspaceDirectoryEntry,
  type WorkspaceDirentLike,
  type WorkspaceStatsLike,
} from '../src/codex-workspace-bridge.js'
import { AcpRemoteGateway } from '../src/acp/gateway.js'
import { HarnessRemoteBridge } from '../src/harness-remote-bridge.js'
import type { SafeLogger } from '../src/logging.js'
import { workspaceFileFailureReason } from '../src/safe-error.js'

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

function createAcpWorkspaceBridge(
  resolveCwd: (nativeId: string, s: AbortSignal) => Promise<string | undefined>,
  listOptions?: ListWorkspaceDirectoryOptions,
): WorkspaceBridge {
  return new WorkspaceBridge(
    resolveCwd,
    () => true,
    new WorkspaceBridgeState(),
    undefined,
    {
      domain: 'ACP',
      owns: value => typeof value === 'string' && value.startsWith('acp:'),
      parse: value => typeof value === 'string' && value.startsWith('acp:') && value.length > 4
        ? { sessionId: value, nativeId: value } : undefined,
    },
    listOptions,
  )
}

describe('workspaceFiles/list bounded concurrent lstat, abort control, and deterministic error priority', () => {
  it('verifies every entry via lstat (including directories, symlinks, DT_UNKNOWN, other, and win32 reparse points) in readdir order', async () => {
    const entries: WorkspaceDirentLike[] = [
      fakeDirent('dir-a', 'dir'),
      fakeDirent('link-posix', 'symlink'),
      fakeDirent('file-a.txt', 'file'),
      fakeDirent('unknown-link', 'unknown'),
      fakeDirent('unknown-dir', 'unknown'),
      fakeDirent('unknown-file.bin', 'unknown'),
      fakeDirent('unknown-fifo', 'unknown'),
      fakeDirent('socket-node', 'other'),
      fakeDirent('onedrive-file.docx', 'symlink'),
      fakeDirent('onedrive-folder', 'symlink'),
      fakeDirent('dir-b', 'dir'),
    ]
    const statCalls: string[] = []
    const statMap: Record<string, WorkspaceStatsLike> = {
      'dir-a': fakeStats('dir', 0),
      'link-posix': fakeStats('symlink', 0),
      'file-a.txt': fakeStats('file', 42),
      'unknown-link': fakeStats('symlink', 0),
      'unknown-dir': fakeStats('dir', 0),
      'unknown-file.bin': fakeStats('file', 128),
      'unknown-fifo': fakeStats('other', 0),
      'socket-node': fakeStats('other', 0),
      'onedrive-file.docx': fakeStats('file', 4096),
      'onedrive-folder': fakeStats('dir', 0),
      'dir-b': fakeStats('dir', 0),
    }

    const result = await listWorkspaceDirectory('/workspace', signal, {
      readDir: async () => entries,
      statEntry: async entryPath => {
        const name = entryPath.slice('/workspace'.length + 1)
        statCalls.push(name)
        const info = statMap[name]
        if (!info) throw new Error(`unexpected lstat for ${name}`)
        return info
      },
    })

    expect(statCalls).toEqual(entries.map(e => e.name))
    expect(result).toEqual({
      truncated: false,
      entries: [
        { name: 'dir-a', type: 'directory' },
        { name: 'file-a.txt', type: 'file', size: 42 },
        { name: 'unknown-dir', type: 'directory' },
        { name: 'unknown-file.bin', type: 'file', size: 128 },
        { name: 'unknown-fifo', type: 'other' },
        { name: 'socket-node', type: 'other' },
        { name: 'onedrive-file.docx', type: 'file', size: 4096 },
        { name: 'onedrive-folder', type: 'directory' },
        { name: 'dir-b', type: 'directory' },
      ],
    })
  })

  it('handles post-readdir TOCTOU transitions: deleted directory, directory replaced with symlink, and POSIX symlink replaced with regular entry', async () => {
    // 1. Directory deleted between readdir and lstat -> rejects with ENOENT.
    await expect(listWorkspaceDirectory('/workspace', signal, {
      readDir: async () => [fakeDirent('vanished-dir', 'dir')],
      statEntry: async () => {
        throw Object.assign(new Error('ENOENT: no such file or directory'), { code: 'ENOENT' })
      },
    })).rejects.toMatchObject({ code: 'ENOENT' })

    // 2. Directory replaced with symlink/junction between readdir and lstat -> omitted.
    // 3. POSIX symlink replaced with regular file or directory between readdir and lstat -> returned accurately.
    const result = await listWorkspaceDirectory('/workspace', signal, {
      readDir: async () => [
        fakeDirent('dir-now-link', 'dir'),
        fakeDirent('link-now-file', 'symlink'),
        fakeDirent('link-now-dir', 'symlink'),
        fakeDirent('still-dir', 'dir'),
      ],
      statEntry: async entryPath => {
        const name = entryPath.slice('/workspace'.length + 1)
        if (name === 'dir-now-link') return fakeStats('symlink', 0)
        if (name === 'link-now-file') return fakeStats('file', 99)
        if (name === 'link-now-dir') return fakeStats('dir', 0)
        if (name === 'still-dir') return fakeStats('dir', 0)
        throw new Error(`unexpected lstat for ${name}`)
      },
    })

    expect(result).toEqual({
      truncated: false,
      entries: [
        { name: 'link-now-file', type: 'file', size: 99 },
        { name: 'link-now-dir', type: 'directory' },
        { name: 'still-dir', type: 'directory' },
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

    await vi.waitFor(() => {
      expect(gates.size).toBe(LIST_LSTAT_CONCURRENCY)
    })
    expect(peakInFlight).toBe(LIST_LSTAT_CONCURRENCY)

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

  it('aborts promptly with exact custom reason across pre-abort, deferred readDir, and concurrent lstat phases with no unhandled rejections', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)

    try {
      // 1. Pre-aborted signal with custom reason makes 0 readDir and 0 lstat calls.
      const preReason = new Error('pre-aborted custom reason')
      const preController = new AbortController()
      preController.abort(preReason)
      const preReadDir = vi.fn(async () => [fakeDirent('a.txt', 'file')])
      const preStat = vi.fn(async () => fakeStats('file', 1))

      await expect(listWorkspaceDirectory('/workspace', preController.signal, {
        readDir: preReadDir,
        statEntry: preStat,
      })).rejects.toBe(preReason)
      expect(preReadDir).not.toHaveBeenCalled()
      expect(preStat).not.toHaveBeenCalled()

      // 2a. Deferred readDir aborted before settle rejects immediately with custom reason; late resolve starts 0 lstat calls.
      const enumResolveReason = new Error('enum-abort-late-resolve')
      const enumResolveController = new AbortController()
      const enumResolveStarted = deferred<void>()
      const enumResolveGate = deferred<WorkspaceDirentLike[]>()
      const enumResolveReadDir = vi.fn(() => {
        enumResolveStarted.resolve()
        return enumResolveGate.promise
      })
      const enumResolveStat = vi.fn(async () => fakeStats('file', 1))

      const enumResolveListing = listWorkspaceDirectory('/workspace', enumResolveController.signal, {
        readDir: enumResolveReadDir,
        statEntry: enumResolveStat,
      })

      await enumResolveStarted.promise
      expect(enumResolveReadDir).toHaveBeenCalledTimes(1)
      enumResolveController.abort(enumResolveReason)
      await expect(enumResolveListing).rejects.toBe(enumResolveReason)

      enumResolveGate.resolve([fakeDirent('late-a.txt', 'file'), fakeDirent('late-dir', 'dir')])
      await new Promise(resolve => setImmediate(resolve))
      expect(enumResolveStat).not.toHaveBeenCalled()

      // 2b. Deferred readDir aborted before settle; late reject emits no unhandledRejection.
      const enumRejectReason = new Error('enum-abort-late-reject')
      const enumRejectController = new AbortController()
      const enumRejectStarted = deferred<void>()
      const enumRejectGate = deferred<WorkspaceDirentLike[]>()
      const enumRejectReadDir = vi.fn(() => {
        enumRejectStarted.resolve()
        return enumRejectGate.promise
      })
      const enumRejectStat = vi.fn(async () => fakeStats('file', 1))

      const enumRejectListing = listWorkspaceDirectory('/workspace', enumRejectController.signal, {
        readDir: enumRejectReadDir,
        statEntry: enumRejectStat,
      })

      await enumRejectStarted.promise
      expect(enumRejectReadDir).toHaveBeenCalledTimes(1)
      enumRejectController.abort(enumRejectReason)
      await expect(enumRejectListing).rejects.toBe(enumRejectReason)

      enumRejectGate.reject(Object.assign(new Error('late readdir failure'), { code: 'EIO' }))
      await new Promise(resolve => setImmediate(resolve))
      expect(enumRejectStat).not.toHaveBeenCalled()

      // 3. Mid-flight abort during concurrent lstat rejects immediately with custom reason, stops scheduling, and handles late settle.
      const statReason = new Error('stat-phase-abort')
      const midController = new AbortController()
      const entries = Array.from({ length: 10 }, (_, i) => fakeDirent(`item-${i}.txt`, 'file'))
      const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
      const statCalls: string[] = []

      const listing = listWorkspaceDirectory('/workspace', midController.signal, {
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

      midController.abort(statReason)
      await expect(listing).rejects.toBe(statReason)

      gates[0]!.reject(Object.assign(new Error('late io failure'), { code: 'EIO' }))
      gates[1]!.resolve(fakeStats('file', 10))
      await new Promise(resolve => setTimeout(resolve, 20))

      expect(statCalls).toHaveLength(2)
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('preserves deterministic earliest-index error priority regardless of completion order while honoring abort priority', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)

    try {
      const entries = Array.from({ length: 10 }, (_, i) => fakeDirent(`item-${i}.txt`, 'file'))

      // Case A: index 0 slow ENOENT, index 1 fast EACCES -> waits for index 0, stops dispatching 2+, rejects with ENOENT.
      {
        const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
        const statCalls: string[] = []
        const listing = listWorkspaceDirectory('/workspace', signal, {
          concurrency: 2,
          readDir: async () => entries,
          statEntry: async entryPath => {
            statCalls.push(entryPath)
            const gate = deferred<WorkspaceStatsLike>()
            gates.push(gate)
            return gate.promise
          },
        })
        await vi.waitFor(() => expect(gates.length).toBe(2))

        gates[1]!.reject(Object.assign(new Error('permission denied'), { code: 'EACCES' }))
        await new Promise(resolve => setTimeout(resolve, 15))
        // Must not dispatch item-2 while waiting for earlier item-0.
        expect(statCalls).toHaveLength(2)

        gates[0]!.reject(Object.assign(new Error('not found'), { code: 'ENOENT' }))
        await expect(listing).rejects.toMatchObject({ code: 'ENOENT' })
        expect(statCalls).toHaveLength(2)
      }

      // Case B: index 0 fast ENOENT, index 1 slow EACCES -> rejects immediately with ENOENT without waiting for index 1.
      {
        const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
        const statCalls: string[] = []
        const listing = listWorkspaceDirectory('/workspace', signal, {
          concurrency: 2,
          readDir: async () => entries,
          statEntry: async entryPath => {
            statCalls.push(entryPath)
            const gate = deferred<WorkspaceStatsLike>()
            gates.push(gate)
            return gate.promise
          },
        })
        await vi.waitFor(() => expect(gates.length).toBe(2))

        gates[0]!.reject(Object.assign(new Error('not found'), { code: 'ENOENT' }))
        await expect(listing).rejects.toMatchObject({ code: 'ENOENT' })
        expect(statCalls).toHaveLength(2)

        // Late rejection on index 1 must not trigger unhandledRejection or further dispatch.
        gates[1]!.reject(Object.assign(new Error('permission denied'), { code: 'EACCES' }))
        await new Promise(resolve => setTimeout(resolve, 15))
        expect(statCalls).toHaveLength(2)
      }

      // Case C: index 0 slow EACCES, index 1 fast ENOENT -> waits for index 0, rejects with EACCES.
      {
        const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
        const statCalls: string[] = []
        const listing = listWorkspaceDirectory('/workspace', signal, {
          concurrency: 2,
          readDir: async () => entries,
          statEntry: async entryPath => {
            statCalls.push(entryPath)
            const gate = deferred<WorkspaceStatsLike>()
            gates.push(gate)
            return gate.promise
          },
        })
        await vi.waitFor(() => expect(gates.length).toBe(2))

        gates[1]!.reject(Object.assign(new Error('not found'), { code: 'ENOENT' }))
        await new Promise(resolve => setTimeout(resolve, 15))
        expect(statCalls).toHaveLength(2)

        gates[0]!.reject(Object.assign(new Error('permission denied'), { code: 'EACCES' }))
        await expect(listing).rejects.toMatchObject({ code: 'EACCES' })
        expect(statCalls).toHaveLength(2)
      }

      // Case D: index 0 slow succeeds, index 1 fast EACCES -> waits for index 0, then rejects with EACCES.
      {
        const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
        const statCalls: string[] = []
        const listing = listWorkspaceDirectory('/workspace', signal, {
          concurrency: 2,
          readDir: async () => entries,
          statEntry: async entryPath => {
            statCalls.push(entryPath)
            const gate = deferred<WorkspaceStatsLike>()
            gates.push(gate)
            return gate.promise
          },
        })
        await vi.waitFor(() => expect(gates.length).toBe(2))

        gates[1]!.reject(Object.assign(new Error('permission denied'), { code: 'EACCES' }))
        await new Promise(resolve => setTimeout(resolve, 15))
        expect(statCalls).toHaveLength(2)

        gates[0]!.resolve(fakeStats('file', 12))
        await expect(listing).rejects.toMatchObject({ code: 'EACCES' })
        expect(statCalls).toHaveLength(2)
      }

      // Case E: index 0 unsettled, index 1 fast EACCES, then abort(customReason) -> abort wins immediately.
      {
        const abortReason = new Error('abort-beats-pending-error')
        const controller = new AbortController()
        const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
        const listing = listWorkspaceDirectory('/workspace', controller.signal, {
          concurrency: 2,
          readDir: async () => entries,
          statEntry: async () => {
            const gate = deferred<WorkspaceStatsLike>()
            gates.push(gate)
            return gate.promise
          },
        })
        await vi.waitFor(() => expect(gates.length).toBe(2))

        gates[1]!.reject(Object.assign(new Error('permission denied'), { code: 'EACCES' }))
        await new Promise(resolve => setTimeout(resolve, 15))
        controller.abort(abortReason)
        await expect(listing).rejects.toBe(abortReason)

        gates[0]!.reject(Object.assign(new Error('late enoent'), { code: 'ENOENT' }))
        await new Promise(resolve => setTimeout(resolve, 15))
      }

      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
    }
  })

  it('enforces 500/505 raw-entry truncation even when filtered symlinks occupy the first 500 entries', async () => {
    const statCalls505: string[] = []
    const entries505: WorkspaceDirentLike[] = [
      ...Array.from({ length: MAX_LIST_ENTRIES }, (_, i) => fakeDirent(`link-${i}`, 'symlink')),
      ...Array.from({ length: 5 }, (_, i) => fakeDirent(`tail-${i}.txt`, 'file')),
    ]
    const over = await listWorkspaceDirectory('/workspace', signal, {
      readDir: async () => entries505,
      statEntry: async entryPath => {
        const name = entryPath.slice('/workspace'.length + 1)
        statCalls505.push(name)
        return name.startsWith('link-') ? fakeStats('symlink', 0) : fakeStats('file', 10)
      },
    })
    expect(over.truncated).toBe(true)
    expect(over.entries).toEqual([])
    expect(statCalls505).toHaveLength(MAX_LIST_ENTRIES)
    expect(statCalls505.some(name => name.startsWith('tail-'))).toBe(false)

    const entries500: WorkspaceDirentLike[] = Array.from({ length: MAX_LIST_ENTRIES }, (_, i) => fakeDirent(`link-${i}`, 'symlink'))
    const exact = await listWorkspaceDirectory('/workspace', signal, {
      readDir: async () => entries500,
      statEntry: async () => fakeStats('symlink', 0),
    })
    expect(exact.truncated).toBe(false)
    expect(exact.entries).toEqual([])
  })

  it('lists mixed files, subdirectories, and omits directory links on a real filesystem for both CodeX and ACP scopes', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-list-'))
    const outside = await mkdtemp(join(tmpdir(), 'dsh-codex-list-outside-'))
    const codexBridge = new CodexWorkspaceBridge(async () => root, () => true)
    const acpBridge = createAcpWorkspaceBridge(async () => root)
    try {
      await mkdir(join(root, 'subdir'))
      await writeFile(join(root, 'alpha.txt'), 'abcde')
      await writeFile(join(root, 'empty.txt'), '')
      await symlink(outside, join(root, 'linked-dir'), process.platform === 'win32' ? 'junction' : 'dir')

      for (const { bridge, scopeId } of [
        { bridge: codexBridge, scopeId: 'codex:one' },
        { bridge: acpBridge, scopeId: 'acp:codex:one' },
      ]) {
        const listed = await bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scopeId, path: '.' } }, signal)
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
      }
    } finally {
      await codexBridge.closeAll()
      await acpBridge.closeAll()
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

  it('maps deterministic error priority and injected ENOENT/EACCES and propagates custom abort reasons across safePath, readDir, and lstat phases for both CodeX and ACP scopes', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-bridge-rpc-'))
    const regularFile = join(root, 'hello.txt')
    await writeFile(regularFile, 'hello')

    const scopes: Array<{
      name: string
      scopeId: string
      unavailableCode: string
      create: (ops?: ListWorkspaceDirectoryOptions) => WorkspaceBridge
    }> = [
      {
        name: 'CODEX',
        scopeId: 'codex:one',
        unavailableCode: 'CODEX_WORKSPACE_UNAVAILABLE',
        create: ops => new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, ops),
      },
      {
        name: 'ACP',
        scopeId: 'acp:codex:one',
        unavailableCode: 'ACP_WORKSPACE_UNAVAILABLE',
        create: ops => createAcpWorkspaceBridge(async () => root, ops),
      },
    ]

    try {
      for (const scope of scopes) {
        // 1. Opposite completion orders map to deterministic RPC reason ('not-found' vs 'io').
        for (const scenario of [
          { firstCode: 'ENOENT', secondCode: 'EACCES', expectedReason: 'not-found' },
          { firstCode: 'EACCES', secondCode: 'ENOENT', expectedReason: 'io' },
        ] as const) {
          const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
          const bridge = scope.create({
            concurrency: 2,
            readDir: async () => [fakeDirent('a.txt', 'file'), fakeDirent('b.txt', 'file')],
            statEntry: async () => {
              const gate = deferred<WorkspaceStatsLike>()
              gates.push(gate)
              return gate.promise
            },
          })
          try {
            const pending = bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scope.scopeId, path: '.' } }, signal)
            await vi.waitFor(() => expect(gates.length).toBe(2))
            // Second entry fails first; first entry fails later and must still win.
            gates[1]!.reject(Object.assign(new Error(scenario.secondCode), { code: scenario.secondCode }))
            await new Promise(resolve => setTimeout(resolve, 10))
            gates[0]!.reject(Object.assign(new Error(scenario.firstCode), { code: scenario.firstCode }))
            await expect(pending).rejects.toMatchObject({
              code: scope.unavailableCode,
              details: { reason: scenario.expectedReason },
            })
          } finally {
            await bridge.closeAll()
          }
        }

        // 2. Platform-independent injected EACCES & ENOENT (does not rely on chmod / non-root).
        for (const { code, expectedReason } of [
          { code: 'ENOENT', expectedReason: 'not-found' },
          { code: 'EACCES', expectedReason: 'io' },
        ] as const) {
          const bridge = scope.create({
            readDir: async () => { throw Object.assign(new Error(`injected ${code}`), { code }) },
          })
          try {
            await expect(
              bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scope.scopeId, path: '.' } }, signal),
            ).rejects.toMatchObject({
              code: scope.unavailableCode,
              details: { reason: expectedReason },
            })
          } finally {
            await bridge.closeAll()
          }
        }

        // 3. Real readDir-phase abort with custom reason propagates verbatim (not WORKSPACE_UNAVAILABLE),
        // waiting deterministically for readDir invocation before aborting and verifying both late reject and late resolve.
        for (const lateOutcome of ['reject', 'resolve'] as const) {
          const unhandled: unknown[] = []
          const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
          process.on('unhandledRejection', onUnhandled)

          const readDirStarted = deferred<void>()
          const readDirGate = deferred<WorkspaceDirentLike[]>()
          const customReason = new Error(`${scope.name}-readdir-abort-${lateOutcome}`)
          const controller = new AbortController()
          const addListenerSpy = vi.spyOn(controller.signal, 'addEventListener')
          const removeListenerSpy = vi.spyOn(controller.signal, 'removeEventListener')
          const readDirSpy = vi.fn(() => {
            readDirStarted.resolve()
            return readDirGate.promise
          })
          const statEntrySpy = vi.fn(async () => fakeStats('file', 1))
          const limiter = new WorkspaceMetadataIoLimiter(2, 1)
          const bridge = scope.create({
            limiter,
            readDir: readDirSpy,
            statEntry: statEntrySpy,
          })
          let gateSettled = false
          try {
            const pending = bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scope.scopeId, path: '.' } }, controller.signal)
            await readDirStarted.promise
            expect(readDirSpy).toHaveBeenCalledTimes(1)
            expect(limiter.activeCount).toBe(1)

            controller.abort(customReason)
            await expect(pending).rejects.toBe(customReason)
            // Permit stays held until the in-flight readDir actually settles.
            expect(limiter.activeCount).toBe(1)

            gateSettled = true
            if (lateOutcome === 'reject') {
              readDirGate.reject(Object.assign(new Error('late readdir error'), { code: 'EIO' }))
            } else {
              readDirGate.resolve([fakeDirent('late.txt', 'file')])
            }
            await vi.waitFor(() => expect(limiter.activeCount).toBe(0))
            await new Promise(resolve => setImmediate(resolve))
            expect(statEntrySpy).not.toHaveBeenCalled()
            expect(unhandled).toEqual([])
            const addedAbortListeners = addListenerSpy.mock.calls.filter(([event]) => event === 'abort').length
            const removedAbortListeners = removeListenerSpy.mock.calls.filter(([event]) => event === 'abort').length
            expect(addedAbortListeners).toBeGreaterThan(0)
            expect(removedAbortListeners).toBe(addedAbortListeners)
          } finally {
            addListenerSpy.mockRestore()
            removeListenerSpy.mockRestore()
            if (!gateSettled) {
              readDirGate.resolve([])
              await vi.waitFor(() => expect(limiter.activeCount).toBe(0))
            }
            process.off('unhandledRejection', onUnhandled)
            await bridge.closeAll()
          }
        }

        // 4. Real concurrent lstat-phase abort with custom reason propagates verbatim (not WORKSPACE_UNAVAILABLE).
        {
          const gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
          const customReason = new Error(`${scope.name}-lstat-abort`)
          const controller = new AbortController()
          const bridge = scope.create({
            concurrency: 2,
            readDir: async () => [fakeDirent('a.txt', 'file'), fakeDirent('b.txt', 'file'), fakeDirent('c.txt', 'file')],
            statEntry: async () => {
              const gate = deferred<WorkspaceStatsLike>()
              gates.push(gate)
              return gate.promise
            },
          })
          try {
            const pending = bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scope.scopeId, path: '.' } }, controller.signal)
            await vi.waitFor(() => expect(gates.length).toBe(2))
            controller.abort(customReason)
            await expect(pending).rejects.toBe(customReason)
            gates[0]!.reject(Object.assign(new Error('late lstat error'), { code: 'EIO' }))
            gates[1]!.resolve(fakeStats('file', 1))
            await new Promise(resolve => setTimeout(resolve, 10))
            expect(gates).toHaveLength(2)
          } finally {
            await bridge.closeAll()
          }
        }
        // 5. Cross-platform unconditional real-FS ENOTDIR -> { reason: 'io' } mapping (no POSIX chmod / non-root skip).
        {
          const realBridge = scope.create()
          const fileStats = await lstat(regularFile)
          const canonicalFile = await realpath(regularFile)
          const rootStats = await lstat(root)
          const safePathSpy = vi.spyOn(
            realBridge as unknown as {
              safePathWithIdentity: (...args: unknown[]) => Promise<{
                canonical: string
                rootDev: number
                rootIno: number
                targetDev: number
                targetIno: number
              }>
            },
            'safePathWithIdentity',
          ).mockResolvedValue({
            canonical: canonicalFile,
            rootDev: rootStats.dev,
            rootIno: rootStats.ino,
            targetDev: fileStats.dev,
            targetIno: fileStats.ino,
          })
          const verifySpy = vi.spyOn(
            realBridge as unknown as { verifyPathContainmentAndIdentity: () => Promise<void> },
            'verifyPathContainmentAndIdentity',
          ).mockResolvedValue()
          try {
            await expect(
              realBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scope.scopeId, path: 'hello.txt' } }, signal),
            ).rejects.toMatchObject({
              code: scope.unavailableCode,
              details: { reason: 'io' },
            })
          } finally {
            safePathSpy.mockRestore()
            verifySpy.mockRestore()
            await realBridge.closeAll()
          }
        }

        // 6. safePath hanging on slow lstat: abort immediately rejects with original signal.reason,
        // late ENOENT/EIO rejection causes no unhandledRejection, and abort listeners are cleaned up.
        for (const lateCode of ['ENOENT', 'EIO'] as const) {
          const unhandled: unknown[] = []
          const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
          process.on('unhandledRejection', onUnhandled)

          const bridge = scope.create()
          const lstatStarted = deferred<void>()
          const lstatGate = deferred<Awaited<ReturnType<typeof lstat>>>()
          const customReason = new Error(`${scope.name}-safepath-hang-abort-${lateCode}`)
          const controller = new AbortController()
          const addListenerSpy = vi.spyOn(controller.signal, 'addEventListener')
          const removeListenerSpy = vi.spyOn(controller.signal, 'removeEventListener')
          const originalSafePath = (
            bridge as unknown as {
              safePathWithIdentity: (
                r: string,
                p: string,
                d: boolean,
                s?: AbortSignal,
                fsOps?: { lstat?: typeof lstat; realpath?: typeof realpath },
                raceAbort?: boolean,
              ) => Promise<unknown>
            }
          ).safePathWithIdentity.bind(bridge)
          const safePathSpy = vi.spyOn(
            bridge as unknown as {
              safePathWithIdentity: (
                r: string,
                p: string,
                d: boolean,
                s?: AbortSignal,
                fsOps?: { lstat?: typeof lstat; realpath?: typeof realpath },
                raceAbort?: boolean,
              ) => Promise<unknown>
            },
            'safePathWithIdentity',
          ).mockImplementation((r, p, d, s, _ops, raceAbort) => originalSafePath(r, p, d, s, {
            lstat: (() => {
              lstatStarted.resolve()
              return lstatGate.promise
            }) as unknown as typeof lstat,
          }, raceAbort))

          try {
            const pending = bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scope.scopeId, path: '.' } }, controller.signal)
            await lstatStarted.promise

            controller.abort(customReason)
            await expect(pending).rejects.toBe(customReason)

            lstatGate.reject(Object.assign(new Error(`late safePath ${lateCode}`), { code: lateCode }))
            await new Promise(resolve => setImmediate(resolve))
            expect(unhandled).toEqual([])
            const addedAbortListeners = addListenerSpy.mock.calls.filter(([event]) => event === 'abort').length
            const removedAbortListeners = removeListenerSpy.mock.calls.filter(([event]) => event === 'abort').length
            expect(addedAbortListeners).toBeGreaterThan(0)
            expect(removedAbortListeners).toBe(addedAbortListeners)
          } finally {
            addListenerSpy.mockRestore()
            removeListenerSpy.mockRestore()
            safePathSpy.mockRestore()
            process.off('unhandledRejection', onUnhandled)
            await bridge.closeAll()
          }
        }

        // 7. safePath abort immediately before lstat fails with ENOENT/EIO: must throw original signal.reason
        // instead of misreporting WORKSPACE_PATH_DENIED.
        for (const errCode of ['ENOENT', 'EIO'] as const) {
          const bridge = scope.create()
          const customReason = new Error(`${scope.name}-safepath-abort-before-${errCode}`)
          const controller = new AbortController()
          const originalSafePath = (
            bridge as unknown as {
              safePathWithIdentity: (
                r: string,
                p: string,
                d: boolean,
                s?: AbortSignal,
                fsOps?: { lstat?: typeof lstat; realpath?: typeof realpath },
              ) => Promise<unknown>
            }
          ).safePathWithIdentity.bind(bridge)
          const safePathSpy = vi.spyOn(
            bridge as unknown as {
              safePathWithIdentity: (
                r: string,
                p: string,
                d: boolean,
                s?: AbortSignal,
              ) => Promise<unknown>
            },
            'safePathWithIdentity',
          ).mockImplementation((r, p, d, s) => originalSafePath(r, p, d, s, {
            lstat: (async () => {
              controller.abort(customReason)
              throw Object.assign(new Error(`safePath ${errCode}`), { code: errCode })
            }) as unknown as typeof lstat,
          }))

          try {
            await expect(
              bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scope.scopeId, path: '.' } }, controller.signal),
            ).rejects.toBe(customReason)
          } finally {
            safePathSpy.mockRestore()
            await bridge.closeAll()
          }
        }

        // 8. 500/505 raw-entry truncation boundary with filtered symlinks via WorkspaceBridge.call for both CodeX and ACP scopes.
        for (const count of [MAX_LIST_ENTRIES, MAX_LIST_ENTRIES + 5] as const) {
          const bridge = scope.create({
            readDir: async () => [
              ...Array.from({ length: MAX_LIST_ENTRIES }, (_, i) => fakeDirent(`link-${i}`, 'symlink')),
              ...Array.from({ length: count - MAX_LIST_ENTRIES }, (_, i) => fakeDirent(`tail-${i}.txt`, 'file')),
            ],
            statEntry: async entryPath => (
              entryPath.includes('link-') ? fakeStats('symlink', 0) : fakeStats('file', 10)
            ),
          })
          try {
            const listed = await bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: scope.scopeId, path: '.' } }, signal)
            expect(listed?.ok).toBe(true)
            const value = listed?.ok ? listed.value as { entries: WorkspaceDirectoryEntry[]; truncated: boolean } : undefined
            expect(value?.entries).toEqual([])
            expect(value?.truncated).toBe(count > MAX_LIST_ENTRIES)
          } finally {
            await bridge.closeAll()
          }
        }
      }
    } finally {
      vi.restoreAllMocks()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('enforces Host-shared bounded metadata I/O admission across concurrent lists, aborts, early errors, retries, and scopes without single-request starvation', async () => {
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)

    const root = await mkdtemp(join(tmpdir(), 'dsh-shared-admission-'))
    const limiter = new WorkspaceMetadataIoLimiter(4) // capacity = 4, default maxPerRequest = 2
    expect(limiter.capacity).toBe(4)
    expect(limiter.maxPerRequest).toBe(2)

    let inFlight = 0
    let peakInFlight = 0
    const allGates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
    const createTrackedStat = (gatesOut: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>>) =>
      async (): Promise<WorkspaceStatsLike> => {
        inFlight += 1
        if (inFlight > peakInFlight) peakInFlight = inFlight
        const gate = deferred<WorkspaceStatsLike>()
        gatesOut.push(gate)
        allGates.push(gate)
        try {
          return await gate.promise
        } finally {
          inFlight -= 1
        }
      }

    try {
      // 1. Single slow request cannot monopolize all Host permits (holds at most maxPerRequest = 2 of 4),
      // so a concurrent normal request in another scope completes immediately.
      const slowGates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
      const slowController = new AbortController()
      const slowCodexBridge = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
        limiter,
        concurrency: LIST_LSTAT_CONCURRENCY, // must still be capped to limiter.maxPerRequest (2)
        readDir: async () => Array.from({ length: 6 }, (_, i) => fakeDirent(`slow-${i}.txt`, 'file')),
        statEntry: createTrackedStat(slowGates),
      })
      const fastAcpBridge = createAcpWorkspaceBridge(async () => root, {
        limiter,
        readDir: async () => [fakeDirent('fast-a.txt', 'file'), fakeDirent('fast-b.txt', 'file')],
        statEntry: async () => fakeStats('file', 12),
      })

      try {
        const slowCall = slowCodexBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, slowController.signal)
        await vi.waitFor(() => expect(slowGates.length).toBe(2))
        expect(limiter.activeCount).toBe(2)
        expect(inFlight).toBe(2)

        // Normal ACP request succeeds while slow CodeX request is completely hung on its 2 permits.
        const fastResult = await fastAcpBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'acp:codex:one', path: '.' } }, signal)
        expect(fastResult).toEqual({
          ok: true,
          value: {
            path: '.',
            truncated: false,
            entries: [
              { name: 'fast-a.txt', type: 'file', size: 12 },
              { name: 'fast-b.txt', type: 'file', size: 12 },
            ],
          },
        })
        expect(limiter.activeCount).toBe(2)

        // 2. Second slow request fills the remaining 2 permits (total = 4 === capacity).
        // A third queued request that aborts while waiting rejects immediately with its custom reason and submits 0 I/O.
        const slow2Gates: Array<ReturnType<typeof deferred<WorkspaceStatsLike>>> = []
        const slow2AcpBridge = createAcpWorkspaceBridge(async () => root, {
          limiter,
          concurrency: 4,
          readDir: async () => Array.from({ length: 4 }, (_, i) => fakeDirent(`s2-${i}.txt`, 'file')),
          statEntry: createTrackedStat(slow2Gates),
        })
        const queuedReadDirSpy = vi.fn(async () => [fakeDirent('never.txt', 'file')])
        const queuedStatSpy = vi.fn(async () => fakeStats('file', 1))
        const queuedBridge = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
          limiter,
          readDir: queuedReadDirSpy,
          statEntry: queuedStatSpy,
        })

        try {
          const slow2Call = slow2AcpBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'acp:codex:two', path: '.' } }, signal)
          await vi.waitFor(() => expect(slow2Gates.length).toBe(2))
          expect(limiter.activeCount).toBe(4)
          expect(inFlight).toBe(4)

          const queuedController = new AbortController()
          const queuedReason = new Error('queued-waiter-aborted')
          const queuedCall = queuedBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:three', path: '.' } }, queuedController.signal)
          await vi.waitFor(() => expect(limiter.queuedCount).toBe(1))
          queuedController.abort(queuedReason)
          await expect(queuedCall).rejects.toBe(queuedReason)
          expect(limiter.queuedCount).toBe(0)
          expect(queuedReadDirSpy).not.toHaveBeenCalled()
          expect(queuedStatSpy).not.toHaveBeenCalled()

          // 3. Abort/timeout of slowCall returns immediately, yet its 2 already-dispatched lstats
          // retain their permits until true settle; a retry submitted now cannot exceed capacity (4).
          const slowTimeoutReason = new Error('slow-smb-timeout')
          slowController.abort(slowTimeoutReason)
          await expect(slowCall).rejects.toBe(slowTimeoutReason)
          expect(limiter.activeCount).toBe(4)
          expect(inFlight).toBe(4)

          const retryReadDirSpy = vi.fn(async () => [fakeDirent('retry.txt', 'file')])
          const retryBridge = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
            limiter,
            readDir: retryReadDirSpy,
            statEntry: async () => fakeStats('file', 7),
          })
          const retryCall = retryBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:retry', path: '.' } }, signal)
          await vi.waitFor(() => expect(limiter.queuedCount).toBe(1))
          // Retry cannot dispatch while all 4 permits are still occupied by in-flight operations.
          expect(retryReadDirSpy).not.toHaveBeenCalled()
          expect(peakInFlight).toBeLessThanOrEqual(limiter.capacity)

          // 4. Early error on slow2Call (index 0 fails with ENOENT while index 1 is still in-flight):
          // slow2Call rejects immediately with not-found, yet index 1 retains its permit until it truly settles.
          slow2Gates[0]!.reject(Object.assign(new Error('missing'), { code: 'ENOENT' }))
          await expect(slow2Call).rejects.toMatchObject({
            code: 'ACP_WORKSPACE_UNAVAILABLE',
            details: { reason: 'not-found' },
          })
          // Index 0 settled -> freed 1 permit -> retryCall immediately picks it up and completes!
          const retryResult = await retryCall
          expect(retryResult).toEqual({
            ok: true,
            value: {
              path: '.',
              truncated: false,
              entries: [{ name: 'retry.txt', type: 'file', size: 7 }],
            },
          })
          // Remaining 3 orphaned operations (slowGates[0], slowGates[1], slow2Gates[1]) still hold 3 permits.
          expect(limiter.activeCount).toBe(3)
          expect(inFlight).toBe(3)

          // 5. Late settlements return all remaining permits cleanly with zero unhandledRejection.
          slowGates[0]!.reject(Object.assign(new Error('late smb error'), { code: 'EIO' }))
          slowGates[1]!.resolve(fakeStats('file', 99))
          slow2Gates[1]!.reject(Object.assign(new Error('late nfs error'), { code: 'EIO' }))
          await vi.waitFor(() => expect(limiter.activeCount).toBe(0))
          expect(inFlight).toBe(0)
          expect(limiter.queuedCount).toBe(0)
          expect(peakInFlight).toBeLessThanOrEqual(limiter.capacity)
          expect(unhandled).toEqual([])
          await retryBridge.closeAll()
        } finally {
          await slow2AcpBridge.closeAll()
          await queuedBridge.closeAll()
        }
      } finally {
        await slowCodexBridge.closeAll()
        await fastAcpBridge.closeAll()
      }
    } finally {
      for (const gate of allGates) gate.resolve(fakeStats('file', 0))
      process.off('unhandledRejection', onUnhandled)
      await rm(root, { recursive: true, force: true })
    }
  })

  it('wires real AcpRemoteGateway (multi-connection AcpWorkspaceTools) and CodexWorkspaceBridge through DEFAULT_HOST_METADATA_IO_LIMITER', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-real-host-admission-'))
    const cwd = await realpath(root)
    await writeFile(join(cwd, 'shared.txt'), 'ok')

    const noopLogger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as SafeLogger
    let nextNativeId = 0
    const acpClient = {
      start: async () => {},
      isReady: () => true,
      call: async () => ({ sessionId: `native-${++nextNativeId}` }),
      respond: async () => {},
      respondError: async () => {},
      onInbound: () => () => {},
      onUnavailable: () => () => {},
      close: async () => {},
    }
    const gateway = new AcpRemoteGateway(
      { enabled: true, backends: [{ id: 'cursor', enabled: true, command: 'cursor', args: [] }] },
      noopLogger,
      () => acpClient,
      undefined,
      () => true,
    )
    const codexBridge = new CodexWorkspaceBridge(async () => cwd, () => true)
    const heldPermits: Array<{ release(): void }> = []

    try {
      await gateway.start()
      const peer1 = gateway.createPeer({ connectionId: 'conn-1', peerDeviceId: 'dev-1' }, async () => {})!
      const peer2 = gateway.createPeer({ connectionId: 'conn-2', peerDeviceId: 'dev-2' }, async () => {})!
      await peer1.call({ method: 'session/new', params: { backend: 'cursor', cwd } })
      await peer2.call({ method: 'session/new', params: { backend: 'cursor', cwd } })

      // Saturate the real Host-shared DEFAULT_HOST_METADATA_IO_LIMITER.
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.capacity).toBe(HOST_METADATA_IO_CONCURRENCY)
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.maxPerRequest).toBe(LIST_LSTAT_CONCURRENCY)
      for (let i = 0; i < DEFAULT_HOST_METADATA_IO_LIMITER.capacity; i++) {
        heldPermits.push(await DEFAULT_HOST_METADATA_IO_LIMITER.acquire())
      }
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.activeCount).toBe(HOST_METADATA_IO_CONCURRENCY)

      // Dispatch workspaceFiles/list across 2 real ACP peer connections + 1 real CodeX bridge simultaneously.
      const acpList1 = peer1.call({
        method: 'dsh/toolCall',
        params: { backend: 'cursor', sessionId: 'native-1', endpoint: 'workspaceFiles/list', args: { workspaceFileScopeId: 'cursor:native-1', path: '.' } },
      })
      const acpList2 = peer2.call({
        method: 'dsh/toolCall',
        params: { backend: 'cursor', sessionId: 'native-2', endpoint: 'workspaceFiles/list', args: { workspaceFileScopeId: 'cursor:native-2', path: '.' } },
      })
      const codexList = codexBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, signal)

      // All 3 real connections must queue behind the same DEFAULT_HOST_METADATA_IO_LIMITER.
      await vi.waitFor(() => expect(DEFAULT_HOST_METADATA_IO_LIMITER.queuedCount).toBe(3))

      // Release all held permits -> all 3 real connections complete and return activeCount to 0.
      while (heldPermits.length > 0) heldPermits.pop()!.release()

      const [res1, res2, res3] = await Promise.all([acpList1, acpList2, codexList])
      expect(res1).toMatchObject({ path: '.', entries: [{ name: 'shared.txt', type: 'file', size: 2 }], truncated: false })
      expect(res2).toMatchObject({ path: '.', entries: [{ name: 'shared.txt', type: 'file', size: 2 }], truncated: false })
      expect(res3).toEqual({
        ok: true,
        value: { path: '.', entries: [{ name: 'shared.txt', type: 'file', size: 2 }], truncated: false },
      })
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.activeCount).toBe(0)
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.queuedCount).toBe(0)
    } finally {
      while (heldPermits.length > 0) heldPermits.pop()!.release()
      await codexBridge.closeAll()
      await gateway.close()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('re-verifies containment and identity after queuing and during child stat on a real filesystem (target/ancestor replaced with external symlink/junction)', async () => {
    const base = await mkdtemp(join(tmpdir(), 'dsh-queued-reverify-'))
    const root = await realpath(base)
    const outsideBase = await mkdtemp(join(tmpdir(), 'dsh-queued-outside-'))
    const outside = await realpath(outsideBase)
    const linkType = process.platform === 'win32' ? 'junction' : undefined

    try {
      // Case 1: Target directory replaced with external symlink/junction while queued before readdir (CodeX scope).
      const subDir = join(root, 'sub')
      await mkdir(subDir)
      await writeFile(join(subDir, 'inside.txt'), 'in')
      await writeFile(join(outside, 'secret.txt'), 'top-secret-outside-data')

      const limiter1 = new WorkspaceMetadataIoLimiter(2, 1)
      const p1 = await limiter1.acquire()
      const p2 = await limiter1.acquire()
      const readDirSpy1 = vi.fn((dir: string, options: { withFileTypes: true }) => readdir(dir, options))
      const codexBridge = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
        limiter: limiter1,
        readDir: readDirSpy1,
      })

      try {
        const listCall = codexBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: 'sub' } }, signal)
        await vi.waitFor(() => expect(limiter1.queuedCount).toBe(1))

        await rename(subDir, join(root, 'sub-moved'))
        await symlink(outside, subDir, linkType)
        p1.release()
        p2.release()

        await expect(listCall).rejects.toMatchObject({
          code: 'CODEX_WORKSPACE_PATH_DENIED',
          details: { reason: 'symlink' },
        })
        expect(readDirSpy1).not.toHaveBeenCalled()
        expect(limiter1.activeCount).toBe(0)
        expect(limiter1.queuedCount).toBe(0)
      } finally {
        p1.release()
        p2.release()
        await codexBridge.closeAll()
      }

      // Case 2: Ancestor directory replaced with external symlink/junction while queued before readdir (ACP scope).
      const ancestorDir = join(root, 'a')
      const nestedDir = join(ancestorDir, 'b')
      await mkdir(nestedDir, { recursive: true })
      await writeFile(join(nestedDir, 'inside.txt'), 'in')
      await mkdir(join(outside, 'b'), { recursive: true })
      await writeFile(join(outside, 'b', 'secret-nested.txt'), 'nested-secret')

      const limiter2 = new WorkspaceMetadataIoLimiter(2, 1)
      const q1 = await limiter2.acquire()
      const q2 = await limiter2.acquire()
      const readDirSpy2 = vi.fn((dir: string, options: { withFileTypes: true }) => readdir(dir, options))
      const acpBridge = createAcpWorkspaceBridge(async () => root, {
        limiter: limiter2,
        readDir: readDirSpy2,
      })

      try {
        const listCall = acpBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'acp:one', path: 'a/b' } }, signal)
        await vi.waitFor(() => expect(limiter2.queuedCount).toBe(1))

        await rename(ancestorDir, join(root, 'a-moved'))
        await symlink(outside, ancestorDir, linkType)
        q1.release()
        q2.release()

        await expect(listCall).rejects.toMatchObject({
          code: 'ACP_WORKSPACE_PATH_DENIED',
          details: { reason: 'symlink' },
        })
        expect(readDirSpy2).not.toHaveBeenCalled()
        expect(limiter2.activeCount).toBe(0)
        expect(limiter2.queuedCount).toBe(0)
      } finally {
        q1.release()
        q2.release()
        await acpBridge.closeAll()
      }

      // Case 3: Parent directory replaced while a child lstat worker is queued -> queued wakeup re-verifies before lstat and never stats outside child.
      const childRaceDir = join(root, 'child-race')
      await mkdir(childRaceDir)
      await writeFile(join(childRaceDir, 'alpha.txt'), 'a')
      await writeFile(join(childRaceDir, 'beta.txt'), 'b')
      await writeFile(join(outside, 'alpha.txt'), 'outside-alpha-12345')
      await writeFile(join(outside, 'beta.txt'), 'outside-beta-67890')

      const limiter3 = new WorkspaceMetadataIoLimiter(1, 1)
      const firstStatStarted = deferred<void>()
      const firstStatGate = deferred<void>()
      const stattedPaths: string[] = []
      const childRaceBridge = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
        limiter: limiter3,
        statEntry: async entryPath => {
          stattedPaths.push(entryPath)
          if (stattedPaths.length === 1) {
            firstStatStarted.resolve()
            await firstStatGate.promise
          }
          return lstat(entryPath)
        },
      })
      let blockerPermit: { release(): void } | undefined
      try {
        const listCall = childRaceBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: 'child-race' } }, signal)
        await firstStatStarted.promise
        // Queue our blocker behind the first child lstat so it grabs the sole permit next, forcing the 2nd child lstat to queue.
        const blockerAcquire = limiter3.acquire()
        firstStatGate.resolve()
        blockerPermit = await blockerAcquire
        await vi.waitFor(() => expect(limiter3.queuedCount).toBe(1))

        await rename(childRaceDir, join(root, 'child-race-moved'))
        await symlink(outside, childRaceDir, linkType)
        blockerPermit.release()
        blockerPermit = undefined

        await expect(listCall).rejects.toMatchObject({
          code: 'CODEX_WORKSPACE_PATH_DENIED',
          details: { reason: 'symlink' },
        })
        expect(stattedPaths).toHaveLength(1)
        expect(limiter3.activeCount).toBe(0)
        expect(limiter3.queuedCount).toBe(0)
      } finally {
        firstStatGate.resolve()
        blockerPermit?.release()
        await childRaceBridge.closeAll()
      }

      // Case 4: Parent directory replaced during non-queued child lstat -> final budgeted pre-return fail-closed check rejects and returns no metadata.
      const preReturnDir = join(root, 'pre-return')
      await mkdir(preReturnDir)
      await writeFile(join(preReturnDir, 'only.txt'), 'inside')
      const limiter4 = new WorkspaceMetadataIoLimiter(4, 2)
      const preReturnBridge = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
        limiter: limiter4,
        statEntry: async entryPath => {
          const info = await lstat(entryPath)
          await rename(preReturnDir, join(root, 'pre-return-moved'))
          await symlink(outside, preReturnDir, linkType)
          return info
        },
      })
      try {
        await expect(
          preReturnBridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: 'pre-return' } }, signal),
        ).rejects.toMatchObject({
          code: 'CODEX_WORKSPACE_PATH_DENIED',
          details: { reason: 'symlink' },
        })
        expect(limiter4.activeCount).toBe(0)
        expect(limiter4.queuedCount).toBe(0)
      } finally {
        await preReturnBridge.closeAll()
      }
    } finally {
      await rm(base, { recursive: true, force: true })
      await rm(outsideBase, { recursive: true, force: true })
    }
  })

  it.runIf(process.platform === 'win32')('rejects queued workspaceFiles/list when target or ancestor is replaced with a Windows NTFS junction', async () => {
    const base = await mkdtemp(join(tmpdir(), 'dsh-win-junction-queue-'))
    const root = await realpath(base)
    const outsideBase = await mkdtemp(join(tmpdir(), 'dsh-win-junction-outside-'))
    const outside = await realpath(outsideBase)

    try {
      const targetDir = join(root, 'jtarget')
      await mkdir(targetDir)
      await writeFile(join(targetDir, 'inside.txt'), 'ok')
      await writeFile(join(outside, 'outside-secret.txt'), 'secret')

      const limiter = new WorkspaceMetadataIoLimiter(1, 1)
      const held = await limiter.acquire()
      const readDirSpy = vi.fn((dir: string, options: { withFileTypes: true }) => readdir(dir, options))
      const bridge = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
        limiter,
        readDir: readDirSpy,
      })

      try {
        const listCall = bridge.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:win', path: 'jtarget' } }, signal)
        await vi.waitFor(() => expect(limiter.queuedCount).toBe(1))
        await rename(targetDir, join(root, 'jtarget-moved'))
        await symlink(outside, targetDir, 'junction')
        held.release()

        await expect(listCall).rejects.toMatchObject({
          code: 'CODEX_WORKSPACE_PATH_DENIED',
          details: { reason: 'symlink' },
        })
        expect(readDirSpy).not.toHaveBeenCalled()
        expect(limiter.activeCount).toBe(0)
        expect(limiter.queuedCount).toBe(0)
      } finally {
        held.release()
        await bridge.closeAll()
      }
    } finally {
      await rm(base, { recursive: true, force: true })
      await rm(outsideBase, { recursive: true, force: true })
    }
  })

  it('cancels queued workspaceFiles/list on real AcpRemoteGateway dropPeer without affecting live peer connections', async () => {
    const root1 = await mkdtemp(join(tmpdir(), 'dsh-acp-drop-1-'))
    const root2 = await mkdtemp(join(tmpdir(), 'dsh-acp-drop-2-'))
    const cwd1 = await realpath(root1)
    const cwd2 = await realpath(root2)
    await writeFile(join(cwd1, 'dropped.txt'), 'peer1')
    await writeFile(join(cwd2, 'alive.txt'), 'peer2-ok')

    const noopLogger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() } as unknown as SafeLogger
    let nextNativeId = 0
    const acpClient = {
      start: async () => {},
      isReady: () => true,
      call: async () => ({ sessionId: `native-${++nextNativeId}` }),
      respond: async () => {},
      respondError: async () => {},
      onInbound: () => () => {},
      onUnavailable: () => () => {},
      close: async () => {},
    }
    const gateway = new AcpRemoteGateway(
      { enabled: true, backends: [{ id: 'cursor', enabled: true, command: 'cursor', args: [] }] },
      noopLogger,
      () => acpClient,
      undefined,
      () => true,
    )
    const heldPermits: Array<{ release(): void }> = []

    try {
      await gateway.start()
      const peer1 = gateway.createPeer({ connectionId: 'conn-drop', peerDeviceId: 'dev-1' }, async () => {})!
      const peer2 = gateway.createPeer({ connectionId: 'conn-live', peerDeviceId: 'dev-2' }, async () => {})!
      await peer1.call({ method: 'session/new', params: { backend: 'cursor', cwd: cwd1 } })
      await peer2.call({ method: 'session/new', params: { backend: 'cursor', cwd: cwd2 } })

      // Saturate the real Host-shared DEFAULT_HOST_METADATA_IO_LIMITER.
      for (let i = 0; i < DEFAULT_HOST_METADATA_IO_LIMITER.capacity; i++) {
        heldPermits.push(await DEFAULT_HOST_METADATA_IO_LIMITER.acquire())
      }
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.activeCount).toBe(HOST_METADATA_IO_CONCURRENCY)

      const droppedCall = peer1.call({
        method: 'dsh/toolCall',
        params: { backend: 'cursor', sessionId: 'native-1', endpoint: 'workspaceFiles/list', args: { workspaceFileScopeId: 'cursor:native-1', path: '.' } },
      })
      const liveCall = peer2.call({
        method: 'dsh/toolCall',
        params: { backend: 'cursor', sessionId: 'native-2', endpoint: 'workspaceFiles/list', args: { workspaceFileScopeId: 'cursor:native-2', path: '.' } },
      })

      await vi.waitFor(() => expect(DEFAULT_HOST_METADATA_IO_LIMITER.queuedCount).toBe(2))

      // Drop peer1 while limiter is still completely saturated -> peer1's queued waiter is evicted immediately with 0 new I/O.
      gateway.dropPeer('conn-drop')
      const droppedErr = await droppedCall.catch((error: unknown) => error)
      expect(droppedErr).toMatchObject({
        code: 'ACP_WORKSPACE_UNAVAILABLE',
        details: { reason: 'authority-unavailable' },
      })
      expect(workspaceFileFailureReason(droppedErr)).toBe('authority-unavailable')
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.queuedCount).toBe(1)
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.activeCount).toBe(HOST_METADATA_IO_CONCURRENCY)

      // Release held permits -> live peer2 completes normally and limiter returns to idle.
      while (heldPermits.length > 0) heldPermits.pop()!.release()
      const liveResult = await liveCall
      expect(liveResult).toMatchObject({
        path: '.',
        truncated: false,
        entries: [{ name: 'alive.txt', type: 'file', size: 8 }],
      })
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.activeCount).toBe(0)
      expect(DEFAULT_HOST_METADATA_IO_LIMITER.queuedCount).toBe(0)
    } finally {
      while (heldPermits.length > 0) heldPermits.pop()!.release()
      await gateway.close()
      await rm(root1, { recursive: true, force: true })
      await rm(root2, { recursive: true, force: true })
    }
  })

  it('cancels queued CodeX workspaceFiles/list on real HarnessRemoteBridge.closeAll while retaining in-flight permits until settle and preserving retained terminals', async () => {
    const root = await mkdtemp(join(tmpdir(), 'dsh-codex-close-'))
    const cwd = await realpath(root)
    await writeFile(join(cwd, 'codex.txt'), 'ok')

    const sharedState = state()
    const provider = fakeSpawner()
    const limiter = new WorkspaceMetadataIoLimiter(2, 1)
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)

    const inFlightStarted = deferred<void>()
    const inFlightGate = deferred<WorkspaceDirentLike[]>()
    let peer1ReadDirCount = 0
    const peer1ReadDirSpy = vi.fn(async () => {
      peer1ReadDirCount += 1
      if (peer1ReadDirCount === 1) {
        inFlightStarted.resolve()
        return await inFlightGate.promise
      }
      return [fakeDirent('must-not-run.txt', 'file')]
    })
    const peer1StatSpy = vi.fn(async () => fakeStats('file', 1))

    const codexPeer1 = new CodexWorkspaceBridge(async () => cwd, () => true, sharedState, provider.spawn, {
      limiter,
      readDir: peer1ReadDirSpy,
      statEntry: peer1StatSpy,
    })
    const codexPeer2 = new CodexWorkspaceBridge(async () => cwd, () => true, sharedState, provider.spawn, {
      limiter,
    })
    const harnessPeer1 = new HarnessRemoteBridge(
      { supportsCarrier: true, call: async () => ({ ok: true, value: {} }) } as never,
      async () => undefined,
      undefined,
      undefined,
      undefined,
      codexPeer1,
    )
    const harnessPeer2 = new HarnessRemoteBridge(
      { supportsCarrier: true, call: async () => ({ ok: true, value: {} }) } as never,
      async () => undefined,
      undefined,
      undefined,
      undefined,
      codexPeer2,
    )
    let blockerPermit: { release(): void } | undefined

    try {
      // Create a Host-owned terminal on peer1 to confirm closeAll still retains it.
      await codexPeer1.call('terminal/create', { args: { agentId: 'codex:one', request: { id: 't-keep', cols: 80, rows: 24 } } }, signal)
      expect(provider.latest()).toBeDefined()

      // Hold 1 permit + start 1 in-flight readDir on peer1 -> limiter saturated (2/2).
      blockerPermit = await limiter.acquire()
      const inFlightCall = harnessPeer1.call({
        endpoint: 'workspaceFiles/list',
        payload: { args: { workspaceFileScopeId: 'codex:one', path: '.' } },
      })
      await inFlightStarted.promise
      expect(limiter.activeCount).toBe(2)

      // Queue a second list on peer1 AND a list on live peer2.
      const queuedPeer1Call = harnessPeer1.call({
        endpoint: 'workspaceFiles/list',
        payload: { args: { workspaceFileScopeId: 'codex:one', path: '.' } },
      })
      const queuedPeer2Call = harnessPeer2.call({
        endpoint: 'workspaceFiles/list',
        payload: { args: { workspaceFileScopeId: 'codex:two', path: '.' } },
      })
      await vi.waitFor(() => expect(limiter.queuedCount).toBe(2))

      // Real CodeX disconnect path: HarnessRemoteBridge.closeAll() -> CodexWorkspaceBridge.closeAll().
      await harnessPeer1.closeAll()

      // Both peer1 requests fail immediately, queued peer1 waiter is evicted, in-flight permit stays held until settle, and terminal is retained.
      const inFlightErr = await inFlightCall.catch((error: unknown) => error)
      expect(inFlightErr).toMatchObject({
        code: 'CODEX_WORKSPACE_UNAVAILABLE',
        details: { reason: 'authority-unavailable' },
      })
      expect(workspaceFileFailureReason(inFlightErr)).toBe('authority-unavailable')
      const queuedErr = await queuedPeer1Call.catch((error: unknown) => error)
      expect(queuedErr).toMatchObject({
        code: 'CODEX_WORKSPACE_UNAVAILABLE',
        details: { reason: 'authority-unavailable' },
      })
      expect(workspaceFileFailureReason(queuedErr)).toBe('authority-unavailable')
      expect(limiter.queuedCount).toBe(1)
      expect(limiter.activeCount).toBe(2)
      const retained = await codexPeer2.open('terminal/retain', { args: { sessionId: 'codex:one', id: 't-keep' } }, signal)
      await expect(frame(retained)).resolves.toEqual({ type: 'retained' })

      // Release blocker + settle late in-flight readDir -> peer2 completes normally, peer1 dispatches 0 new I/O, and all permits return cleanly.
      blockerPermit.release()
      blockerPermit = undefined
      const peer2Result = await queuedPeer2Call
      expect(peer2Result).toEqual({
        ok: true,
        value: { path: '.', truncated: false, entries: [{ name: 'codex.txt', type: 'file', size: 2 }] },
      })

      inFlightGate.reject(Object.assign(new Error('late disconnected I/O'), { code: 'EIO' }))
      await vi.waitFor(() => expect(limiter.activeCount).toBe(0))
      expect(limiter.queuedCount).toBe(0)
      expect(peer1ReadDirSpy).toHaveBeenCalledTimes(1)
      expect(peer1StatSpy).not.toHaveBeenCalled()
      expect(unhandled).toEqual([])
    } finally {
      inFlightGate.resolve([])
      blockerPermit?.release()
      await harnessPeer1.closeAll()
      await harnessPeer2.closeAll()
      process.off('unhandledRejection', onUnhandled)
      await rm(root, { recursive: true, force: true })
    }
  })

  it('retains metadata I/O permit until raw verifyPathContainmentAndIdentity FS I/O settles on abort and closeAll', async () => {
    const base = await mkdtemp(join(tmpdir(), 'dsh-verify-permit-abort-'))
    const root = await realpath(base)
    await writeFile(join(root, 'item.txt'), 'ok')
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)

    try {
      for (const trigger of ['abort', 'closeAll'] as const) {
        const limiter = new WorkspaceMetadataIoLimiter(1, 1)
        const verifyStarted = deferred<void>()
        const verifyLstatGate = deferred<Awaited<ReturnType<typeof lstat>>>()
        const readDirSpy = vi.fn((dir: string, options: { withFileTypes: true }) => readdir(dir, options))

        const bridge1 = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
          limiter,
          readDir: readDirSpy,
        })
        const bridge2 = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
          limiter,
        })

        const originalVerify = (
          bridge1 as unknown as {
            verifyPathContainmentAndIdentity: (
              r: string,
              v: unknown,
              d: boolean,
              s?: AbortSignal,
              fsOps?: { lstat?: typeof lstat; realpath?: typeof realpath },
            ) => Promise<void>
          }
        ).verifyPathContainmentAndIdentity.bind(bridge1)
        const verifySpy = vi.spyOn(
          bridge1 as unknown as {
            verifyPathContainmentAndIdentity: (
              r: string,
              v: unknown,
              d: boolean,
              s?: AbortSignal,
            ) => Promise<void>
          },
          'verifyPathContainmentAndIdentity',
        ).mockImplementation((r, v, d, s) => originalVerify(r, v, d, s, {
          lstat: (() => {
            verifyStarted.resolve()
            return verifyLstatGate.promise
          }) as unknown as typeof lstat,
        }))

        const controller = new AbortController()
        const customReason = new Error(`verify-abort-${trigger}`)
        try {
          const call1 = bridge1.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, controller.signal)
          await verifyStarted.promise
          expect(limiter.activeCount).toBe(1)

          // Queue a second request behind the in-flight verification permit.
          const call2 = bridge2.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:two', path: '.' } }, signal)
          await vi.waitFor(() => expect(limiter.queuedCount).toBe(1))

          if (trigger === 'abort') {
            controller.abort(customReason)
            await expect(call1).rejects.toBe(customReason)
          } else {
            await bridge1.closeAll()
            const closeErr = await call1.catch((error: unknown) => error)
            expect(closeErr).toMatchObject({
              code: 'CODEX_WORKSPACE_UNAVAILABLE',
              details: { reason: 'authority-unavailable' },
            })
            expect(workspaceFileFailureReason(closeErr)).toBe('authority-unavailable')
          }

          // RPC rejected immediately, but raw lstat has not settled yet -> permit MUST NOT be released early!
          expect(limiter.activeCount).toBe(1)
          expect(limiter.queuedCount).toBe(1)
          expect(readDirSpy).not.toHaveBeenCalled()

          // Settle raw lstat -> permit releases, queued call2 runs and succeeds, limiter returns to idle.
          verifyLstatGate.resolve(await lstat(root))
          const res2 = await call2
          expect(res2).toEqual({
            ok: true,
            value: { path: '.', truncated: false, entries: [{ name: 'item.txt', type: 'file', size: 2 }] },
          })
          expect(limiter.activeCount).toBe(0)
          expect(limiter.queuedCount).toBe(0)
          expect(readDirSpy).not.toHaveBeenCalled()
        } finally {
          verifyLstatGate.resolve(await lstat(root))
          verifySpy.mockRestore()
          await bridge1.closeAll()
          await bridge2.closeAll()
        }
      }
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
      await rm(root, { recursive: true, force: true })
    }
  })

  it('admits workspaceFiles/list initial root+safePath validation through shared limiter without blocking resolveCwd, leaking permits, or deadlocking', async () => {
    const base = await mkdtemp(join(tmpdir(), 'dsh-initial-admit-'))
    const root = await realpath(base)
    await writeFile(join(root, 'hello.txt'), 'world')
    const unhandled: unknown[] = []
    const onUnhandled = (reason: unknown) => { unhandled.push(reason) }
    process.on('unhandledRejection', onUnhandled)

    try {
      // 1. resolveCwd runs outside limiter; initial FS validation (resolveRootPath + safePathWithIdentity) queues when saturated.
      const limiter1 = new WorkspaceMetadataIoLimiter(1, 1)
      const held = await limiter1.acquire()
      const resolveCwdSpy = vi.fn(async () => root)
      const bridge1 = new CodexWorkspaceBridge(resolveCwdSpy, () => true, undefined, undefined, { limiter: limiter1 })
      const resolveRootSpy = vi.spyOn(
        bridge1 as unknown as { resolveRootPath: (c: string, s?: AbortSignal) => Promise<string> },
        'resolveRootPath',
      )
      const safePathSpy = vi.spyOn(
        bridge1 as unknown as { safePathWithIdentity: (...args: unknown[]) => Promise<unknown> },
        'safePathWithIdentity',
      )
      const abortController = new AbortController()
      const queuedReason = new Error('aborted-before-initial-fs')
      try {
        const queuedCall = bridge1.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, abortController.signal)
        await vi.waitFor(() => expect(limiter1.queuedCount).toBe(1))
        expect(resolveCwdSpy).toHaveBeenCalledTimes(1)
        expect(resolveRootSpy).not.toHaveBeenCalled()
        expect(safePathSpy).not.toHaveBeenCalled()

        // Aborting while queued evicts waiter immediately with 0 FS calls.
        abortController.abort(queuedReason)
        await expect(queuedCall).rejects.toBe(queuedReason)
        expect(limiter1.queuedCount).toBe(0)
        expect(resolveRootSpy).not.toHaveBeenCalled()
        expect(safePathSpy).not.toHaveBeenCalled()

        // Releasing held permit lets a new capacity-1 list complete end-to-end without deadlock.
        held.release()
        const okRes = await bridge1.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:one', path: '.' } }, signal)
        expect(okRes).toEqual({
          ok: true,
          value: { path: '.', truncated: false, entries: [{ name: 'hello.txt', type: 'file', size: 5 }] },
        })
        expect(limiter1.activeCount).toBe(0)
        expect(limiter1.queuedCount).toBe(0)
      } finally {
        held.release()
        resolveRootSpy.mockRestore()
        safePathSpy.mockRestore()
        await bridge1.closeAll()
      }

      // 2. Abort & closeAll while initial resolveRootPath realpath is hanging: RPC rejects immediately,
      // permit stays held until raw realpath settles, then queued waiter completes cleanly.
      for (const trigger of ['abort', 'closeAll'] as const) {
        const limiter2 = new WorkspaceMetadataIoLimiter(1, 1)
        const realpathStarted = deferred<void>()
        const realpathGate = deferred<string>()
        const bridgeA = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, { limiter: limiter2 })
        const bridgeB = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, { limiter: limiter2 })

        const originalResolveRoot = (
          bridgeA as unknown as {
            resolveRootPath: (
              c: string,
              s?: AbortSignal,
              fsOps?: { realpath?: typeof realpath; stat?: typeof stat },
            ) => Promise<string>
          }
        ).resolveRootPath.bind(bridgeA)
        const rootSpy = vi.spyOn(
          bridgeA as unknown as {
            resolveRootPath: (c: string, s?: AbortSignal) => Promise<string>
          },
          'resolveRootPath',
        ).mockImplementation((c, s) => originalResolveRoot(c, s, {
          realpath: (() => {
            realpathStarted.resolve()
            return realpathGate.promise
          }) as unknown as typeof realpath,
        }))

        const ctrl = new AbortController()
        const reason = new Error(`initial-root-abort-${trigger}`)
        try {
          const callA = bridgeA.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:a', path: '.' } }, ctrl.signal)
          await realpathStarted.promise
          expect(limiter2.activeCount).toBe(1)

          const callB = bridgeB.call('workspaceFiles/list', { args: { workspaceFileScopeId: 'codex:b', path: '.' } }, signal)
          await vi.waitFor(() => expect(limiter2.queuedCount).toBe(1))

          if (trigger === 'abort') {
            ctrl.abort(reason)
            await expect(callA).rejects.toBe(reason)
          } else {
            await bridgeA.closeAll()
            const closeErr = await callA.catch((error: unknown) => error)
            expect(closeErr).toMatchObject({
              code: 'CODEX_WORKSPACE_UNAVAILABLE',
              details: { reason: 'authority-unavailable' },
            })
            expect(workspaceFileFailureReason(closeErr)).toBe('authority-unavailable')
          }

          // Permit must still be held while raw realpath is unsettled.
          expect(limiter2.activeCount).toBe(1)
          expect(limiter2.queuedCount).toBe(1)

          // Settle raw realpath -> permit releases, callB completes, no leaks.
          realpathGate.resolve(root)
          const resB = await callB
          expect(resB).toEqual({
            ok: true,
            value: { path: '.', truncated: false, entries: [{ name: 'hello.txt', type: 'file', size: 5 }] },
          })
          expect(limiter2.activeCount).toBe(0)
          expect(limiter2.queuedCount).toBe(0)
        } finally {
          realpathGate.resolve(root)
          rootSpy.mockRestore()
          await bridgeA.closeAll()
          await bridgeB.closeAll()
        }
      }
      expect(unhandled).toEqual([])
    } finally {
      process.off('unhandledRejection', onUnhandled)
      await rm(root, { recursive: true, force: true })
    }
  })

  it('maps target directory identity change during listing to protocol-allowlisted reason io', async () => {
    const base = await mkdtemp(join(tmpdir(), 'dsh-identity-io-'))
    const root = await realpath(base)
    const subDir = join(root, 'sub')
    await mkdir(subDir)
    await writeFile(join(subDir, 'a.txt'), 'a')
    const limiter = new WorkspaceMetadataIoLimiter(4, 2)
    const bridge = new CodexWorkspaceBridge(async () => root, () => true, undefined, undefined, {
      limiter,
      statEntry: async entryPath => {
        const info = await lstat(entryPath)
        // Replace target directory with a brand-new real directory (different inode, not a symlink).
        await rename(subDir, join(root, 'sub-old'))
        await mkdir(subDir)
        return info
      },
    })
    try {
      const err = await bridge.call(
        'workspaceFiles/list',
        { args: { workspaceFileScopeId: 'codex:one', path: 'sub' } },
        signal,
      ).catch((error: unknown) => error)
      expect(err).toMatchObject({
        code: 'CODEX_WORKSPACE_PATH_DENIED',
        details: { reason: 'io' },
      })
      expect(workspaceFileFailureReason(err)).toBe('io')
      expect(limiter.activeCount).toBe(0)
      expect(limiter.queuedCount).toBe(0)
    } finally {
      await bridge.closeAll()
      await rm(root, { recursive: true, force: true })
    }
  })

  it('arbitrates queued verifyTarget failure and statEntry failure deterministically by earliest entry index regardless of completion order', async () => {
    const entries: WorkspaceDirentLike[] = [
      fakeDirent('entry-0.txt', 'file'),
      fakeDirent('entry-1.txt', 'file'),
      fakeDirent('entry-2.txt', 'file'),
    ]

    for (const order of ['verify-before-index0', 'index0-before-verify'] as const) {
      // Capacity 3, maxPerRequest 3 with 1 held blocker permit:
      // readDir acquires 1 of the 2 free permits and releases it;
      // then 3 workers start: workers 0 & 1 grab the 2 free permits for index 0 & index 1,
      // while worker 2 queues behind the held blocker permit so index 2 receives permit.queued === true.
      const limiter = new WorkspaceMetadataIoLimiter(3, 3)
      const blocker = await limiter.acquire()
      const stat0Started = deferred<void>()
      const stat0Gate = deferred<WorkspaceStatsLike>()
      const stat1Started = deferred<void>()
      const stat1Gate = deferred<WorkspaceStatsLike>()
      const verify2Started = deferred<void>()
      const verify2Gate = deferred<void>()
      const statError = Object.assign(new Error(`index-1-eacces-${order}`), { code: 'EACCES' })
      const verifyError = Object.assign(new Error(`index-2-verify-failed-${order}`), { code: 'VERIFY_DENIED' })
      let verifyCalls = 0
      const stattedNames: string[] = []

      try {
        const listing = listWorkspaceDirectory('/workspace', signal, {
          limiter,
          concurrency: 3,
          readDir: async () => entries,
          verifyTarget: async () => {
            verifyCalls += 1
            if (verifyCalls === 1) return // pre-readDir verification passes
            verify2Started.resolve()
            await verify2Gate.promise
          },
          statEntry: async entryPath => {
            const name = entryPath.slice('/workspace'.length + 1)
            stattedNames.push(name)
            if (name === 'entry-0.txt') {
              stat0Started.resolve()
              return await stat0Gate.promise
            }
            if (name === 'entry-1.txt') {
              stat1Started.resolve()
              return await stat1Gate.promise
            }
            return fakeStats('file', 1)
          },
        })

        // Wait until index 0 & index 1 are in-flight and worker 2 is queued behind blocker.
        await stat0Started.promise
        await stat1Started.promise
        await vi.waitFor(() => expect(limiter.queuedCount).toBe(1))

        // Release blocker so worker 2 wakes with permit.queued === true and enters verifyTarget for index 2.
        blocker.release()
        await verify2Started.promise

        // Index 1 fails with statError while index 0 is still hanging and index 2 is in verifyTarget.
        stat1Gate.reject(statError)
        await new Promise(resolve => setImmediate(resolve))

        if (order === 'verify-before-index0') {
          // Order A: index 2's verifyTarget fails BEFORE index 0 finishes.
          verify2Gate.reject(verifyError)
          await new Promise(resolve => setImmediate(resolve))
          stat0Gate.resolve(fakeStats('file', 1))
        } else {
          // Order B: index 0 finishes BEFORE index 2's verifyTarget fails.
          stat0Gate.resolve(fakeStats('file', 1))
          verify2Gate.reject(verifyError)
        }

        // Both completion orders MUST deterministically return index 1's statError.
        await expect(listing).rejects.toBe(statError)
        expect(stattedNames).not.toContain('entry-2.txt')
        await vi.waitFor(() => expect(limiter.activeCount).toBe(0))
        expect(limiter.queuedCount).toBe(0)
      } finally {
        blocker.release()
        stat0Gate.resolve(fakeStats('file', 1))
        stat1Gate.resolve(fakeStats('file', 1))
        verify2Gate.resolve()
      }
    }

    // When earlier indices (0 & 1) succeed, queued verifyTarget failure on index 2 deterministically rejects with verifyError
    // without ever calling statEntry on index 2.
    {
      const limiter = new WorkspaceMetadataIoLimiter(3, 3)
      const blocker = await limiter.acquire()
      const stat0Started = deferred<void>()
      const stat0Gate = deferred<WorkspaceStatsLike>()
      const stat1Started = deferred<void>()
      const stat1Gate = deferred<WorkspaceStatsLike>()
      const verify2Started = deferred<void>()
      const verifyError = Object.assign(new Error('index-2-verify-only'), { code: 'VERIFY_DENIED' })
      let verifyCalls = 0
      const stattedNames: string[] = []

      try {
        const listing = listWorkspaceDirectory('/workspace', signal, {
          limiter,
          concurrency: 3,
          readDir: async () => entries,
          verifyTarget: async () => {
            verifyCalls += 1
            if (verifyCalls === 1) return
            verify2Started.resolve()
            throw verifyError
          },
          statEntry: async entryPath => {
            const name = entryPath.slice('/workspace'.length + 1)
            stattedNames.push(name)
            if (name === 'entry-0.txt') {
              stat0Started.resolve()
              return await stat0Gate.promise
            }
            if (name === 'entry-1.txt') {
              stat1Started.resolve()
              return await stat1Gate.promise
            }
            return fakeStats('file', 1)
          },
        })

        await stat0Started.promise
        await stat1Started.promise
        await vi.waitFor(() => expect(limiter.queuedCount).toBe(1))
        blocker.release()
        await verify2Started.promise
        stat0Gate.resolve(fakeStats('file', 1))
        stat1Gate.resolve(fakeStats('file', 1))

        await expect(listing).rejects.toBe(verifyError)
        expect(stattedNames).not.toContain('entry-2.txt')
        await vi.waitFor(() => expect(limiter.activeCount).toBe(0))
        expect(limiter.queuedCount).toBe(0)
      } finally {
        blocker.release()
        stat0Gate.resolve(fakeStats('file', 1))
        stat1Gate.resolve(fakeStats('file', 1))
      }
    }
  })
})
