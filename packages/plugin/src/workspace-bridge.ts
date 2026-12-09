import { tmpFileRoot } from './tmp-file-root.js'
import { realpath, lstat, readdir, open, stat, watch } from 'node:fs/promises'
import { isAbsolute, join, parse, relative, resolve, sep } from 'node:path'
import { RpcError } from './safe-error.js'
import type { TypertRpcResult } from './typert-gateway-contract.js'
import { RemoteTerminalController, RemoteTerminalState } from './remote-terminal-controller.js'
import { pipeTerminalSpawner, type RemoteTerminalSpawner } from './remote-terminal-provider.js'
export * from './remote-terminal-provider.js'

const MAX_READ_BYTES = 4 * 1024 * 1024
export const MAX_LIST_ENTRIES = 500
export const LIST_LSTAT_CONCURRENCY = 16
export const HOST_METADATA_IO_CONCURRENCY = 32

export interface WorkspaceDirentLike {
  name: string
  isDirectory(): boolean
  isSymbolicLink(): boolean
}

export interface WorkspaceStatsLike {
  isSymbolicLink(): boolean
  isDirectory(): boolean
  isFile(): boolean
  size: number
}

export interface WorkspaceDirectoryEntry {
  name: string
  type: 'directory' | 'file' | 'other'
  size?: number
}

export interface MetadataIoPermit {
  release(): void
  readonly queued?: boolean
}

/**
 * Host-shared bounded admission controller for workspace metadata I/O (`readdir`
 * and `lstat`). Ensures total in-flight metadata operations across all peer
 * connections and scopes (CodeX and ACP) stay within `capacity`, caps any single
 * request to `maxPerRequest` so one slow directory cannot monopolize the pool,
 * immediately cancels queued waiters on abort without dispatching I/O, and holds
 * permits of already-dispatched operations until they truly settle.
 */
export class WorkspaceMetadataIoLimiter {
  readonly capacity: number
  readonly maxPerRequest: number
  private active = 0
  private readonly waiters: Array<{
    resolve: (permit: MetadataIoPermit) => void
    reject: (reason?: unknown) => void
    signal?: AbortSignal
    onAbort?: () => void
    settled: boolean
  }> = []

  constructor(capacity = HOST_METADATA_IO_CONCURRENCY, maxPerRequest?: number) {
    this.capacity = Number.isFinite(capacity) ? Math.max(1, Math.floor(capacity)) : HOST_METADATA_IO_CONCURRENCY
    const defaultMaxPerRequest = this.capacity <= 1
      ? 1
      : Math.max(1, Math.min(LIST_LSTAT_CONCURRENCY, Math.floor(this.capacity / 2)))
    this.maxPerRequest = maxPerRequest !== undefined && Number.isFinite(maxPerRequest)
      ? Math.max(1, Math.min(this.capacity, Math.floor(maxPerRequest)))
      : defaultMaxPerRequest
  }

  get activeCount(): number {
    return this.active
  }

  get queuedCount(): number {
    return this.waiters.length
  }

  acquire(signal?: AbortSignal): Promise<MetadataIoPermit> {
    if (signal?.aborted) {
      return Promise.reject(signal.reason)
    }
    if (this.active < this.capacity) {
      this.active += 1
      return Promise.resolve(this.createPermit(false))
    }
    return new Promise<MetadataIoPermit>((resolve, reject) => {
      const waiter: (typeof this.waiters)[number] = {
        resolve,
        reject,
        signal,
        settled: false,
      }
      if (signal) {
        const onAbort = () => {
          if (waiter.settled) return
          waiter.settled = true
          const idx = this.waiters.indexOf(waiter)
          if (idx !== -1) this.waiters.splice(idx, 1)
          reject(signal.reason)
        }
        waiter.onAbort = onAbort
        signal.addEventListener('abort', onAbort, { once: true })
      }
      this.waiters.push(waiter)
    })
  }

  private createPermit(queued: boolean): MetadataIoPermit {
    let released = false
    return {
      queued,
      release: () => {
        if (released) return
        released = true
        this.releaseOne()
      },
    }
  }

  private releaseOne(): void {
    while (this.waiters.length > 0) {
      const next = this.waiters.shift()!
      if (next.onAbort && next.signal) {
        next.signal.removeEventListener('abort', next.onAbort)
      }
      if (next.settled) continue
      if (next.signal?.aborted) {
        next.settled = true
        next.reject(next.signal.reason)
        continue
      }
      next.settled = true
      next.resolve(this.createPermit(true))
      return
    }
    this.active = Math.max(0, this.active - 1)
  }
}

export const DEFAULT_HOST_METADATA_IO_LIMITER = new WorkspaceMetadataIoLimiter(
  HOST_METADATA_IO_CONCURRENCY,
  LIST_LSTAT_CONCURRENCY,
)

export interface ListWorkspaceDirectoryOptions {
  readDir?: (path: string, options: { withFileTypes: true }) => Promise<WorkspaceDirentLike[]>
  statEntry?: (path: string) => Promise<WorkspaceStatsLike>
  verifyTarget?: () => Promise<void>
  concurrency?: number
  limiter?: WorkspaceMetadataIoLimiter
}

function runWithMetadataPermit<T>(
  permit: MetadataIoPermit,
  operation: () => Promise<T>,
): Promise<T> {
  let promise: Promise<T>
  try {
    promise = Promise.resolve(operation())
  } catch (error) {
    permit.release()
    return Promise.reject(error)
  }
  const tracked = promise.finally(() => {
    permit.release()
  })
  void tracked.catch(() => undefined)
  return tracked
}

async function runAdmittedMetadataIo<T>(
  limiter: WorkspaceMetadataIoLimiter,
  signal: AbortSignal,
  operation: () => Promise<T>,
): Promise<T> {
  signal.throwIfAborted()
  const permit = await limiter.acquire(signal)
  if (signal.aborted) {
    permit.release()
    signal.throwIfAborted()
  }
  const tracked = runWithMetadataPermit(permit, operation)
  return raceWithAbort(tracked, signal)
}

/**
 * Lists up to `MAX_LIST_ENTRIES` entries in `target`, verifying every entry
 * via bounded concurrent `lstat` admitted through a Host-shared metadata I/O
 * limiter so post-`readdir` deletions, symlink/junction replacements, and
 * Windows reparse points retain exact `lstat` semantics while preserving
 * `readdir` entry ordering, earliest-index error priority, and prompt
 * `AbortSignal` rejection across queuing, enumeration, and stat phases.
 */
export async function listWorkspaceDirectory(
  target: string,
  signal: AbortSignal,
  ops?: ListWorkspaceDirectoryOptions,
): Promise<{ entries: WorkspaceDirectoryEntry[]; truncated: boolean }> {
  const readDir = ops?.readDir ?? ((dir: string, options: { withFileTypes: true }) => readdir(dir, options))
  const statEntry = ops?.statEntry ?? ((entryPath: string) => lstat(entryPath))
  const verifyTarget = ops?.verifyTarget
  const limiter = ops?.limiter ?? DEFAULT_HOST_METADATA_IO_LIMITER
  const rawConcurrency = ops?.concurrency ?? LIST_LSTAT_CONCURRENCY
  const requestedConcurrency = Number.isFinite(rawConcurrency) ? Math.max(1, Math.floor(rawConcurrency)) : LIST_LSTAT_CONCURRENCY
  const concurrency = Math.min(requestedConcurrency, limiter.maxPerRequest)

  signal.throwIfAborted()

  let aborted = false
  let onAbort: (() => void) | undefined
  const requestAbortController = new AbortController()
  const abortPromise = new Promise<never>((_, reject) => {
    onAbort = () => {
      aborted = true
      if (!requestAbortController.signal.aborted) {
        requestAbortController.abort(signal.reason)
      }
      reject(signal.reason)
    }
    if (signal.aborted) {
      onAbort()
      return
    }
    signal.addEventListener('abort', onAbort, { once: true })
  })
  void abortPromise.catch(() => undefined)

  const workPromise = (async (): Promise<{ entries: WorkspaceDirectoryEntry[]; truncated: boolean }> => {
    const readDirPermit = await limiter.acquire(requestAbortController.signal)
    if (aborted || signal.aborted) {
      readDirPermit.release()
      throw signal.reason
    }
    const entries = await runWithMetadataPermit(readDirPermit, async () => {
      if (verifyTarget) {
        await verifyTarget()
        if (aborted || signal.aborted) throw signal.reason
      }
      return readDir(target, { withFileTypes: true })
    })
    if (aborted || signal.aborted) throw signal.reason

    const slice = entries.slice(0, MAX_LIST_ENTRIES)
    const truncated = entries.length > MAX_LIST_ENTRIES
    const slots: Array<WorkspaceDirectoryEntry | undefined> = new Array(slice.length)

    if (slice.length > 0) {
      const settled = new Uint8Array(slice.length)
      let nextIndex = 0
      let firstUnsettled = 0
      let earliestErrorIndex = Number.POSITIVE_INFINITY
      let earliestError: unknown = undefined

      const workerCount = Math.min(concurrency, slice.length)
      const workerAbortController = new AbortController()
      const abortWorkers = () => {
        if (!workerAbortController.signal.aborted) {
          workerAbortController.abort(signal.aborted ? signal.reason : undefined)
        }
      }
      const onRequestAbort = () => abortWorkers()
      if (requestAbortController.signal.aborted) {
        abortWorkers()
      } else {
        requestAbortController.signal.addEventListener('abort', onRequestAbort, { once: true })
      }

      try {
        await new Promise<void>((resolve, reject) => {
          let finished = false
          const settleDone = (error?: unknown, hasError = false): void => {
            if (finished) return
            finished = true
            abortWorkers()
            if (hasError) reject(error)
            else resolve()
          }

          const worker = async (): Promise<void> => {
            while (true) {
              if (aborted || signal.aborted || finished) return
              if (nextIndex >= slice.length || nextIndex >= earliestErrorIndex) {
                abortWorkers()
                return
              }
              let permit: MetadataIoPermit
              try {
                permit = await limiter.acquire(workerAbortController.signal)
              } catch {
                return
              }
              if (aborted || signal.aborted || finished || nextIndex >= slice.length || nextIndex >= earliestErrorIndex) {
                permit.release()
                if (nextIndex >= slice.length || nextIndex >= earliestErrorIndex) abortWorkers()
                return
              }
              const index = nextIndex++
              if (nextIndex >= slice.length || nextIndex >= earliestErrorIndex) {
                abortWorkers()
              }
              const name = slice[index]!.name
              try {
                const info = await runWithMetadataPermit(permit, async () => {
                  if (verifyTarget && permit.queued) {
                    await verifyTarget()
                    if (aborted || signal.aborted || finished) throw signal.reason
                  }
                  return statEntry(join(target, name))
                })
                if (aborted || signal.aborted || finished) return
                if (!info.isSymbolicLink()) {
                  slots[index] = {
                    name,
                    type: info.isDirectory() ? 'directory' : info.isFile() ? 'file' : 'other',
                    ...(info.isFile() ? { size: info.size } : {}),
                  }
                }
              } catch (error) {
                if (aborted || signal.aborted || finished) return
                if (index < earliestErrorIndex) {
                  earliestErrorIndex = index
                  earliestError = error
                  if (nextIndex >= earliestErrorIndex) abortWorkers()
                }
              }
              settled[index] = 1
              while (firstUnsettled < slice.length && settled[firstUnsettled] === 1) {
                firstUnsettled++
              }
              if (firstUnsettled >= earliestErrorIndex) {
                settleDone(earliestError, true)
                return
              }
              if (firstUnsettled === slice.length) {
                settleDone()
                return
              }
            }
          }

          for (let i = 0; i < workerCount; i++) {
            void worker()
          }
        })
      } finally {
        requestAbortController.signal.removeEventListener('abort', onRequestAbort)
        abortWorkers()
      }
    }

    if (aborted || signal.aborted) throw signal.reason
    if (verifyTarget) {
      const finalVerifyPermit = await limiter.acquire(requestAbortController.signal)
      if (aborted || signal.aborted) {
        finalVerifyPermit.release()
        throw signal.reason
      }
      await runWithMetadataPermit(finalVerifyPermit, () => verifyTarget())
      if (aborted || signal.aborted) throw signal.reason
    }
    const result = slots.filter((item): item is WorkspaceDirectoryEntry => item !== undefined)
    return { entries: result, truncated }
  })()
  void workPromise.catch(() => undefined)

  try {
    return await Promise.race([workPromise, abortPromise])
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort)
    if (!requestAbortController.signal.aborted) {
      requestAbortController.abort()
    }
  }
}

export class WorkspaceBridgeState extends RemoteTerminalState {}
export type WorkspaceCwdResolver = (nativeId: string, signal: AbortSignal) => Promise<string | undefined>

class AsyncQueue<T> implements AsyncIterable<T> {
  private values: T[] = []
  private waiters: Array<(value: IteratorResult<T>) => void> = []
  private ended = false
  push(value: T): void {
    if (this.ended) return
    const waiter = this.waiters.shift()
    if (waiter) waiter({ done: false, value })
    else this.values.push(value)
  }
  end(): void {
    this.ended = true
    while (this.waiters.length) this.waiters.shift()!({ done: true, value: undefined as never })
  }
  next(): Promise<IteratorResult<T>> {
    const value = this.values.shift()
    if (value !== undefined) return Promise.resolve({ done: false, value })
    if (this.ended) return Promise.resolve({ done: true, value: undefined as never })
    return new Promise(resolve => this.waiters.push(resolve))
  }
  [Symbol.asyncIterator](): AsyncIterator<T> { return this }
}

async function raceWithAbort<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise
  if (signal.aborted) {
    void promise.catch(() => undefined)
    signal.throwIfAborted()
  }
  let onAbort: (() => void) | undefined
  const abortPromise = new Promise<never>((_, reject) => {
    onAbort = () => reject(signal.reason)
    signal.addEventListener('abort', onAbort, { once: true })
  })
  void abortPromise.catch(() => undefined)
  void promise.catch(() => undefined)
  try {
    return await Promise.race([promise, abortPromise])
  } finally {
    if (onAbort) signal.removeEventListener('abort', onAbort)
  }
}

function linkAbortSignals(
  primary: AbortSignal,
  secondary: AbortSignal,
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController()
  if (primary.aborted) {
    controller.abort(primary.reason)
    return { signal: controller.signal, cleanup: () => undefined }
  }
  if (secondary.aborted) {
    controller.abort(secondary.reason)
    return { signal: controller.signal, cleanup: () => undefined }
  }
  const onPrimary = () => {
    cleanup()
    if (!controller.signal.aborted) controller.abort(primary.reason)
  }
  const onSecondary = () => {
    cleanup()
    if (!controller.signal.aborted) controller.abort(secondary.reason)
  }
  let cleaned = false
  const cleanup = () => {
    if (cleaned) return
    cleaned = true
    primary.removeEventListener('abort', onPrimary)
    secondary.removeEventListener('abort', onSecondary)
  }
  primary.addEventListener('abort', onPrimary, { once: true })
  secondary.addEventListener('abort', onSecondary, { once: true })
  return { signal: controller.signal, cleanup }
}

interface VerifiedPathIdentity {
  canonical: string
  rootDev: number
  rootIno: number
  targetDev: number
  targetIno: number
}

/** Shared Host-owned workspace files and terminal implementation; authority comes from the backend resolver. */
export class WorkspaceBridge {
  private readonly terminal: RemoteTerminalController
  private readonly ownedSubscribers = new Set<AsyncQueue<unknown>>()
  private readonly closeController = new AbortController()

  constructor(
    private readonly resolveCwd: WorkspaceCwdResolver,
    private readonly terminalEnabled: () => boolean,
    private readonly state = new WorkspaceBridgeState(),
    spawnTerminal: RemoteTerminalSpawner = pipeTerminalSpawner(),
    private readonly scope: { parse(value: unknown): { sessionId: string; nativeId: string } | undefined; domain: string; owns(value: unknown): boolean },
    private readonly listOptions?: ListWorkspaceDirectoryOptions,
  ) {
    this.terminal = new RemoteTerminalController(state, spawnTerminal, terminalEnabled, (code, message) => this.scopeError(code, message))
  }

  isScope(value: unknown): boolean {
    return this.scope.parse(value) !== undefined
  }

  async call(endpoint: string, payload: unknown, signal: AbortSignal): Promise<TypertRpcResult | undefined> {
    const args = argsOf(payload)
    const raw = toolScope(endpoint, args)
    const session = this.scope.parse(raw)
    if (session === undefined) { if (this.scope.owns(raw)) throw this.scopeError('SESSION_INVALID', 'The CodeX session identifier is invalid.'); return undefined }
    if (endpoint === 'workspaceFiles/search') throw new RpcError('FEATURE_NOT_SUPPORTED', 'Workspace search requires a native Harness session.')
    if (endpoint.startsWith('workspaceFiles/')) return this.fileCall(endpoint, session.sessionId, args, signal)
    if (endpoint.startsWith('terminal/')) {
      if (!this.terminalEnabled()) throw new RpcError('TERMINAL_DISABLED', 'Remote terminal is disabled on this Host.')
      const revision = this.state.revision
      const cwd = await this.rootFor(session.sessionId, signal)
      if (revision !== this.state.revision) throw this.scopeError('TERMINAL_UNAVAILABLE', 'The terminal backend changed. Retry the request.')
      return this.terminal.call(endpoint, session.sessionId, cwd, args, signal)
    }
    return undefined
  }

  async open(endpoint: string, payload: unknown, signal: AbortSignal): Promise<AsyncIterable<unknown> | undefined> {
    const args = argsOf(payload)
    const raw = toolScope(endpoint, args)
    const session = this.scope.parse(raw)
    if (session === undefined) { if (this.scope.owns(raw)) throw this.scopeError('SESSION_INVALID', 'The CodeX session identifier is invalid.'); return undefined }
    if (endpoint === 'workspaceFiles/changes') return this.watchChanges(session.sessionId, args, signal)
    if (endpoint === 'terminal/retain' || endpoint === 'terminal/follow' || endpoint === 'terminal/watch') {
      if (!this.terminalEnabled()) throw new RpcError('TERMINAL_DISABLED', 'Remote terminal is disabled on this Host.')
      await this.rootFor(session.sessionId, signal)
      return this.terminal.open(endpoint, session.sessionId, args, signal)
    }
    return undefined
  }

  async closeAll(): Promise<void> {
    // A transport disconnect closes subscriptions and cancels queued/in-flight
    // workspace file calls for this peer while retaining Host-owned terminal
    // processes so a reconnect can use terminal/retain, matching Harness policy.
    if (!this.closeController.signal.aborted) {
      this.closeController.abort(this.scopeError('WORKSPACE_UNAVAILABLE', 'The CodeX workspace connection is closed.', { reason: 'authority-unavailable' }))
    }
    this.terminal.closeAll()
    for (const queue of this.ownedSubscribers) queue.end()
    this.ownedSubscribers.clear()
  }

  private async fileCall(endpoint: string, sessionId: string, args: Record<string, unknown>, signal: AbortSignal): Promise<TypertRpcResult> {
    const { signal: effectiveSignal, cleanup } = linkAbortSignals(signal, this.closeController.signal)
    try {
      effectiveSignal.throwIfAborted()
      const path = typeof args.path === 'string' ? args.path : '.'
      if (endpoint === 'workspaceFiles/list') {
        const cwd = await this.resolveSessionCwd(sessionId, effectiveSignal)
        effectiveSignal.throwIfAborted()
        const limiter = this.listOptions?.limiter ?? DEFAULT_HOST_METADATA_IO_LIMITER
        const { root, verified } = await runAdmittedMetadataIo(limiter, effectiveSignal, async () => {
          const resolvedRoot = await this.resolveRootPath(cwd, effectiveSignal)
          effectiveSignal.throwIfAborted()
          const verifiedPath = await this.safePathWithIdentity(resolvedRoot, path, true, effectiveSignal, undefined, false)
          return { root: resolvedRoot, verified: verifiedPath }
        })
        const target = verified.canonical
        effectiveSignal.throwIfAborted()
        try {
          const baseVerify = () => this.verifyPathContainmentAndIdentity(root, verified, true, effectiveSignal)
          const customVerify = this.listOptions?.verifyTarget
          const listOptions: ListWorkspaceDirectoryOptions = {
            ...this.listOptions,
            verifyTarget: customVerify
              ? async () => {
                  await baseVerify()
                  await customVerify()
                }
              : baseVerify,
          }
          const { entries, truncated } = await listWorkspaceDirectory(target, effectiveSignal, listOptions)
          return { ok: true, value: { path, entries, truncated } }
        } catch (error) {
          if (effectiveSignal.aborted) effectiveSignal.throwIfAborted()
          if (error instanceof RpcError) throw error
          const reason = (error as NodeJS.ErrnoException)?.code === 'ENOENT' ? 'not-found' : 'io'
          throw this.scopeError('WORKSPACE_UNAVAILABLE', 'The CodeX workspace file is unavailable.', { reason })
        }
      }
      const root = await this.rootFor(sessionId, effectiveSignal)
      effectiveSignal.throwIfAborted()
      const temp = await tmpFileRoot(path, root)
      const verified = await this.safePathWithIdentity(temp?.root ?? root, temp?.path ?? path, false, effectiveSignal)
      const target = verified.canonical
      effectiveSignal.throwIfAborted()
      try {
        const info = await lstat(target)
        const absolutePath = target
        const version = `${info.mtimeMs}:${info.size}`
        if (endpoint === 'workspaceFiles/stat') {
          return { ok: true, value: { absolutePath, version, bytes: info.size } }
        }
        if (!info.isFile()) throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is not a regular file.', { reason: 'not-regular-file' })
        const binary = endpoint === 'workspaceFiles/readBytes'
        if (!binary && info.size > MAX_READ_BYTES) throw this.scopeError('WORKSPACE_TOO_LARGE', 'The requested workspace file is too large.', { reason: 'too-large' })
        const offset = readOffset(args)
        const limit = readLimit(args)
        const start = binary ? offset : 0
        // Binary callers page through large files. Text previews still read at
        // most one bounded file, with one extra byte to detect unexpected growth.
        const capacity = binary ? Math.min(limit, Math.max(0, info.size - start)) : info.size + 1
        const file = await open(target, 'r')
        let bytes: Buffer
        try {
          const current = await file.stat()
          if (!current.isFile() || current.dev !== info.dev || current.ino !== info.ino
            || current.size !== info.size || current.mtimeMs !== info.mtimeMs || current.ctimeMs !== info.ctimeMs) {
            throw this.scopeError('WORKSPACE_CHANGED', 'The workspace file changed while reading it. Retry the request.')
          }
          const buffer = Buffer.allocUnsafe(capacity)
          let length = 0
          while (length < buffer.length) {
            effectiveSignal.throwIfAborted()
            const read = await file.read(buffer, length, buffer.length - length, start + length)
            if (read.bytesRead === 0) break
            length += read.bytesRead
          }
          if (!binary && length > MAX_READ_BYTES) throw this.scopeError('WORKSPACE_TOO_LARGE', 'The requested workspace file is too large.', { reason: 'too-large' })
          const after = await file.stat()
          if (length !== (binary ? capacity : info.size) || after.size !== info.size
            || after.mtimeMs !== info.mtimeMs || after.ctimeMs !== info.ctimeMs) {
            throw this.scopeError('WORKSPACE_CHANGED', 'The workspace file changed while reading it. Retry the request.')
          }
          bytes = buffer.subarray(0, length)
        } finally { await file.close() }
        if (binary) {
          return {
            ok: true,
            value: {
              absolutePath,
              version,
              bytes: info.size,
              offset,
              data: bytes.toString('base64'),
              eof: offset + bytes.length >= info.size,
            },
          }
        }
        const text = bytes.toString('utf8')
        if (endpoint === 'workspaceFiles/read') {
          // Text previews use one-based line offsets. Keep the original line
          // endings so consecutive pages can be concatenated without changes.
          const lineOffset = Math.max(1, offset)
          let pageStart = 0
          let pageEnd = 0
          let lines = 0
          for (let line = 1; pageEnd < text.length && lines < limit; line++) {
            const newline = text.indexOf('\n', pageEnd)
            pageEnd = newline === -1 ? text.length : newline + 1
            if (line < lineOffset) pageStart = pageEnd
            else lines++
          }
          return { ok: true, value: { absolutePath, version, text: text.slice(pageStart, pageEnd), offset: lineOffset, lines, eof: pageEnd === text.length } }
        }
        const slice = text.slice(offset, offset + limit)
        return { ok: true, value: { absolutePath, version, text: slice, offset, lines: slice.split('\n').length, eof: offset + slice.length >= text.length } }
      } catch (error) {
        if (effectiveSignal.aborted) effectiveSignal.throwIfAborted()
        if (error instanceof RpcError) throw error
        const reason = (error as NodeJS.ErrnoException)?.code === 'ENOENT' ? 'not-found' : 'io'
        throw this.scopeError('WORKSPACE_UNAVAILABLE', 'The CodeX workspace file is unavailable.', { reason })
      }
    } finally {
      cleanup()
    }
  }

  private async watchChanges(sessionId: string, args: Record<string, unknown>, signal: AbortSignal): Promise<AsyncIterable<unknown>> {
    const root = await this.rootFor(sessionId, signal)
    const target = await this.safePath(root, typeof args.path === 'string' ? args.path : '.', true, signal)
    const queue = new AsyncQueue<unknown>()
    signal.throwIfAborted()
    const watcher = watch(target, { recursive: false })
    const abort = () => { void watcher.return?.().catch(() => undefined); queue.end() }
    signal.addEventListener('abort', abort, { once: true })
    void (async () => {
      try { for await (const event of watcher) queue.push({ kind: 'change', type: event.eventType, path: event.filename ?? '' }) }
      catch { /* stream close is reported by the gateway */ }
      finally { signal.removeEventListener('abort', abort); queue.end() }
    })()
    return queue
  }

  private scopeError(code: string, message: string, details?: unknown): RpcError {
    return new RpcError(`${this.scope.domain}_${code}`, message.replaceAll('CodeX', this.scope.domain === 'CODEX' ? 'CodeX' : this.scope.domain), details)
  }

  private async resolveSessionCwd(sessionId: string, signal: AbortSignal): Promise<string> {
    const parsed = this.scope.parse(sessionId)
    if (!parsed) throw this.scopeError('SESSION_INVALID', 'The CodeX session identifier is invalid.')
    const cwd = await this.resolveCwd(parsed.nativeId, signal)
    if (!cwd) throw this.scopeError('WORKSPACE_UNAVAILABLE', 'The CodeX thread has no available workspace.', { reason: 'authority-unavailable' })
    return cwd
  }

  private async resolveRootPath(
    cwd: string,
    signal?: AbortSignal,
    fsOps?: {
      realpath?: typeof realpath
      stat?: typeof stat
    },
  ): Promise<string> {
    const realpathPath = fsOps?.realpath ?? realpath
    const statPath = fsOps?.stat ?? stat
    try {
      signal?.throwIfAborted()
      const root = await realpathPath(cwd)
      signal?.throwIfAborted()
      const info = await statPath(root)
      signal?.throwIfAborted()
      if (!info.isDirectory()) throw this.scopeError('WORKSPACE_UNAVAILABLE', 'The CodeX workspace is unavailable.', { reason: 'root-invalid' })
      return root
    } catch (error) {
      if (signal?.aborted) signal.throwIfAborted()
      if (error instanceof RpcError) throw error
      throw this.scopeError('WORKSPACE_UNAVAILABLE', 'The CodeX workspace is unavailable.', { reason: 'authority-unavailable' })
    }
  }

  private async rootFor(sessionId: string, signal: AbortSignal): Promise<string> {
    const cwd = await this.resolveSessionCwd(sessionId, signal)
    return this.resolveRootPath(cwd, signal)
  }

  private async safePath(root: string, path: string, directory: boolean, signal?: AbortSignal): Promise<string> {
    return (await this.safePathWithIdentity(root, path, directory, signal)).canonical
  }

  private async safePathWithIdentity(
    root: string,
    path: string,
    directory: boolean,
    signal?: AbortSignal,
    fsOps?: {
      lstat?: typeof lstat
      realpath?: typeof realpath
    },
    raceAbort = true,
  ): Promise<VerifiedPathIdentity> {
    const lstatPath = fsOps?.lstat ?? lstat
    const realpathPath = fsOps?.realpath ?? realpath
    const maybeRace = <T>(promise: Promise<T>): Promise<T> => (raceAbort ? raceWithAbort(promise, signal) : promise)
    // Native clients may pass the displayed absolute workspace path (not only
    // a relative child). Accept it only when lexical and canonical containment
    // still prove that it belongs to this authenticated workspace root.
    const candidate = isAbsolute(path) ? resolve(path) : resolve(root, path)
    if (process.platform === 'win32') {
      const rootDrive = parse(root).root.toLowerCase()
      const candDrive = parse(candidate).root.toLowerCase()
      if (rootDrive !== candDrive) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
      }
    }
    const rel = relative(root, candidate)
    if (isPathOutside(rel)) throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
    try {
      signal?.throwIfAborted()
      const rootLstat = await maybeRace(lstatPath(root))
      signal?.throwIfAborted()
      if (rootLstat.isSymbolicLink() || !rootLstat.isDirectory()) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The workspace root is invalid or a symlink.', { reason: 'root-invalid' })
      }
      const parts = rel.split(sep).filter(p => p.length > 0 && p !== '.')
      let currentPath = root
      for (let i = 0; i < parts.length - 1; i++) {
        signal?.throwIfAborted()
        currentPath = join(currentPath, parts[i]!)
        if (isPathOutside(relative(root, currentPath))) {
          throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
        }
        const dirLstat = await maybeRace(lstatPath(currentPath))
        signal?.throwIfAborted()
        if (dirLstat.isSymbolicLink()) {
          throw this.scopeError('WORKSPACE_PATH_DENIED', 'An ancestor directory is invalid or a symlink.', { reason: 'symlink' })
        }
        if (!dirLstat.isDirectory()) {
          throw this.scopeError('WORKSPACE_PATH_DENIED', 'An ancestor directory is invalid or a symlink.', { reason: 'not-regular-file' })
        }
      }
      signal?.throwIfAborted()
      const info = await maybeRace(lstatPath(candidate))
      signal?.throwIfAborted()
      if (info.isSymbolicLink()) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is not a regular file.', { reason: 'symlink' })
      }
      signal?.throwIfAborted()
      const canonical = await maybeRace(realpathPath(candidate))
      signal?.throwIfAborted()
      if (process.platform === 'win32') {
        const rootDrive = parse(root).root.toLowerCase()
        const canonicalDrive = parse(canonical).root.toLowerCase()
        if (rootDrive !== canonicalDrive) {
          throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
        }
      }
      const canonicalRel = relative(root, canonical)
      if (isPathOutside(canonicalRel)) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
      }
      if (directory && !info.isDirectory()) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is not a directory.', { reason: 'not-regular-file' })
      }
      return {
        canonical,
        rootDev: rootLstat.dev,
        rootIno: rootLstat.ino,
        targetDev: info.dev,
        targetIno: info.ino,
      }
    } catch (error) {
      if (signal?.aborted) signal.throwIfAborted()
      if (error instanceof RpcError) throw error
      const reason = (error as NodeJS.ErrnoException)?.code === 'ENOENT' ? 'not-found' : 'io'
      throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is unavailable.', { reason })
    }
  }

  private async verifyPathContainmentAndIdentity(
    root: string,
    verified: VerifiedPathIdentity,
    directory: boolean,
    signal?: AbortSignal,
    fsOps?: {
      lstat?: typeof lstat
      realpath?: typeof realpath
    },
  ): Promise<void> {
    const lstatPath = fsOps?.lstat ?? lstat
    const realpathPath = fsOps?.realpath ?? realpath
    if (process.platform === 'win32') {
      const rootDrive = parse(root).root.toLowerCase()
      const targetDrive = parse(verified.canonical).root.toLowerCase()
      if (rootDrive !== targetDrive) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
      }
    }
    const rel = relative(root, verified.canonical)
    if (isPathOutside(rel)) {
      throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
    }
    try {
      signal?.throwIfAborted()
      const rootLstat = await lstatPath(root)
      signal?.throwIfAborted()
      if (rootLstat.isSymbolicLink() || !rootLstat.isDirectory()) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The workspace root is invalid or a symlink.', { reason: 'root-invalid' })
      }
      if (verified.rootIno !== 0 && (rootLstat.dev !== verified.rootDev || rootLstat.ino !== verified.rootIno)) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The workspace root identity changed.', { reason: 'root-invalid' })
      }
      signal?.throwIfAborted()
      const canonicalRoot = await realpathPath(root)
      signal?.throwIfAborted()
      if (canonicalRoot !== root) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The workspace root identity changed.', { reason: 'root-invalid' })
      }
      const parts = rel.split(sep).filter(p => p.length > 0 && p !== '.')
      let currentPath = root
      for (let i = 0; i < parts.length - 1; i++) {
        signal?.throwIfAborted()
        currentPath = join(currentPath, parts[i]!)
        if (isPathOutside(relative(root, currentPath))) {
          throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
        }
        const dirLstat = await lstatPath(currentPath)
        signal?.throwIfAborted()
        if (dirLstat.isSymbolicLink()) {
          throw this.scopeError('WORKSPACE_PATH_DENIED', 'An ancestor directory is invalid or a symlink.', { reason: 'symlink' })
        }
        if (!dirLstat.isDirectory()) {
          throw this.scopeError('WORKSPACE_PATH_DENIED', 'An ancestor directory is invalid or a symlink.', { reason: 'not-regular-file' })
        }
      }
      signal?.throwIfAborted()
      const targetLstat = await lstatPath(verified.canonical)
      signal?.throwIfAborted()
      if (targetLstat.isSymbolicLink()) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is not a regular file.', { reason: 'symlink' })
      }
      if (directory && !targetLstat.isDirectory()) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is not a directory.', { reason: 'not-regular-file' })
      }
      if (verified.targetIno !== 0 && (targetLstat.dev !== verified.targetDev || targetLstat.ino !== verified.targetIno)) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace directory changed while listing it.', { reason: 'io' })
      }
      signal?.throwIfAborted()
      const canonical = await realpathPath(verified.canonical)
      signal?.throwIfAborted()
      if (process.platform === 'win32') {
        const rootDrive = parse(root).root.toLowerCase()
        const canonicalDrive = parse(canonical).root.toLowerCase()
        if (rootDrive !== canonicalDrive) {
          throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
        }
      }
      if (isPathOutside(relative(root, canonical)) || canonical !== verified.canonical) {
        throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is outside the CodeX workspace.', { reason: 'outside-root' })
      }
    } catch (error) {
      if (signal?.aborted) signal.throwIfAborted()
      if (error instanceof RpcError) throw error
      const reason = (error as NodeJS.ErrnoException)?.code === 'ENOENT' ? 'not-found' : 'io'
      throw this.scopeError('WORKSPACE_PATH_DENIED', 'The requested workspace path is unavailable.', { reason })
    }
  }

}

function isPathOutside(rel: string): boolean {
  if (rel === '..' || isAbsolute(rel)) return true
  if (process.platform === 'win32') {
    return rel.startsWith('..\\') || rel.startsWith('../')
  }
  return rel.startsWith('../')
}

function argsOf(payload: unknown): Record<string, unknown> { const value = isRecord(payload) ? payload : {}; return isRecord(value.args) ? value.args : value }
function toolScope(endpoint: string, args: Record<string, unknown>): unknown {
  const session = args.agentId ?? args.sessionId
  if (!endpoint.startsWith('terminal/')) return args.workspaceFileScopeId ?? session
  // Policy and process dispatch must authorize the same scope; a file scope
  // cannot redirect a terminal call after a different session passed policy.
  if ([args.agentId, args.sessionId, args.workspaceFileScopeId].some(value => value !== undefined && value !== session)) {
    throw new RpcError('PERMISSION_DENIED', 'The terminal scope does not match its session.')
  }
  return session
}
function isRecord(value: unknown): value is Record<string, any> { return typeof value === 'object' && value !== null && !Array.isArray(value) }
function byteOrLineRange(args: Record<string, unknown>): Record<string, unknown> {
  const options = isRecord(args.options) ? args.options : undefined
  if (options !== undefined && isRecord(options.range)) return options.range
  return isRecord(args.range) ? args.range : args
}
function readOffset(args: Record<string, unknown>): number {
  const range = byteOrLineRange(args)
  return typeof range.offset === 'number' && Number.isInteger(range.offset) && range.offset >= 0 ? range.offset : 0
}
function readLimit(args: Record<string, unknown>): number {
  const range = byteOrLineRange(args)
  const value = typeof range.length === 'number' ? range.length : range.limit
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? Math.min(value, MAX_READ_BYTES) : MAX_READ_BYTES
}
