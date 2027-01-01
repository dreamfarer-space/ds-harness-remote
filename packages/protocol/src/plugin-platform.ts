import { z } from 'zod'
import {
  DECLARATIVE_UI_SCHEMA_VERSION,
  MAX_DECLARATIVE_UI_PAYLOAD_DEPTH,
  PLUGIN_ACTION_ID_PATTERN,
  PLUGIN_SLUG_PATTERN,
  assertNoPrototypePollution,
  declarativeUiParamsSchema,
  isSafeUiText,
  parseDeclarativeUiDocument,
  pluginActionIdSchema,
  pluginIconTokenSchema,
  pluginSlugSchema,
  type DeclarativeUiDocument,
  type DeclarativeUiParams,
  type ParseDeclarativeUiOptions,
} from './plugin-declarative-ui.js'

export const PLUGIN_PLATFORM_CAPABILITY = 'plugin.platform.v1' as const
export const PLUGIN_DECLARATIVE_UI_CAPABILITY = 'declarative-ui.v1' as const
export const PLUGIN_EVENTS_CAPABILITY = 'plugin.events.v1' as const

export const PLUGIN_CATALOG_SCHEMA_VERSION = 1 as const
export const MAX_PLUGIN_CATALOG_ENTRIES = 32
export const MAX_PLUGIN_CAPABILITIES = 16
export const MAX_PLUGIN_DECLARED_ACTIONS = 32
export const MAX_PLUGIN_PERMISSION_ENDPOINTS = 64
export const MAX_PLUGIN_PERMISSION_SCOPES = 16

/**
 * Minimal RPC surface for the declarative UI extension layer.
 * Underlying third-party RPC, HTTP, and binary Stream transport reuse upstream
 * `harness.remote.call`, `plugin.route.call` (`plugin.http`), and `plugin.stream.v1`.
 */
export const PLUGIN_PLATFORM_METHODS = [
  'plugin.catalog.list',
  'plugin.ui.describe',
  'plugin.ui.action',
] as const

export type PluginPlatformMethod = typeof PLUGIN_PLATFORM_METHODS[number]

export const pluginStatuses = [
  'ready',
  'disabled-on-host',
  'unavailable',
  'host-upgrade-required',
  'error',
] as const
export type PluginStatus = typeof pluginStatuses[number]

export const pluginUiModes = [
  'declarative-native',
  'custom-native',
  'hybrid',
] as const
export type PluginUiMode = typeof pluginUiModes[number]

export const pluginCategories = [
  'productivity',
  'learning',
  'developer',
  'media',
  'automation',
  'communication',
  'utility',
  'other',
] as const
export type PluginCategory = typeof pluginCategories[number]

const PLUGIN_VERSION_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,63}$/
const PLUGIN_PACKAGE_NAME_PATTERN = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/
const FORBIDDEN_SEGMENT_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

const SENSITIVE_VALUE_PATTERNS = [
  /\bbearer\s+\S/i,
  /\b(?:sk|pk|ghp|gho|xoxb|xoxp|eyJ)[A-Za-z0-9_-]{8,}/,
  /file:\/\//i,
  /[a-zA-Z]:\\/,
  /\\\\[^\\]+\\/,
  /(?:^|\s)\/(?:Users|home|etc|var|root|opt|private|Volumes|proc)\//,
] as const

function containsSensitiveLeak(value: string): boolean {
  if (CONTROL_CHAR_PATTERN.test(value)) return true
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    if (pattern.test(value)) return true
  }
  return false
}

export type ParsedPluginUiEndpoint =
  | { kind: 'describe'; pluginId: string }
  | { kind: 'action'; pluginId: string; actionId: string }

/** Formats the exact Host snapshot grant key for reading a plugin's declarative UI. */
export function formatPluginUiDescribeEndpoint(pluginId: string): string {
  return `ui ${pluginId}/describe`
}

/** Formats the exact Host snapshot grant key for executing a specific declarative UI action. */
export function formatPluginUiActionEndpoint(pluginId: string, actionId: string): string {
  return `ui ${pluginId}/action/${actionId}`
}

/**
 * Parses an exact declarative UI endpoint key stored in `remoteRpcPluginGrants`:
 * - `ui <pluginId>/describe`
 * - `ui <pluginId>/action/<actionId>`
 */
export function parsePluginUiEndpoint(key: string): ParsedPluginUiEndpoint | undefined {
  if (typeof key !== 'string' || !key.startsWith('ui ') || key.length > 160) return undefined
  const body = key.slice(3)
  const parts = body.split('/')
  if (parts.length === 2 && parts[1] === 'describe') {
    const pluginId = parts[0]!
    if (!PLUGIN_SLUG_PATTERN.test(pluginId) || FORBIDDEN_SEGMENT_KEYS.has(pluginId)) return undefined
    return { kind: 'describe', pluginId }
  }
  if (parts.length === 3 && parts[1] === 'action') {
    const pluginId = parts[0]!
    const actionId = parts[2]!
    if (!PLUGIN_SLUG_PATTERN.test(pluginId) || FORBIDDEN_SEGMENT_KEYS.has(pluginId)) return undefined
    if (!PLUGIN_ACTION_ID_PATTERN.test(actionId) || FORBIDDEN_SEGMENT_KEYS.has(actionId)) return undefined
    return { kind: 'action', pluginId, actionId }
  }
  return undefined
}

export function isValidPluginUiEndpoint(key: string): boolean {
  return parsePluginUiEndpoint(key) !== undefined
}

export interface PluginPermissionsSummary {
  readOnly?: boolean
  declaredActions?: string[]
  grantedEndpoints?: string[]
  pendingEndpoints?: string[]
  scopes?: string[]
  notes?: string
}

const safeEndpointSummarySchema = z.string().min(1).max(160)
  .refine(value => isSafeUiText(value) && !containsSensitiveLeak(value), 'Endpoint summary must not contain secrets or host paths.')

export const pluginPermissionsSummarySchema: z.ZodType<PluginPermissionsSummary> = z.object({
  readOnly: z.boolean().optional(),
  declaredActions: z.array(pluginActionIdSchema).max(MAX_PLUGIN_DECLARED_ACTIONS)
    .refine(actions => new Set(actions).size === actions.length, 'declaredActions must be unique.')
    .optional(),
  grantedEndpoints: z.array(safeEndpointSummarySchema).max(MAX_PLUGIN_PERMISSION_ENDPOINTS)
    .refine(endpoints => new Set(endpoints).size === endpoints.length, 'grantedEndpoints must be unique.')
    .optional(),
  pendingEndpoints: z.array(safeEndpointSummarySchema).max(MAX_PLUGIN_PERMISSION_ENDPOINTS)
    .refine(endpoints => new Set(endpoints).size === endpoints.length, 'pendingEndpoints must be unique.')
    .optional(),
  scopes: z.array(pluginSlugSchema).max(MAX_PLUGIN_PERMISSION_SCOPES)
    .refine(scopes => new Set(scopes).size === scopes.length, 'scopes must be unique.')
    .optional(),
  notes: z.string().max(200)
    .refine(value => isSafeUiText(value) && !containsSensitiveLeak(value), 'permissionsSummary.notes must not contain secrets or host paths.')
    .optional(),
}).strict()

export interface PluginBadge {
  count?: number
  text?: string
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger'
}

export const pluginBadgeSchema: z.ZodType<PluginBadge> = z.object({
  count: z.number().int().min(0).max(9_999).optional(),
  text: z.string().min(1).max(24).refine(value => isSafeUiText(value) && value.trim().length > 0).optional(),
  tone: z.enum(['neutral', 'info', 'success', 'warning', 'danger']).optional(),
}).strict().refine(
  badge => badge.count !== undefined || badge.text !== undefined,
  'Plugin badge must specify count or text.',
)

export interface PluginCompatibilityInfo {
  minProtocolVersion?: number
  minClientVersion?: string
}

export const pluginCompatibilityInfoSchema: z.ZodType<PluginCompatibilityInfo> = z.object({
  minProtocolVersion: z.number().int().min(1).max(99).optional(),
  minClientVersion: z.string().regex(PLUGIN_VERSION_PATTERN).optional(),
}).strict()

export interface PluginManifest {
  pluginId: string
  /** Verified Cordis Loader package name on the Host. */
  packageName?: string
  displayName: string
  description?: string
  version: string
  /** Supported declarative UI schema version (defaults to 1). */
  uiProtocolVersion?: number
  icon?: string
  category?: PluginCategory
  status: PluginStatus
  uiMode: PluginUiMode
  capabilities: string[]
  permissionsSummary: PluginPermissionsSummary
  badge?: PluginBadge
  entryScreen?: string
  compatibility?: PluginCompatibilityInfo
}

export const pluginPackageNameSchema = z.string().max(214).regex(PLUGIN_PACKAGE_NAME_PATTERN)

export const pluginManifestSchema: z.ZodType<PluginManifest> = z.object({
  pluginId: pluginSlugSchema,
  packageName: pluginPackageNameSchema.optional(),
  displayName: z.string().min(1).max(80).refine(value => isSafeUiText(value) && value.trim().length > 0),
  description: z.string().max(240).refine(value => isSafeUiText(value) && !containsSensitiveLeak(value)).optional(),
  version: z.string().regex(PLUGIN_VERSION_PATTERN),
  uiProtocolVersion: z.number().int().min(DECLARATIVE_UI_SCHEMA_VERSION).max(99).optional(),
  icon: pluginIconTokenSchema.optional(),
  category: z.enum(pluginCategories).optional(),
  status: z.enum(pluginStatuses),
  uiMode: z.enum(pluginUiModes),
  capabilities: z.array(pluginSlugSchema).max(MAX_PLUGIN_CAPABILITIES)
    .refine(caps => new Set(caps).size === caps.length, 'Plugin capabilities must be unique.'),
  permissionsSummary: pluginPermissionsSummarySchema,
  badge: pluginBadgeSchema.optional(),
  entryScreen: pluginSlugSchema.optional(),
  compatibility: pluginCompatibilityInfoSchema.optional(),
}).strict()

export interface PluginCatalogSummary {
  version: typeof PLUGIN_CATALOG_SCHEMA_VERSION
  revision?: number
  updatedAt?: number
  plugins: PluginManifest[]
}

const nonNegativeSafeIntSchema = z.number().int().min(0).safe()

export const pluginCatalogSummarySchema: z.ZodType<PluginCatalogSummary> = z.object({
  version: z.literal(PLUGIN_CATALOG_SCHEMA_VERSION),
  revision: nonNegativeSafeIntSchema.optional(),
  updatedAt: nonNegativeSafeIntSchema.optional(),
  plugins: z.array(pluginManifestSchema).max(MAX_PLUGIN_CATALOG_ENTRIES)
    .refine(plugins => new Set(plugins.map(plugin => plugin.pluginId)).size === plugins.length, 'Plugin IDs in catalog must be unique.'),
}).strict()

export function parsePluginManifest(input: unknown): PluginManifest {
  assertNoPrototypePollution(input, MAX_DECLARATIVE_UI_PAYLOAD_DEPTH)
  return pluginManifestSchema.parse(input)
}

export function parsePluginCatalogSummary(input: unknown): PluginCatalogSummary | undefined {
  if (input === undefined || input === null) return undefined
  try {
    assertNoPrototypePollution(input, MAX_DECLARATIVE_UI_PAYLOAD_DEPTH)
    const parsed = pluginCatalogSummarySchema.safeParse(input)
    return parsed.success ? parsed.data : undefined
  } catch {
    return undefined
  }
}

// ────────────────────────────────────────────────────────────────────────────
// RPC Contracts: plugin.catalog.list / plugin.ui.describe
// ────────────────────────────────────────────────────────────────────────────

export interface PluginCatalogListRequest {
  includeUnavailable?: boolean
}

export const pluginCatalogListRequestSchema: z.ZodType<PluginCatalogListRequest> = z.object({
  includeUnavailable: z.boolean().optional(),
}).strict()

export interface PluginCatalogListResult {
  version: typeof PLUGIN_CATALOG_SCHEMA_VERSION
  revision: number
  updatedAt: number
  plugins: PluginManifest[]
}

export const pluginCatalogListResultSchema: z.ZodType<PluginCatalogListResult> = z.object({
  version: z.literal(PLUGIN_CATALOG_SCHEMA_VERSION),
  revision: nonNegativeSafeIntSchema,
  updatedAt: nonNegativeSafeIntSchema,
  plugins: z.array(pluginManifestSchema).max(MAX_PLUGIN_CATALOG_ENTRIES)
    .refine(plugins => new Set(plugins.map(plugin => plugin.pluginId)).size === plugins.length, 'Plugin IDs in catalog must be unique.'),
}).strict()

export function parsePluginCatalogListRequest(input: unknown): PluginCatalogListRequest {
  assertNoPrototypePollution(input, 4)
  return pluginCatalogListRequestSchema.parse(input)
}

export function parsePluginCatalogListResult(input: unknown): PluginCatalogListResult {
  assertNoPrototypePollution(input, MAX_DECLARATIVE_UI_PAYLOAD_DEPTH)
  return pluginCatalogListResultSchema.parse(input)
}

export interface PluginUiDescribeRequest {
  pluginId: string
  screenId?: string
  params?: DeclarativeUiParams
}

export const pluginUiDescribeRequestSchema: z.ZodType<PluginUiDescribeRequest> = z.object({
  pluginId: pluginSlugSchema,
  screenId: pluginSlugSchema.optional(),
  params: declarativeUiParamsSchema.optional(),
}).strict()

export interface PluginUiDescribeResult {
  pluginId: string
  document: DeclarativeUiDocument
  updatedAt?: number
}

export function parsePluginUiDescribeRequest(input: unknown): PluginUiDescribeRequest {
  assertNoPrototypePollution(input, 6)
  return pluginUiDescribeRequestSchema.parse(input)
}

export function parsePluginUiDescribeResult(
  input: unknown,
  options: ParseDeclarativeUiOptions = {},
): PluginUiDescribeResult {
  assertNoPrototypePollution(input, 32)
  const shell = z.object({
    pluginId: pluginSlugSchema,
    document: z.unknown(),
    updatedAt: nonNegativeSafeIntSchema.optional(),
  }).strict().parse(input)
  return {
    pluginId: shell.pluginId,
    document: parseDeclarativeUiDocument(shell.document, options),
    ...(shell.updatedAt === undefined ? {} : { updatedAt: shell.updatedAt }),
  }
}
