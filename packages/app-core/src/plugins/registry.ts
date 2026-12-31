import type { PluginManifest, PluginStatus, PluginUiMode } from '@ds-harness-remote/protocol'
import {
  groupPluginsByStatus,
  sortPluginManifests,
  type GroupedPluginCatalog,
  type ResolvedHostPluginCatalog,
} from '@ds-harness-remote/client-core'

export const DS_BOT_PLUGIN_ID = 'ds-bot' as const

export interface ClientPluginLaunchContext {
  manifest: PluginManifest
  openDsBot?: () => void
  openDeclarativePlugin?: (pluginId: string, screenId?: string) => void
}

export interface ClientNativePluginEntry {
  pluginId: string
  uiMode: Extract<PluginUiMode, 'custom-native' | 'hybrid'>
  /** Launches the native custom experience for this plugin. */
  launch: (context: ClientPluginLaunchContext) => void
  /** Optional predicate to decide if the native handler is currently available. */
  isAvailable?: (context: ClientPluginLaunchContext) => boolean
}

export type PluginDispatchTarget =
  | {
      kind: 'custom-native'
      entry: ClientNativePluginEntry
      manifest: PluginManifest
    }
  | {
      kind: 'declarative-native'
      manifest: PluginManifest
    }
  | {
      kind: 'blocked'
      reason: Exclude<PluginStatus, 'ready'>
      manifest: PluginManifest
    }

export class ClientPluginRegistry {
  private readonly entries = new Map<string, ClientNativePluginEntry>()

  register(entry: ClientNativePluginEntry): () => void {
    this.entries.set(entry.pluginId, entry)
    return () => {
      if (this.entries.get(entry.pluginId) === entry) {
        this.entries.delete(entry.pluginId)
      }
    }
  }

  unregister(pluginId: string): void {
    this.entries.delete(pluginId)
  }

  get(pluginId: string): ClientNativePluginEntry | undefined {
    return this.entries.get(pluginId)
  }

  has(pluginId: string): boolean {
    return this.entries.has(pluginId)
  }

  list(): ClientNativePluginEntry[] {
    return [...this.entries.values()]
  }
}

export function createClientPluginRegistry(options: { includeBuiltIns?: boolean } = {}): ClientPluginRegistry {
  const registry = new ClientPluginRegistry()
  if (options.includeBuiltIns !== false) {
    registry.register({
      pluginId: DS_BOT_PLUGIN_ID,
      uiMode: 'custom-native',
      isAvailable: context => context.openDsBot !== undefined,
      launch: context => {
        context.openDsBot?.()
      },
    })
  }
  return registry
}

export const clientPluginRegistry = createClientPluginRegistry()

/**
 * Resolves how the mobile client should handle tapping a discovered plugin:
 * - Non-`ready` plugins always resolve to `blocked` (read-only guidance, never remote escalation).
 * - Registered `custom-native` plugins (e.g. `ds-bot`) resolve to their custom native entry.
 * - Unregistered `declarative-native` or `hybrid` plugins (e.g. `dsh-grind` or any third-party plugin)
 *   automatically resolve to the universal declarative native UI host with zero Remote client edits.
 */
export function resolvePluginDispatch(
  manifest: PluginManifest,
  registry: ClientPluginRegistry = clientPluginRegistry,
  context?: Omit<ClientPluginLaunchContext, 'manifest'>,
): PluginDispatchTarget {
  if (manifest.status !== 'ready') {
    return {
      kind: 'blocked',
      reason: manifest.status,
      manifest,
    }
  }

  const registered = registry.get(manifest.pluginId)
  if (registered !== undefined) {
    const launchContext: ClientPluginLaunchContext = {
      manifest,
      ...context,
    }
    if (registered.isAvailable === undefined || registered.isAvailable(launchContext)) {
      if (manifest.uiMode === 'custom-native' || registered.uiMode === 'custom-native') {
        return {
          kind: 'custom-native',
          entry: registered,
          manifest,
        }
      }
      if (manifest.uiMode === 'hybrid' && registered.uiMode === 'hybrid') {
        return {
          kind: 'custom-native',
          entry: registered,
          manifest,
        }
      }
    }
  }

  if (manifest.uiMode === 'custom-native') {
    return {
      kind: 'blocked',
      reason: 'unavailable',
      manifest,
    }
  }

  return {
    kind: 'declarative-native',
    manifest,
  }
}

export interface AppCenterCatalogView {
  supported: boolean
  legacyHost: boolean
  revision?: number
  updatedAt?: number
  plugins: PluginManifest[]
  grouped: GroupedPluginCatalog
}

export function createLegacyDsBotManifest(): PluginManifest {
  return {
    pluginId: DS_BOT_PLUGIN_ID,
    displayName: 'DS Bot',
    description: 'Agent team & bot conversations',
    version: '1.0.0',
    icon: 'bot',
    uiMode: 'custom-native',
    status: 'ready',
    capabilities: [],
    permissionsSummary: {
      readOnly: false,
      allowedMethods: [],
      allowedPathPrefixes: [],
    },
  }
}

/**
 * Builds the App Center view model from the Host's resolved plugin catalog.
 * On legacy Hosts (without `plugin.platform.v1`), preserves DS Bot availability
 * without surfacing errors.
 */
export function buildAppCenterCatalog(
  catalog: ResolvedHostPluginCatalog,
  options: { includeLegacyDsBot?: boolean } = {},
): AppCenterCatalogView {
  const basePlugins = [...catalog.plugins]
  if (
    catalog.legacyHost
    && options.includeLegacyDsBot === true
    && !basePlugins.some(plugin => plugin.pluginId === DS_BOT_PLUGIN_ID)
  ) {
    basePlugins.push(createLegacyDsBotManifest())
  }
  const sorted = sortPluginManifests(basePlugins)
  return {
    supported: catalog.supported,
    legacyHost: catalog.legacyHost,
    ...(catalog.revision !== undefined ? { revision: catalog.revision } : {}),
    ...(catalog.updatedAt !== undefined ? { updatedAt: catalog.updatedAt } : {}),
    plugins: sorted,
    grouped: groupPluginsByStatus(sorted),
  }
}
