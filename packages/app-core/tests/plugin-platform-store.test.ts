import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PluginPlatformClient,
  PluginPlatformError,
  createDeclarativeFormInitialValues,
  validateDeclarativeFormValues,
  type ResolvedHostPluginCatalog,
} from '@ds-harness-remote/client-core'
import type {
  DeclarativeUiDocument,
  DeclarativeUiFormNode,
  PluginCatalogListResult,
  PluginManifest,
  PluginUiActionResult,
  PluginUiDescribeResult,
} from '@ds-harness-remote/protocol'
import {
  applyDeclarativeUiPatch,
  usePluginPlatformStore,
} from '../src/state/plugin-platform-store'
import { createDeferred } from './deferred'

function createManifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
  return {
    pluginId: 'dsh-grind',
    displayName: 'DSH Grind',
    description: 'Interactive coding practice',
    version: '1.0.0',
    icon: 'terminal',
    category: 'learning',
    uiMode: 'declarative-native',
    status: 'ready',
    entryScreen: 'home',
    capabilities: ['declarative-ui.v1'],
    permissionsSummary: {
      readOnly: false,
      declaredActions: ['create'],
      grantedEndpoints: ['ui acme-notes/describe', 'ui acme-notes/action/create'],
    },
    ...overrides,
  }
}

function createCatalog(plugins: PluginManifest[], revision = 1): ResolvedHostPluginCatalog {
  return {
    supported: true,
    legacyHost: false,
    revision,
    updatedAt: 1700000000000,
    plugins,
  }
}

function createLegacyCatalog(): ResolvedHostPluginCatalog {
  return {
    supported: false,
    legacyHost: true,
    plugins: [],
  }
}

function createDocument(overrides: Partial<DeclarativeUiDocument> = {}): DeclarativeUiDocument {
  return {
    version: 1,
    screenId: 'home',
    title: 'DSH Grind Home',
    sections: [
      {
        id: 'sec-main',
        type: 'section',
        title: 'Daily Progress',
        children: [
          {
            id: 'metric-streak',
            type: 'metric',
            label: 'Streak',
            value: '5 days',
          },
          {
            id: 'text-status',
            type: 'text',
            content: 'Ready to practice',
          },
        ],
      },
    ],
    ...overrides,
  }
}

function createMockClient(overrides: Partial<Record<keyof PluginPlatformClient, unknown>> = {}): PluginPlatformClient {
  return {
    listCatalog: vi.fn(async (): Promise<PluginCatalogListResult> => ({
      version: 1,
      revision: 2,
      updatedAt: 1700000000100,
      plugins: [createManifest()],
    })),
    describeUi: vi.fn(async (): Promise<PluginUiDescribeResult> => ({ pluginId: 'dsh-grind', document: createDocument() })),
    dispatchUiAction: vi.fn(async (): Promise<PluginUiActionResult> => ({ kind: 'noop' })),
    callPluginRpc: vi.fn(async () => ({ status: 200, json: { ok: true } })),
    ...overrides,
  } as unknown as PluginPlatformClient
}

describe('usePluginPlatformStore', () => {
  beforeEach(() => {
    usePluginPlatformStore.getState().reset()
  })

  it('initializes from supported Host catalog and degrades gracefully on legacy Host', () => {
    const client = createMockClient()
    const grind = createManifest()

    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-modern',
      generation: 1,
      client,
      catalog: createCatalog([grind], 3),
    })

    let state = usePluginPlatformStore.getState()
    expect(state.hostId).toBe('host-modern')
    expect(state.catalog.supported).toBe(true)
    expect(state.catalog.legacyHost).toBe(false)
    expect(state.catalog.plugins).toHaveLength(1)
    expect(state.catalog.revision).toBe(3)
    expect(state.catalogError).toBeUndefined()

    // Switch to a legacy Host without plugin.platform.v1
    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-legacy',
      generation: 2,
      client: undefined,
      catalog: createLegacyCatalog(),
    })

    state = usePluginPlatformStore.getState()
    expect(state.hostId).toBe('host-legacy')
    expect(state.catalog.supported).toBe(false)
    expect(state.catalog.legacyHost).toBe(true)
    expect(state.catalog.plugins).toEqual([])
    expect(state.catalogError).toBeUndefined()
  })

  it('refreshes catalog via PluginPlatformClient and surfaces mapped error messages', async () => {
    const updatedManifest = createManifest({ version: '1.2.0' })
    const listCatalog = vi.fn(async (): Promise<PluginCatalogListResult> => ({
      version: 1,
      revision: 4,
      updatedAt: 1700000000500,
      plugins: [updatedManifest],
    }))
    const client = createMockClient({ listCatalog })

    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-a',
      generation: 1,
      client,
      catalog: createCatalog([createManifest()], 1),
    })

    const refreshed = await usePluginPlatformStore.getState().refreshCatalog()
    expect(refreshed.revision).toBe(4)
    expect(usePluginPlatformStore.getState().catalog.plugins[0]?.version).toBe('1.2.0')
    expect(usePluginPlatformStore.getState().catalogError).toBeUndefined()

    listCatalog.mockRejectedValueOnce(new PluginPlatformError('PLUGIN_OFFLINE', 'Plugin stopped'))
    await usePluginPlatformStore.getState().refreshCatalog()
    expect(usePluginPlatformStore.getState().catalogError).toBeTruthy()
  })

  it('blocks opening non-ready plugins without issuing remote describeUi RPC', async () => {
    const describeUi = vi.fn(async (): Promise<PluginUiDescribeResult> => ({ pluginId: 'dsh-grind', document: createDocument() }))
    const client = createMockClient({ describeUi })
    const disabledPlugin = createManifest({
      pluginId: 'dsh-grind',
      status: 'disabled-on-host',
    })
    const upgradePlugin = createManifest({
      pluginId: 'dsh-upgrade',
      status: 'host-upgrade-required',
    })

    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-a',
      generation: 1,
      client,
      catalog: createCatalog([disabledPlugin, upgradePlugin]),
    })

    const openedDisabled = await usePluginPlatformStore.getState().openPlugin('dsh-grind')
    expect(openedDisabled).toBe(false)
    expect(describeUi).not.toHaveBeenCalled()
    expect(usePluginPlatformStore.getState().screenError).toBeTruthy()

    const openedUpgrade = await usePluginPlatformStore.getState().openPlugin('dsh-upgrade')
    expect(openedUpgrade).toBe(false)
    expect(describeUi).not.toHaveBeenCalled()
    expect(usePluginPlatformStore.getState().screenError).toBeTruthy()
  })

  it('handles all 6 PluginUiActionResult kinds including navigation stack, patches, toasts, and session open', async () => {
    const describeUi = vi.fn(async (req: { screenId?: string }): Promise<PluginUiDescribeResult> => {
      if (req.screenId === 'problem') {
        return { pluginId: 'dsh-grind', document: createDocument({ screenId: 'problem', title: 'Problem #42' }) }
      }
      if (req.screenId === 'summary') {
        return { pluginId: 'dsh-grind', document: createDocument({ screenId: 'summary', title: 'Summary' }) }
      }
      return { pluginId: 'dsh-grind', document: createDocument({ screenId: 'home', title: 'DSH Grind Home' }) }
    })
    const dispatchUiAction = vi.fn()
    const client = createMockClient({ describeUi, dispatchUiAction })

    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-a',
      generation: 1,
      client,
      catalog: createCatalog([createManifest()]),
    })

    // Open initial screen
    expect(await usePluginPlatformStore.getState().openPlugin('dsh-grind')).toBe(true)
    expect(usePluginPlatformStore.getState().activePluginId).toBe('dsh-grind')
    expect(usePluginPlatformStore.getState().document?.screenId).toBe('home')
    expect(usePluginPlatformStore.getState().navigationStack).toEqual([{ screenId: 'home' }])

    // 1. patch
    const patchResult: PluginUiActionResult = {
      kind: 'patch',
      screenId: 'home',
      title: 'DSH Grind (Streak 6)',
      sections: [
        {
          id: 'sec-main',
          type: 'section',
          title: 'Daily Progress',
          children: [
            { id: 'metric-streak', type: 'metric', label: 'Streak', value: '6 days' },
            { id: 'badge-new', type: 'badge', label: 'Updated', tone: 'success' },
          ],
        },
      ],
      toast: { message: 'Streak bumped', tone: 'success' },
    }
    dispatchUiAction.mockResolvedValueOnce(patchResult)
    const patchOutcome = await usePluginPlatformStore.getState().dispatchAction({ actionId: 'bump-streak' })
    expect(patchOutcome.ok).toBe(true)
    expect(patchOutcome.result?.kind).toBe('patch')
    expect(usePluginPlatformStore.getState().document?.title).toBe('DSH Grind (Streak 6)')
    expect(usePluginPlatformStore.getState().toasts).toHaveLength(1)
    usePluginPlatformStore.getState().dismissToast(usePluginPlatformStore.getState().toasts[0]!.id)

    // 2. document
    dispatchUiAction.mockResolvedValueOnce({
      kind: 'document',
      document: createDocument({ screenId: 'home', title: 'Refreshed Home' }),
    } satisfies PluginUiActionResult)
    const docOutcome = await usePluginPlatformStore.getState().dispatchAction({ actionId: 'reload-doc' })
    expect(docOutcome.ok).toBe(true)
    expect(usePluginPlatformStore.getState().document?.title).toBe('Refreshed Home')

    // 3. navigate (push) + navigateBack + navigate (replace)
    dispatchUiAction.mockResolvedValueOnce({
      kind: 'navigate',
      screenId: 'problem',
      params: { id: '42' },
    } satisfies PluginUiActionResult)
    const navPush = await usePluginPlatformStore.getState().dispatchAction({ actionId: 'open-problem' })
    expect(navPush.ok).toBe(true)
    expect(usePluginPlatformStore.getState().navigationStack).toEqual([
      { screenId: 'home' },
      { screenId: 'problem', params: { id: '42' } },
    ])
    expect(usePluginPlatformStore.getState().document?.screenId).toBe('problem')

    expect(await usePluginPlatformStore.getState().navigateBack()).toBe(true)
    expect(usePluginPlatformStore.getState().navigationStack).toEqual([{ screenId: 'home' }])
    expect(usePluginPlatformStore.getState().document?.screenId).toBe('home')

    dispatchUiAction.mockResolvedValueOnce({
      kind: 'navigate',
      screenId: 'summary',
      replace: true,
    } satisfies PluginUiActionResult)
    await usePluginPlatformStore.getState().dispatchAction({ actionId: 'replace-summary' })
    expect(usePluginPlatformStore.getState().navigationStack).toEqual([{ screenId: 'summary' }])
    expect(usePluginPlatformStore.getState().document?.screenId).toBe('summary')

    // 4. toast
    dispatchUiAction.mockResolvedValueOnce({
      kind: 'toast',
      toast: { message: 'Saved progress', tone: 'success' },
    } satisfies PluginUiActionResult)
    await usePluginPlatformStore.getState().dispatchAction({ actionId: 'save' })
    expect(usePluginPlatformStore.getState().toasts).toHaveLength(1)
    expect(usePluginPlatformStore.getState().toasts[0]?.message).toBe('Saved progress')
    usePluginPlatformStore.getState().dismissToast(usePluginPlatformStore.getState().toasts[0]!.id)
    expect(usePluginPlatformStore.getState().toasts).toHaveLength(0)

    // 5. open-harness-session
    dispatchUiAction.mockResolvedValueOnce({
      kind: 'open-harness-session',
      sessionId: 'sess-grind-1',
    } satisfies PluginUiActionResult)
    const openSessionOutcome = await usePluginPlatformStore.getState().dispatchAction({ actionId: 'open-session' })
    expect(openSessionOutcome.openHarnessSession?.sessionId).toBe('sess-grind-1')
    const target = usePluginPlatformStore.getState().consumePendingSessionOpen()
    expect(target?.sessionId).toBe('sess-grind-1')
    expect(usePluginPlatformStore.getState().consumePendingSessionOpen()).toBeUndefined()

    // 6. noop
    dispatchUiAction.mockResolvedValueOnce({ kind: 'noop' } satisfies PluginUiActionResult)
    const noopOutcome = await usePluginPlatformStore.getState().dispatchAction({ actionId: 'ping' })
    expect(noopOutcome.ok).toBe(true)
    expect(noopOutcome.result?.kind).toBe('noop')
    expect(usePluginPlatformStore.getState().document?.screenId).toBe('summary')
  })

  it('prevents concurrent duplicate actions via inFlightActionId lock', async () => {
    const pendingAction = createDeferred<PluginUiActionResult>()
    const dispatchUiAction = vi.fn(() => pendingAction.promise)
    const client = createMockClient({ dispatchUiAction })

    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-a',
      generation: 1,
      client,
      catalog: createCatalog([createManifest()]),
    })
    await usePluginPlatformStore.getState().openPlugin('dsh-grind')

    const first = usePluginPlatformStore.getState().dispatchAction({ actionId: 'submit-answer' })
    expect(usePluginPlatformStore.getState().inFlightActionId).toBe('submit-answer')

    const second = await usePluginPlatformStore.getState().dispatchAction({ actionId: 'submit-answer' })
    expect(second.ok).toBe(false)
    expect(second.error).toBeTruthy()
    expect(dispatchUiAction).toHaveBeenCalledTimes(1)

    pendingAction.resolve({ kind: 'noop' })
    const firstOutcome = await first
    expect(firstOutcome.ok).toBe(true)
    expect(usePluginPlatformStore.getState().inFlightActionId).toBeUndefined()
  })

  it('releases action lock on navigate, aborts in-flight action on navigateBack, and prevents stale finally from unlocking newer action', async () => {
    const firstAction = createDeferred<PluginUiActionResult>()
    const secondAction = createDeferred<PluginUiActionResult>()
    let callCount = 0
    const describeUi = vi.fn(async (req: { screenId?: string }): Promise<PluginUiDescribeResult> => ({
      pluginId: 'dsh-grind',
      document: createDocument({ screenId: req.screenId ?? 'home', title: `Screen ${req.screenId ?? 'home'}` }),
    }))
    const dispatchUiAction = vi.fn(() => {
      callCount += 1
      if (callCount === 1) return Promise.resolve({ kind: 'navigate', screenId: 'edit', params: { id: 'note-1' } } as PluginUiActionResult)
      if (callCount === 2) return firstAction.promise
      return secondAction.promise
    })
    const client = createMockClient({ describeUi, dispatchUiAction })

    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-a',
      generation: 1,
      client,
      catalog: createCatalog([createManifest()]),
    })
    await usePluginPlatformStore.getState().openPlugin('dsh-grind')

    // 1. Navigate action must release inFlightActionId so a consecutive action on destination screen works
    const navOutcome = await usePluginPlatformStore.getState().dispatchAction({ actionId: 'edit', payload: { id: 'note-1' } })
    expect(navOutcome.ok).toBe(true)
    expect(usePluginPlatformStore.getState().document?.screenId).toBe('edit')
    expect(usePluginPlatformStore.getState().inFlightActionId).toBeUndefined()

    // 2. Start action on edit screen, then navigateBack before it resolves
    const staleEditAction = usePluginPlatformStore.getState().dispatchAction({ actionId: 'save', payload: { id: 'note-1' } })
    expect(usePluginPlatformStore.getState().inFlightActionId).toBe('save')

    await usePluginPlatformStore.getState().navigateBack()
    expect(usePluginPlatformStore.getState().document?.screenId).toBe('home')
    expect(usePluginPlatformStore.getState().inFlightActionId).toBeUndefined()

    // 3. Start a brand new action on home screen; staleEditAction settling must NOT clear the new lock
    const freshHomeAction = usePluginPlatformStore.getState().dispatchAction({ actionId: 'create', payload: { title: 'New' } })
    expect(usePluginPlatformStore.getState().inFlightActionId).toBe('create')

    firstAction.resolve({ kind: 'toast', toast: { message: 'Stale save' } })
    const staleOutcome = await staleEditAction
    expect(staleOutcome.ok).toBe(false)
    expect(usePluginPlatformStore.getState().inFlightActionId).toBe('create')

    secondAction.resolve({ kind: 'noop' })
    const freshOutcome = await freshHomeAction
    expect(freshOutcome.ok).toBe(true)
    expect(usePluginPlatformStore.getState().inFlightActionId).toBeUndefined()
  })

  it('aborts in-flight requests and discards stale writes when switching Hosts or detaching', async () => {
    let capturedSignal: AbortSignal | undefined
    const pendingDescribe = createDeferred<PluginUiDescribeResult>()
    const clientA = createMockClient({
      describeUi: vi.fn((_req: unknown, options?: { signal?: AbortSignal }) => {
        capturedSignal = options?.signal
        return pendingDescribe.promise
      }),
    })
    const clientB = createMockClient()

    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-a',
      generation: 1,
      client: clientA,
      catalog: createCatalog([createManifest({ pluginId: 'dsh-grind' })]),
    })

    const openPromise = usePluginPlatformStore.getState().openPlugin('dsh-grind')
    expect(capturedSignal?.aborted).toBe(false)

    // Switch to Host B while Host A's describeUi is still in flight
    usePluginPlatformStore.getState().attachConnection({
      hostId: 'host-b',
      generation: 2,
      client: clientB,
      catalog: createCatalog([createManifest({ pluginId: 'other-plugin', displayName: 'Other' })]),
    })
    expect(capturedSignal?.aborted).toBe(true)

    // Late resolution from Host A must not pollute Host B's store state
    pendingDescribe.resolve({ pluginId: 'dsh-grind', document: createDocument({ screenId: 'home', title: 'Stale Host A' }) })
    expect(await openPromise).toBe(false)
    expect(usePluginPlatformStore.getState().hostId).toBe('host-b')
    expect(usePluginPlatformStore.getState().activePluginId).toBeUndefined()
    expect(usePluginPlatformStore.getState().document).toBeUndefined()
  })

  it('applies screen-scoped patches without mutating original document and ignores mismatched screenId', () => {
    const doc = createDocument()
    const ignored = applyDeclarativeUiPatch(doc, {
      kind: 'patch',
      screenId: 'other-screen',
      title: 'Should Not Apply',
    })
    expect(ignored).toBe(doc)

    const patched = applyDeclarativeUiPatch(doc, {
      kind: 'patch',
      screenId: 'home',
      title: 'Patched Title',
      subtitle: 'Updated subtitle',
    })
    expect(doc.title).toBe('DSH Grind Home')
    expect(patched.title).toBe('Patched Title')
    expect(patched.subtitle).toBe('Updated subtitle')
    expect(patched.sections).toEqual(doc.sections)
  })

  it('initializes and validates declarative form fields before dispatch', () => {
    const formNode: DeclarativeUiFormNode = {
      id: 'form-submit',
      formId: 'submit-code-form',
      type: 'form',
      submitActionId: 'submit-code',
      submitLabel: 'Submit',
      fields: [
        { name: 'answer', label: 'Answer', type: 'text', required: true, minLength: 3 },
        { name: 'minutes', label: 'Minutes', type: 'number', min: 1, max: 60, defaultValue: 15 },
        { name: 'hintUsed', label: 'Used hint', type: 'toggle', defaultValue: false },
        {
          name: 'difficulty',
          label: 'Difficulty',
          type: 'select',
          required: true,
          options: [
            { value: 'easy', label: 'Easy' },
            { value: 'hard', label: 'Hard' },
          ],
          defaultValue: 'easy',
        },
      ],
    }

    const initial = createDeclarativeFormInitialValues(formNode)
    expect(initial).toEqual({
      answer: '',
      minutes: 15,
      hintUsed: false,
      difficulty: 'easy',
    })

    const invalid = validateDeclarativeFormValues(formNode, initial)
    expect(invalid.valid).toBe(false)
    expect(invalid.errors.answer).toBeDefined()

    const valid = validateDeclarativeFormValues(formNode, {
      answer: 'two-pointer',
      minutes: 25,
      hintUsed: true,
      difficulty: 'hard',
    })
    expect(valid.valid).toBe(true)
    expect(valid.sanitizedValues).toEqual({
      answer: 'two-pointer',
      minutes: 25,
      hintUsed: true,
      difficulty: 'hard',
    })
  })
})
