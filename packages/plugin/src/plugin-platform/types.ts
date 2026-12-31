import type {
  DeclarativeUiDocument,
  DeclarativeUiParams,
  PluginManifest,
  PluginPermissionsSummary,
  PluginRpcCallRequest,
  PluginRpcCallResult,
  PluginRpcHttpMethod,
  PluginStatus,
  PluginUiActionRequest,
  PluginUiActionResult,
  PluginUiMode,
} from '@ds-harness-remote/protocol'

/**
 * Standard symbol a third-party DSH plugin can attach to a Cordis service or
 * WebServer prefix route handler to opt into automatic discovery without
 * modifying `ds-harness-remote` source code.
 */
export const REMOTE_PLUGIN_CONTRIBUTION_SYMBOL = Symbol.for('dsh.remote.plugin.v1')

export interface RemotePluginCallContext {
  readonly pluginId: string
  readonly peerDeviceId?: string
  readonly signal: AbortSignal
}

export interface RemotePluginRpcRoute {
  readonly methods: readonly PluginRpcHttpMethod[]
  readonly pathPrefix: string
  readonly handler?: (
    request: PluginRpcCallRequest,
    context: RemotePluginCallContext,
  ) => Promise<PluginRpcCallResult> | PluginRpcCallResult
}

export type RemotePluginManifestInput = Omit<PluginManifest, 'status'> & {
  status?: PluginStatus
}

/**
 * Standard DSH Remote plugin contribution interface.
 * Third-party plugins implementing this interface on a Cordis service or
 * registering via `PluginPlatformRegistry.register()` are discovered
 * automatically and stay fail-closed (`disabled-on-host`) until explicitly
 * authorized locally on the Host.
 */
export interface RemotePluginContribution {
  readonly manifest: RemotePluginManifestInput
  describeUi?(
    screenId: string,
    params: DeclarativeUiParams | undefined,
    context: RemotePluginCallContext,
  ): Promise<DeclarativeUiDocument> | DeclarativeUiDocument
  handleAction?(
    request: PluginUiActionRequest,
    context: RemotePluginCallContext,
  ): Promise<PluginUiActionResult> | PluginUiActionResult
  readonly rpcRoutes?: readonly RemotePluginRpcRoute[]
}

/** Host-local settings UI summary for a discovered plugin. */
export interface LocalPluginPlatformEntry {
  pluginId: string
  displayName: string
  description?: string
  version: string
  uiMode: PluginUiMode
  status: PluginStatus
  authorized: boolean
  builtIn: boolean
  permissionsSummary: PluginPermissionsSummary
}
