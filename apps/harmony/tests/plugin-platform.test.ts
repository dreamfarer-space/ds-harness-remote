import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { describe, expect, it, vi } from 'vitest'

async function loadHarmonyModule(relativePath: string) {
  const result = await build({
    entryPoints: [fileURLToPath(new URL(relativePath, import.meta.url))],
    bundle: true,
    format: 'esm',
    write: false,
    platform: 'neutral',
    loader: { '.ets': 'ts' },
    resolveExtensions: ['.ets', '.ts'],
    plugins: [{
      name: 'kit-stubs',
      setup(builder) {
        builder.onResolve({ filter: /^@kit\./ }, args => ({ path: args.path, namespace: 'kit' }))
        builder.onLoad({ filter: /.*/, namespace: 'kit' }, () => ({
          contents: [
            'export const util = { Base64Helper: class {}, TextDecoder: { create: () => ({ decodeToString: () => "" }) } };',
            'export const cryptoFramework = { createRandom: () => ({ generateRandomSync: (n) => ({ data: new Uint8Array(n) }) }) };',
            'export const hilog = { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} };',
          ].join('\n'),
        }))
      },
    }],
  })
  const url = 'data:text/javascript;base64,' + Buffer.from(result.outputFiles[0]!.contents).toString('base64')
  return import(/* @vite-ignore */ url)
}

describe('HarmonyOS plugin.platform.v1 alignment', () => {
  it('parses plugin.platform.v1 + pluginCatalog in RemoteGateway and degrades silently on legacy Hosts', async () => {
    const gatewayMod = await loadHarmonyModule('../entry/src/main/ets/net/RemoteGateway.ets')
    const { RemoteGateway } = gatewayMod

    // 1. Modern Host advertising plugin.platform.v1 + pluginCatalog
    const modernCore = {
      rpc: vi.fn().mockResolvedValue({
        capabilities: ['harness.remote.v3', 'plugin.platform.v1'],
        pluginCatalog: {
          revision: 3,
          updatedAt: 1700000000000,
          plugins: [
            {
              pluginId: 'acme-notes',
              packageName: 'dsh-notes-plugin',
              displayName: 'Acme Notes',
              description: 'Local notes and todos',
              version: '1.2.0',
              icon: 'file',
              status: 'ready',
              uiMode: 'declarative-native',
              capabilities: ['declarative-ui.v1'],
              entryScreen: 'home',
              declaredActions: ['create', 'toggle'],
              permissionsSummary: {
                readOnly: false,
                grantedEndpoints: ['ui acme-notes/describe', 'ui acme-notes/action/create'],
                pendingEndpoints: [],
                capabilities: ['declarative-ui.v1'],
                notes: 'Local notes storage',
              },
            },
          ],
        },
      }),
    }
    const modernGateway = new RemoteGateway(modernCore)
    const modernFeatures = await modernGateway.probeHostFeatures()
    expect(modernFeatures.pluginPlatform).toBe(true)
    expect(modernFeatures.pluginCatalog?.revision).toBe(3)
    expect(modernFeatures.pluginCatalog?.plugins).toHaveLength(1)
    expect(modernFeatures.pluginCatalog?.plugins[0].pluginId).toBe('acme-notes')
    expect(modernFeatures.pluginCatalog?.plugins[0].name).toBe('Acme Notes')
    expect(modernFeatures.pluginCatalog?.plugins[0].packageName).toBe('dsh-notes-plugin')
    expect(modernFeatures.pluginCatalog?.plugins[0].entryScreenId).toBe('home')
    expect(modernFeatures.pluginCatalog?.plugins[0].permissionsSummary.grantedEndpoints).toEqual([
      'ui acme-notes/describe',
      'ui acme-notes/action/create',
    ])

    // 2. Legacy Host without plugin.platform.v1 or pluginCatalog
    const legacyCore = {
      rpc: vi.fn().mockResolvedValue({
        capabilities: ['harness.remote.v3'],
      }),
    }
    const legacyGateway = new RemoteGateway(legacyCore)
    const legacyFeatures = await legacyGateway.probeHostFeatures()
    expect(legacyFeatures.pluginPlatform).toBe(false)
    expect(legacyFeatures.pluginCatalog).toBeUndefined()
  })

  it('blocks unauthorized/non-ready plugins from UI RPCs and isolates state across Host switches', async () => {
    const platformMod = await loadHarmonyModule('../entry/src/main/ets/net/PluginPlatform.ets')
    const stateMod = await loadHarmonyModule('../entry/src/main/ets/services/PluginPlatformState.ets')
    const { PluginPlatformClient, parsePluginCatalogSummary } = platformMod
    const { PluginPlatformState } = stateMod

    const state = new PluginPlatformState()
    let currentGen = 1
    let resolveDelayedDoc: ((val: unknown) => void) | undefined
    const invokerA = vi.fn().mockImplementation((method: string) => {
      if (method === 'plugin.ui.describe') {
        return new Promise(resolve => { resolveDelayedDoc = resolve })
      }
      return Promise.resolve({
        revision: 1,
        updatedAt: 1000,
        plugins: [],
      })
    })
    const clientA = new PluginPlatformClient(invokerA, 1, () => currentGen)
    const catalogA = parsePluginCatalogSummary({
      revision: 1,
      updatedAt: 1000,
      plugins: [
        {
          pluginId: 'locked-plugin',
          name: 'Locked Plugin',
          version: '1.0.0',
          status: 'disabled-on-host',
          statusReason: 'Enable locally on Host A',
          uiMode: 'declarative-native',
          permissionsSummary: { readOnly: true, grantedEndpoints: [], pendingEndpoints: ['ui locked-plugin/describe'] },
        },
        {
          pluginId: 'ready-plugin',
          name: 'Ready Plugin',
          version: '1.0.0',
          status: 'ready',
          uiMode: 'declarative-native',
          permissionsSummary: { readOnly: false, grantedEndpoints: ['ui ready-plugin/describe'] },
        },
      ],
    })

    state.attachConnection(1, 'host-a', ['plugin.platform.v1'], catalogA, clientA)
    expect(state.supported).toBe(true)
    expect(state.sortedPlugins().map((p: { pluginId: string }) => p.pluginId)).toEqual(['ready-plugin', 'locked-plugin'])

    // Unauthorized/disabled plugin must NOT invoke plugin.ui.describe
    const locked = state.sortedPlugins().find((p: { pluginId: string }) => p.pluginId === 'locked-plugin')
    const openedLocked = await state.openPlugin(locked)
    expect(openedLocked).toBe(false)
    expect(invokerA).not.toHaveBeenCalled()
    expect(state.activePlugin).toBeUndefined()

    // Start loading ready plugin on Host A, then switch to Host B before Host A resolves
    const ready = state.sortedPlugins().find((p: { pluginId: string }) => p.pluginId === 'ready-plugin')
    const openPromise = state.openPlugin(ready)
    expect(invokerA).toHaveBeenCalledTimes(1)

    // Switch to Host B (legacy Host without plugin.platform.v1)
    currentGen = 2
    state.attachConnection(2, 'host-b', ['harness.remote.v3'], undefined, undefined)
    expect(state.supported).toBe(false)
    expect(state.hostDeviceId).toBe('host-b')
    expect(state.activePlugin).toBeUndefined()
    expect(state.activeDocument).toBeUndefined()

    // Delayed response from Host A arrives after switch — must be ignored cleanly
    resolveDelayedDoc?.({
      schemaVersion: 1,
      pluginId: 'ready-plugin',
      screenId: 'home',
      title: 'Stale Host A Screen',
      nodes: [],
    })
    await openPromise
    expect(state.activeDocument).toBeUndefined()
    expect(state.hostDeviceId).toBe('host-b')
  })

  it('loads declarative screens, downgrades unknown nodes, enforces single-flight actions, and handles all 6 action results', async () => {
    const platformMod = await loadHarmonyModule('../entry/src/main/ets/net/PluginPlatform.ets')
    const stateMod = await loadHarmonyModule('../entry/src/main/ets/services/PluginPlatformState.ets')
    const { PluginPlatformClient, parsePluginCatalogSummary, validateDeclarativeFormValues } = platformMod
    const { PluginPlatformState } = stateMod

    const state = new PluginPlatformState()
    let currentGen = 1
    let releaseAction: ((val: unknown) => void) | undefined

    const invoker = vi.fn().mockImplementation((method: string, params: Record<string, unknown>) => {
      if (method === 'plugin.ui.describe') {
        const screenId = params['screenId']
        return Promise.resolve({
          schemaVersion: 1,
          pluginId: 'demo-app',
          screenId,
          title: screenId === 'detail' ? 'Detail Screen' : 'Home Screen',
          headerActions: [
            { id: 'ha-1', type: 'action-button', label: 'New', actionId: 'do-toast', variant: 'primary' },
          ],
          nodes: [
            { id: 'n1', type: 'text', text: 'Hello' },
            { id: 'n2', type: 'future-3d-widget', fallbackText: 'Safe fallback' },
            {
              id: 'f1',
              type: 'form',
              actionId: 'save-form',
              fields: [
                { name: 'title', label: 'Title', type: 'text', required: true },
                { name: 'count', label: 'Count', type: 'number', min: 1, max: 10 },
              ],
            },
          ],
        })
      }
      if (method === 'plugin.ui.action') {
        const actionId = params['actionId']
        if (actionId === 'slow-write') {
          return new Promise(resolve => { releaseAction = resolve })
        }
        if (actionId === 'do-patch') {
          return Promise.resolve({
            kind: 'patch',
            headerActions: [
              { id: 'ha-2', type: 'action-button', label: 'Done', actionId: 'do-toast', variant: 'secondary' },
            ],
            nodes: [{ id: 'n1', type: 'text', text: 'Patched Hello' }],
          })
        }
        if (actionId === 'do-nav') {
          return Promise.resolve({ kind: 'navigate', screenId: 'detail', params: { item: '42' } })
        }
        if (actionId === 'do-toast') {
          return Promise.resolve({ kind: 'toast', message: 'Saved successfully', tone: 'success' })
        }
        if (actionId === 'do-session') {
          return Promise.resolve({ kind: 'open-harness-session', sessionId: 'sess-123' })
        }
        return Promise.resolve({ kind: 'noop' })
      }
      return Promise.resolve({})
    })

    const client = new PluginPlatformClient(invoker, 1, () => currentGen)
    const catalog = parsePluginCatalogSummary({
      revision: 2,
      updatedAt: 2000,
      plugins: [
        {
          pluginId: 'demo-app',
          name: 'Demo App',
          version: '1.0.0',
          status: 'ready',
          uiMode: 'declarative-native',
          permissionsSummary: { readOnly: false, grantedEndpoints: ['ui demo-app/describe'] },
        },
      ],
    })
    state.attachConnection(1, 'host-1', ['plugin.platform.v1'], catalog, client)

    const loaded = await state.openPlugin(catalog.plugins[0])
    expect(loaded).toBe(true)
    expect(state.activeDocument?.title).toBe('Home Screen')
    expect(state.activeDocument?.headerActions).toHaveLength(1)
    expect(state.activeDocument?.headerActions?.[0].label).toBe('New')
    expect(state.activeDocument?.nodes[1].type).toBe('unknown')
    expect(state.activeDocument?.nodes[1].originalType).toBe('future-3d-widget')
    expect(state.activeDocument?.nodes[1].text).toBe('Safe fallback')

    // Form validation check
    const formNode = state.activeDocument!.nodes[2]
    expect(validateDeclarativeFormValues(formNode, { title: '', count: '20' })).toEqual({
      title: 'required',
      count: 'max',
    })
    expect(validateDeclarativeFormValues(formNode, { title: 'Valid', count: '5' })).toEqual({})

    // Single-flight action guard (no silent replay / concurrent duplicate mutation)
    const slowPromise = state.submitAction('slow-write', { step: 1 })
    await expect(state.submitAction('slow-write', { step: 2 })).rejects.toMatchObject({ code: 'MUTATION_IN_FLIGHT' })
    releaseAction?.({
      kind: 'document',
      document: {
        schemaVersion: 1,
        pluginId: 'demo-app',
        screenId: 'home',
        title: 'Updated Home',
        nodes: [{ id: 'n1', type: 'text', text: 'After write' }],
      },
    })
    await slowPromise
    expect(state.activeDocument?.title).toBe('Updated Home')

    // Patch result
    await state.submitAction('do-patch', {})
    expect(state.activeDocument?.nodes[0].text).toBe('Patched Hello')
    expect(state.activeDocument?.headerActions?.[0].label).toBe('Done')

    // Navigate result + back stack
    await state.submitAction('do-nav', {})
    expect(state.activeDocument?.title).toBe('Detail Screen')
    expect(state.canGoBack()).toBe(true)
    await state.goBack()
    expect(state.activeDocument?.title).toBe('Home Screen')

    // Toast result
    await state.submitAction('do-toast', {})
    expect(state.toastMessage).toBe('Saved successfully')
    expect(state.toastTone).toBe('success')

    // Open Harness session result
    await state.submitAction('do-session', {})
    expect(state.consumePendingHarnessSession()).toBe('sess-123')
    expect(state.consumePendingHarnessSession()).toBe('')

    // Noop result
    const noopRes = await state.submitAction('do-noop', {})
    expect(noopRes?.kind).toBe('noop')
  })

  it('rejects prototype pollution, script injection, and host path leakage', async () => {
    const platformMod = await loadHarmonyModule('../entry/src/main/ets/net/PluginPlatform.ets')
    const { parseDeclarativeUiDocument, parsePluginCatalogSummary } = platformMod

    expect(() => parseDeclarativeUiDocument({
      schemaVersion: 1,
      pluginId: 'demo',
      screenId: 'home',
      title: '<script>alert(1)</script>',
      nodes: [],
    })).toThrow(/Unsafe script or HTML/)

    const polluted = JSON.parse('{"schemaVersion":1,"pluginId":"demo","screenId":"home","title":"ok","nodes":[],"__proto__":{"polluted":true}}')
    expect(() => parseDeclarativeUiDocument(polluted)).toThrow(/Forbidden object key/)

    expect(() => parsePluginCatalogSummary({
      revision: 1,
      updatedAt: 1000,
      plugins: [{
        pluginId: 'bad-perm',
        name: 'Bad Perm',
        version: '1.0.0',
        status: 'ready',
        uiMode: 'declarative-native',
        permissionsSummary: {
          readOnly: true,
          grantedEndpoints: [],
          notes: ['/Users/alice/.ssh'],
        },
      }],
    })).toThrow(/Host filesystem path/)
  })

  it('aligns form defaults, disabled fields/options, minLength/maxLength/toggle validation, full patch, navigate.replace, and actionSeq race guards (P2-1)', async () => {
    const platformMod = await loadHarmonyModule('../entry/src/main/ets/net/PluginPlatform.ets')
    const stateMod = await loadHarmonyModule('../entry/src/main/ets/services/PluginPlatformState.ets')
    const {
      PluginPlatformClient,
      buildDeclarativeFormSubmitPayload,
      createDeclarativeFormInitialValues,
      parseDeclarativeUiDocument,
      parsePluginCatalogSummary,
      validateDeclarativeFormValues,
    } = platformMod
    const { PluginPlatformState } = stateMod

    const doc = parseDeclarativeUiDocument({
      version: 1,
      screenId: 'edit',
      title: 'Edit Item',
      nodes: [
        {
          id: 'edit-form',
          type: 'form',
          submitActionId: 'save',
          payload: { id: 'note-1' },
          fields: [
            { name: 'id', label: 'Spoofed', type: 'text' },
            { name: 'title', label: 'Title', type: 'text', required: true, minLength: 3, maxLength: 10 },
            { name: 'estimate', label: 'Estimate', type: 'number', min: 1, max: 5 },
            { name: 'locked', label: 'Locked', type: 'text', required: true, disabled: true, defaultValue: 'ro' },
            {
              name: 'priority',
              label: 'Priority',
              type: 'select',
              required: true,
              defaultValue: 'blocked',
              options: [
                { value: 'blocked', label: 'Blocked', disabled: true },
                { value: 'normal', label: 'Normal' },
                { value: 'high', label: 'High' },
              ],
            },
            { name: 'agree', label: 'Agree', type: 'toggle', required: true, defaultValue: false },
          ],
        },
      ],
      sections: [
        {
          id: 'sec-1',
          type: 'section',
          title: 'Details',
          children: [{ id: 'sec-text', type: 'text', content: 'Initial section' }],
        },
      ],
    })

    expect(doc.sections).toHaveLength(1)
    const formNode = doc.nodes[0]
    const initial = createDeclarativeFormInitialValues(formNode)
    // Disabled default 'blocked' must fall back to first non-disabled option 'normal'
    expect(initial.priority).toBe('normal')
    expect(initial.agree).toBe('false')

    // Validation: minLength, maxLength, disabled option, required toggle, disabled field skipped
    expect(validateDeclarativeFormValues(formNode, {
      id: 'attacker',
      title: 'ab',
      estimate: '',
      locked: '',
      priority: 'blocked',
      agree: 'false',
    })).toEqual({
      title: 'minLength',
      priority: 'invalid_option',
      agree: 'required',
    })

    expect(validateDeclarativeFormValues(formNode, {
      title: '12345678901',
      priority: 'normal',
      agree: 'true',
    })).toEqual({
      title: 'maxLength',
    })

    // Valid submission: disabled field omitted, empty optional number omitted (not 0), form.payload wins over spoofed id
    const submission = buildDeclarativeFormSubmitPayload(formNode, {
      id: 'attacker',
      title: 'Valid',
      estimate: '',
      locked: 'ignored',
      priority: 'high',
      agree: 'true',
    })
    expect(submission.valid).toBe(true)
    expect(submission.payload).toEqual({
      id: 'note-1',
      title: 'Valid',
      priority: 'high',
      agree: true,
    })
    expect(submission.payload).not.toHaveProperty('locked')
    expect(submission.payload).not.toHaveProperty('estimate')

    // Full patch + navigate.replace + goBack during in-flight action race guard
    let releaseSlowSave: ((v: unknown) => void) | undefined
    const invoker = vi.fn().mockImplementation((method: string, params: Record<string, unknown>) => {
      if (method === 'plugin.ui.describe') {
        return Promise.resolve({
          version: 1,
          screenId: params.screenId ?? 'home',
          title: `Screen ${String(params.screenId ?? 'home')}`,
          subtitle: 'Old subtitle',
          nodes: [{ id: 'n1', type: 'text', content: 'Old node' }],
          sections: [{ id: 's1', type: 'section', title: 'Old sec', children: [] }],
          footerActions: [{ actionId: 'f-old', label: 'Old Footer' }],
        })
      }
      if (method === 'plugin.ui.action') {
        if (params.actionId === 'patch-mismatch') {
          return Promise.resolve({ kind: 'patch', screenId: 'other-screen', title: 'Wrong Screen' })
        }
        if (params.actionId === 'patch-full') {
          return Promise.resolve({
            kind: 'patch',
            screenId: 'home',
            title: 'Patched Title',
            subtitle: 'Patched Subtitle',
            nodes: [{ id: 'n2', type: 'text', content: 'Brand New Node' }],
            sections: [{ id: 's2', type: 'section', title: 'Patched Sec', children: [] }],
            footerActions: [{ actionId: 'f-new', label: 'New Footer' }],
            toast: { message: 'Patched ok', tone: 'success' },
          })
        }
        if (params.actionId === 'nav-push') {
          return Promise.resolve({ kind: 'navigate', screenId: 'step-1' })
        }
        if (params.actionId === 'nav-replace') {
          return Promise.resolve({ kind: 'navigate', screenId: 'step-2', replace: true })
        }
        if (params.actionId === 'slow-save') {
          return new Promise(resolve => { releaseSlowSave = resolve })
        }
      }
      return Promise.resolve({ kind: 'noop' })
    })

    const state = new PluginPlatformState()
    const client = new PluginPlatformClient(invoker, 1, () => 1)
    const catalog = parsePluginCatalogSummary({
      revision: 1,
      updatedAt: 1000,
      plugins: [{
        pluginId: 'demo-app',
        displayName: 'Demo',
        version: '1.0.0',
        status: 'ready',
        uiMode: 'declarative-native',
        permissionsSummary: { readOnly: false },
      }],
    })
    state.attachConnection(1, 'host-1', ['plugin.platform.v1'], catalog, client)
    await state.openPlugin(catalog.plugins[0])

    // Mismatched screenId patch must be ignored
    await state.submitAction('patch-mismatch', {})
    expect(state.activeDocument?.title).toBe('Screen home')

    // Full patch updates title, subtitle, nodes, sections, footerActions, and toast
    await state.submitAction('patch-full', {})
    expect(state.activeDocument?.title).toBe('Patched Title')
    expect(state.activeDocument?.subtitle).toBe('Patched Subtitle')
    expect(state.activeDocument?.nodes).toHaveLength(1)
    expect(state.activeDocument?.nodes[0].id).toBe('n2')
    expect(state.activeDocument?.sections[0].title).toBe('Patched Sec')
    expect(state.activeDocument?.footerActions[0].label).toBe('New Footer')
    expect(state.toastMessage).toBe('Patched ok')

    // navigate push + navigate replace
    await state.submitAction('nav-push', {})
    expect(state.screenStack.map((f: { screenId: string }) => f.screenId)).toEqual(['home', 'step-1'])
    await state.submitAction('nav-replace', {})
    expect(state.screenStack.map((f: { screenId: string }) => f.screenId)).toEqual(['home', 'step-2'])

    // goBack during in-flight action clears lock and discards late response
    const slowPromise = state.submitAction('slow-save', {})
    expect(state.inFlightActionId).toBe('slow-save')
    await state.goBack()
    expect(state.inFlightActionId).toBe('')
    expect(state.activeDocument?.screenId).toBe('home')

    releaseSlowSave?.({
      kind: 'document',
      document: { version: 1, screenId: 'step-2', title: 'STALE DOC', nodes: [] },
    })
    await slowPromise
    expect(state.activeDocument?.screenId).toBe('home')
  })

  it('executes full HarmonyOS client path against examples/dsh-notes-plugin/index.js', async () => {
    const platformMod = await loadHarmonyModule('../entry/src/main/ets/net/PluginPlatform.ets')
    const stateMod = await loadHarmonyModule('../entry/src/main/ets/services/PluginPlatformState.ets')
    const {
      PluginPlatformClient,
      buildDeclarativeFormSubmitPayload,
      createDeclarativeFormInitialValues,
      parsePluginCatalogSummary,
    } = platformMod
    const { PluginPlatformState } = stateMod

    const notesMod = await import('../../../examples/dsh-notes-plugin/index.js')
    const pluginDef = notesMod.default
    let contribution: {
      manifest: Record<string, unknown>
      describeUi: (screenId: string, params?: Record<string, unknown>) => Promise<unknown>
      handleAction: (req: Record<string, unknown>) => Promise<unknown>
    } | undefined
    const fakeCtx = {
      provide(_name: string, svc: Record<symbol, unknown>) {
        contribution = svc[Symbol.for('dsh.remote.plugin.v1')] as typeof contribution
      },
    }
    pluginDef.apply(fakeCtx)
    expect(contribution).toBeDefined()

    const invoker = vi.fn().mockImplementation(async (method: string, params: Record<string, unknown>) => {
      if (method === 'plugin.ui.describe') {
        return {
          pluginId: 'dsh-notes',
          document: await contribution!.describeUi(
            String(params.screenId ?? 'home'),
            params.params as Record<string, unknown> | undefined,
          ),
        }
      }
      if (method === 'plugin.ui.action') {
        return {
          result: await contribution!.handleAction({
            screenId: String(params.screenId ?? 'home'),
            actionId: String(params.actionId ?? ''),
            payload: (params.payload ?? {}) as Record<string, unknown>,
          }),
        }
      }
      return {}
    })

    const state = new PluginPlatformState()
    const client = new PluginPlatformClient(invoker, 1, () => 1)
    const catalog = parsePluginCatalogSummary({
      revision: 1,
      updatedAt: 1000,
      plugins: [{ ...contribution!.manifest, status: 'ready' }],
    })
    state.attachConnection(1, 'host-notes', ['plugin.platform.v1'], catalog, client)

    expect(await state.openPlugin(catalog.plugins[0])).toBe(true)
    expect(state.activeDocument?.screenId).toBe('home')

    // Navigate to edit note-1
    await state.submitAction('edit', { id: 'note-1' })
    expect(state.activeDocument?.screenId).toBe('edit')

    // Find edit form inside parsed HarmonyOS document, edit title, submit via buildDeclarativeFormSubmitPayload
    const editForm = state.activeDocument!.nodes.find((n: { type: string }) => n.type === 'form')
    expect(editForm).toBeDefined()
    expect(editForm.payload).toEqual({ id: 'note-1' })
    const initial = createDeclarativeFormInitialValues(editForm)
    const submission = buildDeclarativeFormSubmitPayload(editForm, {
      ...initial,
      title: 'HarmonyOS Saved Note 1',
      done: 'true',
    })
    expect(submission.valid).toBe(true)
    await state.submitAction(editForm.actionId, submission.payload)
    expect(state.activeDocument?.screenId).toBe('home')
    expect(state.toastMessage).toBe('Changes saved')
  })
})
