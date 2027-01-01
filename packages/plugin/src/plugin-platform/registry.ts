import type { Context } from '@deepseek-ai/cordis'
import {
  DECLARATIVE_UI_SCHEMA_VERSION,
  MAX_PLUGIN_CATALOG_ENTRIES,
  PLUGIN_CATALOG_SCHEMA_VERSION,
  PLUGIN_DECLARATIVE_UI_CAPABILITY,
  formatPluginUiActionEndpoint,
  formatPluginUiDescribeEndpoint,
  isValidPluginUiEndpoint,
  parsePluginCatalogSummary,
  parsePluginManifest,
  pluginSlugSchema,
  type PluginCatalogListRequest,
  type PluginCatalogListResult,
  type PluginCatalogSummary,
  type PluginManifest,
  type PluginStatus,
} from '@ds-harness-remote/protocol'
import { isBuiltInPluginPackage } from '../plugin-http-policy.js'
import type { RemoteRpcCatalog, RemoteRpcPolicy } from '../remote-rpc-plugins.js'
import { sanitizePluginText } from './sanitize.js'
import {
  REMOTE_PLUGIN_CONTRIBUTION_SYMBOL,
  type RemotePluginContribution,
  type RemotePluginManifestInput,
} from './types.js'

const PACKAGE_NAME_RE = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
const RESERVED_PLUGIN_IDS = new Set([
  'ds-bot',
  'dsh-grind',
  'dsh-diagnostic-tutor',
  'usage-quota',
])

interface LoaderLike {
  locate?(fiber: unknown): string | undefined
  resolve?(id: string): { options: { name?: string; disabled?: boolean } }
}

interface CordisReflectImplLike {
  name?: string
  value?: unknown
  ctx?: Context
}

interface RegisteredPluginRecord {
  readonly pluginId: string
  readonly packageName: string
  readonly fiber: Context['fiber']
  readonly contribution: RemotePluginContribution
}

interface DiscoveredPluginCandidate {
  readonly pluginId: string
  readonly packageName: string
  readonly contribution: RemotePluginContribution
  readonly declaredActions: readonly string[]
  readonly describeEndpoint: string
  readonly allEndpoints: readonly string[]
  readonly isLive: () => boolean
}

export interface ResolvedExecutablePlugin {
  readonly pluginId: string
  readonly packageName: string
  readonly manifest: PluginManifest
  readonly describeEndpoint: string
  readonly declaredActions: readonly string[]
  readonly isLive: () => boolean
  readonly isDescribeAuthorized: () => boolean
  readonly isActionAuthorized: (actionId: string) => boolean
  readonly isEndpointAuthorized: (endpoint: string) => boolean
  readonly describeUi: NonNullable<RemotePluginContribution['describeUi']>
  readonly handleAction?: RemotePluginContribution['handleAction']
}

export interface PluginPlatformRegistryOptions {
  now?: () => number
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isKnownCordisFiber(ctx: Context | undefined, fiber: Context['fiber'] | undefined): boolean {
  if (!ctx || !fiber) return false
  try {
    return [...ctx.registry.values()].some(runtime => [...runtime.fibers].includes(fiber))
  } catch {
    return false
  }
}

function isFiberLive(fiber: Context['fiber'] | undefined, allowStarting = false): boolean {
  if (!fiber || fiber.uid === null) return false
  return allowStarting ? (fiber.state === 1 || fiber.state === 2) : fiber.state === 2
}

function resolveVerifiedPackageName(
  ctx: Context | undefined,
  fiber: Context['fiber'] | undefined,
  allowStarting = false,
): string | undefined {
  if (!ctx || !fiber || !isFiberLive(fiber, allowStarting) || !isKnownCordisFiber(ctx, fiber)) {
    return undefined
  }
  const loader = ctx.get('loader', false) as LoaderLike | undefined
  if (!loader || typeof loader.locate !== 'function' || typeof loader.resolve !== 'function') {
    return undefined
  }
  try {
    const id = loader.locate(fiber)
    if (!id) return undefined
    const resolved = loader.resolve(id)
    if (resolved?.options?.disabled === true) return undefined
    const name = resolved?.options?.name
    if (typeof name !== 'string' || name.length > 214 || !PACKAGE_NAME_RE.test(name)) return undefined
    if (isBuiltInPluginPackage(name)) return undefined
    return name
  } catch {
    return undefined
  }
}

function extractTaggedContribution(candidate: unknown): RemotePluginContribution | undefined {
  if (!isPlainRecord(candidate) && typeof candidate !== 'function') return undefined
  const record = candidate as Record<string | symbol, unknown>
  const tagged = record[REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]
  if (!isPlainRecord(tagged) || !isPlainRecord(tagged.manifest)) return undefined
  if (typeof tagged.describeUi !== 'function') return undefined
  return tagged as unknown as RemotePluginContribution
}

function normalizeDeclaredActions(pluginId: string, actions: readonly string[] | undefined): string[] {
  if (!Array.isArray(actions)) return []
  const unique = new Set<string>()
  for (const actionId of actions) {
    if (typeof actionId !== 'string') continue
    const trimmed = actionId.trim()
    if (!pluginSlugSchema.safeParse(trimmed).success) continue
    if (!isValidPluginUiEndpoint(formatPluginUiActionEndpoint(pluginId, trimmed))) continue
    unique.add(trimmed)
  }
  return [...unique].sort((a, b) => a.localeCompare(b))
}

function normalizeManifest(
  input: RemotePluginManifestInput,
  packageName: string,
  status: PluginStatus,
  declaredActions: readonly string[],
  grantedEndpoints: readonly string[],
  pendingEndpoints: readonly string[],
): PluginManifest | undefined {
  try {
    const readOnly = declaredActions.length === 0
      ? true
      : (input.permissionsSummary?.readOnly ?? false)
    const capabilities = [...new Set([...input.capabilities, PLUGIN_DECLARATIVE_UI_CAPABILITY])]

    const candidate: PluginManifest = {
      pluginId: input.pluginId,
      packageName,
      displayName: sanitizePluginText(input.displayName, 80),
      ...(input.description === undefined ? {} : { description: sanitizePluginText(input.description, 240) }),
      version: input.version,
      uiProtocolVersion: DECLARATIVE_UI_SCHEMA_VERSION,
      ...(input.icon === undefined ? {} : { icon: input.icon }),
      ...(input.category === undefined ? {} : { category: input.category }),
      status,
      uiMode: input.uiMode,
      capabilities,
      permissionsSummary: {
        readOnly,
        ...(declaredActions.length > 0 ? { declaredActions: [...declaredActions] } : {}),
        ...(grantedEndpoints.length > 0 ? { grantedEndpoints: [...grantedEndpoints] } : {}),
        ...(pendingEndpoints.length > 0 ? { pendingEndpoints: [...pendingEndpoints] } : {}),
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

/**
 * Host-side universal declarative plugin discovery registry.
 *
 * Security invariants:
 * - Authorization is unified with `RemoteRpcCatalog` + `RemoteRpcPolicy`
 *   (`remoteRpcPluginGrants`) using exact `(packageName, ui <pluginId>/...)`
 *   endpoint snapshots. No separate `authorizedPlugins` store exists.
 * - Every plugin must be backed by a real Cordis fiber in `ctx.registry` and a
 *   verified, enabled, non-built-in Loader `packageName`.
 * - Self-declared manifest fields never grant capability; new actions added on
 *   plugin upgrade remain pending and fail-closed until explicitly granted.
 * - Duplicate `pluginId` claims across packages fail closed (both excluded).
 */
export class PluginPlatformRegistry {
  private readonly registered = new Map<string, RegisteredPluginRecord>()
  private readonly now: () => number
  private revision = 1
  private updatedAt: number
  private lastFingerprint = ''
  private readonly revocationListeners = new Set<(pluginId?: string) => void>()

  private catalog?: RemoteRpcCatalog
  private getPolicy?: () => RemoteRpcPolicy

  constructor(
    private readonly ctx?: Context,
    catalog?: RemoteRpcCatalog,
    getPolicy?: () => RemoteRpcPolicy,
    options: PluginPlatformRegistryOptions = {},
  ) {
    this.now = options.now ?? (() => Date.now())
    this.updatedAt = this.now()
    this.bindPolicy(catalog, getPolicy)
  }

  bindPolicy(catalog: RemoteRpcCatalog | undefined, getPolicy: (() => RemoteRpcPolicy) | undefined): void {
    this.catalog = catalog
    this.getPolicy = getPolicy
    this.catalog?.setUiEndpointSource(() => this.collectUiEndpointOwners())
  }

  /**
   * Explicitly register a third-party declarative UI contribution bound to its
   * Cordis fiber lifecycle. Automatically unregisters when the fiber disposes.
   */
  register(pluginCtx: Context, contribution: RemotePluginContribution): () => Promise<void> {
    if (!this.ctx) {
      throw new Error('Plugin platform registry requires a Cordis host context.')
    }
    const fiber = pluginCtx.fiber
    const packageName = resolveVerifiedPackageName(this.ctx, fiber, true)
    if (!packageName) {
      throw new Error('Unknown or unauthorized plugin contribution fiber.')
    }
    if (typeof contribution.describeUi !== 'function') {
      throw new Error('Remote plugin contribution must provide describeUi.')
    }
    const pluginId = contribution.manifest?.pluginId
    if (typeof pluginId !== 'string' || !pluginSlugSchema.safeParse(pluginId).success) {
      throw new Error('Invalid remote pluginId.')
    }
    if (RESERVED_PLUGIN_IDS.has(pluginId)) {
      throw new Error('Reserved built-in pluginId cannot be overridden.')
    }
    const describeEndpoint = formatPluginUiDescribeEndpoint(pluginId)
    if (!isValidPluginUiEndpoint(describeEndpoint)) {
      throw new Error('Invalid plugin UI describe endpoint.')
    }
    const declaredActions = normalizeDeclaredActions(pluginId, contribution.actions)
    const preview = normalizeManifest(
      contribution.manifest,
      packageName,
      'disabled-on-host',
      declaredActions,
      [],
      [describeEndpoint, ...declaredActions.map(actionId => formatPluginUiActionEndpoint(pluginId, actionId))],
    )
    if (!preview) {
      throw new Error('Invalid remote plugin manifest.')
    }
    if (this.registered.has(preview.pluginId)) {
      throw new Error(`Plugin "${preview.pluginId}" is already registered.`)
    }

    const record: RegisteredPluginRecord = {
      pluginId: preview.pluginId,
      packageName,
      fiber,
      contribution,
    }
    return fiber.effect(() => {
      this.registered.set(record.pluginId, record)
      this.bumpRevision()
      this.catalog?.revalidateUi()
      return () => {
        if (this.registered.get(record.pluginId) === record) {
          this.registered.delete(record.pluginId)
          this.bumpRevision()
          this.notifyRevocation(record.pluginId)
          this.catalog?.revalidateUi()
        }
      }
    }, `plugin-platform: ${record.pluginId}`)
  }

  /**
   * Subscribe to plugin unregister and Host policy revalidation events.
   * Passing `undefined` as `pluginId` indicates a global policy recheck.
   */
  subscribeRevocation(listener: (pluginId?: string) => void): () => void {
    this.revocationListeners.add(listener)
    const onPolicyChange = () => {
      this.bumpRevision()
      listener(undefined)
    }
    this.catalog?.uiChecks.add(onPolicyChange)
    return () => {
      this.revocationListeners.delete(listener)
      this.catalog?.uiChecks.delete(onPolicyChange)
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

  private notifyRevocation(pluginId?: string): void {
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

  /**
   * Supply exact `ui <pluginId>/... -> packageName` ownership to `RemoteRpcCatalog`
   * so Host Settings displays and grants declarative plugin endpoints through
   * the single unified `remoteRpcPluginGrants` snapshot model.
   */
  private collectUiEndpointOwners(): Map<string, string> {
    const owners = new Map<string, string>()
    for (const candidate of this.discoverCandidates()) {
      for (const endpoint of candidate.allEndpoints) {
        owners.set(endpoint, owners.has(endpoint) ? '' : candidate.packageName)
      }
    }
    return owners
  }

  private discoverCandidates(): DiscoveredPluginCandidate[] {
    if (!this.ctx) return []
    const byId = new Map<string, DiscoveredPluginCandidate>()
    const conflictedIds = new Set<string>()

    const addCandidate = (candidate: DiscoveredPluginCandidate) => {
      if (RESERVED_PLUGIN_IDS.has(candidate.pluginId)) return
      if (conflictedIds.has(candidate.pluginId)) return
      const existing = byId.get(candidate.pluginId)
      if (existing) {
        // Fail closed on duplicate pluginId claims across providers/packages.
        if (existing.packageName !== candidate.packageName) {
          byId.delete(candidate.pluginId)
          conflictedIds.add(candidate.pluginId)
        }
        return
      }
      if (byId.size >= MAX_PLUGIN_CATALOG_ENTRIES) return
      byId.set(candidate.pluginId, candidate)
    }

    // 1. Explicitly registered runtime contributions
    for (const record of this.registered.values()) {
      const currentPackage = resolveVerifiedPackageName(this.ctx, record.fiber)
      if (!currentPackage || currentPackage !== record.packageName) continue
      const describeEndpoint = formatPluginUiDescribeEndpoint(record.pluginId)
      if (!isValidPluginUiEndpoint(describeEndpoint)) continue
      const declaredActions = normalizeDeclaredActions(record.pluginId, record.contribution.actions)
      const allEndpoints = [
        describeEndpoint,
        ...declaredActions.map(actionId => formatPluginUiActionEndpoint(record.pluginId, actionId)),
      ]
      addCandidate({
        pluginId: record.pluginId,
        packageName: record.packageName,
        contribution: record.contribution,
        declaredActions,
        describeEndpoint,
        allEndpoints,
        isLive: () => {
          if (this.registered.get(record.pluginId) !== record) return false
          return resolveVerifiedPackageName(this.ctx, record.fiber) === record.packageName
        },
      })
    }

    // 2. Auto-discovered Cordis runtime service contributions via Symbol.for('dsh.remote.plugin.v1')
    const store = (this.ctx.reflect as unknown as { store?: Record<symbol, CordisReflectImplLike> }).store
    if (store && typeof store === 'object') {
      for (const sym of Object.getOwnPropertySymbols(store)) {
        const impl = store[sym]
        const fiber = impl?.ctx?.fiber
        if (!impl || !fiber) continue
        const packageName = resolveVerifiedPackageName(this.ctx, fiber)
        if (!packageName) continue
        const contribution = extractTaggedContribution(impl.value)
        if (!contribution) continue
        const pluginId = contribution.manifest.pluginId
        if (typeof pluginId !== 'string' || !pluginSlugSchema.safeParse(pluginId).success) continue
        const describeEndpoint = formatPluginUiDescribeEndpoint(pluginId)
        if (!isValidPluginUiEndpoint(describeEndpoint)) continue
        const declaredActions = normalizeDeclaredActions(pluginId, contribution.actions)
        const allEndpoints = [
          describeEndpoint,
          ...declaredActions.map(actionId => formatPluginUiActionEndpoint(pluginId, actionId)),
        ]
        const expectedValue = impl.value
        addCandidate({
          pluginId,
          packageName,
          contribution,
          declaredActions,
          describeEndpoint,
          allEndpoints,
          isLive: () => {
            const currentStore = (this.ctx?.reflect as unknown as { store?: Record<symbol, CordisReflectImplLike> }).store
            const currentImpl = currentStore?.[sym]
            if (!currentImpl || currentImpl.value !== expectedValue || currentImpl.ctx?.fiber !== fiber) return false
            return resolveVerifiedPackageName(this.ctx, fiber) === packageName
          },
        })
      }
    }

    return [...byId.values()].sort((a, b) => a.pluginId.localeCompare(b.pluginId))
  }

  private discoverAll(): ResolvedExecutablePlugin[] {
    const policy = this.getPolicy?.()
    const resolved: ResolvedExecutablePlugin[] = []

    for (const candidate of this.discoverCandidates()) {
      const declaredActionSet = new Set(candidate.declaredActions)
      const isEndpointAuthorized = (endpoint: string): boolean => {
        const currentPolicy = this.getPolicy?.()
        return Boolean(currentPolicy?.allowsUi(candidate.packageName, endpoint))
      }
      const isDescribeAuthorized = () => isEndpointAuthorized(candidate.describeEndpoint)
      const isActionAuthorized = (actionId: string): boolean => {
        if (!declaredActionSet.has(actionId)) return false
        return isEndpointAuthorized(formatPluginUiActionEndpoint(candidate.pluginId, actionId))
      }

      const grantedEndpoints = candidate.allEndpoints.filter(ep => Boolean(policy?.allowsUi(candidate.packageName, ep)))
      const pendingEndpoints = candidate.allEndpoints.filter(ep => !policy?.allowsUi(candidate.packageName, ep))
      const status: PluginStatus = Boolean(policy?.allowsUi(candidate.packageName, candidate.describeEndpoint))
        ? 'ready'
        : 'disabled-on-host'

      const manifest = normalizeManifest(
        candidate.contribution.manifest,
        candidate.packageName,
        status,
        candidate.declaredActions,
        grantedEndpoints,
        pendingEndpoints,
      )
      if (!manifest) continue

      resolved.push({
        pluginId: manifest.pluginId,
        packageName: candidate.packageName,
        manifest,
        describeEndpoint: candidate.describeEndpoint,
        declaredActions: candidate.declaredActions,
        isLive: candidate.isLive,
        isDescribeAuthorized,
        isActionAuthorized,
        isEndpointAuthorized,
        describeUi: candidate.contribution.describeUi!.bind(candidate.contribution),
        handleAction: candidate.contribution.handleAction?.bind(candidate.contribution),
      })
    }

    return resolved
  }
}
