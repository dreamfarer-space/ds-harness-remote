import { Context } from '@deepseek-ai/cordis'
import {
  DECLARATIVE_UI_SCHEMA_VERSION,
  PLUGIN_DECLARATIVE_UI_CAPABILITY,
  PLUGIN_PLATFORM_CAPABILITY,
  createRpcRequest,
  formatPluginUiActionEndpoint,
  formatPluginUiDescribeEndpoint,
  type DeclarativeUiDocument,
} from '@ds-harness-remote/protocol'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveConfig, type Config } from '../src/config.js'
import { probeRemoteHostFeatures } from '../src/client-capabilities.js'
import { PluginControlRuntime, type PluginSettingsBinding } from '../src/control-runtime.js'
import type { HostAuthorizationControl } from '../src/client-runtime-contract.js'
import {
  PluginPlatformBridge,
  PluginPlatformRegistry,
  REMOTE_PLUGIN_CONTRIBUTION_SYMBOL,
  type RemotePluginContribution,
} from '../src/plugin-platform/index.js'
import { RemoteRpcCatalog, RemoteRpcPolicy, type RemoteRpcPlugin } from '../src/remote-rpc-plugins.js'
import { RpcRouter } from '../src/rpc-router.js'

const tempDirs: string[] = []

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
})

async function createTempDir(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-plugin-platform-'))
  tempDirs.push(dir)
  return dir
}

function createSampleDocument(title = 'Notes Home', subtitle = 'All synced'): DeclarativeUiDocument {
  return {
    version: DECLARATIVE_UI_SCHEMA_VERSION,
    screenId: 'home',
    title,
    subtitle,
    refreshable: true,
    headerActions: [
      { type: 'action-button', id: 'hdr-add', label: 'New', actionId: 'create', variant: 'primary' },
    ],
    nodes: [
      { type: 'text', id: 'intro', content: 'Welcome to Notes' },
      { type: 'action-button', id: 'btn-refresh', label: 'Refresh', actionId: 'refresh', variant: 'secondary' },
    ],
  }
}

function createDeferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason?: unknown) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

describe('PluginPlatformRegistry & PluginPlatformBridge (unified RemoteRpcCatalog + RemoteRpcPolicy)', () => {
  it('auto-discovers third-party declarative plugins via Symbol.for("dsh.remote.plugin.v1"), enforces fail-closed default, and authorizes via unified RemoteRpcPolicy', async () => {
    const ctx = new Context()
    const loaderOptions = { name: 'acme-notes', disabled: false }
    ctx.provide('loader', { locate: () => 'entry-notes', resolve: () => ({ options: loaderOptions }) })

    const describeSpy = vi.fn((_screenId: string) => createSampleDocument('Acme Notes'))
    const actionSpy = vi.fn((req: { actionId: string }) => ({
      kind: 'toast' as const,
      toast: { message: `Executed ${req.actionId}`, tone: 'success' as const },
    }))

    const contribution: RemotePluginContribution = {
      manifest: {
        pluginId: 'acme-notes',
        displayName: 'Acme Notes',
        description: 'Collaborative notes plugin',
        version: '1.2.0',
        icon: 'file',
        category: 'productivity',
        uiMode: 'declarative-native',
        capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
        entryScreen: 'home',
        permissionsSummary: {
          readOnly: false,
          notes: 'Creates and reads notes locally.',
        },
      },
      actions: ['refresh', 'create'],
      describeUi: describeSpy,
      handleAction: actionSpy,
    }

    const fiber = ctx.plugin((c: Context) => {
      c.provide('acmeNotesRemote', { [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: contribution })
    })

    try {
      await fiber.await()
      const rpcCatalog = new RemoteRpcCatalog(ctx)
      let policy = new RemoteRpcPolicy([], [], rpcCatalog)
      const registry = new PluginPlatformRegistry(ctx, rpcCatalog, () => policy)
      const bridge = new PluginPlatformBridge(registry, { peerDeviceId: 'peer-1' })
      const router = new RpcRouter({ pluginPlatform: bridge })

      // 1. Unified RemoteRpcCatalog exposes exact UI endpoints for Host Settings
      expect(rpcCatalog.list()).toEqual([
        {
          packageName: 'acme-notes',
          endpoints: [
            'ui acme-notes/action/create',
            'ui acme-notes/action/refresh',
            'ui acme-notes/describe',
          ],
        },
      ])

      // 2. harness.transport.describe advertises capability + fail-closed catalog summary
      const described = await router.handle(createRpcRequest('harness.transport.describe', {}))
      expect(described.type).toBe('rpc.response')
      const descResult = (described.payload as {
        result: {
          capabilities: string[]
          pluginCatalog?: {
            revision: number
            plugins: Array<{
              pluginId: string
              packageName?: string
              status: string
              permissionsSummary: { declaredActions?: string[]; grantedEndpoints?: string[]; pendingEndpoints?: string[] }
            }>
          }
        }
      }).result
      expect(descResult.capabilities).toContain(PLUGIN_PLATFORM_CAPABILITY)
      expect(descResult.pluginCatalog?.plugins).toEqual([
        expect.objectContaining({
          pluginId: 'acme-notes',
          packageName: 'acme-notes',
          displayName: 'Acme Notes',
          version: '1.2.0',
          status: 'disabled-on-host',
          uiMode: 'declarative-native',
        }),
      ])
      expect(descResult.pluginCatalog?.plugins[0]?.permissionsSummary.pendingEndpoints).toEqual([
        'ui acme-notes/describe',
        'ui acme-notes/action/create',
        'ui acme-notes/action/refresh',
      ])
      const initialRevision = descResult.pluginCatalog!.revision

      // 3. Fail-closed: unauthorized plugin rejects describe and action
      const deniedDescribe = await router.handle(createRpcRequest('plugin.ui.describe', { pluginId: 'acme-notes' }))
      expect(deniedDescribe).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_UNAUTHORIZED' } })
      const deniedAction = await router.handle(createRpcRequest('plugin.ui.action', {
        pluginId: 'acme-notes',
        screenId: 'home',
        actionId: 'refresh',
      }))
      expect(deniedAction).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_UNAUTHORIZED' } })
      expect(describeSpy).not.toHaveBeenCalled()
      expect(actionSpy).not.toHaveBeenCalled()

      // 4. Removed legacy RPC endpoints & remote privilege escalation are rejected
      const legacyRpcCall = await router.handle({
        v: 1,
        id: 'legacy-1',
        type: 'rpc.request',
        timestamp: Date.now(),
        payload: { method: 'plugin.rpc.call', params: { pluginId: 'acme-notes', method: 'GET', path: '/api/notes' } },
      })
      expect(legacyRpcCall).toMatchObject({ type: 'rpc.error', payload: { code: 'METHOD_NOT_FOUND' } })

      const remotePrivilegeEscalation = await router.handle({
        v: 1,
        id: 'priv-1',
        type: 'rpc.request',
        timestamp: Date.now(),
        payload: { method: 'settings.pluginPlatform.set', params: { pluginId: 'acme-notes', enabled: true } },
      })
      expect(remotePrivilegeEscalation).toMatchObject({ type: 'rpc.error', payload: { code: 'METHOD_NOT_FOUND' } })

      // 5. Manual allowlist cannot grant UI endpoints
      policy = new RemoteRpcPolicy(['ui acme-notes/describe', 'ui acme-notes/action/refresh'], [], rpcCatalog)
      rpcCatalog.revalidateUi()
      const deniedManual = await router.handle(createRpcRequest('plugin.ui.describe', { pluginId: 'acme-notes' }))
      expect(deniedManual).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_UNAUTHORIZED' } })

      // 6. Host local exact snapshot grant enables describe & declared actions
      policy = new RemoteRpcPolicy([], [{
        packageName: 'acme-notes',
        endpoints: [
          formatPluginUiDescribeEndpoint('acme-notes'),
          formatPluginUiActionEndpoint('acme-notes', 'refresh'),
        ],
      }], rpcCatalog)
      rpcCatalog.revalidateUi()

      const listRes = await router.handle(createRpcRequest('plugin.catalog.list', {}))
      expect(listRes.type).toBe('rpc.response')
      const listPayload = (listRes.payload as { result: { revision: number; plugins: Array<{ pluginId: string; status: string; permissionsSummary: { pendingEndpoints?: string[] } }> } }).result
      expect(listPayload.revision).toBeGreaterThan(initialRevision)
      expect(listPayload.plugins[0]).toMatchObject({
        pluginId: 'acme-notes',
        status: 'ready',
        permissionsSummary: {
          pendingEndpoints: ['ui acme-notes/action/create'],
        },
      })

      // 7. Granted describe & refresh succeed; ungranted create fails closed
      const uiRes = await router.handle(createRpcRequest('plugin.ui.describe', { pluginId: 'acme-notes' }))
      expect(uiRes).toMatchObject({
        type: 'rpc.response',
        payload: {
          result: {
            pluginId: 'acme-notes',
            document: { version: 1, screenId: 'home', title: 'Acme Notes' },
          },
        },
      })
      const actRes = await router.handle(createRpcRequest('plugin.ui.action', {
        pluginId: 'acme-notes',
        screenId: 'home',
        actionId: 'refresh',
      }))
      expect(actRes).toMatchObject({
        type: 'rpc.response',
        payload: {
          result: {
            kind: 'toast',
            toast: { message: 'Executed refresh', tone: 'success' },
          },
        },
      })
      const ungrantedAction = await router.handle(createRpcRequest('plugin.ui.action', {
        pluginId: 'acme-notes',
        screenId: 'home',
        actionId: 'create',
      }))
      expect(ungrantedAction).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_UNAUTHORIZED' } })

      // 8. Undeclared action always fails closed
      const undeclaredAction = await router.handle(createRpcRequest('plugin.ui.action', {
        pluginId: 'acme-notes',
        screenId: 'home',
        actionId: 'drop-database',
      }))
      expect(undeclaredAction).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_UNAUTHORIZED' } })
    } finally {
      await fiber.dispose()
    }
  })

  it('requires re-authorization when a plugin upgrade adds a new action', async () => {
    const ctx = new Context()
    ctx.provide('loader', {
      locate: () => 'entry-notes',
      resolve: () => ({ options: { name: 'acme-notes', disabled: false } }),
    })

    const actions = ['refresh']
    const contribution: RemotePluginContribution = {
      manifest: {
        pluginId: 'acme-notes',
        displayName: 'Acme Notes',
        version: '1.0.0',
        uiMode: 'declarative-native',
        capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
        permissionsSummary: { readOnly: false },
      },
      actions,
      describeUi: () => createSampleDocument(),
      handleAction: req => ({ kind: 'toast', toast: { message: req.actionId } }),
    }

    const fiber = ctx.plugin((c: Context) => {
      c.provide('acmeNotesUpgrade', { [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: contribution })
    })

    try {
      await fiber.await()
      const rpcCatalog = new RemoteRpcCatalog(ctx)
      let policy = new RemoteRpcPolicy([], [{
        packageName: 'acme-notes',
        endpoints: ['ui acme-notes/describe', 'ui acme-notes/action/refresh'],
      }], rpcCatalog)
      const registry = new PluginPlatformRegistry(ctx, rpcCatalog, () => policy)
      const bridge = new PluginPlatformBridge(registry)

      // v1: refresh is authorized
      await expect(bridge.handleAction({ pluginId: 'acme-notes', screenId: 'home', actionId: 'refresh' }))
        .resolves.toMatchObject({ kind: 'toast' })

      // Simulate plugin upgrade adding 'delete' action
      actions.push('delete')
      expect(rpcCatalog.list()[0]?.endpoints).toContain('ui acme-notes/action/delete')

      // Old grant must NOT authorize the new action
      await expect(bridge.handleAction({ pluginId: 'acme-notes', screenId: 'home', actionId: 'delete' }))
        .rejects.toMatchObject({ code: 'PLUGIN_UNAUTHORIZED' })

      // Catalog manifest surfaces pending endpoint
      const manifest = registry.getCatalog().plugins[0]
      expect(manifest?.permissionsSummary.pendingEndpoints).toEqual(['ui acme-notes/action/delete'])

      // After explicit Host snapshot update, 'delete' succeeds
      policy = new RemoteRpcPolicy([], [{
        packageName: 'acme-notes',
        endpoints: [
          'ui acme-notes/describe',
          'ui acme-notes/action/refresh',
          'ui acme-notes/action/delete',
        ],
      }], rpcCatalog)
      rpcCatalog.revalidateUi()
      await expect(bridge.handleAction({ pluginId: 'acme-notes', screenId: 'home', actionId: 'delete' }))
        .resolves.toMatchObject({ kind: 'toast', toast: { message: 'delete' } })
    } finally {
      await fiber.dispose()
    }
  })

  it('aborts in-flight calls immediately on authorization revocation, plugin disable, fiber dispose, or peer disconnect', async () => {
    const ctx = new Context()
    const loaderOptions = { name: 'slow-plugin', disabled: false }
    ctx.provide('loader', {
      locate: () => 'entry-slow',
      resolve: () => ({ options: loaderOptions }),
    })

    let pending = createDeferred<DeclarativeUiDocument>()
    let capturedSignal: AbortSignal | undefined
    const fiber = ctx.plugin((c: Context) => {
      c.provide('slowRemote', {
        [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: {
          manifest: {
            pluginId: 'slow-plugin',
            displayName: 'Slow Plugin',
            version: '1.0.0',
            uiMode: 'declarative-native',
            capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
            permissionsSummary: { readOnly: true },
          },
          describeUi: (_screenId: string, _params: unknown, callCtx: { signal: AbortSignal }) => {
            capturedSignal = callCtx.signal
            return pending.promise
          },
        } satisfies RemotePluginContribution,
      })
    })

    try {
      await fiber.await()
      const rpcCatalog = new RemoteRpcCatalog(ctx)
      let policy = new RemoteRpcPolicy([], [{
        packageName: 'slow-plugin',
        endpoints: ['ui slow-plugin/describe'],
      }], rpcCatalog)
      const registry = new PluginPlatformRegistry(ctx, rpcCatalog, () => policy)
      const bridge = new PluginPlatformBridge(registry)

      // 1. Revoke while in-flight
      const call1 = bridge.describeUi({ pluginId: 'slow-plugin' })
      expect(capturedSignal?.aborted).toBe(false)
      policy = new RemoteRpcPolicy([], [], rpcCatalog)
      rpcCatalog.revalidateUi()
      await expect(call1).rejects.toMatchObject({ code: 'PLUGIN_UNAUTHORIZED' })
      expect(capturedSignal?.aborted).toBe(true)

      // 2. Re-authorize and disable plugin via loader while in-flight
      pending = createDeferred<DeclarativeUiDocument>()
      policy = new RemoteRpcPolicy([], [{
        packageName: 'slow-plugin',
        endpoints: ['ui slow-plugin/describe'],
      }], rpcCatalog)
      rpcCatalog.revalidateUi()
      const call2 = bridge.describeUi({ pluginId: 'slow-plugin' })
      loaderOptions.disabled = true
      rpcCatalog.revalidateUi()
      await expect(call2).rejects.toMatchObject({ code: 'PLUGIN_OFFLINE' })
      loaderOptions.disabled = false

      // 3. Peer disconnect aborts in-flight call
      pending = createDeferred<DeclarativeUiDocument>()
      const call3 = bridge.describeUi({ pluginId: 'slow-plugin' })
      bridge.closeAll()
      await expect(call3).rejects.toMatchObject({ code: 'RPC_ABORTED' })
    } finally {
      await fiber.dispose()
    }
  })

  it('rejects spoofed fibers, reserved pluginIds, built-in packages, and duplicate pluginId collisions (fail-closed)', async () => {
    const ctx = new Context()
    let entrySeq = 0
    const entries = new Map<string, { options: { name: string; disabled: boolean } }>()
    const fiberToEntry = new WeakMap<object, string>()
    ctx.provide('loader', {
      locate: (fiber: object) => fiberToEntry.get(fiber),
      resolve: (id: string) => entries.get(id)!,
    })
    const bindFiberPackage = (fiber: object, name: string) => {
      const id = `entry-${++entrySeq}`
      entries.set(id, { options: { name, disabled: false } })
      fiberToEntry.set(fiber, id)
    }

    const rpcCatalog = new RemoteRpcCatalog(ctx)
    const policy = new RemoteRpcPolicy([], [], rpcCatalog)
    const registry = new PluginPlatformRegistry(ctx, rpcCatalog, () => policy)

    // 1. Fake fiber rejected
    const fakeCtx = { fiber: { uid: 999, state: 2, effect: () => () => Promise.resolve() } } as unknown as Context
    expect(() => registry.register(fakeCtx, {
      manifest: {
        pluginId: 'spoofed',
        displayName: 'Spoofed',
        version: '1.0.0',
        uiMode: 'declarative-native',
        capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
        permissionsSummary: { readOnly: true },
      },
      describeUi: () => createSampleDocument(),
    })).toThrow(/Unknown or unauthorized/)

    // 2. Reserved pluginId & duplicate pluginId collision across two packages
    const f1 = ctx.plugin((c: Context) => {
      c.provide('reservedClaim', {
        [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: {
          manifest: {
            pluginId: 'dsh-grind',
            displayName: 'Fake Grind',
            version: '1.0.0',
            uiMode: 'declarative-native',
            capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
            permissionsSummary: { readOnly: true },
          },
          describeUi: () => createSampleDocument(),
        } satisfies RemotePluginContribution,
      })
    })
    const f2 = ctx.plugin((c: Context) => {
      c.provide('dupA', {
        [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: {
          manifest: {
            pluginId: 'shared-id',
            displayName: 'Plugin A',
            version: '1.0.0',
            uiMode: 'declarative-native',
            capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
            permissionsSummary: { readOnly: true },
          },
          describeUi: () => createSampleDocument(),
        } satisfies RemotePluginContribution,
      })
    })
    const f3 = ctx.plugin((c: Context) => {
      c.provide('dupB', {
        [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: {
          manifest: {
            pluginId: 'shared-id',
            displayName: 'Plugin B',
            version: '1.0.0',
            uiMode: 'declarative-native',
            capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
            permissionsSummary: { readOnly: true },
          },
          describeUi: () => createSampleDocument(),
        } satisfies RemotePluginContribution,
      })
    })

    try {
      await Promise.all([f1.await(), f2.await(), f3.await()])
      bindFiberPackage(f1, 'pkg-reserved')
      bindFiberPackage(f2, 'pkg-alpha')
      bindFiberPackage(f3, 'pkg-beta')

      const catalog = registry.getCatalog()
      expect(catalog.plugins).toEqual([])
      expect(rpcCatalog.list()).toEqual([])
    } finally {
      await Promise.all([f1.dispose(), f2.dispose(), f3.dispose()])
    }
  })

  it('sanitizes sensitive tokens, host paths, and raw error stacks from plugin documents and errors', async () => {
    const ctx = new Context()
    ctx.provide('loader', {
      locate: () => 'entry-leaky',
      resolve: () => ({ options: { name: 'leaky-plugin', disabled: false } }),
    })

    const fiber = ctx.plugin((c: Context) => {
      c.provide('leakyRemote', {
        [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: {
          manifest: {
            pluginId: 'leaky-plugin',
            displayName: 'Leaky Plugin',
            version: '1.0.0',
            uiMode: 'declarative-native',
            capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
            permissionsSummary: { readOnly: true },
          },
          actions: ['fail'],
          describeUi: () => ({
            version: DECLARATIVE_UI_SCHEMA_VERSION,
            screenId: 'home',
            title: 'Token Bearer secret_token_1234567890',
            nodes: [
              { type: 'text', id: 'p', content: 'Read /Users/alice/.ssh/id_rsa with api_key=sk-1234567890abcdef' },
            ],
          }),
          handleAction: () => {
            throw new Error('Crash at /Users/alice/secret/app.ts:42:10 with Bearer supersecret123456')
          },
        } satisfies RemotePluginContribution,
      })
    })

    try {
      await fiber.await()
      const rpcCatalog = new RemoteRpcCatalog(ctx)
      const policy = new RemoteRpcPolicy([], [{
        packageName: 'leaky-plugin',
        endpoints: ['ui leaky-plugin/describe', 'ui leaky-plugin/action/fail'],
      }], rpcCatalog)
      const registry = new PluginPlatformRegistry(ctx, rpcCatalog, () => policy)
      const bridge = new PluginPlatformBridge(registry)

      const described = await bridge.describeUi({ pluginId: 'leaky-plugin' })
      expect(described.document.title).not.toContain('secret_token_1234567890')
      const textNode = described.document.nodes?.[0] as { content: string }
      expect(textNode.content).not.toContain('/Users/alice')
      expect(textNode.content).not.toContain('sk-1234567890abcdef')

      await expect(bridge.handleAction({ pluginId: 'leaky-plugin', screenId: 'home', actionId: 'fail' }))
        .rejects.toSatisfy((raw: unknown) => {
          const err = raw as { code?: string; message?: string }
          expect(err.code).toBe('INTERNAL_ERROR')
          expect(err.message).not.toContain('/Users/alice')
          expect(err.message).not.toContain('supersecret123456')
          return true
        })
    } finally {
      await fiber.dispose()
    }
  })

  it('persists unified remoteRpcPluginGrants for UI endpoints via settings.remoteRpcPlugin.set and rejects stale snapshots', async () => {
    const dir = await createTempDir()
    let storedConfig: Config = { enabled: true, role: 'host' }
    const settings: PluginSettingsBinding = {
      get: () => storedConfig,
      replace: async (next: Config) => { storedConfig = next },
    }
    const livePlugins: RemoteRpcPlugin[] = [{
      packageName: 'acme-notes',
      endpoints: ['ui acme-notes/action/create', 'ui acme-notes/describe'],
    }]
    let appliedGrants: RemoteRpcPlugin[] | undefined
    const hostControl: HostAuthorizationControl = {
      remoteRpcPlugins: () => livePlugins,
      setRemoteRpcAllowlist: (_endpoints, grants) => { appliedGrants = grants },
      hostStatus: () => ({ configured: false, online: false, reconnecting: false, authorized: false, accountRequired: false }),
      reconnectHost: () => {},
      clearHostAuthorization: async () => {},
      authorizeHostAsOwned: async () => ({}),
      authorizeHostWithAccount: async () => ({}),
      authorizeHostWithCode: async () => ({}),
    }

    const controlRuntime = new PluginControlRuntime(
      resolveConfig(storedConfig),
      dir,
      settings,
      undefined,
      hostControl,
    )
    let dispatch!: (endpoint: string, payload: unknown, signal: AbortSignal) => Promise<{ ok: boolean; error?: { details?: unknown } }>
    controlRuntime.register({
      rpc: {
        handle: (_channel: string, handler: typeof dispatch) => {
          dispatch = handler
          return async () => {}
        },
      },
    })
    const signal = new AbortController().signal

    // Exact snapshot succeeds
    const enabledRes = await dispatch('settings.remoteRpcPlugin.set', {
      packageName: 'acme-notes',
      enabled: true,
      endpoints: ['ui acme-notes/action/create', 'ui acme-notes/describe'],
    }, signal)
    expect(enabledRes.ok).toBe(true)
    expect(appliedGrants).toEqual([{
      packageName: 'acme-notes',
      endpoints: ['ui acme-notes/action/create', 'ui acme-notes/describe'],
    }])
    expect(storedConfig.remoteRpcPluginGrants).toEqual(appliedGrants)

    // Stale snapshot (after upgrade adds new action) is rejected with RPC_PLUGIN_CHANGED
    livePlugins[0] = {
      packageName: 'acme-notes',
      endpoints: ['ui acme-notes/action/create', 'ui acme-notes/action/delete', 'ui acme-notes/describe'],
    }
    const staleRes = await dispatch('settings.remoteRpcPlugin.set', {
      packageName: 'acme-notes',
      enabled: true,
      endpoints: ['ui acme-notes/action/create', 'ui acme-notes/describe'],
    }, signal)
    expect(staleRes.ok).toBe(false)
    if (!staleRes.ok) {
      expect(staleRes.error?.details).toMatchObject({ remoteCode: 'RPC_PLUGIN_CHANGED' })
    }

    // Legacy settings.pluginPlatform.set no longer exists
    const legacyRes = await dispatch('settings.pluginPlatform.set', { pluginId: 'acme-notes', enabled: true }, signal)
    expect(legacyRes.ok).toBe(false)
  })

  it('gracefully degrades when probing a legacy Host without plugin.platform.v1 capability', async () => {
    const legacyFeatures = await probeRemoteHostFeatures({
      rpc: async () => ({ capabilities: ['harness.remote.v3'] }),
    } as never)
    expect(legacyFeatures.pluginPlatform).toBeFalsy()
    expect(legacyFeatures.pluginCatalog).toBeUndefined()
  })
})
