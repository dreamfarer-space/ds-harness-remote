import {
  MAX_SECURE_MESSAGE_BYTES,
  type DeclarativeUiDocument,
  type PluginUiActionResult,
} from '@ds-harness-remote/protocol'
import { RpcError } from '../safe-error.js'

const MAX_PLUGIN_RPC_JSON_DEPTH = 10
const MAX_PLUGIN_RPC_RESPONSE_BYTES = 128 * 1024

const PROTOTYPE_POLLUTION_KEYS = new Set(['__proto__', 'constructor', 'prototype'])

const SENSITIVE_KEY_PATTERN = /(?:^|[_-])(?:cookie|set-cookie|authorization|auth|apikey|api_key|token|access_token|refresh_token|id_token|secret|password|passwd|private_key|privatekey|session_key|credential|credentials|bearer)(?:$|[_-])/i

const CONTROL_CHAR_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g

const SENSITIVE_TEXT_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]'],
  [/\b(?:sk|pk|ghp|gho|xoxb|xoxp|eyJ)[A-Za-z0-9._-]{8,}/g, '[REDACTED]'],
  [/\b(?:cookie|authorization|api[-_]?key|access[-_]?token|refresh[-_]?token|secret|password)\s*[:=]\s*[^\s,;'"`]+/gi, '[REDACTED]'],
  [/file:\/\/[^\s'"`)\]]+/gi, '[REDACTED_PATH]'],
  [/[A-Za-z]:\\(?:[^\s'"`)\]]+)+/g, '[REDACTED_PATH]'],
  [/\\\\[^\s\\'"`)\]]+\\[^\s'"`)\]]+/g, '[REDACTED_PATH]'],
  [/(?:^|(?<=[\s('"`:=]))\/(?:Users|home|etc|var|root|opt|private|Volumes|proc)\/[^\s'"`)\]]*/g, '[REDACTED_PATH]'],
  [/\n?\s*at\s+[^\n]+\([^)]+:\d+:\d+\)/g, ''],
]

export const SAFE_PLUGIN_ERROR_CODES = new Set([
  'PLUGIN_UNAUTHORIZED',
  'PLUGIN_DISABLED',
  'PLUGIN_OFFLINE',
  'PLUGIN_UNAVAILABLE',
  'PLUGIN_NOT_FOUND',
  'METHOD_NOT_ALLOWED',
  'INVALID_MESSAGE',
  'INVALID_RESPONSE',
  'RESPONSE_TOO_LARGE',
  'RPC_ABORTED',
  'RPC_TIMEOUT',
  'RATE_LIMITED',
  'FEATURE_NOT_SUPPORTED',
])

export function isSensitiveKey(key: string): boolean {
  if (PROTOTYPE_POLLUTION_KEYS.has(key)) return true
  const normalized = key.replace(/([a-z0-9])([A-Z])/g, '$1_$2')
  return SENSITIVE_KEY_PATTERN.test(normalized)
}

export function sanitizePluginText(value: string, maxLength?: number): string {
  let cleaned = value.replace(CONTROL_CHAR_PATTERN, '')
  for (const [pattern, replacement] of SENSITIVE_TEXT_REPLACEMENTS) {
    cleaned = cleaned.replace(pattern, replacement)
  }
  cleaned = cleaned.trim()
  if (maxLength !== undefined && cleaned.length > maxLength) {
    cleaned = cleaned.slice(0, maxLength)
  }
  return cleaned
}

export interface SanitizeJsonOptions {
  maxDepth?: number
  maxBytes?: number
}

export interface SanitizeJsonResult {
  value: unknown
  truncated: boolean
}

function sanitizeJsonWalk(
  value: unknown,
  depth: number,
  maxDepth: number,
  seen: WeakSet<object>,
): { value: unknown; truncated: boolean } {
  if (value === null || value === undefined) return { value: null, truncated: false }
  if (typeof value === 'boolean') return { value, truncated: false }
  if (typeof value === 'number') {
    return { value: Number.isFinite(value) ? value : null, truncated: false }
  }
  if (typeof value === 'string') {
    return { value: sanitizePluginText(value), truncated: false }
  }
  if (typeof value !== 'object') {
    return { value: null, truncated: false }
  }
  if (seen.has(value)) {
    return { value: null, truncated: true }
  }
  if (depth >= maxDepth) {
    return { value: null, truncated: true }
  }

  seen.add(value)
  try {
    if (Array.isArray(value)) {
      let truncated = false
      const out: unknown[] = []
      for (const item of value) {
        const sanitized = sanitizeJsonWalk(item, depth + 1, maxDepth, seen)
        if (sanitized.truncated) truncated = true
        out.push(sanitized.value)
      }
      return { value: out, truncated }
    }

    let truncated = false
    const out: Record<string, unknown> = {}
    for (const [key, entryValue] of Object.entries(value as Record<string, unknown>)) {
      if (isSensitiveKey(key)) continue
      if (entryValue === undefined) continue
      const sanitized = sanitizeJsonWalk(entryValue, depth + 1, maxDepth, seen)
      if (sanitized.truncated) truncated = true
      out[key] = sanitized.value
    }
    return { value: out, truncated }
  } finally {
    seen.delete(value)
  }
}

export function sanitizePluginData(
  value: unknown,
  options: SanitizeJsonOptions = {},
): SanitizeJsonResult {
  const maxDepth = options.maxDepth ?? MAX_PLUGIN_RPC_JSON_DEPTH
  const maxBytes = Math.min(options.maxBytes ?? MAX_PLUGIN_RPC_RESPONSE_BYTES, MAX_SECURE_MESSAGE_BYTES)
  if (value === undefined) return { value: undefined, truncated: false }

  const sanitized = sanitizeJsonWalk(value, 0, maxDepth, new WeakSet<object>())
  const encoded = JSON.stringify(sanitized.value)
  if (encoded !== undefined && Buffer.byteLength(encoded, 'utf8') > maxBytes) {
    throw new RpcError('RESPONSE_TOO_LARGE', 'Plugin response exceeds the bounded remote limit.')
  }
  return sanitized
}

/**
 * Deeply sanitize all string values inside a declarative UI document or action
 * result without altering structural keys (protocol parser validates the schema
 * immediately afterward).
 */
export function sanitizeDeclarativePayload<T>(value: T): T {
  const result = sanitizeJsonWalk(value, 0, 24, new WeakSet<object>())
  return result.value as T
}

export function sanitizeDeclarativeDocument(document: DeclarativeUiDocument): DeclarativeUiDocument {
  return sanitizeDeclarativePayload(document)
}

export function sanitizeActionResult(result: PluginUiActionResult): PluginUiActionResult {
  return sanitizeDeclarativePayload(result)
}

/**
 * Convert any error thrown by a plugin or HTTP upstream into a safe RpcError
 * with zero credential, host-path, or stack-trace leakage.
 */
export function toSafePluginError(error: unknown, fallbackMessage = 'Plugin request failed.'): RpcError {
  if (error instanceof RpcError) {
    const code = SAFE_PLUGIN_ERROR_CODES.has(error.code) ? error.code : 'INTERNAL_ERROR'
    const message = sanitizePluginText(error.message, 200) || fallbackMessage
    return new RpcError(code, message, undefined, error.retryable)
  }
  if (error instanceof Error && error.name === 'AbortError') {
    return new RpcError('RPC_ABORTED', 'The plugin request was aborted.')
  }
  return new RpcError('INTERNAL_ERROR', fallbackMessage)
}
