import type {
  DeclarativeUiDocument,
  DeclarativeUiParams,
  PluginManifest,
  PluginStatus,
  PluginUiActionRequest,
  PluginUiActionResult,
} from '@ds-harness-remote/protocol'

/**
 * Standard symbol a third-party DSH plugin can attach to a Cordis service to
 * opt into automatic declarative UI discovery without modifying
 * `ds-harness-remote` source code.
 */
export const REMOTE_PLUGIN_CONTRIBUTION_SYMBOL = Symbol.for('dsh.remote.plugin.v1')

export interface RemotePluginCallContext {
  readonly pluginId: string
  readonly packageName: string
  readonly peerDeviceId?: string
  readonly signal: AbortSignal
}

export type RemotePluginManifestInput = Omit<PluginManifest, 'status' | 'packageName'> & {
  status?: PluginStatus
}

/**
 * Standard DSH Remote declarative UI plugin contribution interface.
 *
 * Security & authorization model:
 * - Discovered automatically from active Cordis services carrying
 *   `REMOTE_PLUGIN_CONTRIBUTION_SYMBOL` (or registered explicitly via
 *   `PluginPlatformRegistry.register()`).
 * - Ownership is bound to the real Cordis fiber & Loader `packageName`.
 * - Every executable UI surface (`ui <pluginId>/describe` and each declared
 *   `ui <pluginId>/action/<actionId>`) stays fail-closed until explicitly
 *   granted in the Host's unified `remoteRpcPluginGrants` snapshot.
 */
export interface RemotePluginContribution {
  readonly manifest: RemotePluginManifestInput
  /** Explicit list of executable `actionId`s exposed by `handleAction`. */
  readonly actions?: readonly string[]
  describeUi?(
    screenId: string,
    params: DeclarativeUiParams | undefined,
    context: RemotePluginCallContext,
  ): Promise<DeclarativeUiDocument> | DeclarativeUiDocument
  handleAction?(
    request: PluginUiActionRequest,
    context: RemotePluginCallContext,
  ): Promise<PluginUiActionResult> | PluginUiActionResult
}
