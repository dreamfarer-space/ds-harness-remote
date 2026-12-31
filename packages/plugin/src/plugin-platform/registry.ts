import type { Context } from '@deepseek-ai/cordis'
import {
  DECLARATIVE_UI_SCHEMA_VERSION,
  MAX_PLUGIN_CATALOG_ENTRIES,
  PLUGIN_CATALOG_SCHEMA_VERSION,
  PLUGIN_DECLARATIVE_UI_CAPABILITY,
  PLUGIN_RPC_BRIDGE_CAPABILITY,
  isSafePluginRpcPath,
  parsePluginCatalogSummary,
  parsePluginManifest,
  pluginRpcHttpMethods,
  pluginSlugSchema,
  type DeclarativeUiDocument,
  type DeclarativeUiParams,
  type PluginCatalogListRequest,
  type PluginCatalogListResult,
  type PluginCatalogSummary,
  type PluginManifest,
  type PluginRpcHttpMethod,
  type PluginStatus,
  type PluginUiActionRequest,
  type PluginUiActionResult,
} from '@ds-harness-remote/protocol'
import { httpOwners, isObservedPrefixRouteActive, listObservedPrefixRoutes, type ObservedPrefixWebRoute } from '../plugin-http.js'
import { BOT_ENDPOINT, isBuiltInPluginPackage } from '../plugin-http-policy.js'
import { sanitizePluginText } from './sanitize.js'
import {
  REMOTE_PLUGIN_CONTRIBUTION_SYMBOL,
  type LocalPluginPlatformEntry,
  type RemotePluginCallContext,
  type RemotePluginContribution,
  type RemotePluginManifestInput,
  type RemotePluginRpcRoute,
} from './types.js'

const VALID_HTTP_METHOD_SET = new Set<string>(pluginRpcHttpMethods)
const GRIND_PACKAGE_PATTERN = /^(?:@[a-z0-9][a-z0-9._-]*\/)?(?:dsh-grind|dsh-diagnostic-tutor)$/i
const DS_BOT_PACKAGE_NAMES = new Set(['ds-bot', 'dsbot-engine'])

interface LoaderLike {
  locate?(fiber: unknown): string | undefined
  resolve?(id: string): { options: { name?: string; disabled?: boolean } }
  entries?(): Iterable<{ options?: { name?: string; disabled?: boolean | null } }>
}

interface CordisReflectImplLike {
  name?: string
  value?: unknown
  ctx?: Context
}

interface RegisteredPluginRecord {
  readonly pluginId: string
  readonly fiber: Context['fiber']
  readonly contribution: RemotePluginContribution
}

export interface ResolvedExecutablePlugin {
  readonly pluginId: string
  readonly manifest: PluginManifest
  readonly builtIn: boolean
  readonly isLive: () => boolean
  readonly isAuthorized: () => boolean
  readonly describeUi?: RemotePluginContribution['describeUi']
  readonly handleAction?: RemotePluginContribution['handleAction']
  readonly rpcRoutes: readonly RemotePluginRpcRoute[]
  readonly httpPrefix?: string
}

export interface PluginPlatformRegistryOptions {
  authorizedPlugins?: readonly string[]
  dsBotEnabled?: boolean
  now?: () => number
}

/** Normalize persisted Host-local authorized plugin IDs (fail-closed on invalid entries). */
export function storedAuthorizedPlugins(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  const unique = new Set<string>()
  for (const item of input) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!pluginSlugSchema.safeParse(trimmed).success) continue
    unique.add(trimmed)
    if (unique.size >= MAX_PLUGIN_CATALOG_ENTRIES) break
  }
  return [...unique].sort((a, b) => a.localeCompare(b))
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isFiberActive(fiber: Context['fiber'] | undefined): boolean {
  return fiber !== undefined && fiber.uid !== null && fiber.state === 2
}

function resolveFiberLoaderPackage(ctx: Context | undefined, fiber: Context['fiber'] | undefined): { name?: string; disabled: boolean } {
  if (!ctx || !fiber) return { disabled: false }
  const loader = ctx.get('loader', false) as LoaderLike | undefined
  if (!loader || typeof loader.locate !== 'function' || typeof loader.resolve !== 'function') {
    return { disabled: false }
  }
  try {
    const id = loader.locate(fiber)
    if (!id) return { disabled: false }
    const resolved = loader.resolve(id)
    return {
      name: typeof resolved?.options?.name === 'string' ? resolved.options.name : undefined,
      disabled: resolved?.options?.disabled === true,
    }
  } catch {
    return { disabled: true }
  }
}

function normalizeRpcRoutes(
  routes: readonly RemotePluginRpcRoute[] | undefined,
  requiredPrefix?: string,
): RemotePluginRpcRoute[] {
  if (!Array.isArray(routes)) return []
  const normalized: RemotePluginRpcRoute[] = []
  for (const route of routes) {
    if (!isPlainRecord(route)) continue
    if (typeof route.pathPrefix !== 'string' || !isSafePluginRpcPath(route.pathPrefix)) continue
    if (requiredPrefix !== undefined
      && route.pathPrefix !== requiredPrefix
      && !route.pathPrefix.startsWith(`${requiredPrefix}/`)) {
      continue
    }
    if (!Array.isArray(route.methods)) continue
    const methods = [...new Set(route.methods.filter(
      (method): method is PluginRpcHttpMethod => typeof method === 'string' && VALID_HTTP_METHOD_SET.has(method),
    ))]
    if (methods.length === 0) continue
    normalized.push({
      methods,
      pathPrefix: route.pathPrefix,
      ...(typeof route.handler === 'function'
        ? { handler: route.handler as RemotePluginRpcRoute['handler'] }
        : {}),
    })
  }
  return normalized
}

function normalizeManifest(
  input: RemotePluginManifestInput,
  status: PluginStatus,
  rpcRoutes: readonly RemotePluginRpcRoute[],
): PluginManifest | undefined {
  try {
    const allowedMethods = input.permissionsSummary?.allowedMethods
      ?? [...new Set(rpcRoutes.flatMap(route => route.methods))]
    const allowedPathPrefixes = input.permissionsSummary?.allowedPathPrefixes
      ?? [...new Set(rpcRoutes.map(route => route.pathPrefix))]
    const readOnly = input.permissionsSummary?.readOnly
      ?? (allowedMethods.length > 0 && allowedMethods.every(method => method === 'GET'))

    const candidate: PluginManifest = {
      pluginId: input.pluginId,
      displayName: sanitizePluginText(input.displayName, 80),
      ...(input.description === undefined ? {} : { description: sanitizePluginText(input.description, 240) }),
      version: input.version,
      ...(input.icon === undefined ? {} : { icon: input.icon }),
      ...(input.category === undefined ? {} : { category: input.category }),
      status,
      uiMode: input.uiMode,
      capabilities: [...new Set(input.capabilities)],
      permissionsSummary: {
        readOnly,
        ...(allowedMethods.length > 0 ? { allowedMethods } : {}),
        ...(allowedPathPrefixes.length > 0 ? { allowedPathPrefixes } : {}),
        ...(input.permissionsSummary?.scopes ? { scopes: [...new Set(input.permissionsSummary.scopes)] } : {}),
        ...(input.permissionsSummary?.notes === undefined
          ? {}
          : { notes: sanitizePluginText(input.permissionsSummary.notes, 200) }),
      },
      ...(input.badge === undefined ? {} : { badge: input.badge }),
      ...(input.entryScreen === undefined ? {} : { entryScreen: input.entryScreen }),
    }
    return parsePluginManifest(candidate)
  } catch {
    return undefined
  }
}

function extractContribution(candidate: unknown): RemotePluginContribution | undefined {
  if (!isPlainRecord(candidate) && typeof candidate !== 'function') return undefined
  const record = candidate as Record<string | symbol, unknown>
  const tagged = record[REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]
    ?? record.dshRemotePlugin
    ?? record.remotePlugin
  const target = isPlainRecord(tagged) ? tagged : (isPlainRecord(candidate) ? candidate : undefined)
  if (!target || !isPlainRecord(target.manifest)) return undefined
  const hasSurface = typeof target.describeUi === 'function'
    || typeof target.handleAction === 'function'
    || Array.isArray(target.rpcRoutes)
  if (!hasSurface) return undefined
  return target as unknown as RemotePluginContribution
}

function buildGrindDeclarativeDocument(prefix: string): DeclarativeUiDocument {
  return {
    version: DECLARATIVE_UI_SCHEMA_VERSION,
    screenId: 'home',
    title: 'Grind',
    subtitle: 'Read-only diagnostic tutor workspace',
    refreshable: true,
    nodes: [
      {
        type: 'banner',
        id: 'grind-mode',
        variant: 'info',
        title: 'Read-only remote bridge active',
        message: 'Grind is exposed through the Host whitelisted read-only bridge.',
      },
      {
        type: 'key-value',
        id: 'grind-summary',
        items: [
          { key: 'Plugin ID', value: 'dsh-grind' },
          { key: 'Route Prefix', value: prefix, monospace: true },
          { key: 'Access Mode', value: 'GET (read-only)' },
        ],
      },
      {
        type: 'action-button',
        id: 'grind-refresh',
        label: 'Refresh status',
        actionId: 'refresh',
        variant: 'secondary',
      },
    ],
  }
}

function createGrindContribution(observed: ObservedPrefixWebRoute): RemotePluginContribution {
  const prefix = observed.path
  return {
    manifest: {
      pluginId: 'dsh-grind',
      displayName: 'Grind',
      description: 'Diagnostic tutor and practice workspace exposed via read-only whitelisted routes.',
      version: '1.0.0',
      icon: 'book',
      category: 'learning',
      uiMode: 'hybrid',
      capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY, PLUGIN_RPC_BRIDGE_CAPABILITY],
      entryScreen: 'home',
      permissionsSummary: {
        readOnly: true,
        allowedMethods: ['GET'],
        allowedPathPrefixes: [prefix],
        notes: 'Read-only whitelisted Grind routes.',
      },
    },
    describeUi: (_screenId: string, _params: DeclarativeUiParams | undefined, _ctx: RemotePluginCallContext) =>
      buildGrindDeclarativeDocument(prefix),
    handleAction: (request: PluginUiActionRequest): PluginUiActionResult => {
      if (request.actionId === 'refresh') {
        return { kind: 'document', document: buildGrindDeclarativeDocument(prefix) }
      }
      return { kind: 'toast', toast: { message: 'Unsupported Grind action.', tone: 'warning' } }
    },
    rpcRoutes: [{ methods: ['GET'], pathPrefix: prefix }],
  }
}

function isDsBotInstalledOrActive(ctx: Context | undefined): { present: boolean; active: boolean } {
  if (!ctx) return { present: false, active: false }
  try {
    if (httpOwners(ctx, BOT_ENDPOINT).get(BOT_ENDPOINT) === 'ds-bot') {
      return { present: true, active: true }
    }
  } catch {
    // Fall through to fiber/loader inspection.
  }

  let present = false
  let active = false
  try {
    for (const runtime of ctx.registry.values()) {
      for (const fiber of runtime.fibers) {
        const pkg = resolveFiberLoaderPackage(ctx, fiber)
        const runtimeName = typeof runtime.name === 'string' ? runtime.name : undefined
        const matches = (pkg.name !== undefined && DS_BOT_PACKAGE_NAMES.has(pkg.name))
          || (runtimeName !== undefined && DS_BOT_PACKAGE_NAMES.has(runtimeName))
        if (!matches) continue
        present = true
        if (isFiberActive(fiber) && !pkg.disabled) {
          active = true
        }
      }
    }
  } catch {
    // Ignore registry traversal issues on minimal contexts.
  }

  if (!present) {
    try {
      const loader = ctx.get('loader', false) as LoaderLike | undefined
      if (loader && typeof loader.entries === 'function') {
        for (const entry of loader.entries()) {
          if (entry.options?.name && DS_BOT_PACKAGE_NAMES.has(entry.options.name)) {
            present = true
            break
          }
        }
      }
    } catch {
      // Ignore loader errors.
    }
  }

  return { present, active }
}

/**
 * Host-side universal plugin discovery & local authorization registry.
 *
 * Security invariants:
 * - All third-party plugins default to `status: 'disabled-on-host'` (fail-closed).
 * - Authorization can ONLY be changed locally on the Host; never exposed to remote RPC.
 * - Live fiber ownership and loader state are re-verified on every snapshot and call.
 */
export class PluginPlatformRegistry {
  private readonly registered = new Map<string, RegisteredPluginRecord>()
  private authorizedPlugins: Set<string>
  private dsBotEnabled: boolean
  private readonly now: () => number
  private revision = 1
  private updatedAt: number
  private lastFingerprint = ''
  private readonly revocationListeners = new Set<(pluginId: string) => void>()

  constructor(
    private readonly ctx?: Context,
    options: PluginPlatformRegistryOptions = {},
  ) {
    this.authorizedPlugins = new Set(storedAuthorizedPlugins(options.authorizedPlugins))
    this.dsBotEnabled = options.dsBotEnabled !== false
    this.now = options.now ?? (() => Date.now())
    this.updatedAt = this.now()
  }

  /**
   * Explicitly register a third-party runtime plugin contribution bound to its
   * Cordis fiber lifecycle. Automatically unregisters when the fiber disposes.
   */
  register(pluginCtx: Context, contribution: RemotePluginContribution): () => Promise<void> {
    const fiber = pluginCtx.fiber
    if (this.ctx !== undefined) {
      const knownFiber = [...this.ctx.registry.values()].some(runtime => [...runtime.fibers].includes(fiber))
      if (!knownFiber) {
        throw new Error('Unknown plugin contribution fiber.')
      }
    }
    if (!isFiberActive(fiber) && fiber.state !== 1) {
      throw new Error('Plugin fiber is not active.')
    }
    const rpcRoutes = normalizeRpcRoutes(contribution.rpcRoutes)
    const preview = normalizeManifest(contribution.manifest, 'disabled-on-host', rpcRoutes)
    if (!preview) {
      throw new Error('Invalid remote plugin manifest.')
    }
    if (preview.pluginId === 'ds-bot') {
      throw new Error('Reserved built-in pluginId cannot be overridden.')
    }
    if (this.registered.has(preview.pluginId)) {
      throw new Error(`Plugin "${preview.pluginId}" is already registered.`)
    }
    const record: RegisteredPluginRecord = {
      pluginId: preview.pluginId,
      fiber,
      contribution,
    }
    return fiber.effect(() => {
      this.registered.set(record.pluginId, record)
      this.bumpRevision()
      return () => {
        if (this.registered.get(record.pluginId) === record) {
          this.registered.delete(record.pluginId)
          this.bumpRevision()
          this.notifyRevocation(record.pluginId)
        }
      }
    }, `plugin-platform: ${record.pluginId}`)
  }

  getAuthorizedPlugins(): string[] {
    return [...this.authorizedPlugins].sort((a, b) => a.localeCompare(b))
  }

  isAuthorized(pluginId: string): boolean {
    if (pluginId === 'ds-bot') return this.dsBotEnabled
    return this.authorizedPlugins.has(pluginId)
  }

  /** Update Host-local authorized third-party plugin IDs. */
  setAuthorizedPlugins(pluginIds: readonly string[]): void {
    const next = new Set(storedAuthorizedPlugins(pluginIds))
    const revoked: string[] = []
    let changed = next.size !== this.authorizedPlugins.size
    for (const previous of this.authorizedPlugins) {
      if (!next.has(previous)) {
        changed = true
        revoked.push(previous)
      }
    }
    if (!changed) {
      for (const candidate of next) {
        if (!this.authorizedPlugins.has(candidate)) {
          changed = true
          break
        }
      }
    }
    if (!changed) return
    this.authorizedPlugins = next
    this.bumpRevision()
    for (const pluginId of revoked) {
      this.notifyRevocation(pluginId)
    }
  }

  setDsBotEnabled(enabled: boolean): void {
    if (this.dsBotEnabled === enabled) return
    this.dsBotEnabled = enabled
    this.bumpRevision()
    if (!enabled) this.notifyRevocation('ds-bot')
  }

  subscribeRevocation(listener: (pluginId: string) => void): () => void {
    this.revocationListeners.add(listener)
    return () => {
      this.revocationListeners.delete(listener)
    }
  }

  getCatalog(request: PluginCatalogListRequest = {}): PluginCatalogListResult {
    const all = this.discoverAll()
    const manifests = all.map(entry => entry.manifest)
    this.syncFingerprint(manifests)
    const plugins = request.includeUnavailable === false
      ? manifests.filter(plugin => plugin.status !== 'unavailable')
      : manifests
    return {
      version: PLUGIN_CATALOG_SCHEMA_VERSION,
      revision: this.revision,
      updatedAt: this.updatedAt,
      plugins,
    }
  }

  getCatalogSummary(): PluginCatalogSummary | undefined {
    const catalog = this.getCatalog({ includeUnavailable: true })
    return parsePluginCatalogSummary({
      version: catalog.version,
      revision: catalog.revision,
      updatedAt: catalog.updatedAt,
      plugins: catalog.plugins,
    })
  }

  listLocalSettingsPlugins(): LocalPluginPlatformEntry[] {
    return this.discoverAll().map(entry => ({
      pluginId: entry.pluginId,
      displayName: entry.manifest.displayName,
      ...(entry.manifest.description === undefined ? {} : { description: entry.manifest.description }),
      version: entry.manifest.version,
      uiMode: entry.manifest.uiMode,
      status: entry.manifest.status,
      authorized: entry.isAuthorized(),
      builtIn: entry.builtIn,
      permissionsSummary: entry.manifest.permissionsSummary,
    }))
  }

  resolveExecutable(pluginId: string): ResolvedExecutablePlugin | undefined {
    return this.discoverAll().find(entry => entry.pluginId === pluginId)
  }

  getContext(): Context | undefined {
    return this.ctx
  }

  private bumpRevision(): void {
    this.revision += 1
    this.updatedAt = this.now()
  }

  private notifyRevocation(pluginId: string): void {
    for (const listener of this.revocationListeners) {
      try {
        listener(pluginId)
      } catch {
        // Revocation observers must not break registry updates.
      }
    }
  }

  private syncFingerprint(manifests: readonly PluginManifest[]): void {
    const fingerprint = JSON.stringify(manifests)
    if (this.lastFingerprint === '') {
      this.lastFingerprint = fingerprint
      return
    }
    if (fingerprint !== this.lastFingerprint) {
      this.lastFingerprint = fingerprint
      this.bumpRevision()
    }
  }

  private discoverAll(): ResolvedExecutablePlugin[] {
    const byId = new Map<string, ResolvedExecutablePlugin>()
    const addEntry = (entry: ResolvedExecutablePlugin) => {
      if (byId.size >= MAX_PLUGIN_CATALOG_ENTRIES || byId.has(entry.pluginId)) return
      byId.set(entry.pluginId, entry)
    }

    // 1. Explicitly registered runtime contributions
    for (const record of this.registered.values()) {
      const loaderInfo = resolveFiberLoaderPackage(this.ctx, record.fiber)
      const live = isFiberActive(record.fiber) && !loaderInfo.disabled
      if (!live) continue
      const rpcRoutes = normalizeRpcRoutes(record.contribution.rpcRoutes)
      const authorized = this.isAuthorized(record.pluginId)
      const status: PluginStatus = authorized ? 'ready' : 'disabled-on-host'
      const manifest = normalizeManifest(record.contribution.manifest, status, rpcRoutes)
      if (!manifest) continue
      addEntry({
        pluginId: manifest.pluginId,
        manifest,
        builtIn: false,
        isLive: () => {
          if (this.registered.get(record.pluginId) !== record) return false
          const currentLoader = resolveFiberLoaderPackage(this.ctx, record.fiber)
          return isFiberActive(record.fiber) && !currentLoader.disabled
        },
        isAuthorized: () => this.isAuthorized(manifest.pluginId),
        describeUi: record.contribution.describeUi?.bind(record.contribution),
        handleAction: record.contribution.handleAction?.bind(record.contribution),
        rpcRoutes,
      })
    }

    // 2. Auto-discovered Cordis runtime service contributions (zero Remote source edits)
    if (this.ctx) {
      const store = (this.ctx.reflect as unknown as { store?: Record<symbol, CordisReflectImplLike> }).store
      if (store && typeof store === 'object') {
        for (const sym of Object.getOwnPropertySymbols(store)) {
          const impl = store[sym]
          if (!impl || !impl.ctx?.fiber) continue
          const fiber = impl.ctx.fiber
          const loaderInfo = resolveFiberLoaderPackage(this.ctx, fiber)
          if (!isFiberActive(fiber) || loaderInfo.disabled) continue
          if (loaderInfo.name && isBuiltInPluginPackage(loaderInfo.name)) continue
          const contribution = extractContribution(impl.value)
          if (!contribution) continue
          const rpcRoutes = normalizeRpcRoutes(contribution.rpcRoutes)
          const pluginId = contribution.manifest.pluginId
          if (pluginId === 'ds-bot' || byId.has(pluginId)) continue
          const status: PluginStatus = this.isAuthorized(pluginId) ? 'ready' : 'disabled-on-host'
          const manifest = normalizeManifest(contribution.manifest, status, rpcRoutes)
          if (!manifest) continue
          const expectedValue = impl.value
          addEntry({
            pluginId: manifest.pluginId,
            manifest,
            builtIn: false,
            isLive: () => {
              const currentStore = (this.ctx?.reflect as unknown as { store?: Record<symbol, CordisReflectImplLike> }).store
              const currentImpl = currentStore?.[sym]
              if (!currentImpl || currentImpl.value !== expectedValue || currentImpl.ctx?.fiber !== fiber) return false
              const currentLoader = resolveFiberLoaderPackage(this.ctx, fiber)
              return isFiberActive(fiber) && !currentLoader.disabled
            },
            isAuthorized: () => this.isAuthorized(manifest.pluginId),
            describeUi: contribution.describeUi?.bind(contribution),
            handleAction: contribution.handleAction?.bind(contribution),
            rpcRoutes,
          })
        }
      }

      // 3. Auto-discovered Cordis WebServer `kind: 'prefix'` HTTP route plugins & Grind
      for (const observed of listObservedPrefixRoutes(this.ctx)) {
        if (isBuiltInPluginPackage(observed.packageName)) continue
        const routeContribution = extractContribution(observed.route)
          ?? extractContribution(observed.route.handler)
          ?? extractContribution(observed.route.resource)

        if (routeContribution) {
          const rpcRoutes = normalizeRpcRoutes(
            routeContribution.rpcRoutes ?? (isSafePluginRpcPath(observed.path)
              ? [{ methods: ['GET'], pathPrefix: observed.path }]
              : []),
            observed.path,
          )
          const pluginId = routeContribution.manifest.pluginId
          if (pluginId === 'ds-bot' || byId.has(pluginId)) continue
          const status: PluginStatus = this.isAuthorized(pluginId) ? 'ready' : 'disabled-on-host'
          const manifest = normalizeManifest(routeContribution.manifest, status, rpcRoutes)
          if (!manifest) continue
          addEntry({
            pluginId: manifest.pluginId,
            manifest,
            builtIn: false,
            isLive: () => this.ctx !== undefined
              && isObservedPrefixRouteActive(this.ctx, observed.route, observed.packageName),
            isAuthorized: () => this.isAuthorized(manifest.pluginId),
            describeUi: routeContribution.describeUi?.bind(routeContribution),
            handleAction: routeContribution.handleAction?.bind(routeContribution),
            rpcRoutes,
            httpPrefix: observed.path,
          })
          continue
        }

        // Grind (`dsh-grind` / `dsh-diagnostic-tutor`) automatic hybrid compatibility
        if (GRIND_PACKAGE_PATTERN.test(observed.packageName) && isSafePluginRpcPath(observed.path) && !byId.has('dsh-grind')) {
          const grindContribution = createGrindContribution(observed)
          const rpcRoutes = normalizeRpcRoutes(grindContribution.rpcRoutes, observed.path)
          const status: PluginStatus = this.isAuthorized('dsh-grind') ? 'ready' : 'disabled-on-host'
          const manifest = normalizeManifest(grindContribution.manifest, status, rpcRoutes)
          if (!manifest) continue
          addEntry({
            pluginId: manifest.pluginId,
            manifest,
            builtIn: false,
            isLive: () => this.ctx !== undefined
              && isObservedPrefixRouteActive(this.ctx, observed.route, observed.packageName),
            isAuthorized: () => this.isAuthorized('dsh-grind'),
            describeUi: grindContribution.describeUi,
            handleAction: grindContribution.handleAction,
            rpcRoutes,
            httpPrefix: observed.path,
          })
        }
      }

      // 4. Built-in DS Bot compatibility entry (`custom-native`, preserves existing channel)
      const dsBot = isDsBotInstalledOrActive(this.ctx)
      if (dsBot.present && !byId.has('ds-bot')) {
        const status: PluginStatus = !this.dsBotEnabled
          ? 'disabled-on-host'
          : dsBot.active ? 'ready' : 'unavailable'
        const manifest = normalizeManifest({
          pluginId: 'ds-bot',
          displayName: 'DS Bot',
          description: 'Built-in DS Bot native workspace and team channel.',
          version: '1.0.0',
          icon: 'bot',
          category: 'communication',
          uiMode: 'custom-native',
          capabilities: ['custom-native.v1'],
          permissionsSummary: {
            readOnly: false,
            allowedMethods: ['POST'],
            allowedPathPrefixes: ['/api/bot'],
            notes: 'Built-in DS Bot native channel.',
          },
        }, status, [])
        if (manifest) {
          addEntry({
            pluginId: 'ds-bot',
            manifest,
            builtIn: true,
            isLive: () => isDsBotInstalledOrActive(this.ctx).active,
            isAuthorized: () => this.dsBotEnabled,
            rpcRoutes: [],
          })
        }
      }
    }

    return [...byId.values()].sort((a, b) => a.pluginId.localeCompare(b.pluginId))
  }
}
