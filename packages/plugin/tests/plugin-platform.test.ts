import { createServer } from 'node:http'
import { Context, Service } from '@deepseek-ai/cordis'
import { ConnectionAuthentication, HostConnectionService } from '@deepseek-ai/dsh-client-connection'
import {
  DECLARATIVE_UI_SCHEMA_VERSION,
  PLUGIN_DECLARATIVE_UI_CAPABILITY,
  PLUGIN_PLATFORM_CAPABILITY,
  PLUGIN_RPC_BRIDGE_CAPABILITY,
  createRpcRequest,
  type DeclarativeUiDocument,
} from '@ds-harness-remote/protocol'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { resolveConfig, type Config } from '../src/config.js'
import { probeRemoteHostFeatures } from '../src/client-capabilities.js'
import { ClientControl } from '../src/client-control.js'
import { PluginControlRuntime, type PluginSettingsBinding } from '../src/control-runtime.js'
import type { HostAuthorizationControl } from '../src/client-runtime-contract.js'
import { observeWebRoutes } from '../src/plugin-http.js'
import {
  PluginPlatformBridge,
  PluginPlatformRegistry,
  REMOTE_PLUGIN_CONTRIBUTION_SYMBOL,
  type RemotePluginContribution,
} from '../src/plugin-platform/index.js'
import { RpcRouter } from '../src/rpc-router.js'

interface TestWebRoute {
  path: string
  kind: string
  auth?: string
  methods?: string[]
  handler?: unknown
  resource?: unknown
  remotePlugin?: RemotePluginContribution
}

class TestWebServer extends Service {
  readonly exact = new Map<string, TestWebRoute>()
  readonly prefixes = new Set<TestWebRoute>()
  private origin?: string

  constructor(ctx: Context, origin?: string) {
    super(ctx, 'webServer')
    this.origin = origin
  }

  getOrigin(): string | undefined {
    return this.origin
  }

  register(route: TestWebRoute) {
    if (route.kind === 'exact') {
      this.exact.set(route.path, route)
      return () => { this.exact.delete(route.path) }
    }
    this.prefixes.add(route)
    return () => { this.prefixes.delete(route) }
  }
}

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
    nodes: [
      { type: 'text', id: 'intro', content: 'Welcome to Notes' },
      { type: 'action-button', id: 'btn-refresh', label: 'Refresh', actionId: 'refresh', variant: 'primary' },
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

describe('PluginPlatformRegistry & PluginPlatformBridge', () => {
  it('auto-discovers third-party declarative Cordis plugins with fail-closed default and completes describe/action loop after Host authorization', async () => {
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
      describeUi: describeSpy,
      handleAction: actionSpy,
    }

    const fiber = ctx.plugin((c: Context) => {
      c.provide('acmeNotesRemote', { [REMOTE_PLUGIN_CONTRIBUTION_SYMBOL]: contribution })
    })

    try {
      await fiber.await()
      const registry = new PluginPlatformRegistry(ctx)
      const bridge = new PluginPlatformBridge(registry, { peerDeviceId: 'peer-1' })
      const router = new RpcRouter({ pluginPlatform: bridge })

      // 1. harness.transport.describe advertises capability + catalog summary with fail-closed status
      const described = await router.handle(createRpcRequest('harness.transport.describe', {}))
      expect(described.type).toBe('rpc.response')
      const descResult = (described.payload as { result: { capabilities: string[]; pluginCatalog?: { revision: number; plugins: Array<{ pluginId: string; status: string }> } } }).result
      expect(descResult.capabilities).toContain(PLUGIN_PLATFORM_CAPABILITY)
      expect(descResult.pluginCatalog?.plugins).toEqual([
        expect.objectContaining({
          pluginId: 'acme-notes',
          displayName: 'Acme Notes',
          version: '1.2.0',
          status: 'disabled-on-host',
          uiMode: 'declarative-native',
        }),
      ])
      const initialRevision = descResult.pluginCatalog!.revision

      // 2. Fail-closed: unauthorized plugin rejects describe, action, and rpc.call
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

      // 3. Remote RPC cannot authorize plugins
      const remotePrivilegeEscalation = await router.handle({
        v: 1,
        id: 'priv-1',
        type: 'rpc.request',
        timestamp: Date.now(),
        payload: { method: 'settings.pluginPlatform.set', params: { pluginId: 'acme-notes', enabled: true } },
      })
      expect(remotePrivilegeEscalation).toMatchObject({ type: 'rpc.error', payload: { code: 'METHOD_NOT_FOUND' } })

      // 4. Host local authorization enables the plugin and bumps catalog revision
      registry.setAuthorizedPlugins(['acme-notes'])
      const listRes = await router.handle(createRpcRequest('plugin.catalog.list', {}))
      expect(listRes.type).toBe('rpc.response')
      const listPayload = (listRes.payload as { result: { revision: number; plugins: Array<{ pluginId: string; status: string }> } }).result
      expect(listPayload.revision).toBeGreaterThan(initialRevision)
      expect(listPayload.plugins[0]).toMatchObject({ pluginId: 'acme-notes', status: 'ready' })

      // 5. plugin.ui.describe & plugin.ui.action succeed once authorized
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

      // 6. Disposing the plugin fiber removes it from discovery
      await fiber.dispose()
      const afterDispose = await router.handle(createRpcRequest('plugin.catalog.list', {}))
      expect((afterDispose.payload as { result: { plugins: unknown[] } }).result.plugins).toEqual([])
      const afterDisposeUi = await router.handle(createRpcRequest('plugin.ui.describe', { pluginId: 'acme-notes' }))
      expect(afterDisposeUi).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_NOT_FOUND' } })
    } finally {
      await ctx.fiber.dispose()
    }
  })

  it('aborts and rejects in-flight calls if Host revokes authorization or peer disconnects during await', async () => {
    const ctx = new Context()
    const loaderOptions = { name: 'slow-plugin', disabled: false }
    ctx.provide('loader', { locate: () => 'entry-slow', resolve: () => ({ options: loaderOptions }) })

    const deferredRevoke = createDeferred<DeclarativeUiDocument>()
    const deferredDisconnect = createDeferred<DeclarativeUiDocument>()
    let revokeAborted = false
    let disconnectAborted = false
    let callIndex = 0

    const registry = new PluginPlatformRegistry(ctx, { authorizedPlugins: ['slow-plugin'] })
    const fiber = ctx.plugin((c: Context) => {
      registry.register(c, {
        manifest: {
          pluginId: 'slow-plugin',
          displayName: 'Slow Plugin',
          version: '1.0.0',
          uiMode: 'declarative-native',
          capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
          permissionsSummary: { readOnly: true },
        },
        describeUi: async (_screenId, _params, callCtx) => {
          callIndex += 1
          if (callIndex === 1) {
            callCtx.signal.addEventListener('abort', () => { revokeAborted = true })
            return deferredRevoke.promise
          }
          callCtx.signal.addEventListener('abort', () => { disconnectAborted = true })
          return deferredDisconnect.promise
        },
      })
    })

    try {
      await fiber.await()
      const bridge = new PluginPlatformBridge(registry)
      const router = new RpcRouter({ pluginPlatform: bridge })

      // Case A: Revocation during await
      const pendingRevoke = router.handle(createRpcRequest('plugin.ui.describe', { pluginId: 'slow-plugin' }))
      await Promise.resolve()
      registry.setAuthorizedPlugins([])
      deferredRevoke.resolve(createSampleDocument('Should Never Leak'))
      const revokedResponse = await pendingRevoke
      expect(revokeAborted).toBe(true)
      expect(revokedResponse).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_UNAUTHORIZED' } })

      // Case B: Peer disconnect during await
      registry.setAuthorizedPlugins(['slow-plugin'])
      const pendingDisconnect = router.handle(createRpcRequest('plugin.ui.describe', { pluginId: 'slow-plugin' }))
      await Promise.resolve()
      await router.closePeerStreams()
      deferredDisconnect.resolve(createSampleDocument('Should Never Return'))
      const disconnectedResponse = await pendingDisconnect
      expect(disconnectAborted).toBe(true)
      expect(disconnectedResponse).toMatchObject({ type: 'rpc.error', payload: { code: 'RPC_ABORTED' } })
    } finally {
      await ctx.fiber.dispose()
    }
  })

  it('enforces plugin.rpc.call whitelist, loopback-only HTTP forwarding, redirect rejection, and response/error sanitization', async () => {
    const listener = createServer((req, res) => {
      if (req.headers.cookie !== 'session=loopback-fixture') {
        res.writeHead(401).end()
        return
      }
      if (req.url === '/widgets/redirect') {
        res.writeHead(302, { location: 'https://evil.example.com/steal' }).end()
        return
      }
      if (req.url === '/widgets/items?limit=2') {
        res.writeHead(200, { 'content-type': 'application/json', 'set-cookie': 'secret=1' }).end(JSON.stringify({
          ok: true,
          items: [{ id: 'w1', note: 'Loaded from /Users/alice/private/config.json with Bearer eyJhbGciOiJIUzI1NiJ9.secret' }],
          apiKey: 'sk-live-1234567890abcdef',
          authorization: 'Bearer top-secret',
          cookie: 'session=abc',
          nested: { token: 'ghp_1234567890abcdef', safe: 'visible' },
        }))
        return
      }
      if (req.url === '/widgets/create' && req.method === 'POST') {
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ created: true }))
        return
      }
      res.writeHead(404).end()
    })
    await new Promise<void>(resolve => listener.listen(0, '127.0.0.1', resolve))

    const ctx = new Context()
    try {
      const address = listener.address()
      if (!address || typeof address === 'string') throw new Error('Expected TCP loopback address')
      const origin = `http://127.0.0.1:${address.port}`
      const server = new TestWebServer(ctx, origin)
      ctx.provide('connection', {
        authenticatedUrl: () => origin,
        authorizeIndex: (_req: unknown, res: { writeHead(status: number, headers?: Record<string, string>): void; end(): void }) => {
          res.writeHead(303, { 'set-cookie': 'session=loopback-fixture; HttpOnly' })
          res.end()
          return true
        },
        requestRejection: () => undefined,
      })
      const loaderOptions = { name: 'acme-widgets', disabled: false }
      ctx.provide('loader', { locate: () => 'entry-widgets', resolve: () => ({ options: loaderOptions }) })
      observeWebRoutes(ctx)

      const routeHandler = () => undefined
      const fiber = ctx.plugin((c: Context) => {
        c.effect(() => (c.get('webServer') as unknown as TestWebServer).register({
          kind: 'prefix',
          path: '/widgets',
          handler: routeHandler,
          remotePlugin: {
            manifest: {
              pluginId: 'acme-widgets',
              displayName: 'Acme Widgets',
              version: '2.0.0',
              uiMode: 'declarative-native',
              capabilities: [PLUGIN_RPC_BRIDGE_CAPABILITY],
              permissionsSummary: {
                readOnly: false,
                allowedMethods: ['GET', 'POST'],
                allowedPathPrefixes: ['/widgets'],
              },
            },
            rpcRoutes: [
              { methods: ['GET'], pathPrefix: '/widgets/items' },
              { methods: ['GET'], pathPrefix: '/widgets/redirect' },
              { methods: ['POST'], pathPrefix: '/widgets/create' },
              {
                methods: ['GET'],
                pathPrefix: '/widgets/boom',
                handler: () => {
                  throw new Error('EACCES reading /Users/alice/.ssh/id_rsa with sk-secret1234567890')
                },
              },
            ],
          },
        }))
      })
      await fiber.await()

      const registry = new PluginPlatformRegistry(ctx, { authorizedPlugins: ['acme-widgets'] })
      const bridge = new PluginPlatformBridge(registry)
      const router = new RpcRouter({ pluginPlatform: bridge })

      // 1. Whitelisted GET forwards over loopback and deeply sanitizes secrets & host paths
      const okRes = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'acme-widgets',
        method: 'GET',
        path: '/widgets/items',
        query: { limit: 2 },
      }))
      expect(okRes.type).toBe('rpc.response')
      const okData = (okRes.payload as { result: { status: number; data: Record<string, unknown> } }).result
      expect(okData.status).toBe(200)
      expect(okData.data).not.toHaveProperty('apiKey')
      expect(okData.data).not.toHaveProperty('authorization')
      expect(okData.data).not.toHaveProperty('cookie')
      expect((okData.data.nested as Record<string, unknown>)).toEqual({ safe: 'visible' })
      const serialized = JSON.stringify(okData.data)
      expect(serialized).not.toContain('/Users/alice')
      expect(serialized).not.toContain('eyJhbGci')
      expect(serialized).not.toContain('sk-live-')
      expect(serialized).not.toContain('ghp_')

      // 2. Method mismatch rejected
      const wrongMethod = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'acme-widgets',
        method: 'POST',
        path: '/widgets/items',
        body: { x: 1 },
      }))
      expect(wrongMethod).toMatchObject({ type: 'rpc.error', payload: { code: 'METHOD_NOT_ALLOWED' } })

      // 3. Out-of-whitelist prefix rejected
      const outOfPrefix = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'acme-widgets',
        method: 'GET',
        path: '/admin/secrets',
      }))
      expect(outOfPrefix).toMatchObject({ type: 'rpc.error', payload: { code: 'METHOD_NOT_ALLOWED' } })

      // 4. Path traversal rejected
      const traversal = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'acme-widgets',
        method: 'GET',
        path: '/widgets/../etc/passwd',
      }))
      expect(traversal).toMatchObject({ type: 'rpc.error', payload: { code: 'INVALID_MESSAGE' } })

      // 5. Redirect out of loopback rejected
      const redirected = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'acme-widgets',
        method: 'GET',
        path: '/widgets/redirect',
      }))
      expect(redirected).toMatchObject({ type: 'rpc.error', payload: { code: 'METHOD_NOT_ALLOWED' } })

      // 6. Raw plugin error sanitized (no host path, no token, no stack)
      const boom = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'acme-widgets',
        method: 'GET',
        path: '/widgets/boom',
      }))
      expect(boom).toMatchObject({ type: 'rpc.error', payload: { code: 'INTERNAL_ERROR' } })
      const boomMessage = (boom.payload as { message: string }).message
      expect(boomMessage).not.toContain('/Users/alice')
      expect(boomMessage).not.toContain('sk-secret')

      // 7. Non-loopback web runtime rejected (SSRF protection)
      const nonLoopbackBridge = new PluginPlatformBridge(registry, {
        resolveWebRuntime: () => ({
          origin: new URL('http://192.168.1.99:8080'),
          auth: {
            authenticatedUrl: () => 'http://192.168.1.99:8080',
            authorizeIndex: () => true,
            requestRejection: () => undefined,
          },
        }),
      })
      await expect(nonLoopbackBridge.callRpc({
        pluginId: 'acme-widgets',
        method: 'GET',
        path: '/widgets/items',
      })).rejects.toMatchObject({ code: 'PLUGIN_UNAVAILABLE' })

      expect(server.prefixes.size).toBe(1)
    } finally {
      await ctx.fiber.dispose()
      await new Promise<void>(resolve => listener.close(() => resolve()))
    }
  })

  it('discovers DS Bot (custom-native) and Grind (hybrid read-only with live prefix fiber ownership)', async () => {
    const listener = createServer((req, res) => {
      if (req.url === '/grind/summary' && req.method === 'GET') {
        res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({
          streak: 7,
          token: 'must-strip',
        }))
        return
      }
      res.writeHead(404).end()
    })
    await new Promise<void>(resolve => listener.listen(0, '127.0.0.1', resolve))

    const ctx = new Context()
    try {
      const address = listener.address()
      if (!address || typeof address === 'string') throw new Error('Expected TCP loopback address')
      const origin = `http://127.0.0.1:${address.port}`

      const botOptions = { name: 'ds-bot', disabled: false }
      const grindOptions = { name: 'dsh-diagnostic-tutor', disabled: false }
      let botFiber!: Context['fiber']
      let grindFiber!: Context['fiber']

      ctx.provide('loader', {
        locate: (fiber: unknown) => {
          if (fiber === botFiber) return 'entry-bot'
          if (fiber === grindFiber) return 'entry-grind'
          return undefined
        },
        resolve: (id: string) => ({
          options: id === 'entry-bot' ? botOptions : grindOptions,
        }),
      })
      new ConnectionAuthentication(ctx)
      new HostConnectionService(ctx, [])
      new TestWebServer(ctx, origin)
      observeWebRoutes(ctx)

      botFiber = ctx.plugin((c: Context) => {
        botFiber = c.fiber
        c.effect(() => c.get('connection')!.fetch.register({
          path: '/api/bot',
          methods: ['POST'],
          requestBody: 'buffered',
          fetch: async () => Response.json({ ok: true }),
        }), 'bot')
      })

      grindFiber = ctx.plugin((c: Context) => {
        grindFiber = c.fiber
        c.effect(() => (c.get('webServer') as unknown as TestWebServer).register({
          kind: 'prefix',
          path: '/grind',
          handler: () => undefined,
        }), 'grind')
      })

      await Promise.all([botFiber.await(), grindFiber.await()])

      const registry = new PluginPlatformRegistry(ctx)
      const bridge = new PluginPlatformBridge(registry, {
        resolveWebRuntime: () => ({
          origin: new URL(origin),
          auth: {
            authenticatedUrl: () => origin,
            authorizeIndex: (_req, res) => {
              res.writeHead(303, { 'set-cookie': 'session=grind' })
              res.end()
              return true
            },
            requestRejection: () => undefined,
          },
        }),
      })
      const router = new RpcRouter({ pluginPlatform: bridge })

      // Both DS Bot and Grind are discovered; DS Bot is ready, Grind is fail-closed disabled-on-host
      const listRes = await router.handle(createRpcRequest('plugin.catalog.list', {}))
      const plugins = (listRes.payload as { result: { plugins: Array<{ pluginId: string; uiMode: string; status: string; permissionsSummary: { readOnly?: boolean; allowedMethods?: string[]; allowedPathPrefixes?: string[] } }> } }).result.plugins
      expect(plugins).toEqual(expect.arrayContaining([
        expect.objectContaining({
          pluginId: 'ds-bot',
          uiMode: 'custom-native',
          status: 'ready',
        }),
        expect.objectContaining({
          pluginId: 'dsh-grind',
          uiMode: 'hybrid',
          status: 'disabled-on-host',
          permissionsSummary: expect.objectContaining({
            readOnly: true,
            allowedMethods: ['GET'],
            allowedPathPrefixes: ['/grind'],
          }),
        }),
      ]))

      // Grind rejects calls until locally authorized
      const deniedGrind = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'dsh-grind',
        method: 'GET',
        path: '/grind/summary',
      }))
      expect(deniedGrind).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_UNAUTHORIZED' } })

      // Authorize Grind locally -> declarative UI + whitelisted GET work, POST is rejected
      registry.setAuthorizedPlugins(['dsh-grind'])
      const grindUi = await router.handle(createRpcRequest('plugin.ui.describe', { pluginId: 'dsh-grind' }))
      expect(grindUi).toMatchObject({
        type: 'rpc.response',
        payload: { result: { pluginId: 'dsh-grind', document: { screenId: 'home', title: 'Grind' } } },
      })

      const grindGet = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'dsh-grind',
        method: 'GET',
        path: '/grind/summary',
      }))
      expect(grindGet).toMatchObject({
        type: 'rpc.response',
        payload: { result: { status: 200, data: { streak: 7 } } },
      })
      expect((grindGet.payload as { result: { data: Record<string, unknown> } }).result.data).not.toHaveProperty('token')

      const grindPost = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'dsh-grind',
        method: 'POST',
        path: '/grind/summary',
        body: { mutate: true },
      }))
      expect(grindPost).toMatchObject({ type: 'rpc.error', payload: { code: 'METHOD_NOT_ALLOWED' } })

      // Disabling Grind in loader immediately invalidates live ownership
      grindOptions.disabled = true
      const afterDisable = await router.handle(createRpcRequest('plugin.rpc.call', {
        pluginId: 'dsh-grind',
        method: 'GET',
        path: '/grind/summary',
      }))
      expect(afterDisable).toMatchObject({ type: 'rpc.error', payload: { code: 'PLUGIN_NOT_FOUND' } })

      // Disabling DS Bot updates its status to disabled-on-host
      registry.setDsBotEnabled(false)
      const afterBotDisable = await router.handle(createRpcRequest('plugin.catalog.list', {}))
      expect((afterBotDisable.payload as { result: { plugins: Array<{ pluginId: string; status: string }> } }).result.plugins)
        .toEqual([expect.objectContaining({ pluginId: 'ds-bot', status: 'disabled-on-host' })])
    } finally {
      await ctx.fiber.dispose()
      await new Promise<void>(resolve => listener.close(() => resolve()))
    }
  })

  it('persists Host-local plugin authorization through PluginControlRuntime settings without extra FS writers', async () => {
    let stored: Config = {}
    const settings: PluginSettingsBinding = {
      get: () => stored,
      replace: async (next: Config) => { stored = next },
    }
    const setAuthorizedPlugins = vi.fn()
    const host = {
      pluginPlatformPlugins: () => [{
        pluginId: 'acme-notes',
        displayName: 'Acme Notes',
        version: '1.0.0',
        uiMode: 'declarative-native' as const,
        status: (stored.authorizedPlugins?.includes('acme-notes') ? 'ready' : 'disabled-on-host') as 'ready' | 'disabled-on-host',
        authorized: stored.authorizedPlugins?.includes('acme-notes') === true,
        builtIn: false,
        permissionsSummary: { readOnly: true, allowedMethods: ['GET' as const], allowedPathPrefixes: ['/notes'] },
      }],
      setAuthorizedPlugins,
    } as unknown as HostAuthorizationControl

    const runtime = new PluginControlRuntime(resolveConfig(stored), await createTempDir(), settings, undefined, host)
    const dispatch = (endpoint: string, payload: unknown) =>
      (runtime as unknown as { handle(e: string, p: unknown, s: AbortSignal): Promise<{ ok: boolean; value?: unknown; error?: { code: string } }> })
        .handle(endpoint, payload, new AbortController().signal)

    // Invalid pluginId or ds-bot rejected
    expect(await dispatch('settings.pluginPlatform.set', { pluginId: '../evil', enabled: true })).toMatchObject({ ok: false })
    expect(await dispatch('settings.pluginPlatform.set', { pluginId: 'ds-bot', enabled: true })).toMatchObject({ ok: false })

    // Authorize acme-notes locally
    const enabledRes = await dispatch('settings.pluginPlatform.set', { pluginId: 'acme-notes', enabled: true })
    expect(enabledRes).toMatchObject({
      ok: true,
      value: {
        config: { authorizedPlugins: ['acme-notes'] },
        pluginPlatformPlugins: [expect.objectContaining({ pluginId: 'acme-notes', authorized: true, status: 'ready' })],
      },
    })
    expect(stored.authorizedPlugins).toEqual(['acme-notes'])
    expect(setAuthorizedPlugins).toHaveBeenCalledWith(['acme-notes'])

    // Revoke acme-notes locally
    const disabledRes = await dispatch('settings.pluginPlatform.set', { pluginId: 'acme-notes', enabled: false })
    expect(disabledRes).toMatchObject({
      ok: true,
      value: {
        config: { authorizedPlugins: [] },
        pluginPlatformPlugins: [expect.objectContaining({ pluginId: 'acme-notes', authorized: false, status: 'disabled-on-host' })],
      },
    })
    expect(stored.authorizedPlugins).toEqual([])
    expect(setAuthorizedPlugins).toHaveBeenCalledWith([])
  })

  it('probes plugin.platform.v1 and optional pluginCatalog in PC Client Mode while degrading silently on legacy Hosts', async () => {
    const modernClient = {
      rpc: vi.fn(async () => ({
        capabilities: ['harness.remote.v3', PLUGIN_PLATFORM_CAPABILITY],
        pluginCatalog: {
          version: 1,
          revision: 3,
          plugins: [{
            pluginId: 'acme-notes',
            displayName: 'Acme Notes',
            version: '1.0.0',
            status: 'ready',
            uiMode: 'declarative-native',
            capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
            permissionsSummary: { readOnly: true },
          }],
        },
      })),
    } as unknown as Parameters<typeof probeRemoteHostFeatures>[0]

    const modernFeatures = await probeRemoteHostFeatures(modernClient)
    expect(modernFeatures.pluginPlatform).toBe(true)
    expect(modernFeatures.pluginCatalog?.revision).toBe(3)
    expect(modernFeatures.pluginCatalog?.plugins[0]?.pluginId).toBe('acme-notes')

    const malformedCatalogClient = {
      rpc: vi.fn(async () => ({
        capabilities: ['harness.remote.v3', PLUGIN_PLATFORM_CAPABILITY],
        pluginCatalog: { version: 999, plugins: 'invalid' },
      })),
    } as unknown as Parameters<typeof probeRemoteHostFeatures>[0]

    const malformedFeatures = await probeRemoteHostFeatures(malformedCatalogClient)
    expect(malformedFeatures.pluginPlatform).toBe(true)
    expect(malformedFeatures.pluginCatalog).toBeUndefined()

    const legacyClient = {
      rpc: vi.fn(async () => ({
        capabilities: ['harness.remote.v3'],
      })),
    } as unknown as Parameters<typeof probeRemoteHostFeatures>[0]

    const legacyFeatures = await probeRemoteHostFeatures(legacyClient)
    expect(legacyFeatures.pluginPlatform).toBeUndefined()
    expect(legacyFeatures.pluginCatalog).toBeUndefined()
  })

  it('routes pluginPlatform.catalog.list, pluginPlatform.ui.describe, and pluginPlatform.ui.action through ClientControl', async () => {
    const listCatalog = vi.fn(async () => ({ version: 1, revision: 2, plugins: [] }))
    const describeUi = vi.fn(async (payload: unknown) => ({ pluginId: 'acme-notes', document: createSampleDocument(), echo: payload }))
    const dispatchUiAction = vi.fn(async (payload: unknown) => ({ kind: 'toast', toast: { message: 'ok', tone: 'success' }, echo: payload }))

    const control = new ClientControl({
      pluginPlatformListCatalog: listCatalog,
      pluginPlatformDescribeUi: describeUi,
      pluginPlatformDispatchUiAction: dispatchUiAction,
    } as unknown as ConstructorParameters<typeof ClientControl>[0])

    const signal = new AbortController().signal
    const listRes = await control.handleControl('pluginPlatform.catalog.list', {}, signal)
    expect(listRes).toMatchObject({ ok: true, value: { version: 1, revision: 2, plugins: [] } })
    expect(listCatalog).toHaveBeenCalledTimes(1)

    const describeRes = await control.handleControl('pluginPlatform.ui.describe', { pluginId: 'acme-notes', screenId: 'home' }, signal)
    expect(describeRes).toMatchObject({ ok: true, value: { pluginId: 'acme-notes' } })
    expect(describeUi).toHaveBeenCalledWith({ pluginId: 'acme-notes', screenId: 'home' }, signal)

    const actionRes = await control.handleControl('pluginPlatform.ui.action', { pluginId: 'acme-notes', screenId: 'home', actionId: 'refresh' }, signal)
    expect(actionRes).toMatchObject({ ok: true, value: { kind: 'toast' } })
    expect(dispatchUiAction).toHaveBeenCalledWith({ pluginId: 'acme-notes', screenId: 'home', actionId: 'refresh' }, signal)
  })
})
