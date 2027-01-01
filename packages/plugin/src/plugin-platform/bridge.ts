import {
  formatPluginUiActionEndpoint,
  parseDeclarativeUiDocument,
  parsePluginCatalogListRequest,
  parsePluginCatalogListResult,
  parsePluginUiActionRequest,
  parsePluginUiActionResult,
  parsePluginUiDescribeRequest,
  parsePluginUiDescribeResult,
  type PluginCatalogListResult,
  type PluginCatalogSummary,
  type PluginUiActionResult,
  type PluginUiDescribeResult,
} from '@ds-harness-remote/protocol'
import { withSignal } from '../plugin-route-dispatcher.js'
import { RpcError } from '../safe-error.js'
import type { PluginPlatformRegistry, ResolvedExecutablePlugin } from './registry.js'
import {
  sanitizeActionResult,
  sanitizeDeclarativeDocument,
  toSafePluginError,
} from './sanitize.js'

const DEFAULT_PLUGIN_CALL_TIMEOUT_MS = 30_000

interface InFlightPluginCall {
  readonly entry: ResolvedExecutablePlugin
  readonly endpoint: string
  readonly controller: AbortController
}

export interface PluginPlatformBridgeOptions {
  readonly peerDeviceId?: string
  readonly timeoutMs?: number
  readonly now?: () => number
}

/**
 * Per-connection fail-closed execution bridge for `plugin.platform.v1`
 * declarative UI methods (`plugin.catalog.list`, `plugin.ui.describe`,
 * `plugin.ui.action`).
 *
 * Security invariants:
 * - Authorization is checked against the unified Host `RemoteRpcPolicy`
 *   (`(packageName, exact ui endpoint)`) before AND after every `await`.
 * - Never exposes authorization mutations over remote RPC.
 * - Never proxies arbitrary HTTP/loopback routes (HTTP/RPC/stream transport
 *   stays on upstream `plugin.route.call` / `harness.remote.call` / `plugin.stream.v1`).
 * - All responses and errors are deeply sanitized (zero credentials, host paths,
 *   or raw stacks) and bounded in depth & byte length.
 * - Never silently replays write operations (`plugin.ui.action`).
 * - Aborts affected in-flight calls immediately on peer disconnect (`closeAll()`),
 *   plugin unregister/disable, or Host-local authorization revocation.
 */
export class PluginPlatformBridge {
  private readonly peerController = new AbortController()
  private readonly inFlight = new Set<InFlightPluginCall>()
  private readonly unsubscribeRevocation: () => void
  private readonly timeoutMs: number
  private readonly now: () => number
  private closed = false

  constructor(
    private readonly registry: PluginPlatformRegistry,
    private readonly options: PluginPlatformBridgeOptions = {},
  ) {
    this.timeoutMs = options.timeoutMs ?? DEFAULT_PLUGIN_CALL_TIMEOUT_MS
    this.now = options.now ?? (() => Date.now())
    this.unsubscribeRevocation = this.registry.subscribeRevocation(pluginId => {
      this.revalidateInFlight(pluginId)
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
    for (const call of this.inFlight) {
      call.controller.abort(new RpcError('RPC_ABORTED', 'The remote peer disconnected.'))
    }
    this.inFlight.clear()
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

    const entry = this.requireLivePlugin(request.pluginId)
    if (!entry.isDescribeAuthorized()) {
      throw new RpcError('PLUGIN_UNAUTHORIZED', 'This plugin is not authorized for remote UI access on the Host.')
    }

    return this.withScopedCall(entry, entry.describeEndpoint, async (signal) => {
      this.verifyExecutionGuards(entry, entry.describeEndpoint, signal)
      const screenId = request.screenId ?? entry.manifest.entryScreen ?? 'home'
      const rawDocument = await withSignal(
        Promise.resolve(entry.describeUi(screenId, request.params, {
          pluginId: request.pluginId,
          packageName: entry.packageName,
          peerDeviceId: this.options.peerDeviceId,
          signal,
        })),
        signal,
      )
      this.verifyExecutionGuards(entry, entry.describeEndpoint, signal)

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

    const entry = this.requireLivePlugin(request.pluginId)
    if (!entry.handleAction) {
      throw new RpcError('FEATURE_NOT_SUPPORTED', 'This plugin does not support declarative UI actions.')
    }
    if (!entry.isActionAuthorized(request.actionId)) {
      throw new RpcError('PLUGIN_UNAUTHORIZED', 'This plugin action is not authorized on the Host.')
    }
    const actionEndpoint = formatPluginUiActionEndpoint(request.pluginId, request.actionId)

    return this.withScopedCall(entry, actionEndpoint, async (signal) => {
      this.verifyExecutionGuards(entry, actionEndpoint, signal)
      const rawResult = await withSignal(
        Promise.resolve(entry.handleAction!(request, {
          pluginId: request.pluginId,
          packageName: entry.packageName,
          peerDeviceId: this.options.peerDeviceId,
          signal,
        })),
        signal,
      )
      this.verifyExecutionGuards(entry, actionEndpoint, signal)

      try {
        return parsePluginUiActionResult(sanitizeActionResult(rawResult))
      } catch {
        throw new RpcError('INVALID_RESPONSE', 'The plugin returned an invalid declarative UI action result.')
      }
    })
  }

  private requireLivePlugin(pluginId: string): ResolvedExecutablePlugin {
    const entry = this.registry.resolveExecutable(pluginId)
    if (!entry) {
      throw new RpcError('PLUGIN_NOT_FOUND', 'The requested plugin is not installed or active on this Host.')
    }
    if (!entry.isLive()) {
      throw new RpcError('PLUGIN_OFFLINE', 'The requested plugin is no longer active on this Host.')
    }
    return entry
  }

  private verifyExecutionGuards(entry: ResolvedExecutablePlugin, endpoint: string, signal: AbortSignal): void {
    if (this.closed || this.peerController.signal.aborted) {
      throw new RpcError('RPC_ABORTED', 'The remote connection was closed.')
    }
    if (!entry.isLive()) {
      throw new RpcError('PLUGIN_OFFLINE', 'The plugin is no longer active on the Host.')
    }
    if (!entry.isEndpointAuthorized(endpoint)) {
      throw new RpcError('PLUGIN_UNAUTHORIZED', 'Plugin authorization was revoked on the Host.')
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

  private revalidateInFlight(pluginId?: string): void {
    for (const call of [...this.inFlight]) {
      if (pluginId !== undefined && call.entry.pluginId !== pluginId) continue
      if (!call.entry.isLive()) {
        call.controller.abort(new RpcError('PLUGIN_OFFLINE', 'The plugin is no longer active on the Host.'))
        this.inFlight.delete(call)
      } else if (!call.entry.isEndpointAuthorized(call.endpoint)) {
        call.controller.abort(new RpcError('PLUGIN_UNAUTHORIZED', 'Plugin authorization was revoked on the Host.'))
        this.inFlight.delete(call)
      }
    }
  }

  private async withScopedCall<T>(
    entry: ResolvedExecutablePlugin,
    endpoint: string,
    fn: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    const callController = new AbortController()
    const record: InFlightPluginCall = { entry, endpoint, controller: callController }
    this.inFlight.add(record)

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
      this.inFlight.delete(record)
    }
  }
}

export type PluginPlatformPeer = PluginPlatformBridge
