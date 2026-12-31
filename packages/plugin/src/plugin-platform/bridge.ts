import {
  MAX_PLUGIN_RPC_RESPONSE_BYTES,
  MAX_SECURE_MESSAGE_BYTES,
  parseDeclarativeUiDocument,
  parsePluginCatalogListRequest,
  parsePluginCatalogListResult,
  parsePluginRpcCallRequest,
  parsePluginRpcCallResult,
  parsePluginUiActionRequest,
  parsePluginUiActionResult,
  parsePluginUiDescribeRequest,
  parsePluginUiDescribeResult,
  type PluginCatalogListResult,
  type PluginCatalogSummary,
  type PluginRpcCallRequest,
  type PluginRpcCallResult,
  type PluginUiActionResult,
  type PluginUiDescribeResult,
} from '@ds-harness-remote/protocol'
import { browserCookie, resolvePluginWebRuntime, type DshWebRuntime } from '../dsh-web-upstream.js'
import { withSignal } from '../plugin-route-dispatcher.js'
import { RpcError } from '../safe-error.js'
import type { PluginPlatformRegistry, ResolvedExecutablePlugin } from './registry.js'
import {
  sanitizeActionResult,
  sanitizeDeclarativeDocument,
  sanitizePluginData,
  toSafePluginError,
} from './sanitize.js'

const DEFAULT_PLUGIN_CALL_TIMEOUT_MS = 30_000
const LOOPBACK_HOSTNAMES = new Set(['127.0.0.1', '::1', '[::1]'])

export interface PluginPlatformBridgeOptions {
  readonly peerDeviceId?: string
  readonly timeoutMs?: number
  readonly resolveWebRuntime?: () => DshWebRuntime | undefined
  readonly fetchImpl?: typeof fetch
  readonly now?: () => number
}

function isLoopbackOrigin(origin: URL): boolean {
  return (origin.protocol === 'http:' || origin.protocol === 'https:')
    && LOOPBACK_HOSTNAMES.has(origin.hostname)
}

function matchesPathPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`)
}

function buildTargetUrl(origin: URL, path: string, query?: Record<string, string | number | boolean>): URL {
  const target = new URL(path, origin)
  if (target.origin !== origin.origin || !LOOPBACK_HOSTNAMES.has(target.hostname)) {
    throw new RpcError('METHOD_NOT_ALLOWED', 'Plugin HTTP target must remain on loopback.')
  }
  if (query !== undefined) {
    for (const [key, value] of Object.entries(query)) {
      target.searchParams.set(key, String(value))
    }
  }
  return target
}

/**
 * Per-connection fail-closed execution & whitelisted loopback forwarding bridge
 * for `plugin.platform.v1`.
 *
 * Security invariants:
 * - Re-checks `AbortSignal`, Host-local authorization, and live fiber/route
 *   ownership before AND after every `await`.
 * - Never exposes authorization mutations over remote RPC.
 * - `plugin.rpc.call` only forwards whitelisted `(method, pathPrefix)` requests
 *   and strictly enforces loopback-only HTTP with redirects rejected.
 * - All responses and errors are deeply sanitized (zero credentials, host paths,
 *   or raw stacks) and bounded in depth & byte length.
 * - Never silently replays write operations (`plugin.ui.action`, POST/PUT/DELETE).
 * - Aborts all in-flight calls immediately on peer disconnect (`closeAll()`) or
 *   Host-local authorization revocation.
 */
export class PluginPlatformBridge {
  private readonly peerController = new AbortController()
  private readonly inFlightByPlugin = new Map<string, Set<AbortController>>()
  private readonly unsubscribeRevocation: () => void
  private readonly timeoutMs: number
  private readonly fetchImpl: typeof fetch
  private readonly now: () => number
  private closed = false

  constructor(
    private readonly registry: PluginPlatformRegistry,
    private readonly options: PluginPlatformBridgeOptions = {},
  ) {
    this.timeoutMs = options.timeoutMs ?? DEFAULT_PLUGIN_CALL_TIMEOUT_MS
    this.fetchImpl = options.fetchImpl ?? fetch
    this.now = options.now ?? (() => Date.now())
    this.unsubscribeRevocation = this.registry.subscribeRevocation(pluginId => {
      this.abortPluginCalls(pluginId)
    })
  }

  describeCatalog(): PluginCatalogSummary | undefined {
    return this.registry.getCatalogSummary()
  }

  closeAll(): void {
    if (this.closed) return
    this.closed = true
    this.unsubscribeRevocation()
    this.peerController.abort(new RpcError('RPC_ABORTED', 'The remote peer disconnected.'))
    for (const controllers of this.inFlightByPlugin.values()) {
      for (const controller of controllers) {
        controller.abort(new RpcError('RPC_ABORTED', 'The remote peer disconnected.'))
      }
    }
    this.inFlightByPlugin.clear()
  }

  async listCatalog(params: unknown): Promise<PluginCatalogListResult> {
    this.assertNotClosed()
    let request
    try {
      request = parsePluginCatalogListRequest(params ?? {})
    } catch {
      throw new RpcError('INVALID_MESSAGE', 'Invalid plugin.catalog.list request.')
    }
    const result = this.registry.getCatalog(request)
    return parsePluginCatalogListResult(result)
  }

  async describeUi(params: unknown): Promise<PluginUiDescribeResult> {
    this.assertNotClosed()
    let request
    try {
      request = parsePluginUiDescribeRequest(params)
    } catch {
      throw new RpcError('INVALID_MESSAGE', 'Invalid plugin.ui.describe request.')
    }

    const entry = this.requireAuthorizedLivePlugin(request.pluginId)
    if (!entry.describeUi) {
      throw new RpcError('FEATURE_NOT_SUPPORTED', 'This plugin does not expose declarative UI.')
    }

    return this.withScopedCall(request.pluginId, async (signal) => {
      this.verifyExecutionGuards(entry, signal)
      const screenId = request.screenId ?? entry.manifest.entryScreen ?? 'home'
      const rawDocument = await withSignal(
        Promise.resolve(entry.describeUi!(screenId, request.params, {
          pluginId: request.pluginId,
          peerDeviceId: this.options.peerDeviceId,
          signal,
        })),
        signal,
      )
      this.verifyExecutionGuards(entry, signal)

      let document
      try {
        document = parseDeclarativeUiDocument(sanitizeDeclarativeDocument(rawDocument))
      } catch {
        throw new RpcError('INVALID_RESPONSE', 'The plugin returned an invalid declarative UI document.')
      }

      return parsePluginUiDescribeResult({
        pluginId: request.pluginId,
        document,
        updatedAt: this.now(),
      })
    })
  }

  async handleAction(params: unknown): Promise<PluginUiActionResult> {
    this.assertNotClosed()
    let request
    try {
      request = parsePluginUiActionRequest(params)
    } catch {
      throw new RpcError('INVALID_MESSAGE', 'Invalid plugin.ui.action request.')
    }

    const entry = this.requireAuthorizedLivePlugin(request.pluginId)
    if (!entry.handleAction) {
      throw new RpcError('FEATURE_NOT_SUPPORTED', 'This plugin does not support declarative UI actions.')
    }

    return this.withScopedCall(request.pluginId, async (signal) => {
      this.verifyExecutionGuards(entry, signal)
      const rawResult = await withSignal(
        Promise.resolve(entry.handleAction!(request, {
          pluginId: request.pluginId,
          peerDeviceId: this.options.peerDeviceId,
          signal,
        })),
        signal,
      )
      this.verifyExecutionGuards(entry, signal)

      try {
        return parsePluginUiActionResult(sanitizeActionResult(rawResult))
      } catch {
        throw new RpcError('INVALID_RESPONSE', 'The plugin returned an invalid declarative UI action result.')
      }
    })
  }

  async callRpc(params: unknown): Promise<PluginRpcCallResult> {
    this.assertNotClosed()
    let request: PluginRpcCallRequest
    try {
      request = parsePluginRpcCallRequest(params)
    } catch {
      throw new RpcError('INVALID_MESSAGE', 'Invalid plugin.rpc.call request.')
    }

    const entry = this.requireAuthorizedLivePlugin(request.pluginId)
    if (entry.manifest.permissionsSummary.readOnly === true && request.method !== 'GET') {
      throw new RpcError('METHOD_NOT_ALLOWED', 'Write operations are not permitted for this read-only plugin.')
    }

    const matchedRoute = entry.rpcRoutes.find(
      route => route.methods.includes(request.method) && matchesPathPrefix(request.path, route.pathPrefix),
    )
    if (!matchedRoute) {
      throw new RpcError('METHOD_NOT_ALLOWED', 'The requested plugin RPC route is not in the plugin allowlist.')
    }

    return this.withScopedCall(request.pluginId, async (signal) => {
      this.verifyExecutionGuards(entry, signal)

      if (matchedRoute.handler) {
        const raw = await withSignal(
          Promise.resolve(matchedRoute.handler(request, {
            pluginId: request.pluginId,
            peerDeviceId: this.options.peerDeviceId,
            signal,
          })),
          signal,
        )
        this.verifyExecutionGuards(entry, signal)
        return this.finalizeRpcResult(raw.status, raw.data, raw.truncated)
      }

      return this.forwardLoopbackHttp(entry, request, signal)
    })
  }

  private async forwardLoopbackHttp(
    entry: ResolvedExecutablePlugin,
    request: PluginRpcCallRequest,
    signal: AbortSignal,
  ): Promise<PluginRpcCallResult> {
    const ctx = this.registry.getContext()
    const runtime = this.options.resolveWebRuntime
      ? this.options.resolveWebRuntime()
      : (ctx ? resolvePluginWebRuntime(ctx) : undefined)
    if (!runtime || !isLoopbackOrigin(runtime.origin)) {
      throw new RpcError('PLUGIN_UNAVAILABLE', 'Local loopback plugin runtime is unavailable.')
    }

    const targetUrl = buildTargetUrl(runtime.origin, request.path, request.query)
    const headers = new Headers({ accept: 'application/json' })
    const cookie = await withSignal(browserCookie(runtime, signal), signal)
    // Re-verify after awaiting cookie acquisition
    this.verifyExecutionGuards(entry, signal)
    headers.set('cookie', cookie)

    const init: RequestInit = {
      method: request.method,
      headers,
      redirect: 'manual',
      signal,
    }
    if (request.method !== 'GET' && request.body !== undefined) {
      headers.set('content-type', 'application/json')
      init.body = JSON.stringify(request.body)
    }

    const response = await withSignal(this.fetchImpl(targetUrl, init), signal)
    // Re-verify after awaiting upstream HTTP response
    this.verifyExecutionGuards(entry, signal)

    // Never follow or allow redirects (prevents SSRF / redirect escaping loopback)
    if (response.status >= 300 && response.status < 400) {
      void response.body?.cancel().catch(() => {})
      throw new RpcError('METHOD_NOT_ALLOWED', 'Redirects are not allowed for plugin RPC calls.')
    }

    if (response.status === 204) {
      void response.body?.cancel().catch(() => {})
      return this.finalizeRpcResult(204, undefined, false)
    }

    const contentType = response.headers.get('content-type') ?? ''
    if (!/^application\/json(?:;|$)/i.test(contentType)) {
      void response.body?.cancel().catch(() => {})
      if (response.status >= 400) {
        return this.finalizeRpcResult(response.status, undefined, false)
      }
      throw new RpcError('INVALID_RESPONSE', 'Plugin HTTP endpoint did not return JSON.')
    }

    const rawBytes = await this.readBoundedBody(response, entry, signal)
    // Re-verify after awaiting response stream completion
    this.verifyExecutionGuards(entry, signal)

    if (rawBytes.byteLength === 0) {
      return this.finalizeRpcResult(response.status, undefined, false)
    }

    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(rawBytes.toString('utf8')) as unknown
    } catch {
      throw new RpcError('INVALID_RESPONSE', 'Plugin HTTP endpoint returned invalid JSON.')
    }

    return this.finalizeRpcResult(response.status, parsedJson, false)
  }

  private async readBoundedBody(
    response: Response,
    entry: ResolvedExecutablePlugin,
    signal: AbortSignal,
  ): Promise<Buffer> {
    const maxBytes = Math.min(MAX_PLUGIN_RPC_RESPONSE_BYTES, MAX_SECURE_MESSAGE_BYTES)
    const reader = response.body?.getReader()
    if (!reader) {
      const text = await withSignal(response.text(), signal)
      const buf = Buffer.from(text, 'utf8')
      if (buf.byteLength > maxBytes) {
        throw new RpcError('RESPONSE_TOO_LARGE', 'Plugin response exceeds the bounded remote limit.')
      }
      return buf
    }

    const chunks: Uint8Array[] = []
    let totalBytes = 0
    try {
      while (true) {
        const { done, value } = await withSignal(reader.read(), signal)
        this.verifyExecutionGuards(entry, signal)
        if (done) break
        if (value) {
          totalBytes += value.byteLength
          if (totalBytes > maxBytes) {
            throw new RpcError('RESPONSE_TOO_LARGE', 'Plugin response exceeds the bounded remote limit.')
          }
          chunks.push(value)
        }
      }
      return Buffer.concat(chunks)
    } finally {
      void reader.cancel().catch(() => {})
    }
  }

  private finalizeRpcResult(status: number, data: unknown, alreadyTruncated = false): PluginRpcCallResult {
    const sanitized = sanitizePluginData(data)
    const truncated = alreadyTruncated || sanitized.truncated
    const result: PluginRpcCallResult = {
      status,
      ...(sanitized.value === undefined ? {} : { data: sanitized.value }),
      ...(truncated ? { truncated: true } : {}),
    }
    try {
      return parsePluginRpcCallResult(result)
    } catch {
      throw new RpcError('INVALID_RESPONSE', 'The plugin returned an invalid RPC response.')
    }
  }

  private requireAuthorizedLivePlugin(pluginId: string): ResolvedExecutablePlugin {
    const entry = this.registry.resolveExecutable(pluginId)
    if (!entry) {
      throw new RpcError('PLUGIN_NOT_FOUND', 'The requested plugin is not installed or active on this Host.')
    }
    if (!entry.isAuthorized()) {
      throw new RpcError('PLUGIN_UNAUTHORIZED', 'This plugin is not authorized for remote access on the Host.')
    }
    if (!entry.isLive()) {
      throw new RpcError('PLUGIN_OFFLINE', 'The requested plugin is no longer active on this Host.')
    }
    return entry
  }

  private verifyExecutionGuards(entry: ResolvedExecutablePlugin, signal: AbortSignal): void {
    if (this.closed || this.peerController.signal.aborted) {
      throw new RpcError('RPC_ABORTED', 'The remote connection was closed.')
    }
    if (!entry.isAuthorized()) {
      throw new RpcError('PLUGIN_UNAUTHORIZED', 'Plugin authorization was revoked on the Host.')
    }
    if (!entry.isLive()) {
      throw new RpcError('PLUGIN_OFFLINE', 'The plugin is no longer active on the Host.')
    }
    if (signal.aborted) {
      const reason = signal.reason
      if (reason instanceof RpcError) throw reason
      if (reason instanceof Error && reason.name === 'TimeoutError') {
        throw new RpcError('RPC_TIMEOUT', 'The plugin request timed out.')
      }
      throw new RpcError('RPC_ABORTED', 'The plugin request was aborted.')
    }
  }

  private assertNotClosed(): void {
    if (this.closed || this.peerController.signal.aborted) {
      throw new RpcError('RPC_ABORTED', 'The remote connection was closed.')
    }
  }

  private abortPluginCalls(pluginId: string): void {
    const controllers = this.inFlightByPlugin.get(pluginId)
    if (!controllers) return
    for (const controller of controllers) {
      controller.abort(new RpcError('PLUGIN_UNAUTHORIZED', 'Plugin authorization was revoked on the Host.'))
    }
    this.inFlightByPlugin.delete(pluginId)
  }

  private async withScopedCall<T>(
    pluginId: string,
    fn: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const callController = new AbortController()
    let set = this.inFlightByPlugin.get(pluginId)
    if (!set) {
      set = new Set()
      this.inFlightByPlugin.set(pluginId, set)
    }
    set.add(callController)

    const timeoutSignal = AbortSignal.timeout(this.timeoutMs)
    const combinedSignal = AbortSignal.any([
      this.peerController.signal,
      callController.signal,
      timeoutSignal,
    ])

    try {
      return await fn(combinedSignal)
    } catch (error) {
      if (callController.signal.aborted && callController.signal.reason instanceof RpcError) {
        throw callController.signal.reason
      }
      if (this.peerController.signal.aborted) {
        throw new RpcError('RPC_ABORTED', 'The remote connection was closed.')
      }
      if (timeoutSignal.aborted) {
        throw new RpcError('RPC_TIMEOUT', 'The plugin request timed out.')
      }
      throw toSafePluginError(error)
    } finally {
      set.delete(callController)
      if (set.size === 0) {
        this.inFlightByPlugin.delete(pluginId)
      }
    }
  }
}

export type PluginPlatformPeer = PluginPlatformBridge
