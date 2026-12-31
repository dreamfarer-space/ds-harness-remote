import { z } from 'zod'
import {
  MAX_DECLARATIVE_UI_PAYLOAD_DEPTH,
  assertNoPrototypePollution,
  declarativeUiParamsSchema,
  isSafeJsonValue,
  isSafeUiText,
  parseDeclarativeUiDocument,
  pluginIconTokenSchema,
  pluginSlugSchema,
  type DeclarativeUiDocument,
  type DeclarativeUiParams,
  type ParseDeclarativeUiOptions,
} from './plugin-declarative-ui.js'

export const PLUGIN_PLATFORM_CAPABILITY = 'plugin.platform.v1' as const
export const PLUGIN_DECLARATIVE_UI_CAPABILITY = 'declarative-ui.v1' as const
export const PLUGIN_RPC_BRIDGE_CAPABILITY = 'plugin.rpc.v1' as const
export const PLUGIN_EVENTS_CAPABILITY = 'plugin.events.v1' as const

export const PLUGIN_CATALOG_SCHEMA_VERSION = 1 as const
export const MAX_PLUGIN_CATALOG_ENTRIES = 32
export const MAX_PLUGIN_CAPABILITIES = 16
export const MAX_PLUGIN_ALLOWED_PATH_PREFIXES = 16
export const MAX_PLUGIN_PERMISSION_SCOPES = 16
export const MAX_PLUGIN_RPC_PATH_LENGTH = 256
export const MAX_PLUGIN_RPC_PATH_SEGMENTS = 12
export const MAX_PLUGIN_RPC_QUERY_ENTRIES = 32
export const MAX_PLUGIN_RPC_BODY_BYTES = 256 * 1024
export const MAX_PLUGIN_RPC_RESPONSE_BYTES = 1024 * 1024
export const MAX_PLUGIN_RPC_JSON_DEPTH = 12

export const PLUGIN_PLATFORM_METHODS = [
  'plugin.catalog.list',
  'plugin.ui.describe',
  'plugin.ui.action',
  'plugin.rpc.call',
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

export const pluginRpcHttpMethods = ['GET', 'POST', 'PUT', 'DELETE'] as const
export type PluginRpcHttpMethod = typeof pluginRpcHttpMethods[number]

const PLUGIN_RPC_SEGMENT_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/
const PLUGIN_VERSION_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,63}$/
const CONTROL_CHAR_PATTERN = /[\u0000-\u001F\u007F]/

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

/**
 * Strictly validates a normalized relative API path for `plugin.rpc.call` or
 * `permissionsSummary.allowedPathPrefixes`.
 *
 * Rejects `..`, `.`, `//`, backslashes, control characters, scheme prefixes,
 * embedded query/fragment strings, and percent-encoded path traversal.
 */
export function isSafePluginRpcPath(value: string): boolean {
  if (value.length === 0 || value.length > MAX_PLUGIN_RPC_PATH_LENGTH) return false
  if (!value.startsWith('/')) return false
  if (CONTROL_CHAR_PATTERN.test(value)) return false
  if (value.includes('\\') || value.includes('?') || value.includes('#') || value.includes(':')) return false
  if (value.includes('//')) return false
  const lower = value.toLowerCase()
  if (lower.includes('%2e') || lower.includes('%2f') || lower.includes('%5c') || lower.includes('%00')) return false

  const segments = value.slice(1).split('/')
  if (segments.length === 0 || segments.length > MAX_PLUGIN_RPC_PATH_SEGMENTS) return false
  for (const segment of segments) {
    if (segment.length === 0 || segment === '.' || segment === '..') return false
    if (!PLUGIN_RPC_SEGMENT_PATTERN.test(segment)) return false
  }
  return true
}

export interface PluginPermissionsSummary {
  readOnly?: boolean
  allowedMethods?: PluginRpcHttpMethod[]
  allowedPathPrefixes?: string[]
  scopes?: string[]
  notes?: string
}

export const pluginPermissionsSummarySchema: z.ZodType<PluginPermissionsSummary> = z.object({
  readOnly: z.boolean().optional(),
  allowedMethods: z.array(z.enum(pluginRpcHttpMethods)).max(pluginRpcHttpMethods.length)
    .refine(methods => new Set(methods).size === methods.length, 'allowedMethods must be unique.')
    .optional(),
  allowedPathPrefixes: z.array(
    z.string().refine(isSafePluginRpcPath, 'allowedPathPrefixes entries must be safe normalized API paths.'),
  ).max(MAX_PLUGIN_ALLOWED_PATH_PREFIXES)
    .refine(prefixes => new Set(prefixes).size === prefixes.length, 'allowedPathPrefixes must be unique.')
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

export interface PluginManifest {
  pluginId: string
  displayName: string
  description?: string
  version: string
  icon?: string
  category?: PluginCategory
  status: PluginStatus
  uiMode: PluginUiMode
  capabilities: string[]
  permissionsSummary: PluginPermissionsSummary
  badge?: PluginBadge
  entryScreen?: string
}

export const pluginManifestSchema: z.ZodType<PluginManifest> = z.object({
  pluginId: pluginSlugSchema,
  displayName: z.string().min(1).max(80).refine(value => isSafeUiText(value) && value.trim().length > 0),
  description: z.string().max(240).refine(value => isSafeUiText(value) && !containsSensitiveLeak(value)).optional(),
  version: z.string().regex(PLUGIN_VERSION_PATTERN),
  icon: pluginIconTokenSchema.optional(),
  category: z.enum(pluginCategories).optional(),
  status: z.enum(pluginStatuses),
  uiMode: z.enum(pluginUiModes),
  capabilities: z.array(pluginSlugSchema).max(MAX_PLUGIN_CAPABILITIES)
    .refine(caps => new Set(caps).size === caps.length, 'Plugin capabilities must be unique.'),
  permissionsSummary: pluginPermissionsSummarySchema,
  badge: pluginBadgeSchema.optional(),
  entryScreen: pluginSlugSchema.optional(),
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
// RPC Contracts: plugin.catalog.list / plugin.ui.describe / plugin.rpc.call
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

export interface PluginRpcCallRequest {
  pluginId: string
  method: PluginRpcHttpMethod
  path: string
  query?: DeclarativeUiParams
  body?: unknown
}

export const pluginRpcCallRequestSchema: z.ZodType<PluginRpcCallRequest> = z.object({
  pluginId: pluginSlugSchema,
  method: z.enum(pluginRpcHttpMethods),
  path: z.string().refine(isSafePluginRpcPath, 'Plugin RPC path must be a safe normalized relative path.'),
  query: declarativeUiParamsSchema.refine(
    query => Object.keys(query).length <= MAX_PLUGIN_RPC_QUERY_ENTRIES,
    `At most ${MAX_PLUGIN_RPC_QUERY_ENTRIES} query entries are allowed.`,
  ).optional(),
  body: z.unknown().optional(),
}).strict().refine(
  request => request.method !== 'GET' || request.body === undefined,
  'GET plugin RPC calls must not carry a request body.',
).refine(
  request => request.body === undefined || isSafeJsonValue(request.body, {
    maxDepth: MAX_PLUGIN_RPC_JSON_DEPTH,
    maxBytes: MAX_PLUGIN_RPC_BODY_BYTES,
  }),
  'Plugin RPC body must be a bounded JSON value without prototype pollution keys.',
)

export interface PluginRpcCallResult {
  status: number
  data?: unknown
  truncated?: boolean
}

export const pluginRpcCallResultSchema: z.ZodType<PluginRpcCallResult> = z.object({
  status: z.number().int().min(100).max(599),
  data: z.unknown().optional(),
  truncated: z.boolean().optional(),
}).strict().refine(
  result => result.data === undefined || isSafeJsonValue(result.data, {
    maxDepth: MAX_PLUGIN_RPC_JSON_DEPTH,
    maxBytes: MAX_PLUGIN_RPC_RESPONSE_BYTES,
  }),
  'Plugin RPC response data must be a bounded JSON value without prototype pollution keys.',
)

export function parsePluginRpcCallRequest(input: unknown): PluginRpcCallRequest {
  assertNoPrototypePollution(input, MAX_PLUGIN_RPC_JSON_DEPTH + 2)
  return pluginRpcCallRequestSchema.parse(input)
}

export function parsePluginRpcCallResult(input: unknown): PluginRpcCallResult {
  assertNoPrototypePollution(input, MAX_PLUGIN_RPC_JSON_DEPTH + 2)
  return pluginRpcCallResultSchema.parse(input)
}
