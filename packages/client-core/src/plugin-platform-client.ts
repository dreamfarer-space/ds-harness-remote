import {
  parsePluginCatalogListRequest,
  parsePluginCatalogListResult,
  parsePluginRpcCallRequest,
  parsePluginRpcCallResult,
  parsePluginUiActionRequest,
  parsePluginUiActionResult,
  parsePluginUiDescribeRequest,
  parsePluginUiDescribeResult,
  type PluginCatalogListRequest,
  type PluginCatalogListResult,
  type PluginRpcCallRequest,
  type PluginRpcCallResult,
  type PluginUiActionRequest,
  type PluginUiActionResult,
  type PluginUiDescribeRequest,
  type PluginUiDescribeResult,
} from '@ds-harness-remote/protocol'
import type { RemoteClientCore } from './index.js'

export type PluginPlatformErrorCode =
  | 'UNAUTHORIZED'
  | 'PLUGIN_OFFLINE'
  | 'HOST_UNSUPPORTED'
  | 'VALIDATION_FAILED'
  | 'MUTATION_IN_FLIGHT'
  | 'CONNECTION_STALE'
  | 'ABORTED'
  | 'TIMEOUT'
  | 'RATE_LIMITED'
  | 'INTERNAL_ERROR'

export class PluginPlatformError extends Error {
  constructor(
    readonly code: PluginPlatformErrorCode,
    message: string,
    readonly options: {
      retryable?: boolean
      remoteCode?: string
      cause?: unknown
    } = {},
  ) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'PluginPlatformError'
  }

  get retryable(): boolean {
    return this.options.retryable === true
  }

  get remoteCode(): string | undefined {
    return this.options.remoteCode
  }
}

export interface PluginPlatformCallOptions {
  signal?: AbortSignal
  timeoutMs?: number
  /**
   * Optional explicit deduplication key for mutating operations (`dispatchUiAction`
   * or non-GET `callPluginRpc`). Never triggers automatic replay.
   */
  dedupeKey?: string
}

export interface PluginPlatformRpcTransport {
  call(method: string, params?: unknown, options?: { signal?: AbortSignal; timeoutMs?: number }): Promise<unknown>
  /** Optional externally managed connection generation counter. */
  getGeneration?: () => number
  /** Optional close subscription so in-flight calls automatically notice transport close. */
  onClose?: (listener: (error?: Error) => void) => () => void
}

/**
 * Adapts a {@link RemoteClientCore} instance to {@link PluginPlatformRpcTransport}.
 * Purely transport-agnostic (no React Native, DOM, or Node-only APIs).
 */
export function createPluginPlatformRpcTransport(
  core: Pick<RemoteClientCore, 'rpc' | 'onClose'>,
  options: { getGeneration?: () => number } = {},
): PluginPlatformRpcTransport {
  return {
    call: (method, params, callOptions) => core.rpc(
      method,
      params,
      callOptions?.signal,
      callOptions?.timeoutMs === undefined ? undefined : { timeoutMs: callOptions.timeoutMs },
    ),
    ...(options.getGeneration === undefined ? {} : { getGeneration: options.getGeneration }),
    onClose: listener => core.onClose(listener),
  }
}

export interface PluginPlatformClientOptions {
  /** Initial connection generation (defaults to 1). */
  initialGeneration?: number
}

/**
 * Cross-platform shared client for `plugin.platform.v1`.
 *
 * Security & reliability invariants:
 * - Never replays mutating calls (`plugin.ui.action` or `POST`/`PUT`/`DELETE` `plugin.rpc.call`).
 * - Guards against concurrent duplicate submissions of the same mutation (`MUTATION_IN_FLIGHT`).
 * - Checks `AbortSignal` and connection generation before and after every `await` boundary.
 * - Strictly validates requests before transmission and responses before returning.
 */
export class PluginPlatformClient {
  private localGeneration: number
  private readonly inFlightMutations = new Set<string>()
  private unsubscribeClose?: () => void

  constructor(
    private readonly transport: PluginPlatformRpcTransport,
    options: PluginPlatformClientOptions = {},
  ) {
    this.localGeneration = options.initialGeneration ?? 1
    this.unsubscribeClose = this.transport.onClose?.(() => {
      this.localGeneration += 1
    })
  }

  get generation(): number {
    const external = this.transport.getGeneration?.()
    return external === undefined ? this.localGeneration : external + this.localGeneration - 1
  }

  /** Marks prior connections stale so any in-flight call resolves as `CONNECTION_STALE`. */
  advanceGeneration(): number {
    this.localGeneration += 1
    return this.generation
  }

  dispose(): void {
    this.unsubscribeClose?.()
    this.unsubscribeClose = undefined
    this.localGeneration += 1
    this.inFlightMutations.clear()
  }

  async listCatalog(
    request: PluginCatalogListRequest = {},
    options?: PluginPlatformCallOptions,
  ): Promise<PluginCatalogListResult> {
    const validatedRequest = parseOrThrowValidation(
      () => parsePluginCatalogListRequest(request),
      'Invalid plugin.catalog.list request.',
    )
    const raw = await this.invoke('plugin.catalog.list', validatedRequest, {
      options,
      mutating: false,
    })
    return parseOrThrowValidation(
      () => parsePluginCatalogListResult(raw),
      'The remote Host returned an invalid plugin.catalog.list response.',
    )
  }

  async describeUi(
    request: PluginUiDescribeRequest,
    options?: PluginPlatformCallOptions,
  ): Promise<PluginUiDescribeResult> {
    const validatedRequest = parseOrThrowValidation(
      () => parsePluginUiDescribeRequest(request),
      'Invalid plugin.ui.describe request.',
    )
    const raw = await this.invoke('plugin.ui.describe', validatedRequest, {
      options,
      mutating: false,
    })
    return parseOrThrowValidation(
      () => parsePluginUiDescribeResult(raw, { allowUnknownNodes: true }),
      'The remote Host returned an invalid plugin.ui.describe response.',
    )
  }

  async dispatchUiAction(
    request: PluginUiActionRequest,
    options?: PluginPlatformCallOptions,
  ): Promise<PluginUiActionResult> {
    const validatedRequest = parseOrThrowValidation(
      () => parsePluginUiActionRequest(request),
      'Invalid plugin.ui.action request.',
    )
    const mutationKey = options?.dedupeKey
      ?? (validatedRequest.idempotencyKey === undefined
        ? `ui.action:${validatedRequest.pluginId}:${validatedRequest.screenId}:${validatedRequest.actionId}`
        : `ui.action:${validatedRequest.pluginId}:${validatedRequest.idempotencyKey}`)

    const raw = await this.invoke('plugin.ui.action', validatedRequest, {
      options,
      mutating: true,
      mutationKey,
    })
    return parseOrThrowValidation(
      () => parsePluginUiActionResult(raw, { allowUnknownNodes: true }),
      'The remote Host returned an invalid plugin.ui.action response.',
    )
  }

  async callPluginRpc(
    request: PluginRpcCallRequest,
    options?: PluginPlatformCallOptions,
  ): Promise<PluginRpcCallResult> {
    const validatedRequest = parseOrThrowValidation(
      () => parsePluginRpcCallRequest(request),
      'Invalid plugin.rpc.call request.',
    )
    const mutating = validatedRequest.method !== 'GET'
    const mutationKey = mutating
      ? (options?.dedupeKey ?? `rpc:${validatedRequest.pluginId}:${validatedRequest.method}:${validatedRequest.path}`)
      : undefined

    const raw = await this.invoke('plugin.rpc.call', validatedRequest, {
      options,
      mutating,
      mutationKey,
    })
    return parseOrThrowValidation(
      () => parsePluginRpcCallResult(raw),
      'The remote Host returned an invalid plugin.rpc.call response.',
    )
  }

  private async invoke(
    method: string,
    params: unknown,
    context: {
      options?: PluginPlatformCallOptions
      mutating: boolean
      mutationKey?: string
    },
  ): Promise<unknown> {
    const signal = context.options?.signal
    if (signal?.aborted) {
      throw new PluginPlatformError('ABORTED', `Plugin platform RPC ${method} was aborted.`, {
        retryable: !context.mutating,
        cause: signal.reason,
      })
    }

    const startGeneration = this.generation
    const mutationKey = context.mutating ? context.mutationKey : undefined
    if (mutationKey !== undefined) {
      if (this.inFlightMutations.has(mutationKey)) {
        throw new PluginPlatformError(
          'MUTATION_IN_FLIGHT',
          `An identical plugin mutation (${mutationKey}) is already in flight.`,
          { retryable: false },
        )
      }
      this.inFlightMutations.add(mutationKey)
    }

    try {
      const result = await this.transport.call(method, params, {
        ...(signal === undefined ? {} : { signal }),
        ...(context.options?.timeoutMs === undefined ? {} : { timeoutMs: context.options.timeoutMs }),
      })

      if (signal?.aborted) {
        throw new PluginPlatformError('ABORTED', `Plugin platform RPC ${method} was aborted.`, {
          retryable: !context.mutating,
          cause: signal.reason,
        })
      }

      if (this.generation !== startGeneration) {
        throw new PluginPlatformError(
          'CONNECTION_STALE',
          `Connection generation changed while ${method} was in flight.`,
          { retryable: !context.mutating },
        )
      }

      return result
    } catch (error) {
      if (error instanceof PluginPlatformError) throw error
      throw mapToPluginPlatformError(error, {
        method,
        mutating: context.mutating,
        staleConnection: this.generation !== startGeneration,
      })
    } finally {
      if (mutationKey !== undefined) {
        this.inFlightMutations.delete(mutationKey)
      }
    }
  }
}

export function createPluginPlatformClient(
  transport: PluginPlatformRpcTransport,
  options?: PluginPlatformClientOptions,
): PluginPlatformClient {
  return new PluginPlatformClient(transport, options)
}

export function mapToPluginPlatformError(
  error: unknown,
  context: {
    method?: string
    mutating?: boolean
    staleConnection?: boolean
  } = {},
): PluginPlatformError {
  if (error instanceof PluginPlatformError) return error

  const mutating = context.mutating === true
  const rawCode = extractErrorCode(error)
  const rawMessage = error instanceof Error && error.message.trim().length > 0
    ? error.message
    : `Plugin platform RPC ${context.method ?? 'call'} failed.`

  if (rawCode === 'RPC_ABORTED' || isAbortError(error)) {
    return new PluginPlatformError('ABORTED', rawMessage, {
      retryable: !mutating,
      remoteCode: rawCode,
      cause: error,
    })
  }

  if (
    context.staleConnection === true
    || rawCode === 'TRANSPORT_CLOSED'
    || rawCode === 'CLIENT_CLOSED'
    || rawCode === 'CONNECTION_REPLACED'
    || rawCode === 'CONNECTION_NOT_FOUND'
    || rawCode === 'CONNECTION_FAILED'
  ) {
    return new PluginPlatformError('CONNECTION_STALE', rawMessage, {
      retryable: !mutating,
      remoteCode: rawCode,
      cause: error,
    })
  }

  if (rawCode === 'RPC_TIMEOUT') {
    return new PluginPlatformError('TIMEOUT', rawMessage, {
      retryable: !mutating,
      remoteCode: rawCode,
      cause: error,
    })
  }

  if (
    rawCode === 'AUTH_REQUIRED'
    || rawCode === 'AUTH_INVALID'
    || rawCode === 'ACCOUNT_AUTH_REQUIRED'
    || rawCode === 'TOKEN_EXPIRED'
    || rawCode === 'PERMISSION_DENIED'
    || rawCode === 'PLUGIN_UNAUTHORIZED'
    || rawCode === 'PLUGIN_DISABLED'
    || rawCode === 'DEVICE_REVOKED'
    || rawCode === 'MEMBERSHIP_REQUIRED'
  ) {
    return new PluginPlatformError('UNAUTHORIZED', rawMessage, {
      retryable: false,
      remoteCode: rawCode,
      cause: error,
    })
  }

  if (
    rawCode === 'HOST_OFFLINE'
    || rawCode === 'HARNESS_UNAVAILABLE'
    || rawCode === 'PLUGIN_OFFLINE'
    || rawCode === 'PLUGIN_UNAVAILABLE'
    || rawCode === 'PLUGIN_NOT_FOUND'
  ) {
    return new PluginPlatformError('PLUGIN_OFFLINE', rawMessage, {
      retryable: !mutating,
      remoteCode: rawCode,
      cause: error,
    })
  }

  if (
    rawCode === 'METHOD_NOT_FOUND'
    || rawCode === 'CAPABILITY_NOT_SUPPORTED'
    || rawCode === 'FEATURE_NOT_SUPPORTED'
    || rawCode === 'UNSUPPORTED_VERSION'
    || rawCode === 'HOST_UPGRADE_REQUIRED'
  ) {
    return new PluginPlatformError('HOST_UNSUPPORTED', rawMessage, {
      retryable: false,
      remoteCode: rawCode,
      cause: error,
    })
  }

  if (
    rawCode === 'INVALID_MESSAGE'
    || rawCode === 'INVALID_RESPONSE'
    || rawCode === 'METHOD_NOT_ALLOWED'
    || rawCode === 'FRAME_TOO_LARGE'
    || rawCode === 'RESPONSE_TOO_LARGE'
  ) {
    return new PluginPlatformError('VALIDATION_FAILED', rawMessage, {
      retryable: false,
      remoteCode: rawCode,
      cause: error,
    })
  }

  if (rawCode === 'RATE_LIMITED') {
    return new PluginPlatformError('RATE_LIMITED', rawMessage, {
      retryable: !mutating,
      remoteCode: rawCode,
      cause: error,
    })
  }

  return new PluginPlatformError('INTERNAL_ERROR', rawMessage, {
    retryable: false,
    remoteCode: rawCode,
    cause: error,
  })
}

function parseOrThrowValidation<T>(fn: () => T, message: string): T {
  try {
    return fn()
  } catch (error) {
    throw new PluginPlatformError('VALIDATION_FAILED', message, {
      retryable: false,
      cause: error,
    })
  }
}

function extractErrorCode(error: unknown): string | undefined {
  if (typeof error !== 'object' || error === null || !('code' in error)) return undefined
  const code = (error as { code?: unknown }).code
  return typeof code === 'string' && code.length > 0 ? code : undefined
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === 'AbortError'
}
