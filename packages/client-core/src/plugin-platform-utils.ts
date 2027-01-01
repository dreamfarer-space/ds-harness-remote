import {
  PLUGIN_PLATFORM_CAPABILITY,
  parseDeclarativeUiDocument,
  safeParseDeclarativeUiDocument,
  type DeclarativeUiDocument,
  type DeclarativeUiFormField,
  type DeclarativeUiFormNode,
  type PluginCatalogSummary,
  type PluginManifest,
  type PluginStatus,
} from '@ds-harness-remote/protocol'
import type { RemoteHostFeatures } from './remote-gateway.js'

const PLUGIN_STATUS_PRIORITY: Record<PluginStatus, number> = {
  'ready': 0,
  'disabled-on-host': 1,
  'host-upgrade-required': 2,
  'unavailable': 3,
  'error': 4,
}

export interface ResolvedHostPluginCatalog {
  /** Whether the Host advertises `plugin.platform.v1`. */
  supported: boolean
  /** True when the Host predates `plugin.platform.v1` and omits `pluginCatalog`. */
  legacyHost: boolean
  revision?: number
  updatedAt?: number
  plugins: PluginManifest[]
}

/**
 * Resolves the third-party plugin catalog from `harness.transport.describe` features.
 * Legacy Hosts without `plugin.platform.v1` or `pluginCatalog` degrade gracefully to an empty list.
 */
export function resolvePluginCatalogFromHostFeatures(
  features: Pick<RemoteHostFeatures, 'capabilities' | 'pluginPlatform' | 'pluginCatalog'> | undefined,
): ResolvedHostPluginCatalog {
  if (features === undefined) {
    return { supported: false, legacyHost: true, plugins: [] }
  }
  const supported = features.pluginPlatform === true || features.capabilities.includes(PLUGIN_PLATFORM_CAPABILITY)
  const catalog: PluginCatalogSummary | undefined = features.pluginCatalog
  if (!supported && catalog === undefined) {
    return { supported: false, legacyHost: true, plugins: [] }
  }
  return {
    supported,
    legacyHost: !supported,
    ...(catalog?.revision === undefined ? {} : { revision: catalog.revision }),
    ...(catalog?.updatedAt === undefined ? {} : { updatedAt: catalog.updatedAt }),
    plugins: catalog === undefined ? [] : sortPluginManifests(catalog.plugins),
  }
}

/**
 * Deterministic comparator:
 * `ready` > `disabled-on-host` > `host-upgrade-required` > `unavailable` > `error`,
 * then `displayName` ascending, then `pluginId` ascending.
 */
export function comparePluginManifests(
  left: Pick<PluginManifest, 'status' | 'displayName' | 'pluginId'>,
  right: Pick<PluginManifest, 'status' | 'displayName' | 'pluginId'>,
): number {
  const statusDiff = PLUGIN_STATUS_PRIORITY[left.status] - PLUGIN_STATUS_PRIORITY[right.status]
  if (statusDiff !== 0) return statusDiff
  const nameDiff = left.displayName.localeCompare(right.displayName)
  if (nameDiff !== 0) return nameDiff
  if (left.pluginId < right.pluginId) return -1
  if (left.pluginId > right.pluginId) return 1
  return 0
}

export function sortPluginManifests(plugins: readonly PluginManifest[]): PluginManifest[] {
  const deduped = new Map<string, PluginManifest>()
  for (const plugin of plugins) {
    deduped.set(plugin.pluginId, plugin)
  }
  return [...deduped.values()].sort(comparePluginManifests)
}

export interface GroupedPluginCatalog {
  ready: PluginManifest[]
  disabledOnHost: PluginManifest[]
  hostUpgradeRequired: PluginManifest[]
  unavailable: PluginManifest[]
  error: PluginManifest[]
}

export function groupPluginsByStatus(plugins: readonly PluginManifest[]): GroupedPluginCatalog {
  const sorted = sortPluginManifests(plugins)
  const grouped: GroupedPluginCatalog = {
    ready: [],
    disabledOnHost: [],
    hostUpgradeRequired: [],
    unavailable: [],
    error: [],
  }
  for (const plugin of sorted) {
    switch (plugin.status) {
      case 'ready':
        grouped.ready.push(plugin)
        break
      case 'disabled-on-host':
        grouped.disabledOnHost.push(plugin)
        break
      case 'host-upgrade-required':
        grouped.hostUpgradeRequired.push(plugin)
        break
      case 'unavailable':
        grouped.unavailable.push(plugin)
        break
      case 'error':
        grouped.error.push(plugin)
        break
    }
  }
  return grouped
}

export type DeclarativeFormValue = string | number | boolean | undefined
export type DeclarativeFormValues = Record<string, DeclarativeFormValue>

export interface DeclarativeFormValidationResult {
  valid: boolean
  errors: Record<string, string>
  sanitizedValues: Record<string, string | number | boolean>
}

export function createDeclarativeFormInitialValues(
  form: Pick<DeclarativeUiFormNode, 'fields'>,
): DeclarativeFormValues {
  const values: DeclarativeFormValues = Object.create(null) as DeclarativeFormValues
  for (const field of form.fields) {
    switch (field.type) {
      case 'text':
      case 'textarea':
        values[field.name] = field.defaultValue ?? ''
        break
      case 'number':
        values[field.name] = field.defaultValue
        break
      case 'select': {
        const defaultOption = field.defaultValue !== undefined
          && field.options.some(option => option.value === field.defaultValue && option.disabled !== true)
          ? field.defaultValue
          : field.options.find(option => option.disabled !== true)?.value
        values[field.name] = defaultOption
        break
      }
      case 'toggle':
        values[field.name] = field.defaultValue ?? false
        break
    }
  }
  return { ...values }
}

function validateSingleField(
  field: DeclarativeUiFormField,
  rawValue: unknown,
): { error?: string; value?: string | number | boolean } {
  switch (field.type) {
    case 'text':
    case 'textarea': {
      const value = rawValue === undefined || rawValue === null ? '' : rawValue
      if (typeof value !== 'string') {
        return { error: 'Expected a text value.' }
      }
      if (field.required === true && value.trim().length === 0) {
        return { error: 'This field is required.' }
      }
      if (value.length > 0 && field.minLength !== undefined && value.length < field.minLength) {
        return { error: `Must be at least ${field.minLength} characters.` }
      }
      if (field.maxLength !== undefined && value.length > field.maxLength) {
        return { error: `Must be at most ${field.maxLength} characters.` }
      }
      return { value }
    }
    case 'number': {
      if (rawValue === undefined || rawValue === null || rawValue === '') {
        if (field.required === true) return { error: 'This field is required.' }
        return {}
      }
      const numeric = typeof rawValue === 'number'
        ? rawValue
        : (typeof rawValue === 'string' && rawValue.trim().length > 0 ? Number(rawValue) : Number.NaN)
      if (!Number.isFinite(numeric)) {
        return { error: 'Must be a valid finite number.' }
      }
      if (field.min !== undefined && numeric < field.min) {
        return { error: `Must be at least ${field.min}.` }
      }
      if (field.max !== undefined && numeric > field.max) {
        return { error: `Must be at most ${field.max}.` }
      }
      return { value: numeric }
    }
    case 'select': {
      if (rawValue === undefined || rawValue === null || rawValue === '') {
        if (field.required === true) return { error: 'Please select an option.' }
        return {}
      }
      if (typeof rawValue !== 'string') {
        return { error: 'Selected value must be a string.' }
      }
      const matched = field.options.find(option => option.value === rawValue)
      if (matched === undefined || matched.disabled === true) {
        return { error: 'Selected option is not available.' }
      }
      return { value: rawValue }
    }
    case 'toggle': {
      const value = rawValue === undefined || rawValue === null ? false : rawValue
      if (typeof value !== 'boolean') {
        return { error: 'Expected a boolean value.' }
      }
      if (field.required === true && !value) {
        return { error: 'This option must be enabled.' }
      }
      return { value }
    }
  }
}

export function validateDeclarativeFormValues(
  form: Pick<DeclarativeUiFormNode, 'fields'>,
  values: Readonly<Record<string, unknown>>,
): DeclarativeFormValidationResult {
  const errors: Record<string, string> = {}
  const sanitizedValues: Record<string, string | number | boolean> = {}

  for (const field of form.fields) {
    if (field.disabled === true) {
      continue
    }
    const rawValue = Object.prototype.hasOwnProperty.call(values, field.name) ? values[field.name] : undefined
    const outcome = validateSingleField(field, rawValue)
    if (outcome.error !== undefined) {
      errors[field.name] = outcome.error
    } else if (outcome.value !== undefined) {
      sanitizedValues[field.name] = outcome.value
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    sanitizedValues,
  }
}

export type DeclarativeFormSubmitPayloadResult =
  | {
      valid: true
      errors: Record<string, string>
      payload: Record<string, unknown>
    }
  | {
      valid: false
      errors: Record<string, string>
      payload: undefined
    }

/**
 * Validates declarative form values and produces the canonical flat submission
 * payload shared across Android, iOS, PC Client Mode, and HarmonyOS:
 * `{ ...sanitizedFieldValues, ...(form.payload ?? {}) }`.
 *
 * Disabled fields are omitted and server-bound `form.payload` keys (e.g. target
 * resource IDs) take precedence so user input cannot overwrite bound context.
 */
export function buildDeclarativeFormSubmitPayload(
  form: Pick<DeclarativeUiFormNode, 'fields' | 'payload'>,
  values: Readonly<Record<string, unknown>>,
): DeclarativeFormSubmitPayloadResult {
  const validation = validateDeclarativeFormValues(form, values)
  if (!validation.valid) {
    return {
      valid: false,
      errors: validation.errors,
      payload: undefined,
    }
  }
  return {
    valid: true,
    errors: {},
    payload: {
      ...validation.sanitizedValues,
      ...(form.payload ?? {}),
    },
  }
}

/**
 * Safely normalizes an untrusted declarative UI document, downgrading unknown
 * slug node types to `{ type: 'unknown' }` while enforcing depth, node-count,
 * and anti-script/anti-prototype-pollution invariants.
 */
export function normalizeDeclarativeUiDocument(input: unknown): DeclarativeUiDocument {
  return parseDeclarativeUiDocument(input, { allowUnknownNodes: true })
}

export function tryNormalizeDeclarativeUiDocument(input: unknown): DeclarativeUiDocument | undefined {
  const parsed = safeParseDeclarativeUiDocument(input, { allowUnknownNodes: true })
  return parsed.success ? parsed.data : undefined
}
