import {
  DECLARATIVE_UI_SCHEMA_VERSION,
  PLUGIN_DECLARATIVE_UI_CAPABILITY,
  PLUGIN_PLATFORM_CAPABILITY,
  type DeclarativeUiDocument,
  type DeclarativeUiFormNode,
  type PluginCatalogListResult,
  type PluginManifest,
} from '@ds-harness-remote/protocol'
import { describe, expect, it, vi } from 'vitest'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'
import {
  PluginPlatformClient,
  PluginPlatformError,
  buildDeclarativeFormSubmitPayload,
  createDeclarativeFormInitialValues,
  createPluginPlatformClient,
  groupPluginsByStatus,
  mapToPluginPlatformError,
  normalizeDeclarativeUiDocument,
  probeRemoteHostFeatures,
  resolvePluginCatalogFromHostFeatures,
  sortPluginManifests,
  validateDeclarativeFormValues,
  type PluginPlatformRpcTransport,
  type RemoteClientCore,
} from '../src/index.js'

function makeManifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
  return {
    pluginId: 'notes-helper',
    displayName: 'Notes Helper',
    version: '1.0.0',
    icon: 'notebook',
    status: 'ready',
    uiMode: 'declarative-native',
    capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
    permissionsSummary: { readOnly: true, declaredActions: ['refresh'], grantedEndpoints: ['ui notes-helper/describe'] },
    entryScreen: 'home',
    ...overrides,
  }
}

function makeDocument(overrides: Partial<DeclarativeUiDocument> = {}): DeclarativeUiDocument {
  return {
    version: DECLARATIVE_UI_SCHEMA_VERSION,
    screenId: 'home',
    title: 'Notes',
    nodes: [{ type: 'text', content: 'Hello' }],
    ...overrides,
  }
}

function createMockTransport(
  callImpl?: (method: string, params?: unknown, options?: { signal?: AbortSignal; timeoutMs?: number }) => Promise<unknown>,
) {
  let closeListeners: Array<(error?: Error) => void> = []
  let externalGeneration = 1
  const call = vi.fn(async (
    method: string,
    params?: unknown,
    options?: { signal?: AbortSignal; timeoutMs?: number },
  ) => {
    if (callImpl !== undefined) return callImpl(method, params, options)
    return {}
  })

  const transport: PluginPlatformRpcTransport = {
    call,
    getGeneration: () => externalGeneration,
    onClose: listener => {
      closeListeners.push(listener)
      return () => {
        closeListeners = closeListeners.filter(item => item !== listener)
      }
    },
  }

  return {
    transport,
    call,
    bumpExternalGeneration: () => { externalGeneration += 1 },
    triggerClose: (error?: Error) => {
      for (const listener of [...closeListeners]) listener(error)
    },
  }
}

describe('PluginPlatformClient RPC operations & guards', () => {
  it('calls listCatalog, describeUi, and dispatchUiAction with strict validation', async () => {
    const catalogResult: PluginCatalogListResult = {
      version: 1,
      revision: 2,
      updatedAt: 1_786_000_000_000,
      plugins: [makeManifest()],
    }

    const mock = createMockTransport(async method => {
      if (method === 'plugin.catalog.list') return catalogResult
      if (method === 'plugin.ui.describe') {
        return {
          pluginId: 'notes-helper',
          document: {
            version: 1,
            screenId: 'home',
            title: 'Notes',
            nodes: [{ type: 'future-widget', id: 'w-1', fallbackText: 'Unsupported widget' }],
          },
        }
      }
      if (method === 'plugin.ui.action') {
        return { kind: 'toast', toast: { message: 'Saved', tone: 'success' } }
      }
      throw new Error(`Unexpected method ${method}`)
    })

    const client = createPluginPlatformClient(mock.transport)
    const catalog = await client.listCatalog()
    expect(catalog.plugins).toHaveLength(1)

    const ui = await client.describeUi({ pluginId: 'notes-helper', screenId: 'home' })
    expect(ui.document.nodes).toEqual([
      { type: 'unknown', id: 'w-1', originalType: 'future-widget', fallbackText: 'Unsupported widget' },
    ])

    const action = await client.dispatchUiAction({
      pluginId: 'notes-helper',
      screenId: 'home',
      actionId: 'note.save',
      payload: { title: 'Test' },
      idempotencyKey: 'k-1',
    })
    expect(action).toEqual({ kind: 'toast', toast: { message: 'Saved', tone: 'success' } })
    expect(mock.call).toHaveBeenCalledTimes(3)
  })

  it('prevents concurrent duplicate submissions and never silently replays mutations', async () => {
    let releaseFirst!: (value: unknown) => void
    const mock = createMockTransport((method) => new Promise(resolve => {
      if (method === 'plugin.ui.action') {
        releaseFirst = resolve
      }
    }))
    const client = new PluginPlatformClient(mock.transport)

    const firstAction = client.dispatchUiAction({
      pluginId: 'notes-helper',
      screenId: 'home',
      actionId: 'note.create',
      payload: { title: 'A' },
    })

    await expect(client.dispatchUiAction({
      pluginId: 'notes-helper',
      screenId: 'home',
      actionId: 'note.create',
      payload: { title: 'A' },
    })).rejects.toMatchObject({
      name: 'PluginPlatformError',
      code: 'MUTATION_IN_FLIGHT',
      retryable: false,
    })
    expect(mock.call).toHaveBeenCalledTimes(1)

    releaseFirst({ kind: 'noop' })
    await expect(firstAction).resolves.toEqual({ kind: 'noop' })
    expect(mock.call).toHaveBeenCalledTimes(1)
  })

  it('respects AbortSignal and rejects stale connection generations without replaying', async () => {
    const preAborted = new AbortController()
    preAborted.abort('cancelled-before-start')

    let resolveCall!: (value: unknown) => void
    const mock = createMockTransport(() => new Promise(resolve => {
      resolveCall = resolve
    }))
    const client = new PluginPlatformClient(mock.transport)

    await expect(client.listCatalog({}, { signal: preAborted.signal })).rejects.toMatchObject({
      code: 'ABORTED',
      retryable: true,
    })
    expect(mock.call).not.toHaveBeenCalled()

    // Stale generation during in-flight mutation must fail closed with retryable: false
    const inFlightMutation = client.dispatchUiAction({
      pluginId: 'notes-helper',
      screenId: 'home',
      actionId: 'note.delete',
    })
    mock.triggerClose(new Error('transport closed'))
    resolveCall({ kind: 'noop' })
    await expect(inFlightMutation).rejects.toMatchObject({
      code: 'CONNECTION_STALE',
      retryable: false,
    })

    // External generation bump also invalidates in-flight read (retryable: true)
    const inFlightRead = client.describeUi({ pluginId: 'notes-helper' })
    mock.bumpExternalGeneration()
    resolveCall({ pluginId: 'notes-helper', document: makeDocument() })
    await expect(inFlightRead).rejects.toMatchObject({
      code: 'CONNECTION_STALE',
      retryable: true,
    })
  })

  it('maps remote and transport errors to standardized PluginPlatformError codes', async () => {
    await runScenarios([
      {
        name: 'maps authorization errors to UNAUTHORIZED',
        run: () => {
          for (const code of ['AUTH_REQUIRED', 'PERMISSION_DENIED', 'PLUGIN_UNAUTHORIZED', 'PLUGIN_DISABLED']) {
            const err = mapToPluginPlatformError(Object.assign(new Error('denied'), { code }))
            expect(err).toBeInstanceOf(PluginPlatformError)
            expect(err.code).toBe('UNAUTHORIZED')
            expect(err.retryable).toBe(false)
          }
        },
      },
      {
        name: 'maps offline errors to PLUGIN_OFFLINE with mutation-aware retryability',
        run: () => {
          const readErr = mapToPluginPlatformError(Object.assign(new Error('offline'), { code: 'PLUGIN_OFFLINE' }), { mutating: false })
          const writeErr = mapToPluginPlatformError(Object.assign(new Error('offline'), { code: 'PLUGIN_OFFLINE' }), { mutating: true })
          expect(readErr.code).toBe('PLUGIN_OFFLINE')
          expect(readErr.retryable).toBe(true)
          expect(writeErr.code).toBe('PLUGIN_OFFLINE')
          expect(writeErr.retryable).toBe(false)
        },
      },
      {
        name: 'maps unsupported host errors to HOST_UNSUPPORTED',
        run: () => {
          const err = mapToPluginPlatformError(Object.assign(new Error('missing'), { code: 'METHOD_NOT_FOUND' }))
          expect(err.code).toBe('HOST_UNSUPPORTED')
          expect(err.retryable).toBe(false)
        },
      },
      {
        name: 'rejects invalid client requests before touching transport',
        run: async () => {
          const mock = createMockTransport()
          const client = new PluginPlatformClient(mock.transport)
          await expect(client.describeUi({
            pluginId: '../etc/passwd',
          })).rejects.toMatchObject({ code: 'VALIDATION_FAILED', retryable: false })
          await expect(client.dispatchUiAction({
            pluginId: 'notes-helper',
            screenId: 'home',
            actionId: 'invalid action!',
          })).rejects.toMatchObject({ code: 'VALIDATION_FAILED', retryable: false })
          expect(mock.call).not.toHaveBeenCalled()
        },
      },
    ])
  })
})

describe('plugin platform utilities & legacy Host compatibility', () => {
  it('resolves plugin catalog from probeRemoteHostFeatures for both legacy and modern Hosts', async () => {
    const legacyClient = {
      rpc: vi.fn(async () => ({ capabilities: ['harness.remote.v3', 'plugin.route.v1'] })),
      negotiateSecureMessageLimit: vi.fn(async () => undefined),
    } as unknown as RemoteClientCore

    const legacyFeatures = await probeRemoteHostFeatures(legacyClient)
    expect(legacyFeatures.pluginPlatform).toBeUndefined()
    expect(legacyFeatures.pluginCatalog).toBeUndefined()
    expect(resolvePluginCatalogFromHostFeatures(legacyFeatures)).toEqual({
      supported: false,
      legacyHost: true,
      plugins: [],
    })

    const modernClient = {
      rpc: vi.fn(async () => ({
        capabilities: ['harness.remote.v3', PLUGIN_PLATFORM_CAPABILITY],
        pluginCatalog: {
          version: 1,
          revision: 9,
          updatedAt: 1_786_000_000_000,
          plugins: [
            makeManifest({ pluginId: 'zeta', displayName: 'Zeta', status: 'error' }),
            makeManifest({ pluginId: 'alpha', displayName: 'Alpha', status: 'ready' }),
          ],
        },
      })),
      negotiateSecureMessageLimit: vi.fn(async () => undefined),
    } as unknown as RemoteClientCore

    const modernFeatures = await probeRemoteHostFeatures(modernClient)
    expect(modernFeatures.pluginPlatform).toBe(true)
    const resolved = resolvePluginCatalogFromHostFeatures(modernFeatures)
    expect(resolved.supported).toBe(true)
    expect(resolved.legacyHost).toBe(false)
    expect(resolved.revision).toBe(9)
    expect(resolved.plugins.map(item => item.pluginId)).toEqual(['alpha', 'zeta'])
  })

  it('sorts and groups plugin manifests deterministically by status and name', () => {
    const plugins: PluginManifest[] = [
      makeManifest({ pluginId: 'err-1', displayName: 'Broken', status: 'error' }),
      makeManifest({ pluginId: 'unavail-1', displayName: 'Offline', status: 'unavailable' }),
      makeManifest({ pluginId: 'ready-b', displayName: 'Beta', status: 'ready' }),
      makeManifest({ pluginId: 'ready-a', displayName: 'Alpha', status: 'ready' }),
      makeManifest({ pluginId: 'disabled-1', displayName: 'Disabled', status: 'disabled-on-host' }),
      makeManifest({ pluginId: 'upgrade-1', displayName: 'Upgrade', status: 'host-upgrade-required' }),
    ]
    expect(sortPluginManifests(plugins).map(item => item.pluginId)).toEqual([
      'ready-a',
      'ready-b',
      'disabled-1',
      'upgrade-1',
      'unavail-1',
      'err-1',
    ])

    const grouped = groupPluginsByStatus(plugins)
    expect(grouped.ready.map(item => item.pluginId)).toEqual(['ready-a', 'ready-b'])
    expect(grouped.disabledOnHost).toHaveLength(1)
    expect(grouped.hostUpgradeRequired).toHaveLength(1)
    expect(grouped.unavailable).toHaveLength(1)
    expect(grouped.error).toHaveLength(1)
  })

  it('builds initial values and validates declarative form fields', () => {
    const form: DeclarativeUiFormNode = {
      type: 'form',
      formId: 'settings',
      submitActionId: 'settings.save',
      fields: [
        { name: 'title', type: 'text', label: 'Title', required: true, minLength: 3, maxLength: 20 },
        { name: 'count', type: 'number', label: 'Count', required: true, min: 1, max: 10, defaultValue: 5 },
        {
          name: 'mode',
          type: 'select',
          label: 'Mode',
          required: true,
          defaultValue: 'fast',
          options: [
            { value: 'fast', label: 'Fast' },
            { value: 'disabled-opt', label: 'Disabled', disabled: true },
          ],
        },
        {
          name: 'priority',
          type: 'select',
          label: 'Priority',
          required: true,
          options: [
            { value: 'blocked', label: 'Blocked', disabled: true },
            { value: 'normal', label: 'Normal' },
            { value: 'high', label: 'High' },
          ],
        },
        { name: 'agree', type: 'toggle', label: 'Agree', required: true, defaultValue: false },
      ],
    }

    const initial = createDeclarativeFormInitialValues(form)
    expect(initial).toEqual({
      title: '',
      count: 5,
      mode: 'fast',
      priority: 'normal',
      agree: false,
    })

    const invalid = validateDeclarativeFormValues(form, {
      title: 'ab',
      count: 99,
      mode: 'disabled-opt',
      priority: 'normal',
      agree: false,
    })
    expect(invalid.valid).toBe(false)
    expect(Object.keys(invalid.errors).sort()).toEqual(['agree', 'count', 'mode', 'title'])

    const valid = validateDeclarativeFormValues(form, {
      title: 'Valid Title',
      count: '7',
      mode: 'fast',
      priority: initial.priority,
      agree: true,
    })
    expect(valid.valid).toBe(true)
    expect(valid.errors).toEqual({})
    expect(valid.sanitizedValues).toEqual({
      title: 'Valid Title',
      count: 7,
      mode: 'fast',
      priority: 'normal',
      agree: true,
    })

    // Unified flat submit payload builder: skips disabled fields, omits empty optional numbers, merges form.payload last
    const boundForm: DeclarativeUiFormNode = {
      type: 'form',
      formId: 'edit-note',
      submitActionId: 'save',
      payload: { id: 'note-1' },
      fields: [
        { name: 'id', type: 'text', label: 'Spoofed ID' },
        { name: 'title', type: 'text', label: 'Title', required: true },
        { name: 'estimate', type: 'number', label: 'Estimate' },
        { name: 'locked', type: 'text', label: 'Locked', required: true, disabled: true, defaultValue: 'readonly' },
        { name: 'done', type: 'toggle', label: 'Done', defaultValue: false },
      ],
    }
    const submission = buildDeclarativeFormSubmitPayload(boundForm, {
      id: 'attacker-id',
      title: 'Real Title',
      estimate: '',
      locked: '',
      done: true,
    })
    expect(submission.valid).toBe(true)
    expect(submission.errors).toEqual({})
    expect(submission.payload).toEqual({
      id: 'note-1',
      title: 'Real Title',
      done: true,
    })
    expect(submission.payload).not.toHaveProperty('formId')
    expect(submission.payload).not.toHaveProperty('values')
    expect(submission.payload).not.toHaveProperty('locked')
    expect(submission.payload).not.toHaveProperty('estimate')
  })

  it('normalizes declarative UI documents with unknown fallback nodes', () => {
    const normalized = normalizeDeclarativeUiDocument({
      version: 1,
      screenId: 'home',
      title: 'Test',
      nodes: [
        { type: 'text', content: 'Safe' },
        { type: 'video-player', id: 'vid-1', fallbackText: 'Video not supported' },
      ],
    })
    expect(normalized.nodes).toEqual([
      { type: 'text', content: 'Safe' },
      { type: 'unknown', id: 'vid-1', originalType: 'video-player', fallbackText: 'Video not supported' },
    ])
  })
})
