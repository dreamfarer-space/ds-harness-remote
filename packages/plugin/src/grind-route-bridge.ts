import {
  MAX_SECURE_MESSAGE_BYTES,
  grindRouteCallParamsSchema,
  type GrindRouteCallParams,
  type GrindRouteCallResult,
} from '@ds-harness-remote/protocol'
import { z } from 'zod'
import type { SafeLogger } from './logging.js'
import type { GrindHttpDispatcher } from './plugin-http.js'
import { RpcError } from './safe-error.js'

export const GRIND_ROUTE_PREFIX = '/diagnostic-tutor' as const

/** Hard byte cap for `/diagnostic-tutor/picture/one` responses (fits within 4 MiB even after base64). */
export const MAX_GRIND_PICTURE_BYTES = 2 * 1024 * 1024
/** Hard cap for single-page base64 payloads returned by `/diagnostic-tutor/book/page`. */
export const MAX_GRIND_BOOK_PAGE_BASE64_BYTES = 3 * 1024 * 1024
/** Local Grind route call timeout, mirroring `PluginRouteBridge`. */
const GRIND_ROUTE_TIMEOUT_MS = 30_000

/**
 * Audited fail-closed GET allowlist for `dsh-grind` (v0.5.1).
 * Denied groups/routes (never added here):
 * - `/diagnostic-tutor/voice/sapi/voices`
 * - `/diagnostic-tutor/obsidian/*`
 * - `/diagnostic-tutor/share/*`
 */
export const GRIND_ALLOWED_GET_PATHS = new Set<string>([
  // 1. /diagnostic-tutor/study
  '/diagnostic-tutor/study/topics',
  '/diagnostic-tutor/study/topic',
  '/diagnostic-tutor/study/activity',
  '/diagnostic-tutor/study/recall',
  '/diagnostic-tutor/study/model',
  '/diagnostic-tutor/study/model/choices',
  // 2. /diagnostic-tutor/course
  '/diagnostic-tutor/course/state',
  '/diagnostic-tutor/course/notes',
  // 3. /diagnostic-tutor/lecture
  '/diagnostic-tutor/lecture/state',
  '/diagnostic-tutor/lecture/jots',
  '/diagnostic-tutor/lecture/efforts',
  '/diagnostic-tutor/lecture/lab-art',
  // 4. /diagnostic-tutor/api
  '/diagnostic-tutor/api/goal',
  '/diagnostic-tutor/api/blueprint',
  // 5. /diagnostic-tutor/picture
  '/diagnostic-tutor/picture/one',
  '/diagnostic-tutor/picture/settings',
  // 6. /diagnostic-tutor/book
  '/diagnostic-tutor/book/list',
  '/diagnostic-tutor/book/one',
  '/diagnostic-tutor/book/page',
  '/diagnostic-tutor/book/article',
  '/diagnostic-tutor/book/eyes',
  // 7. /diagnostic-tutor/voice
  '/diagnostic-tutor/voice/state',
  // 8. /diagnostic-tutor/hear
  '/diagnostic-tutor/hear/state',
  // 9. /diagnostic-tutor/web
  '/diagnostic-tutor/web/courses',
])

/**
 * Audited fail-closed POST allowlist for `dsh-grind` (v0.5.1).
 * Permanently/initially denied mutations (never added here):
 * - `POST /diagnostic-tutor/study/update`
 * - `POST /diagnostic-tutor/course/notes/save`
 * - `POST /diagnostic-tutor/book/import`
 * - `POST /diagnostic-tutor/voice/gptsovits/*`, `/community/*`, `/openai/endpoint*`
 * - `POST /diagnostic-tutor/hear/text`
 * - `POST /diagnostic-tutor/web/search`, `/web/add`
 * - `/diagnostic-tutor/obsidian/*`
 * - `/diagnostic-tutor/share/*`
 */
export const GRIND_ALLOWED_POST_PATHS = new Set<string>([
  // 1. /diagnostic-tutor/study
  '/diagnostic-tutor/study/room',
  '/diagnostic-tutor/study/open',
  '/diagnostic-tutor/study/arrange',
  '/diagnostic-tutor/study/remove',
  '/diagnostic-tutor/study/restore',
  '/diagnostic-tutor/study/erase',
  '/diagnostic-tutor/study/recall',
  '/diagnostic-tutor/study/model',
  // 2. /diagnostic-tutor/course
  '/diagnostic-tutor/course/start',
  '/diagnostic-tutor/course/basics',
  '/diagnostic-tutor/course/way',
  '/diagnostic-tutor/course/answers',
  '/diagnostic-tutor/course/intake/skip',
  '/diagnostic-tutor/course/gauge/answer',
  '/diagnostic-tutor/course/gauge/move',
  '/diagnostic-tutor/course/gauge/skip',
  '/diagnostic-tutor/course/gauge/settle',
  '/diagnostic-tutor/course/gauge/pace',
  '/diagnostic-tutor/course/textbooks/draft',
  '/diagnostic-tutor/course/textbooks/search',
  '/diagnostic-tutor/course/textbooks',
  '/diagnostic-tutor/course/exam/pick',
  '/diagnostic-tutor/course/exam/move',
  '/diagnostic-tutor/course/plan/edit',
  '/diagnostic-tutor/course/plan/ask',
  '/diagnostic-tutor/course/plan/keep',
  '/diagnostic-tutor/course/plan/confirm',
  '/diagnostic-tutor/course/freshen',
  '/diagnostic-tutor/course/lesson',
  '/diagnostic-tutor/course/lesson/again',
  '/diagnostic-tutor/course/lesson/rest',
  '/diagnostic-tutor/course/lesson/keep',
  '/diagnostic-tutor/course/quiz',
  '/diagnostic-tutor/course/check',
  '/diagnostic-tutor/course/quiz/answer',
  '/diagnostic-tutor/course/quiz/skip',
  '/diagnostic-tutor/course/work',
  '/diagnostic-tutor/course/work/again',
  '/diagnostic-tutor/course/work/skip',
  '/diagnostic-tutor/course/work/bridge',
  '/diagnostic-tutor/course/work/switch',
  '/diagnostic-tutor/course/ask',
  '/diagnostic-tutor/course/nudge',
  // 3. /diagnostic-tutor/lecture
  '/diagnostic-tutor/lecture/start',
  '/diagnostic-tutor/lecture/cursor',
  '/diagnostic-tutor/lecture/anchor',
  '/diagnostic-tutor/lecture/guess',
  '/diagnostic-tutor/lecture/reply',
  '/diagnostic-tutor/lecture/question',
  '/diagnostic-tutor/lecture/retell',
  '/diagnostic-tutor/lecture/jots',
  '/diagnostic-tutor/lecture/continue',
  // 4. /diagnostic-tutor/api
  '/diagnostic-tutor/api/start',
  '/diagnostic-tutor/api/probes/answer',
  '/diagnostic-tutor/api/diagnosis/end',
  '/diagnostic-tutor/api/nudge',
  '/diagnostic-tutor/api/blueprint/preview',
  '/diagnostic-tutor/api/blueprint/draft',
  '/diagnostic-tutor/api/blueprint/edit',
  '/diagnostic-tutor/api/blueprint/confirm',
  '/diagnostic-tutor/api/blueprint/replan',
  // 5. /diagnostic-tutor/picture
  '/diagnostic-tutor/picture/off',
  '/diagnostic-tutor/picture/wiki',
  '/diagnostic-tutor/picture/web',
  // 6. /diagnostic-tutor/book
  '/diagnostic-tutor/book/progress',
  '/diagnostic-tutor/book/halt',
  '/diagnostic-tutor/book/forget',
  // 7. /diagnostic-tutor/voice (optional speak)
  '/diagnostic-tutor/voice/speak',
])

const PICTURE_ONE_ALLOWED_QUERY_KEYS = new Set(['pick', 'PICK', 'topic', 'w', 'width', 'size'])
const FORBIDDEN_URL_PARAM_KEYS = new Set([
  'url', 'src', 'href', 'uri', 'imageurl', 'image_url', 'endpoint', 'proxy', 'target', 'redirect',
])

/**
 * Linear-time (ReDoS-free) character class for `PICK` parameter values.
 * Rejects URL schemes, protocol-relative URLs, path traversal, and control chars.
 */
const SAFE_PICK_VALUE_PATTERN = /^[A-Za-z0-9._:\-(), /\u4e00-\u9fff]{1,256}$/u
const FORBIDDEN_URL_SCHEME_PREFIX = /^(?:https?|file|ftp|data|javascript|vbscript|blob|ws|wss):/iu

const VOICE_STATE_SENSITIVE_KEYS = new Set([
  'apikey', 'api_key', 'token', 'accesstoken', 'access_token', 'refreshtoken', 'refresh_token',
  'secret', 'password', 'passwd', 'credential', 'credentials', 'authorization', 'headers', 'cookie',
  'endpoint', 'baseurl', 'base_url', 'url', 'key', 'privatekey', 'private_key',
  'gptsovits', 'community', 'openai', 'sapi', 'voices',
  'localpath', 'local_path', 'binarypath', 'binary_path', 'modelpath', 'model_path',
  'filepath', 'file_path', 'dir', 'directory', 'execpath', 'exec_path',
])

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Strictly normalize and validate a Grind route path.
 * Rejects traversal, encoded separators, double slashes, backslashes, query/hash,
 * NUL/control chars, and any path outside `/diagnostic-tutor/*`.
 */
export function normalizeGrindRoutePath(rawPath: string): string {
  if (rawPath.length === 0 || rawPath.length > 256) {
    throw new RpcError('INVALID_MESSAGE', 'The Grind route path is invalid.')
  }
  // Reject control characters, whitespace, backslashes, percent-encoding, query/hash.
  if (/[\u0000-\u0020\u007f\\?#%]/.test(rawPath) || !rawPath.startsWith('/')) {
    throw new RpcError('INVALID_MESSAGE', 'The Grind route path contains forbidden characters.')
  }
  if (!rawPath.startsWith(`${GRIND_ROUTE_PREFIX}/`)) {
    throw new RpcError('METHOD_NOT_ALLOWED', 'The requested Grind route is not allowed.')
  }
  if (rawPath.includes('//') || rawPath.endsWith('/')) {
    throw new RpcError('INVALID_MESSAGE', 'The Grind route path is not canonical.')
  }
  const segments = rawPath.split('/').slice(1)
  if (segments.some(segment => segment === '' || segment === '.' || segment === '..')) {
    throw new RpcError('INVALID_MESSAGE', 'Path traversal is forbidden in Grind routes.')
  }
  return rawPath
}

export function isAllowedGrindRoute(method: 'GET' | 'POST', normalizedPath: string): boolean {
  return method === 'GET'
    ? GRIND_ALLOWED_GET_PATHS.has(normalizedPath)
    : GRIND_ALLOWED_POST_PATHS.has(normalizedPath)
}

export function isValidGrindPickValue(value: string): boolean {
  if (value.length === 0 || value.length > 256) return false
  if (
    value.startsWith('/')
    || value.endsWith('/')
    || value.includes('://')
    || value.includes('//')
    || value.includes('..')
    || value.includes('\\')
    || value.includes('%')
  ) {
    return false
  }
  if (FORBIDDEN_URL_SCHEME_PREFIX.test(value.trim())) return false
  return SAFE_PICK_VALUE_PATTERN.test(value)
}

function assertNoNestedRequestAliasShadowing(value: unknown, depth = 0): void {
  if (depth > 8 || value === null || value === undefined || typeof value !== 'object') return
  if (Array.isArray(value)) {
    for (const item of value) assertNoNestedRequestAliasShadowing(item, depth + 1)
    return
  }
  const record = value as Record<string, unknown>
  if (Object.hasOwn(record, 'args') && isPlainRecord(record.args) && Object.hasOwn(record.args, 'request')) {
    throw new RpcError('INVALID_MESSAGE', 'Nested args.request alias shadowing is forbidden.')
  }
  for (const child of Object.values(record)) {
    assertNoNestedRequestAliasShadowing(child, depth + 1)
  }
}

function validatePictureRouteParams(params: GrindRouteCallParams, normalizedPath: string): void {
  if (params.query !== undefined) {
    for (const [key, value] of Object.entries(params.query)) {
      if (FORBIDDEN_URL_PARAM_KEYS.has(key.toLowerCase())) {
        throw new RpcError('INVALID_MESSAGE', 'Arbitrary URL passthrough is forbidden for Grind picture routes.')
      }
      if (FORBIDDEN_URL_SCHEME_PREFIX.test(value.trim()) || value.includes('://') || value.startsWith('//')) {
        throw new RpcError('INVALID_MESSAGE', 'Arbitrary URL passthrough is forbidden for Grind picture routes.')
      }
    }
  }
  if (params.body !== undefined && params.body !== null) {
    for (const [key, value] of Object.entries(params.body)) {
      if (FORBIDDEN_URL_PARAM_KEYS.has(key.toLowerCase())) {
        throw new RpcError('INVALID_MESSAGE', 'Arbitrary URL passthrough is forbidden for Grind picture routes.')
      }
      if (typeof value === 'string' && (FORBIDDEN_URL_SCHEME_PREFIX.test(value.trim()) || value.includes('://') || value.startsWith('//'))) {
        throw new RpcError('INVALID_MESSAGE', 'Arbitrary URL passthrough is forbidden for Grind picture routes.')
      }
    }
  }
  if (normalizedPath !== '/diagnostic-tutor/picture/one') return

  const query = params.query
  if (query === undefined) {
    throw new RpcError('INVALID_MESSAGE', 'The picture PICK parameter is required.')
  }
  for (const key of Object.keys(query)) {
    if (!PICTURE_ONE_ALLOWED_QUERY_KEYS.has(key)) {
      throw new RpcError('INVALID_MESSAGE', 'Unexpected query parameter for Grind picture route.')
    }
  }
  const hasLower = Object.hasOwn(query, 'pick')
  const hasUpper = Object.hasOwn(query, 'PICK')
  if (hasLower && hasUpper) {
    throw new RpcError('INVALID_MESSAGE', 'Ambiguous PICK parameter for Grind picture route.')
  }
  const pick = hasLower ? query.pick : hasUpper ? query.PICK : undefined
  if (pick === undefined || !isValidGrindPickValue(pick)) {
    throw new RpcError('INVALID_MESSAGE', 'The Grind picture PICK parameter is invalid.')
  }
}

function isSensitiveVoiceStateKey(key: string): boolean {
  const lower = key.toLowerCase()
  if (VOICE_STATE_SENSITIVE_KEYS.has(lower)) return true
  return lower.includes('secret')
    || lower.includes('token')
    || lower.includes('apikey')
    || lower.includes('api_key')
    || lower.includes('endpoint')
    || lower.includes('password')
    || lower.includes('passwd')
    || lower.includes('credential')
    || lower.includes('localpath')
    || lower.includes('local_path')
}

/**
 * Recursively strip sensitive local fields and credentials from `/diagnostic-tutor/voice/state`.
 */
export function sanitizeGrindVoiceState(value: unknown, depth = 0): unknown {
  if (depth > 16 || value === null || value === undefined || typeof value !== 'object') return value
  if (Array.isArray(value)) {
    return value.map(item => sanitizeGrindVoiceState(item, depth + 1))
  }
  const source = value as Record<string, unknown>
  const cleaned: Record<string, unknown> = {}
  for (const [key, entry] of Object.entries(source)) {
    if (isSensitiveVoiceStateKey(key)) continue
    cleaned[key] = sanitizeGrindVoiceState(entry, depth + 1)
  }
  return cleaned
}

function assertBoundedBookPageBase64(value: unknown, depth = 0): void {
  if (depth > 12 || value === null || value === undefined) return
  if (typeof value === 'string') {
    if (Buffer.byteLength(value, 'utf8') > MAX_GRIND_BOOK_PAGE_BASE64_BYTES) {
      throw new RpcError('RESPONSE_TOO_LARGE', 'The Grind book page payload exceeds the single-page size limit.')
    }
    return
  }
  if (Array.isArray(value)) {
    for (const item of value) assertBoundedBookPageBase64(item, depth + 1)
    return
  }
  if (typeof value === 'object') {
    for (const entry of Object.values(value as Record<string, unknown>)) {
      assertBoundedBookPageBase64(entry, depth + 1)
    }
  }
}

function serializedBytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength
}

function routeGroupForLog(normalizedPath: string): string {
  const parts = normalizedPath.split('/')
  return parts.length >= 3 ? `${parts[1]}/${parts[2]}` : 'diagnostic-tutor'
}

export interface GrindRouteBridgeOptions {
  readonly dispatch: GrindHttpDispatcher
  readonly isGrindEnabled: () => boolean
  readonly verifyPrefixOwnership: (normalizedPath: string) => boolean
  readonly logger?: SafeLogger
}

/**
 * Audited fail-closed RPC bridge for `dsh-grind` (`/diagnostic-tutor/*`).
 * Enforces Host local switch `grindEnabled`, real-time Cordis `webPrefixOwners`
 * ownership, 11-group route allowlist, parameter/size bounds, and response sanitization.
 */
export class GrindRouteBridge {
  constructor(private readonly options: GrindRouteBridgeOptions) {}

  private assertLiveAccess(normalizedPath: string, signal: AbortSignal): void {
    signal.throwIfAborted()
    if (!this.options.isGrindEnabled()) {
      throw new RpcError('PERMISSION_DENIED', 'Remote access to Grind is disabled on this Host.')
    }
    if (!this.options.verifyPrefixOwnership(normalizedPath)) {
      throw new RpcError('PERMISSION_DENIED', 'The Grind route is not owned by dsh-grind on this Host.')
    }
  }

  async call(input: unknown, callerSignal?: AbortSignal): Promise<GrindRouteCallResult> {
    let params: GrindRouteCallParams
    try {
      params = grindRouteCallParamsSchema.parse(input)
    } catch (error) {
      if (error instanceof z.ZodError) {
        throw new RpcError('INVALID_MESSAGE', 'The Grind route call is invalid for the remote channel.')
      }
      throw error
    }

    if (serializedBytes(params) > MAX_SECURE_MESSAGE_BYTES) {
      throw new RpcError('INVALID_MESSAGE', `The Grind route call exceeds the ${MAX_SECURE_MESSAGE_BYTES}-byte remote limit.`)
    }

    const normalizedPath = normalizeGrindRoutePath(params.path)
    if (!isAllowedGrindRoute(params.method, normalizedPath)) {
      throw new RpcError('METHOD_NOT_ALLOWED', 'The requested Grind route is not allowed over the remote channel.')
    }
    if (params.body !== undefined && params.body !== null) {
      assertNoNestedRequestAliasShadowing(params.body)
    }
    if (normalizedPath.startsWith('/diagnostic-tutor/picture/')) {
      validatePictureRouteParams(params, normalizedPath)
    }

    const timeoutSignal = AbortSignal.timeout(GRIND_ROUTE_TIMEOUT_MS)
    const signal = callerSignal === undefined ? timeoutSignal : AbortSignal.any([callerSignal, timeoutSignal])
    this.assertLiveAccess(normalizedPath, signal)

    const maxResponseBytes = normalizedPath === '/diagnostic-tutor/picture/one'
      ? MAX_GRIND_PICTURE_BYTES
      : MAX_SECURE_MESSAGE_BYTES

    const startedAt = performance.now()
    const logGroup = routeGroupForLog(normalizedPath)
    let rawResponse: { status: number; contentType?: string; bodyBytes: Uint8Array }
    try {
      rawResponse = await this.options.dispatch({
        method: params.method,
        path: normalizedPath,
        ...(params.query === undefined ? {} : { query: params.query }),
        ...(params.body === undefined ? {} : { body: params.body }),
        maxResponseBytes,
      }, signal)
    } catch (error) {
      this.options.logger?.warn('grind route call failed', {
        group: logGroup,
        method: params.method,
        durationMs: Math.round(performance.now() - startedAt),
      })
      if (error instanceof RpcError) throw error
      if (signal.aborted) throw new RpcError('RPC_TIMEOUT', 'The Grind route call timed out or was aborted.')
      throw new RpcError('INTERNAL_ERROR', 'The local Grind route call failed.')
    }

    // Re-verify abort, local toggle, and route ownership after await boundary.
    this.assertLiveAccess(normalizedPath, signal)

    const contentType = rawResponse.contentType
    const isBinaryImage = contentType !== undefined && /^image\//i.test(contentType)
    let output: GrindRouteCallResult

    if (isBinaryImage) {
      if (normalizedPath === '/diagnostic-tutor/picture/one' && rawResponse.bodyBytes.byteLength > MAX_GRIND_PICTURE_BYTES) {
        throw new RpcError('RESPONSE_TOO_LARGE', 'The Grind picture response exceeds the remote byte limit.')
      }
      const data = Buffer.from(rawResponse.bodyBytes).toString('base64')
      if (normalizedPath === '/diagnostic-tutor/book/page' && Buffer.byteLength(data, 'utf8') > MAX_GRIND_BOOK_PAGE_BASE64_BYTES) {
        throw new RpcError('RESPONSE_TOO_LARGE', 'The Grind book page payload exceeds the single-page size limit.')
      }
      output = {
        status: rawResponse.status,
        data,
        contentType,
      }
    } else {
      const text = new TextDecoder().decode(rawResponse.bodyBytes)
      let parsedJson: unknown = null
      if (text !== '') {
        try {
          parsedJson = JSON.parse(text)
        } catch {
          parsedJson = text
        }
      }
      if (normalizedPath === '/diagnostic-tutor/book/page') {
        assertBoundedBookPageBase64(parsedJson)
      }
      const sanitizedJson = normalizedPath === '/diagnostic-tutor/voice/state' && rawResponse.status === 200
        ? sanitizeGrindVoiceState(parsedJson)
        : parsedJson
      output = {
        status: rawResponse.status,
        json: sanitizedJson,
        ...(contentType === undefined ? {} : { contentType }),
      }
    }

    if (serializedBytes(output) > MAX_SECURE_MESSAGE_BYTES) {
      throw new RpcError('RESPONSE_TOO_LARGE', 'The Grind route response exceeds the bounded remote limit.')
    }

    this.options.logger?.debug('grind route call ok', {
      group: logGroup,
      method: params.method,
      status: output.status,
      durationMs: Math.round(performance.now() - startedAt),
    })
    return output
  }
}
