import { z } from 'zod'

export const DECLARATIVE_UI_SCHEMA_VERSION = 1 as const

export const MAX_DECLARATIVE_UI_NODES = 256
export const MAX_DECLARATIVE_UI_DEPTH = 6
export const MAX_DECLARATIVE_UI_HEADER_ACTIONS = 4
export const MAX_DECLARATIVE_UI_FOOTER_ACTIONS = 4
export const MAX_DECLARATIVE_UI_LIST_ITEMS = 100
export const MAX_DECLARATIVE_UI_TABS = 8
export const MAX_DECLARATIVE_UI_FORM_FIELDS = 32
export const MAX_DECLARATIVE_UI_SELECT_OPTIONS = 64
export const MAX_DECLARATIVE_UI_KEY_VALUE_ITEMS = 32
export const MAX_DECLARATIVE_UI_TEXT_LENGTH = 8_192
export const MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH = 256
export const MAX_DECLARATIVE_UI_TITLE_LENGTH = 120
export const MAX_DECLARATIVE_UI_SUBTITLE_LENGTH = 240
export const MAX_DECLARATIVE_UI_PAYLOAD_BYTES = 64 * 1024
export const MAX_DECLARATIVE_UI_PAYLOAD_DEPTH = 8
export const MAX_DECLARATIVE_UI_PARAMS_ENTRIES = 32
export const MAX_DECLARATIVE_UI_PARAM_KEY_LENGTH = 64
export const MAX_DECLARATIVE_UI_PARAM_VALUE_LENGTH = 512

export const PLUGIN_SLUG_PATTERN = /^[a-z0-9][a-z0-9._-]{0,63}$/
export const PLUGIN_ICON_TOKEN_PATTERN = /^[a-z0-9][a-z0-9_-]{0,47}$/
export const PLUGIN_ACTION_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,63}$/
export const PLUGIN_NODE_ID_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,63}$/
export const PLUGIN_IDEMPOTENCY_KEY_PATTERN = /^[A-Za-z0-9._:-]{1,128}$/

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

const UNSAFE_MARKUP_SUBSTRINGS = [
  '<script',
  '</script',
  '<iframe',
  '<object',
  '<embed',
  'javascript:',
  'vbscript:',
  'data:text/html',
] as const

const CONTROL_CHAR_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/
const INLINE_HTML_EVENT_PATTERN = /<[a-z][^>]{0,200}\bon[a-z]{1,24}\s*=/i

let cachedUtf8Encoder: TextEncoder | undefined

export function utf8ByteLength(value: string): number {
  if (typeof TextEncoder !== 'undefined') {
    cachedUtf8Encoder ??= new TextEncoder()
    return cachedUtf8Encoder.encode(value).byteLength
  }
  let bytes = 0
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i)
    if (code < 0x80) bytes += 1
    else if (code < 0x800) bytes += 2
    else if (code >= 0xd800 && code <= 0xdbff && i + 1 < value.length) {
      const next = value.charCodeAt(i + 1)
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4
        i += 1
      } else {
        bytes += 3
      }
    } else {
      bytes += 3
    }
  }
  return bytes
}

/**
 * Recursively detects prototype-pollution keys (`__proto__`, `constructor`, `prototype`)
 * and enforces a strict nesting depth ceiling.
 */
export function hasPrototypePollutionKey(value: unknown, maxDepth = 16): boolean {
  const walk = (current: unknown, depth: number): boolean => {
    if (depth > maxDepth) return true
    if (current === null || typeof current !== 'object') return false
    if (Array.isArray(current)) {
      for (const item of current) {
        if (walk(item, depth + 1)) return true
      }
      return false
    }
    const keys = Object.getOwnPropertyNames(current)
    for (const key of keys) {
      if (FORBIDDEN_OBJECT_KEYS.has(key)) return true
      const descriptor = Object.getOwnPropertyDescriptor(current, key)
      if (descriptor && 'value' in descriptor && walk(descriptor.value, depth + 1)) {
        return true
      }
    }
    return false
  }
  return walk(value, 0)
}

export function assertNoPrototypePollution(value: unknown, maxDepth = 16): void {
  if (hasPrototypePollutionKey(value, maxDepth)) {
    throw new Error('Input contains forbidden prototype keys or exceeds maximum nesting depth.')
  }
}

export function isSafeUiText(value: string): boolean {
  if (CONTROL_CHAR_PATTERN.test(value)) return false
  const lower = value.toLowerCase()
  for (const needle of UNSAFE_MARKUP_SUBSTRINGS) {
    if (lower.includes(needle)) return false
  }
  if (INLINE_HTML_EVENT_PATTERN.test(value)) return false
  return true
}

export function isSafeJsonValue(
  value: unknown,
  options: { maxDepth?: number; maxBytes?: number } = {},
): boolean {
  const maxDepth = options.maxDepth ?? MAX_DECLARATIVE_UI_PAYLOAD_DEPTH
  const maxBytes = options.maxBytes ?? MAX_DECLARATIVE_UI_PAYLOAD_BYTES

  if (hasPrototypePollutionKey(value, maxDepth)) return false

  const checkTypes = (current: unknown, depth: number): boolean => {
    if (depth > maxDepth) return false
    if (current === null || typeof current === 'string' || typeof current === 'boolean') return true
    if (typeof current === 'number') return Number.isFinite(current)
    if (Array.isArray(current)) {
      for (const item of current) {
        if (!checkTypes(item, depth + 1)) return false
      }
      return true
    }
    if (typeof current === 'object') {
      for (const key of Object.keys(current as Record<string, unknown>)) {
        if (FORBIDDEN_OBJECT_KEYS.has(key)) return false
        if (!checkTypes((current as Record<string, unknown>)[key], depth + 1)) return false
      }
      return true
    }
    return false
  }

  if (!checkTypes(value, 0)) return false
  try {
    const serialized = JSON.stringify(value)
    if (serialized === undefined) return false
    return utf8ByteLength(serialized) <= maxBytes
  } catch {
    return false
  }
}

export const pluginSlugSchema = z.string().regex(PLUGIN_SLUG_PATTERN)
export const pluginIconTokenSchema = z.string().regex(PLUGIN_ICON_TOKEN_PATTERN)
export const pluginActionIdSchema = z.string().regex(PLUGIN_ACTION_ID_PATTERN)
export const pluginNodeIdSchema = z.string().regex(PLUGIN_NODE_ID_PATTERN)
export const pluginIdempotencyKeySchema = z.string().regex(PLUGIN_IDEMPOTENCY_KEY_PATTERN)

const safeTextSchema = (min: number, max: number) => z.string()
  .min(min)
  .max(max)
  .refine(isSafeUiText, 'Text contains forbidden control characters or executable markup.')

const safeTrimmedTextSchema = (min: number, max: number) => safeTextSchema(min, max)
  .refine(value => value.trim().length > 0, 'Text must contain visible characters.')

export const declarativeUiTones = ['neutral', 'info', 'success', 'warning', 'danger'] as const
export type DeclarativeUiTone = typeof declarativeUiTones[number]

export const declarativeUiTextTones = ['default', 'muted', 'info', 'success', 'warning', 'danger'] as const
export type DeclarativeUiTextTone = typeof declarativeUiTextTones[number]

export const declarativeUiBannerVariants = ['info', 'warning', 'error', 'success'] as const
export type DeclarativeUiBannerVariant = typeof declarativeUiBannerVariants[number]

export const declarativeUiButtonVariants = ['primary', 'secondary', 'danger'] as const
export type DeclarativeUiButtonVariant = typeof declarativeUiButtonVariants[number]

export type DeclarativeUiParamValue = string | number | boolean
export type DeclarativeUiParams = Record<string, DeclarativeUiParamValue>

export const declarativeUiParamValueSchema: z.ZodType<DeclarativeUiParamValue> = z.union([
  safeTextSchema(0, MAX_DECLARATIVE_UI_PARAM_VALUE_LENGTH),
  z.number().finite(),
  z.boolean(),
])

export const declarativeUiParamsSchema: z.ZodType<DeclarativeUiParams> = z.record(
  z.string().min(1).max(MAX_DECLARATIVE_UI_PARAM_KEY_LENGTH).refine(
    key => !FORBIDDEN_OBJECT_KEYS.has(key) && !CONTROL_CHAR_PATTERN.test(key),
    'Invalid parameter key.',
  ),
  declarativeUiParamValueSchema,
).refine(
  record => Object.keys(record).length <= MAX_DECLARATIVE_UI_PARAMS_ENTRIES,
  `At most ${MAX_DECLARATIVE_UI_PARAMS_ENTRIES} params are allowed.`,
)

export interface DeclarativeUiConfirm {
  title: string
  message: string
  confirmLabel?: string
  cancelLabel?: string
}

export const declarativeUiConfirmSchema: z.ZodType<DeclarativeUiConfirm> = z.object({
  title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  message: safeTrimmedTextSchema(1, 512),
  confirmLabel: safeTrimmedTextSchema(1, 48).optional(),
  cancelLabel: safeTrimmedTextSchema(1, 48).optional(),
}).strict()

export interface DeclarativeUiActionBinding {
  actionId: string
  label?: string
  payload?: Record<string, unknown>
  confirm?: DeclarativeUiConfirm
}

const boundedPayloadObjectSchema: z.ZodType<Record<string, unknown>> = z.record(z.string(), z.unknown())
  .refine(
    value => isSafeJsonValue(value, {
      maxDepth: MAX_DECLARATIVE_UI_PAYLOAD_DEPTH,
      maxBytes: MAX_DECLARATIVE_UI_PAYLOAD_BYTES,
    }),
    'Payload must be a bounded JSON object without prototype pollution keys.',
  )

export const declarativeUiActionBindingSchema: z.ZodType<DeclarativeUiActionBinding> = z.object({
  actionId: pluginActionIdSchema,
  label: safeTrimmedTextSchema(1, 64).optional(),
  payload: boundedPayloadObjectSchema.optional(),
  confirm: declarativeUiConfirmSchema.optional(),
}).strict()

export interface DeclarativeUiInlineBadge {
  label: string
  tone?: DeclarativeUiTone
}

export const declarativeUiInlineBadgeSchema: z.ZodType<DeclarativeUiInlineBadge> = z.object({
  label: safeTrimmedTextSchema(1, 48),
  tone: z.enum(declarativeUiTones).optional(),
}).strict()

// ────────────────────────────────────────────────────────────────────────────
// Primitive Node Types
// ────────────────────────────────────────────────────────────────────────────

export interface DeclarativeUiTextNode {
  type: 'text'
  id?: string
  content: string
  tone?: DeclarativeUiTextTone
  size?: 'sm' | 'md' | 'lg'
  weight?: 'regular' | 'medium' | 'semibold' | 'bold'
}

export interface DeclarativeUiMarkdownNode {
  type: 'markdown'
  id?: string
  content: string
}

export interface DeclarativeUiBadgeNode {
  type: 'badge'
  id?: string
  label: string
  tone?: DeclarativeUiTone
}

export interface DeclarativeUiMetricNode {
  type: 'metric'
  id?: string
  label: string
  value: string
  delta?: string
  tone?: DeclarativeUiTone
  hint?: string
}

export interface DeclarativeUiKeyValueItem {
  key: string
  value: string
  tone?: DeclarativeUiTextTone
  monospace?: boolean
}

export interface DeclarativeUiKeyValueNode {
  type: 'key-value'
  id?: string
  items: DeclarativeUiKeyValueItem[]
}

export interface DeclarativeUiBannerNode {
  type: 'banner'
  id?: string
  variant: DeclarativeUiBannerVariant
  title?: string
  message: string
  action?: DeclarativeUiActionBinding
}

export interface DeclarativeUiProgressNode {
  type: 'progress'
  id?: string
  label?: string
  value: number
  max?: number
  indeterminate?: boolean
  hint?: string
}

export interface DeclarativeUiEmptyStateNode {
  type: 'empty-state'
  id?: string
  icon?: string
  title: string
  description?: string
  action?: DeclarativeUiActionBinding
}

export interface DeclarativeUiDividerNode {
  type: 'divider'
  id?: string
  label?: string
}

export interface DeclarativeUiListItem {
  id: string
  title: string
  subtitle?: string
  icon?: string
  badge?: DeclarativeUiInlineBadge
  trailingText?: string
  disabled?: boolean
  action?: DeclarativeUiActionBinding
}

export interface DeclarativeUiListNode {
  type: 'list'
  id?: string
  emptyText?: string
  items: DeclarativeUiListItem[]
}

export interface DeclarativeUiActionButtonNode {
  type: 'action-button'
  id?: string
  label: string
  actionId: string
  variant?: DeclarativeUiButtonVariant
  icon?: string
  disabled?: boolean
  confirm?: DeclarativeUiConfirm
  payload?: Record<string, unknown>
}

export interface DeclarativeUiFormTextField {
  name: string
  type: 'text'
  label: string
  placeholder?: string
  helpText?: string
  defaultValue?: string
  required?: boolean
  minLength?: number
  maxLength?: number
  disabled?: boolean
}

export interface DeclarativeUiFormTextareaField {
  name: string
  type: 'textarea'
  label: string
  placeholder?: string
  helpText?: string
  defaultValue?: string
  required?: boolean
  minLength?: number
  maxLength?: number
  rows?: number
  disabled?: boolean
}

export interface DeclarativeUiFormNumberField {
  name: string
  type: 'number'
  label: string
  placeholder?: string
  helpText?: string
  defaultValue?: number
  required?: boolean
  min?: number
  max?: number
  step?: number
  disabled?: boolean
}

export interface DeclarativeUiFormSelectOption {
  value: string
  label: string
  disabled?: boolean
}

export interface DeclarativeUiFormSelectField {
  name: string
  type: 'select'
  label: string
  helpText?: string
  defaultValue?: string
  required?: boolean
  options: DeclarativeUiFormSelectOption[]
  disabled?: boolean
}

export interface DeclarativeUiFormToggleField {
  name: string
  type: 'toggle'
  label: string
  helpText?: string
  defaultValue?: boolean
  required?: boolean
  disabled?: boolean
}

export type DeclarativeUiFormField =
  | DeclarativeUiFormTextField
  | DeclarativeUiFormTextareaField
  | DeclarativeUiFormNumberField
  | DeclarativeUiFormSelectField
  | DeclarativeUiFormToggleField

export interface DeclarativeUiFormNode {
  type: 'form'
  id?: string
  formId: string
  title?: string
  description?: string
  submitActionId: string
  submitLabel?: string
  submitVariant?: DeclarativeUiButtonVariant
  payload?: Record<string, unknown>
  confirm?: DeclarativeUiConfirm
  fields: DeclarativeUiFormField[]
}

export interface DeclarativeUiSectionNode {
  type: 'section'
  id?: string
  title?: string
  subtitle?: string
  collapsible?: boolean
  collapsed?: boolean
  children: DeclarativeUiNode[]
}

export interface DeclarativeUiCardNode {
  type: 'card'
  id?: string
  title?: string
  subtitle?: string
  badge?: DeclarativeUiInlineBadge
  action?: DeclarativeUiActionBinding
  children: DeclarativeUiNode[]
}

export interface DeclarativeUiTabPanel {
  id: string
  label: string
  badge?: string
  children: DeclarativeUiNode[]
}

export interface DeclarativeUiTabsNode {
  type: 'tabs'
  id?: string
  activeTabId?: string
  tabs: DeclarativeUiTabPanel[]
}

export interface DeclarativeUiUnknownNode {
  type: 'unknown'
  id?: string
  originalType: string
  fallbackText?: string
}

export type DeclarativeUiNode =
  | DeclarativeUiTextNode
  | DeclarativeUiMarkdownNode
  | DeclarativeUiBadgeNode
  | DeclarativeUiMetricNode
  | DeclarativeUiKeyValueNode
  | DeclarativeUiBannerNode
  | DeclarativeUiProgressNode
  | DeclarativeUiEmptyStateNode
  | DeclarativeUiDividerNode
  | DeclarativeUiListNode
  | DeclarativeUiActionButtonNode
  | DeclarativeUiFormNode
  | DeclarativeUiSectionNode
  | DeclarativeUiCardNode
  | DeclarativeUiTabsNode
  | DeclarativeUiUnknownNode

export const KNOWN_DECLARATIVE_UI_NODE_TYPES = [
  'text',
  'markdown',
  'badge',
  'metric',
  'key-value',
  'banner',
  'progress',
  'empty-state',
  'divider',
  'section',
  'card',
  'list',
  'tabs',
  'action-button',
  'form',
  'unknown',
] as const

const KNOWN_NODE_TYPE_SET = new Set<string>(KNOWN_DECLARATIVE_UI_NODE_TYPES)

// ────────────────────────────────────────────────────────────────────────────
// Leaf & Form Schemas
// ────────────────────────────────────────────────────────────────────────────

const formFieldNameSchema = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/)

const declarativeUiFormTextFieldSchema = z.object({
  name: formFieldNameSchema,
  type: z.literal('text'),
  label: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  placeholder: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  helpText: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  defaultValue: safeTextSchema(0, 2_048).optional(),
  required: z.boolean().optional(),
  minLength: z.number().int().min(0).max(2_048).optional(),
  maxLength: z.number().int().min(1).max(2_048).optional(),
  disabled: z.boolean().optional(),
}).strict().refine(
  field => field.minLength === undefined || field.maxLength === undefined || field.minLength <= field.maxLength,
  'Field minLength must be less than or equal to maxLength.',
)

const declarativeUiFormTextareaFieldSchema = z.object({
  name: formFieldNameSchema,
  type: z.literal('textarea'),
  label: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  placeholder: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  helpText: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  defaultValue: safeTextSchema(0, MAX_DECLARATIVE_UI_TEXT_LENGTH).optional(),
  required: z.boolean().optional(),
  minLength: z.number().int().min(0).max(MAX_DECLARATIVE_UI_TEXT_LENGTH).optional(),
  maxLength: z.number().int().min(1).max(MAX_DECLARATIVE_UI_TEXT_LENGTH).optional(),
  rows: z.number().int().min(1).max(12).optional(),
  disabled: z.boolean().optional(),
}).strict().refine(
  field => field.minLength === undefined || field.maxLength === undefined || field.minLength <= field.maxLength,
  'Field minLength must be less than or equal to maxLength.',
)

const declarativeUiFormNumberFieldSchema = z.object({
  name: formFieldNameSchema,
  type: z.literal('number'),
  label: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  placeholder: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  helpText: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  defaultValue: z.number().finite().optional(),
  required: z.boolean().optional(),
  min: z.number().finite().optional(),
  max: z.number().finite().optional(),
  step: z.number().finite().positive().optional(),
  disabled: z.boolean().optional(),
}).strict().refine(
  field => field.min === undefined || field.max === undefined || field.min <= field.max,
  'Field min must be less than or equal to max.',
)

const declarativeUiFormSelectOptionSchema: z.ZodType<DeclarativeUiFormSelectOption> = z.object({
  value: safeTextSchema(0, 128),
  label: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  disabled: z.boolean().optional(),
}).strict()

const declarativeUiFormSelectFieldSchema = z.object({
  name: formFieldNameSchema,
  type: z.literal('select'),
  label: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  helpText: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  defaultValue: safeTextSchema(0, 128).optional(),
  required: z.boolean().optional(),
  options: z.array(declarativeUiFormSelectOptionSchema).min(1).max(MAX_DECLARATIVE_UI_SELECT_OPTIONS),
  disabled: z.boolean().optional(),
}).strict()

const declarativeUiFormToggleFieldSchema = z.object({
  name: formFieldNameSchema,
  type: z.literal('toggle'),
  label: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  helpText: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  defaultValue: z.boolean().optional(),
  required: z.boolean().optional(),
  disabled: z.boolean().optional(),
}).strict()

export const declarativeUiFormFieldSchema: z.ZodType<DeclarativeUiFormField> = z.discriminatedUnion('type', [
  declarativeUiFormTextFieldSchema,
  declarativeUiFormTextareaFieldSchema,
  declarativeUiFormNumberFieldSchema,
  declarativeUiFormSelectFieldSchema,
  declarativeUiFormToggleFieldSchema,
])

export const declarativeUiTextNodeSchema: z.ZodType<DeclarativeUiTextNode> = z.object({
  type: z.literal('text'),
  id: pluginNodeIdSchema.optional(),
  content: safeTextSchema(0, 4_096),
  tone: z.enum(declarativeUiTextTones).optional(),
  size: z.enum(['sm', 'md', 'lg']).optional(),
  weight: z.enum(['regular', 'medium', 'semibold', 'bold']).optional(),
}).strict()

export const declarativeUiMarkdownNodeSchema: z.ZodType<DeclarativeUiMarkdownNode> = z.object({
  type: z.literal('markdown'),
  id: pluginNodeIdSchema.optional(),
  content: safeTextSchema(0, MAX_DECLARATIVE_UI_TEXT_LENGTH),
}).strict()

export const declarativeUiBadgeNodeSchema: z.ZodType<DeclarativeUiBadgeNode> = z.object({
  type: z.literal('badge'),
  id: pluginNodeIdSchema.optional(),
  label: safeTrimmedTextSchema(1, 48),
  tone: z.enum(declarativeUiTones).optional(),
}).strict()

export const declarativeUiMetricNodeSchema: z.ZodType<DeclarativeUiMetricNode> = z.object({
  type: z.literal('metric'),
  id: pluginNodeIdSchema.optional(),
  label: safeTrimmedTextSchema(1, 80),
  value: safeTrimmedTextSchema(1, 80),
  delta: safeTextSchema(1, 48).optional(),
  tone: z.enum(declarativeUiTones).optional(),
  hint: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
}).strict()

export const declarativeUiKeyValueNodeSchema: z.ZodType<DeclarativeUiKeyValueNode> = z.object({
  type: z.literal('key-value'),
  id: pluginNodeIdSchema.optional(),
  items: z.array(z.object({
    key: safeTrimmedTextSchema(1, 80),
    value: safeTextSchema(0, 512),
    tone: z.enum(declarativeUiTextTones).optional(),
    monospace: z.boolean().optional(),
  }).strict()).max(MAX_DECLARATIVE_UI_KEY_VALUE_ITEMS),
}).strict()

export const declarativeUiBannerNodeSchema: z.ZodType<DeclarativeUiBannerNode> = z.object({
  type: z.literal('banner'),
  id: pluginNodeIdSchema.optional(),
  variant: z.enum(declarativeUiBannerVariants),
  title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH).optional(),
  message: safeTrimmedTextSchema(1, 1_024),
  action: declarativeUiActionBindingSchema.optional(),
}).strict()

export const declarativeUiProgressNodeSchema: z.ZodType<DeclarativeUiProgressNode> = z.object({
  type: z.literal('progress'),
  id: pluginNodeIdSchema.optional(),
  label: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH).optional(),
  value: z.number().finite().min(0),
  max: z.number().finite().positive().optional(),
  indeterminate: z.boolean().optional(),
  hint: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
}).strict().refine(
  node => node.indeterminate === true || node.value <= (node.max ?? 100),
  'Progress value must not exceed max.',
)

export const declarativeUiEmptyStateNodeSchema: z.ZodType<DeclarativeUiEmptyStateNode> = z.object({
  type: z.literal('empty-state'),
  id: pluginNodeIdSchema.optional(),
  icon: pluginIconTokenSchema.optional(),
  title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  description: safeTextSchema(0, 512).optional(),
  action: declarativeUiActionBindingSchema.optional(),
}).strict()

export const declarativeUiDividerNodeSchema: z.ZodType<DeclarativeUiDividerNode> = z.object({
  type: z.literal('divider'),
  id: pluginNodeIdSchema.optional(),
  label: safeTrimmedTextSchema(1, 64).optional(),
}).strict()

export const declarativeUiListItemSchema: z.ZodType<DeclarativeUiListItem> = z.object({
  id: pluginNodeIdSchema,
  title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  subtitle: safeTextSchema(0, MAX_DECLARATIVE_UI_SUBTITLE_LENGTH).optional(),
  icon: pluginIconTokenSchema.optional(),
  badge: declarativeUiInlineBadgeSchema.optional(),
  trailingText: safeTextSchema(0, 64).optional(),
  disabled: z.boolean().optional(),
  action: declarativeUiActionBindingSchema.optional(),
}).strict()

export const declarativeUiListNodeSchema: z.ZodType<DeclarativeUiListNode> = z.object({
  type: z.literal('list'),
  id: pluginNodeIdSchema.optional(),
  emptyText: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
  items: z.array(declarativeUiListItemSchema).max(MAX_DECLARATIVE_UI_LIST_ITEMS),
}).strict()

export const declarativeUiActionButtonNodeSchema: z.ZodType<DeclarativeUiActionButtonNode> = z.object({
  type: z.literal('action-button'),
  id: pluginNodeIdSchema.optional(),
  label: safeTrimmedTextSchema(1, 64),
  actionId: pluginActionIdSchema,
  variant: z.enum(declarativeUiButtonVariants).optional(),
  icon: pluginIconTokenSchema.optional(),
  disabled: z.boolean().optional(),
  confirm: declarativeUiConfirmSchema.optional(),
  payload: boundedPayloadObjectSchema.optional(),
}).strict()

export const declarativeUiFormNodeSchema: z.ZodType<DeclarativeUiFormNode> = z.object({
  type: z.literal('form'),
  id: pluginNodeIdSchema.optional(),
  formId: pluginNodeIdSchema,
  title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH).optional(),
  description: safeTextSchema(0, 512).optional(),
  submitActionId: pluginActionIdSchema,
  submitLabel: safeTrimmedTextSchema(1, 64).optional(),
  submitVariant: z.enum(declarativeUiButtonVariants).optional(),
  payload: boundedPayloadObjectSchema.optional(),
  confirm: declarativeUiConfirmSchema.optional(),
  fields: z.array(declarativeUiFormFieldSchema).min(1).max(MAX_DECLARATIVE_UI_FORM_FIELDS)
    .refine(fields => new Set(fields.map(field => field.name)).size === fields.length, 'Form field names must be unique.'),
}).strict()

export const declarativeUiUnknownNodeSchema: z.ZodType<DeclarativeUiUnknownNode> = z.object({
  type: z.literal('unknown'),
  id: pluginNodeIdSchema.optional(),
  originalType: pluginSlugSchema,
  fallbackText: safeTextSchema(0, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH).optional(),
}).strict()

// ────────────────────────────────────────────────────────────────────────────
// Bounded Recursive Tree Parser (depth + node-count + unknown fallback)
// ────────────────────────────────────────────────────────────────────────────

interface ParseNodeBudget {
  remainingNodes: number
  allowUnknownNodes: boolean
}

function parseNodeWithBudget(
  raw: unknown,
  depth: number,
  budget: ParseNodeBudget,
): DeclarativeUiNode {
  if (depth > MAX_DECLARATIVE_UI_DEPTH) {
    throw new Error(`Declarative UI tree exceeds maximum depth of ${MAX_DECLARATIVE_UI_DEPTH}.`)
  }
  if (budget.remainingNodes <= 0) {
    throw new Error(`Declarative UI document exceeds maximum node count of ${MAX_DECLARATIVE_UI_NODES}.`)
  }
  budget.remainingNodes -= 1

  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Declarative UI node must be a plain object.')
  }

  const record = raw as Record<string, unknown>
  const rawType = record.type
  if (typeof rawType !== 'string' || rawType.length === 0) {
    throw new Error('Declarative UI node must declare a non-empty string type.')
  }

  if (!KNOWN_NODE_TYPE_SET.has(rawType)) {
    if (!budget.allowUnknownNodes) {
      throw new Error(`Unsupported declarative UI node type: ${rawType}`)
    }
    const parsedType = pluginSlugSchema.safeParse(rawType)
    if (!parsedType.success) {
      throw new Error('Unknown declarative UI node type must be a valid slug.')
    }
    const fallbackNode: DeclarativeUiUnknownNode = {
      type: 'unknown',
      originalType: parsedType.data,
    }
    if (typeof record.id === 'string' && pluginNodeIdSchema.safeParse(record.id).success) {
      fallbackNode.id = record.id
    }
    if (typeof record.fallbackText === 'string' && record.fallbackText.length <= MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH && isSafeUiText(record.fallbackText)) {
      fallbackNode.fallbackText = record.fallbackText
    }
    return fallbackNode
  }

  switch (rawType) {
    case 'text':
      return declarativeUiTextNodeSchema.parse(record)
    case 'markdown':
      return declarativeUiMarkdownNodeSchema.parse(record)
    case 'badge':
      return declarativeUiBadgeNodeSchema.parse(record)
    case 'metric':
      return declarativeUiMetricNodeSchema.parse(record)
    case 'key-value':
      return declarativeUiKeyValueNodeSchema.parse(record)
    case 'banner':
      return declarativeUiBannerNodeSchema.parse(record)
    case 'progress':
      return declarativeUiProgressNodeSchema.parse(record)
    case 'empty-state':
      return declarativeUiEmptyStateNodeSchema.parse(record)
    case 'divider':
      return declarativeUiDividerNodeSchema.parse(record)
    case 'list':
      return declarativeUiListNodeSchema.parse(record)
    case 'action-button':
      return declarativeUiActionButtonNodeSchema.parse(record)
    case 'form':
      return declarativeUiFormNodeSchema.parse(record)
    case 'unknown':
      return declarativeUiUnknownNodeSchema.parse(record)
    case 'section': {
      const shell = z.object({
        type: z.literal('section'),
        id: pluginNodeIdSchema.optional(),
        title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH).optional(),
        subtitle: safeTextSchema(0, MAX_DECLARATIVE_UI_SUBTITLE_LENGTH).optional(),
        collapsible: z.boolean().optional(),
        collapsed: z.boolean().optional(),
        children: z.array(z.unknown()),
      }).strict().parse(record)
      return {
        ...shell,
        children: shell.children.map(child => parseNodeWithBudget(child, depth + 1, budget)),
      }
    }
    case 'card': {
      const shell = z.object({
        type: z.literal('card'),
        id: pluginNodeIdSchema.optional(),
        title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH).optional(),
        subtitle: safeTextSchema(0, MAX_DECLARATIVE_UI_SUBTITLE_LENGTH).optional(),
        badge: declarativeUiInlineBadgeSchema.optional(),
        action: declarativeUiActionBindingSchema.optional(),
        children: z.array(z.unknown()),
      }).strict().parse(record)
      return {
        ...shell,
        children: shell.children.map(child => parseNodeWithBudget(child, depth + 1, budget)),
      }
    }
    case 'tabs': {
      const shell = z.object({
        type: z.literal('tabs'),
        id: pluginNodeIdSchema.optional(),
        activeTabId: pluginNodeIdSchema.optional(),
        tabs: z.array(z.object({
          id: pluginNodeIdSchema,
          label: safeTrimmedTextSchema(1, 48),
          badge: safeTextSchema(1, 24).optional(),
          children: z.array(z.unknown()),
        }).strict()).min(1).max(MAX_DECLARATIVE_UI_TABS)
          .refine(tabs => new Set(tabs.map(tab => tab.id)).size === tabs.length, 'Tab IDs must be unique.'),
      }).strict().parse(record)
      return {
        ...shell,
        tabs: shell.tabs.map(tab => ({
          ...tab,
          children: tab.children.map(child => parseNodeWithBudget(child, depth + 1, budget)),
        })),
      }
    }
    default:
      throw new Error(`Unsupported declarative UI node type: ${rawType}`)
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Document, Action & Result Contracts
// ────────────────────────────────────────────────────────────────────────────

export interface DeclarativeUiDocument {
  version: typeof DECLARATIVE_UI_SCHEMA_VERSION
  screenId: string
  title: string
  subtitle?: string
  refreshable?: boolean
  headerActions?: DeclarativeUiActionButtonNode[]
  nodes?: DeclarativeUiNode[]
  sections?: DeclarativeUiSectionNode[]
  footerActions?: DeclarativeUiActionButtonNode[]
}

const declarativeUiDocumentShellSchema = z.object({
  version: z.literal(DECLARATIVE_UI_SCHEMA_VERSION),
  screenId: pluginSlugSchema,
  title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH),
  subtitle: safeTextSchema(0, MAX_DECLARATIVE_UI_SUBTITLE_LENGTH).optional(),
  refreshable: z.boolean().optional(),
  headerActions: z.array(declarativeUiActionButtonNodeSchema).max(MAX_DECLARATIVE_UI_HEADER_ACTIONS).optional(),
  nodes: z.array(z.unknown()).optional(),
  sections: z.array(z.unknown()).optional(),
  footerActions: z.array(declarativeUiActionButtonNodeSchema).max(MAX_DECLARATIVE_UI_FOOTER_ACTIONS).optional(),
}).strict()

export interface ParseDeclarativeUiOptions {
  /** When true (default), unrecognized slug node types safely degrade to `{ type: 'unknown' }`. */
  allowUnknownNodes?: boolean
}

export function parseDeclarativeUiDocument(
  input: unknown,
  options: ParseDeclarativeUiOptions = {},
): DeclarativeUiDocument {
  assertNoPrototypePollution(input, 32)
  const shell = declarativeUiDocumentShellSchema.parse(input)
  const budget: ParseNodeBudget = {
    remainingNodes: MAX_DECLARATIVE_UI_NODES,
    allowUnknownNodes: options.allowUnknownNodes ?? true,
  }

  const parsedNodes = shell.nodes?.map(node => parseNodeWithBudget(node, 1, budget))
  const parsedSections = shell.sections?.map(section => {
    const parsed = parseNodeWithBudget(section, 1, budget)
    if (parsed.type !== 'section') {
      throw new Error('Entries in document.sections must be section nodes.')
    }
    return parsed
  })

  return {
    version: shell.version,
    screenId: shell.screenId,
    title: shell.title,
    ...(shell.subtitle === undefined ? {} : { subtitle: shell.subtitle }),
    ...(shell.refreshable === undefined ? {} : { refreshable: shell.refreshable }),
    ...(shell.headerActions === undefined ? {} : { headerActions: shell.headerActions }),
    ...(parsedNodes === undefined ? {} : { nodes: parsedNodes }),
    ...(parsedSections === undefined ? {} : { sections: parsedSections }),
    ...(shell.footerActions === undefined ? {} : { footerActions: shell.footerActions }),
  }
}

export function safeParseDeclarativeUiDocument(
  input: unknown,
  options: ParseDeclarativeUiOptions = {},
): { success: true; data: DeclarativeUiDocument } | { success: false; error: Error } {
  try {
    return { success: true, data: parseDeclarativeUiDocument(input, options) }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error : new Error('Invalid declarative UI document.'),
    }
  }
}

export interface PluginUiToast {
  message: string
  tone?: 'info' | 'success' | 'warning' | 'error'
  durationMs?: number
}

export const pluginUiToastSchema: z.ZodType<PluginUiToast> = z.object({
  message: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_SHORT_TEXT_LENGTH),
  tone: z.enum(['info', 'success', 'warning', 'error']).optional(),
  durationMs: z.number().int().min(500).max(15_000).optional(),
}).strict()

export interface PluginUiActionRequest {
  pluginId: string
  screenId: string
  actionId: string
  payload?: Record<string, unknown>
  idempotencyKey?: string
}

export const pluginUiActionRequestSchema: z.ZodType<PluginUiActionRequest> = z.object({
  pluginId: pluginSlugSchema,
  screenId: pluginSlugSchema,
  actionId: pluginActionIdSchema,
  payload: boundedPayloadObjectSchema.optional(),
  idempotencyKey: pluginIdempotencyKeySchema.optional(),
}).strict()

export function parsePluginUiActionRequest(input: unknown): PluginUiActionRequest {
  assertNoPrototypePollution(input, MAX_DECLARATIVE_UI_PAYLOAD_DEPTH + 2)
  return pluginUiActionRequestSchema.parse(input)
}

export type PluginUiActionResult =
  | {
      kind: 'document'
      document: DeclarativeUiDocument
      toast?: PluginUiToast
    }
  | {
      kind: 'patch'
      screenId: string
      title?: string
      subtitle?: string
      headerActions?: DeclarativeUiActionButtonNode[]
      nodes?: DeclarativeUiNode[]
      sections?: DeclarativeUiSectionNode[]
      footerActions?: DeclarativeUiActionButtonNode[]
      toast?: PluginUiToast
    }
  | {
      kind: 'navigate'
      screenId: string
      params?: DeclarativeUiParams
      replace?: boolean
      toast?: PluginUiToast
    }
  | {
      kind: 'toast'
      toast: PluginUiToast
    }
  | {
      kind: 'open-harness-session'
      sessionId: string
      workspaceId?: string
      backend?: 'harness' | 'codex' | 'acp'
      toast?: PluginUiToast
    }
  | {
      kind: 'noop'
      toast?: PluginUiToast
    }

const patchShellSchema = z.object({
  kind: z.literal('patch'),
  screenId: pluginSlugSchema,
  title: safeTrimmedTextSchema(1, MAX_DECLARATIVE_UI_TITLE_LENGTH).optional(),
  subtitle: safeTextSchema(0, MAX_DECLARATIVE_UI_SUBTITLE_LENGTH).optional(),
  headerActions: z.array(declarativeUiActionButtonNodeSchema).max(MAX_DECLARATIVE_UI_HEADER_ACTIONS).optional(),
  nodes: z.array(z.unknown()).optional(),
  sections: z.array(z.unknown()).optional(),
  footerActions: z.array(declarativeUiActionButtonNodeSchema).max(MAX_DECLARATIVE_UI_FOOTER_ACTIONS).optional(),
  toast: pluginUiToastSchema.optional(),
}).strict()

const navigateResultSchema = z.object({
  kind: z.literal('navigate'),
  screenId: pluginSlugSchema,
  params: declarativeUiParamsSchema.optional(),
  replace: z.boolean().optional(),
  toast: pluginUiToastSchema.optional(),
}).strict()

const toastResultSchema = z.object({
  kind: z.literal('toast'),
  toast: pluginUiToastSchema,
}).strict()

const openHarnessSessionResultSchema = z.object({
  kind: z.literal('open-harness-session'),
  sessionId: z.string().min(1).max(256).refine(value => !CONTROL_CHAR_PATTERN.test(value) && value.trim() === value),
  workspaceId: z.string().min(1).max(256).refine(value => !CONTROL_CHAR_PATTERN.test(value) && value.trim() === value).optional(),
  backend: z.enum(['harness', 'codex', 'acp']).optional(),
  toast: pluginUiToastSchema.optional(),
}).strict()

const noopResultSchema = z.object({
  kind: z.literal('noop'),
  toast: pluginUiToastSchema.optional(),
}).strict()

export function parsePluginUiActionResult(
  input: unknown,
  options: ParseDeclarativeUiOptions = {},
): PluginUiActionResult {
  assertNoPrototypePollution(input, 32)
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('Plugin UI action result must be an object.')
  }
  const kind = (input as Record<string, unknown>).kind
  switch (kind) {
    case 'document': {
      const shell = z.object({
        kind: z.literal('document'),
        document: z.unknown(),
        toast: pluginUiToastSchema.optional(),
      }).strict().parse(input)
      return {
        kind: 'document',
        document: parseDeclarativeUiDocument(shell.document, options),
        ...(shell.toast === undefined ? {} : { toast: shell.toast }),
      }
    }
    case 'patch': {
      const shell = patchShellSchema.parse(input)
      const budget: ParseNodeBudget = {
        remainingNodes: MAX_DECLARATIVE_UI_NODES,
        allowUnknownNodes: options.allowUnknownNodes ?? true,
      }
      const parsedNodes = shell.nodes?.map(node => parseNodeWithBudget(node, 1, budget))
      const parsedSections = shell.sections?.map(section => {
        const parsed = parseNodeWithBudget(section, 1, budget)
        if (parsed.type !== 'section') {
          throw new Error('Entries in patch.sections must be section nodes.')
        }
        return parsed
      })
      return {
        kind: 'patch',
        screenId: shell.screenId,
        ...(shell.title === undefined ? {} : { title: shell.title }),
        ...(shell.subtitle === undefined ? {} : { subtitle: shell.subtitle }),
        ...(shell.headerActions === undefined ? {} : { headerActions: shell.headerActions }),
        ...(parsedNodes === undefined ? {} : { nodes: parsedNodes }),
        ...(parsedSections === undefined ? {} : { sections: parsedSections }),
        ...(shell.footerActions === undefined ? {} : { footerActions: shell.footerActions }),
        ...(shell.toast === undefined ? {} : { toast: shell.toast }),
      }
    }
    case 'navigate':
      return navigateResultSchema.parse(input)
    case 'toast':
      return toastResultSchema.parse(input)
    case 'open-harness-session':
      return openHarnessSessionResultSchema.parse(input)
    case 'noop':
      return noopResultSchema.parse(input)
    default:
      throw new Error('Unsupported plugin UI action result kind.')
  }
}

export function safeParsePluginUiActionResult(
  input: unknown,
  options: ParseDeclarativeUiOptions = {},
): { success: true; data: PluginUiActionResult } | { success: false; error: Error } {
  try {
    return { success: true, data: parsePluginUiActionResult(input, options) }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error : new Error('Invalid plugin UI action result.'),
    }
  }
}
