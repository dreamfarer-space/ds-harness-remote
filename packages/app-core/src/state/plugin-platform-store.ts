import { create } from 'zustand'
import type {
  DeclarativeUiDocument,
  DeclarativeUiParams,
  PluginManifest,
  PluginUiActionResult,
  PluginUiToast,
} from '@ds-harness-remote/protocol'
import {
  PluginPlatformError,
  normalizeDeclarativeUiDocument,
  sortPluginManifests,
  type PluginPlatformClient,
  type ResolvedHostPluginCatalog,
} from '@ds-harness-remote/client-core'
import { strings } from '../locales/i18n'

export interface PluginScreenRoute {
  screenId: string
  params?: DeclarativeUiParams
}

export interface PluginToastItem {
  id: string
  message: string
  tone: 'info' | 'success' | 'warning' | 'error'
  durationMs: number
}

export interface PluginOpenHarnessSessionTarget {
  sessionId: string
  workspaceId?: string
  backend?: 'harness' | 'codex' | 'acp'
}

export interface PluginActionDispatchOutcome {
  ok: boolean
  result?: PluginUiActionResult
  openHarnessSession?: PluginOpenHarnessSessionTarget
  error?: string
}

export interface AttachPluginPlatformConnectionParams {
  hostId: string
  generation: number
  catalog: ResolvedHostPluginCatalog
  client?: PluginPlatformClient
}

export interface PluginPlatformStoreState {
  hostId?: string
  connectionGeneration: number
  catalog: ResolvedHostPluginCatalog
  catalogLoading: boolean
  catalogError?: string
  activePluginId?: string
  navigationStack: PluginScreenRoute[]
  document?: DeclarativeUiDocument
  screenLoading: boolean
  screenError?: string
  inFlightActionId?: string
  toasts: PluginToastItem[]
  pendingSessionOpen?: PluginOpenHarnessSessionTarget
  attachConnection: (params: AttachPluginPlatformConnectionParams) => void
  detachConnection: (generation?: number) => void
  refreshCatalog: () => Promise<ResolvedHostPluginCatalog>
  openPlugin: (pluginId: string, screenId?: string, params?: DeclarativeUiParams) => Promise<boolean>
  closePlugin: () => void
  refreshScreen: () => Promise<boolean>
  navigateBack: () => Promise<boolean>
  dispatchAction: (params: {
    actionId: string
    payload?: Record<string, unknown>
    idempotencyKey?: string
  }) => Promise<PluginActionDispatchOutcome>
  pushToast: (toast: PluginUiToast) => string
  dismissToast: (id: string) => void
  consumePendingSessionOpen: () => PluginOpenHarnessSessionTarget | undefined
  reset: () => void
}

const EMPTY_CATALOG: ResolvedHostPluginCatalog = {
  supported: false,
  legacyHost: true,
  plugins: [],
}

const MAX_TOAST_QUEUE = 6
const DEFAULT_TOAST_DURATION_MS = 3_500

let activeGeneration = 0
let activeHostId: string | undefined
let activeClient: PluginPlatformClient | undefined
let catalogAbort: AbortController | undefined
let screenAbort: AbortController | undefined
let actionAbort: AbortController | undefined
let screenSeq = 0
let actionSeq = 0
let toastSeq = 0
let actionLocked = false

function abortAllRequests(): void {
  catalogAbort?.abort()
  catalogAbort = undefined
  screenAbort?.abort()
  screenAbort = undefined
  actionAbort?.abort()
  actionAbort = undefined
  actionSeq += 1
  actionLocked = false
}

function abortPluginRequests(): void {
  screenAbort?.abort()
  screenAbort = undefined
  actionAbort?.abort()
  actionAbort = undefined
  actionSeq += 1
  actionLocked = false
}

export function formatPluginPlatformError(error: unknown): string {
  if (error instanceof PluginPlatformError) {
    switch (error.code) {
      case 'UNAUTHORIZED':
        return strings.pluginPlatform.errorUnauthorized
      case 'PLUGIN_OFFLINE':
        return strings.pluginPlatform.errorOffline
      case 'HOST_UNSUPPORTED':
        return strings.pluginPlatform.errorUnsupported
      case 'VALIDATION_FAILED':
        return strings.pluginPlatform.errorValidation
      case 'MUTATION_IN_FLIGHT':
        return strings.pluginPlatform.actionInFlight
      case 'CONNECTION_STALE':
      case 'ABORTED':
        return strings.pluginPlatform.errorStale
      case 'TIMEOUT':
        return strings.pluginPlatform.errorTimeout
      case 'RATE_LIMITED':
        return strings.pluginPlatform.errorRateLimited
      case 'INTERNAL_ERROR':
        return strings.pluginPlatform.errorGeneric
    }
  }
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message
  }
  return strings.pluginPlatform.errorGeneric
}

export function applyDeclarativeUiPatch(
  current: DeclarativeUiDocument,
  patch: Extract<PluginUiActionResult, { kind: 'patch' }>,
): DeclarativeUiDocument {
  if (current.screenId !== patch.screenId) {
    return current
  }
  const merged: DeclarativeUiDocument = {
    version: current.version,
    screenId: current.screenId,
    title: patch.title ?? current.title,
    ...(patch.subtitle !== undefined
      ? { subtitle: patch.subtitle }
      : current.subtitle !== undefined
        ? { subtitle: current.subtitle }
        : {}),
    ...(current.refreshable !== undefined ? { refreshable: current.refreshable } : {}),
    ...(patch.headerActions !== undefined
      ? { headerActions: patch.headerActions }
      : current.headerActions !== undefined
        ? { headerActions: current.headerActions }
        : {}),
    ...(patch.nodes !== undefined
      ? { nodes: patch.nodes }
      : current.nodes !== undefined
        ? { nodes: current.nodes }
        : {}),
    ...(patch.sections !== undefined
      ? { sections: patch.sections }
      : current.sections !== undefined
        ? { sections: current.sections }
        : {}),
    ...(patch.footerActions !== undefined
      ? { footerActions: patch.footerActions }
      : current.footerActions !== undefined
        ? { footerActions: current.footerActions }
        : {}),
  }
  return normalizeDeclarativeUiDocument(merged)
}

function findManifest(catalog: ResolvedHostPluginCatalog, pluginId: string): PluginManifest | undefined {
  return catalog.plugins.find(plugin => plugin.pluginId === pluginId)
}

function blockedReasonForManifest(manifest: PluginManifest): string {
  switch (manifest.status) {
    case 'disabled-on-host':
      return strings.pluginPlatform.blockedDisabledBody
    case 'host-upgrade-required':
      return strings.pluginPlatform.blockedUpgradeBody
    case 'unavailable':
      return strings.pluginPlatform.blockedUnavailableBody
    case 'error':
      return strings.pluginPlatform.blockedErrorBody
    case 'ready':
      return ''
  }
}

export const usePluginPlatformStore = create<PluginPlatformStoreState>((set, get) => {
  const stillCurrent = (generation: number, hostId: string | undefined, client: PluginPlatformClient | undefined) => (
    generation === activeGeneration
    && hostId === activeHostId
    && client === activeClient
    && get().connectionGeneration === generation
  )

  const enqueueToast = (toast: PluginUiToast): string => {
    const id = `plugin-toast-${++toastSeq}`
    const item: PluginToastItem = {
      id,
      message: toast.message,
      tone: toast.tone ?? 'info',
      durationMs: toast.durationMs ?? DEFAULT_TOAST_DURATION_MS,
    }
    set(state => ({
      toasts: [...state.toasts.slice(-(MAX_TOAST_QUEUE - 1)), item],
    }))
    return id
  }

  const loadScreen = async (
    pluginId: string,
    route: PluginScreenRoute,
    options: { replaceStack?: PluginScreenRoute[] } = {},
  ): Promise<boolean> => {
    const generation = activeGeneration
    const hostId = activeHostId
    const client = activeClient
    if (client === undefined || !get().catalog.supported) {
      set({
        screenLoading: false,
        screenError: strings.pluginPlatform.unsupported,
      })
      return false
    }

    const manifest = findManifest(get().catalog, pluginId)
    if (manifest !== undefined && manifest.status !== 'ready') {
      set({
        screenLoading: false,
        screenError: blockedReasonForManifest(manifest),
      })
      return false
    }

    screenAbort?.abort()
    const controller = new AbortController()
    screenAbort = controller
    const seq = ++screenSeq

    set(state => ({
      activePluginId: pluginId,
      ...(options.replaceStack !== undefined ? { navigationStack: options.replaceStack } : {}),
      screenLoading: true,
      screenError: undefined,
      ...(state.activePluginId !== pluginId ? { document: undefined, inFlightActionId: undefined } : {}),
    }))

    try {
      const response = await client.describeUi(
        {
          pluginId,
          screenId: route.screenId,
          ...(route.params !== undefined ? { params: route.params } : {}),
        },
        { signal: controller.signal },
      )
      if (controller.signal.aborted || !stillCurrent(generation, hostId, client) || seq !== screenSeq) {
        return false
      }
      if (get().activePluginId !== pluginId) {
        return false
      }
      const normalized = normalizeDeclarativeUiDocument(response.document)
      set({
        document: normalized,
        screenLoading: false,
        screenError: undefined,
      })
      return true
    } catch (error) {
      if (controller.signal.aborted || !stillCurrent(generation, hostId, client) || seq !== screenSeq) {
        return false
      }
      set({
        screenLoading: false,
        screenError: formatPluginPlatformError(error),
      })
      return false
    } finally {
      if (screenAbort === controller) {
        screenAbort = undefined
      }
    }
  }

  return {
    hostId: undefined,
    connectionGeneration: 0,
    catalog: EMPTY_CATALOG,
    catalogLoading: false,
    catalogError: undefined,
    activePluginId: undefined,
    navigationStack: [],
    document: undefined,
    screenLoading: false,
    screenError: undefined,
    inFlightActionId: undefined,
    toasts: [],
    pendingSessionOpen: undefined,

    attachConnection: ({ hostId, generation, catalog, client }) => {
      const hostChanged = activeHostId !== undefined && activeHostId !== hostId
      abortAllRequests()
      ++screenSeq
      activeGeneration = generation
      activeHostId = hostId
      activeClient = client
      const normalizedCatalog: ResolvedHostPluginCatalog = {
        ...catalog,
        plugins: sortPluginManifests(catalog.plugins),
      }
      set(state => ({
        hostId,
        connectionGeneration: generation,
        catalog: normalizedCatalog,
        catalogLoading: false,
        catalogError: undefined,
        ...(hostChanged || !normalizedCatalog.supported
          ? {
              activePluginId: undefined,
              navigationStack: [],
              document: undefined,
              screenLoading: false,
              screenError: undefined,
              inFlightActionId: undefined,
              toasts: [],
              pendingSessionOpen: undefined,
            }
          : {
              // Keep current plugin only if it still exists and is ready on reconnect
              ...(state.activePluginId !== undefined && findManifest(normalizedCatalog, state.activePluginId)?.status !== 'ready'
                ? {
                    activePluginId: undefined,
                    navigationStack: [],
                    document: undefined,
                    screenLoading: false,
                    screenError: undefined,
                    inFlightActionId: undefined,
                  }
                : { inFlightActionId: undefined }),
            }),
      }))
    },

    detachConnection: (generation) => {
      if (generation !== undefined && generation !== activeGeneration) {
        return
      }
      abortAllRequests()
      ++screenSeq
      activeGeneration += 1
      activeHostId = undefined
      activeClient = undefined
      set({
        hostId: undefined,
        connectionGeneration: activeGeneration,
        catalog: EMPTY_CATALOG,
        catalogLoading: false,
        catalogError: undefined,
        activePluginId: undefined,
        navigationStack: [],
        document: undefined,
        screenLoading: false,
        screenError: undefined,
        inFlightActionId: undefined,
        toasts: [],
        pendingSessionOpen: undefined,
      })
    },

    refreshCatalog: async () => {
      const generation = activeGeneration
      const hostId = activeHostId
      const client = activeClient
      const currentCatalog = get().catalog
      if (client === undefined || !currentCatalog.supported) {
        return currentCatalog
      }
      catalogAbort?.abort()
      const controller = new AbortController()
      catalogAbort = controller
      set({ catalogLoading: true, catalogError: undefined })
      try {
        const result = await client.listCatalog({}, { signal: controller.signal })
        if (controller.signal.aborted || !stillCurrent(generation, hostId, client)) {
          return get().catalog
        }
        const nextCatalog: ResolvedHostPluginCatalog = {
          supported: true,
          legacyHost: false,
          revision: result.revision,
          updatedAt: result.updatedAt,
          plugins: sortPluginManifests(result.plugins),
        }
        set({
          catalog: nextCatalog,
          catalogLoading: false,
          catalogError: undefined,
        })
        return nextCatalog
      } catch (error) {
        if (controller.signal.aborted || !stillCurrent(generation, hostId, client)) {
          return get().catalog
        }
        if (error instanceof PluginPlatformError && error.code === 'HOST_UNSUPPORTED') {
          const legacyCatalog: ResolvedHostPluginCatalog = {
            supported: false,
            legacyHost: true,
            plugins: [],
          }
          set({
            catalog: legacyCatalog,
            catalogLoading: false,
            catalogError: undefined,
          })
          return legacyCatalog
        }
        set({
          catalogLoading: false,
          catalogError: formatPluginPlatformError(error),
        })
        return get().catalog
      } finally {
        if (catalogAbort === controller) {
          catalogAbort = undefined
        }
      }
    },

    openPlugin: async (pluginId, screenId, params) => {
      const catalog = get().catalog
      const manifest = findManifest(catalog, pluginId)
      if (manifest !== undefined && manifest.status !== 'ready') {
        set({
          screenLoading: false,
          screenError: blockedReasonForManifest(manifest),
        })
        return false
      }
      const targetScreenId = screenId ?? manifest?.entryScreen ?? 'home'
      const route: PluginScreenRoute = {
        screenId: targetScreenId,
        ...(params !== undefined ? { params } : {}),
      }
      return loadScreen(pluginId, route, { replaceStack: [route] })
    },

    closePlugin: () => {
      abortPluginRequests()
      ++screenSeq
      set({
        activePluginId: undefined,
        navigationStack: [],
        document: undefined,
        screenLoading: false,
        screenError: undefined,
        inFlightActionId: undefined,
        pendingSessionOpen: undefined,
      })
    },

    refreshScreen: async () => {
      const state = get()
      const pluginId = state.activePluginId
      const top = state.navigationStack.at(-1)
      if (pluginId === undefined || top === undefined) return false
      return loadScreen(pluginId, top)
    },

    navigateBack: async () => {
      const state = get()
      const pluginId = state.activePluginId
      if (pluginId === undefined || state.navigationStack.length <= 1) {
        get().closePlugin()
        return false
      }
      actionAbort?.abort()
      actionAbort = undefined
      actionSeq += 1
      actionLocked = false
      set({ inFlightActionId: undefined })
      const nextStack = state.navigationStack.slice(0, -1)
      const previous = nextStack.at(-1)!
      return loadScreen(pluginId, previous, { replaceStack: nextStack })
    },

    dispatchAction: async ({ actionId, payload, idempotencyKey }) => {
      const state = get()
      const pluginId = state.activePluginId
      const currentScreenId = state.document?.screenId ?? state.navigationStack.at(-1)?.screenId
      const generation = activeGeneration
      const hostId = activeHostId
      const client = activeClient

      if (pluginId === undefined || currentScreenId === undefined || client === undefined) {
        const message = strings.pluginPlatform.errorStale
        enqueueToast({ message, tone: 'error' })
        return { ok: false, error: message }
      }

      if (actionLocked || state.inFlightActionId !== undefined) {
        const message = strings.pluginPlatform.actionInFlight
        enqueueToast({ message, tone: 'warning' })
        return { ok: false, error: message }
      }

      const manifest = findManifest(state.catalog, pluginId)
      if (manifest !== undefined && manifest.status !== 'ready') {
        const message = blockedReasonForManifest(manifest)
        enqueueToast({ message, tone: 'error' })
        return { ok: false, error: message }
      }

      const currentActionSeq = ++actionSeq
      actionLocked = true
      const controller = new AbortController()
      actionAbort = controller
      set({ inFlightActionId: actionId, screenError: undefined })

      try {
        const result = await client.dispatchUiAction(
          {
            pluginId,
            screenId: currentScreenId,
            actionId,
            ...(payload !== undefined ? { payload } : {}),
            ...(idempotencyKey !== undefined ? { idempotencyKey } : {}),
          },
          { signal: controller.signal },
        )
        if (
          controller.signal.aborted
          || !stillCurrent(generation, hostId, client)
          || currentActionSeq !== actionSeq
          || get().activePluginId !== pluginId
        ) {
          return { ok: false, error: strings.pluginPlatform.errorStale }
        }

        if ('toast' in result && result.toast !== undefined) {
          enqueueToast(result.toast)
        }

        switch (result.kind) {
          case 'document': {
            const normalized = normalizeDeclarativeUiDocument(result.document)
            set(current => {
              const stack = current.navigationStack.length > 0
                ? [...current.navigationStack.slice(0, -1), { ...current.navigationStack.at(-1)!, screenId: normalized.screenId }]
                : [{ screenId: normalized.screenId }]
              return {
                document: normalized,
                navigationStack: stack,
                inFlightActionId: undefined,
                screenError: undefined,
              }
            })
            return { ok: true, result }
          }
          case 'patch': {
            set(current => ({
              document: current.document !== undefined ? applyDeclarativeUiPatch(current.document, result) : current.document,
              inFlightActionId: undefined,
              screenError: undefined,
            }))
            return { ok: true, result }
          }
          case 'navigate': {
            const nextRoute: PluginScreenRoute = {
              screenId: result.screenId,
              ...(result.params !== undefined ? { params: result.params } : {}),
            }
            const currentStack = get().navigationStack
            const nextStack = result.replace === true && currentStack.length > 0
              ? [...currentStack.slice(0, -1), nextRoute]
              : [...currentStack, nextRoute]
            if (actionAbort === controller && currentActionSeq === actionSeq) {
              actionLocked = false
              actionAbort = undefined
            }
            set({ inFlightActionId: undefined })
            await loadScreen(pluginId, nextRoute, { replaceStack: nextStack })
            return { ok: true, result }
          }
          case 'toast':
          case 'noop': {
            set({ inFlightActionId: undefined })
            return { ok: true, result }
          }
          case 'open-harness-session': {
            const trimmedSessionId = result.sessionId.trim()
            if (trimmedSessionId.length === 0) {
              const message = strings.pluginPlatform.openSessionFailed
              enqueueToast({ message, tone: 'error' })
              set({ inFlightActionId: undefined })
              return { ok: false, error: message }
            }
            const target: PluginOpenHarnessSessionTarget = {
              sessionId: trimmedSessionId,
              ...(result.workspaceId !== undefined ? { workspaceId: result.workspaceId } : {}),
              ...(result.backend !== undefined ? { backend: result.backend } : {}),
            }
            set({
              inFlightActionId: undefined,
              pendingSessionOpen: target,
            })
            return { ok: true, result, openHarnessSession: target }
          }
        }
      } catch (error) {
        if (controller.signal.aborted || !stillCurrent(generation, hostId, client) || currentActionSeq !== actionSeq) {
          return { ok: false, error: strings.pluginPlatform.errorStale }
        }
        const message = formatPluginPlatformError(error)
        enqueueToast({ message, tone: 'error' })
        set({ inFlightActionId: undefined })
        return { ok: false, error: message }
      } finally {
        if (actionAbort === controller && currentActionSeq === actionSeq) {
          actionLocked = false
          actionAbort = undefined
        }
      }
    },

    pushToast: enqueueToast,

    dismissToast: (id) => {
      set(state => ({
        toasts: state.toasts.filter(item => item.id !== id),
      }))
    },

    consumePendingSessionOpen: () => {
      const target = get().pendingSessionOpen
      if (target !== undefined) {
        set({ pendingSessionOpen: undefined })
      }
      return target
    },

    reset: () => {
      abortAllRequests()
      ++screenSeq
      activeGeneration = 0
      activeHostId = undefined
      activeClient = undefined
      toastSeq = 0
      set({
        hostId: undefined,
        connectionGeneration: 0,
        catalog: EMPTY_CATALOG,
        catalogLoading: false,
        catalogError: undefined,
        activePluginId: undefined,
        navigationStack: [],
        document: undefined,
        screenLoading: false,
        screenError: undefined,
        inFlightActionId: undefined,
        toasts: [],
        pendingSessionOpen: undefined,
      })
    },
  }
})
