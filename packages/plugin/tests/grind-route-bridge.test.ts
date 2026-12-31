import { describe, expect, it, vi } from 'vitest'
import {
  PLUGIN_GRIND_CAPABILITY,
  PLUGIN_GRIND_RPC_METHOD,
  createRpcRequest,
  type GrindRouteCallParams,
} from '@ds-harness-remote/protocol'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'
import {
  GRIND_ALLOWED_GET_PATHS,
  GRIND_ALLOWED_POST_PATHS,
  GrindRouteBridge,
  isValidGrindPickValue,
  normalizeGrindRoutePath,
  sanitizeGrindVoiceState,
} from '../src/grind-route-bridge.js'
import {
  createGrindHttpDispatcher,
  isDsBotPluginIdentifier,
  isGrindPluginIdentifier,
  isGrindPrefixOwner,
  observeWebRoutes,
  resolveHostPluginAccess,
  type GrindHttpDispatcher,
  type ObservableWebServerLike,
  type PluginHttpContextLike,
} from '../src/plugin-http.js'
import { RpcRouter } from '../src/rpc-router.js'
import { RpcError } from '../src/safe-error.js'

const CORDIS_ORIGINAL = Symbol.for('cordis.original')
const CORDIS_FIBER = Symbol.for('cordis.fiber')

function jsonBytes(value: unknown): Uint8Array {
  return new TextEncoder().encode(JSON.stringify(value))
}

function makeDispatcher(
  handler?: (
    request: {
      method: 'GET' | 'POST'
      path: string
      query?: Record<string, string>
      body?: unknown
      maxResponseBytes: number
    },
    signal: AbortSignal,
  ) => Promise<{ status: number; contentType?: string; bodyBytes: Uint8Array }>,
): GrindHttpDispatcher {
  return vi.fn(async (request, signal) => {
    if (handler !== undefined) {
      return await handler(request, signal)
    }
    return {
      status: 200,
      contentType: 'application/json',
      bodyBytes: jsonBytes({ ok: true, method: request.method, path: request.path }),
    }
  })
}

describe('GrindRouteBridge allowlist & fail-closed validation', () => {
  it('allows every audited GET and POST route across all 11 groups and rejects denied routes', async () => {
    const allowedScenarios = [
      ...Array.from(GRIND_ALLOWED_GET_PATHS).map(path => ({
        name: `GET ${path} allowed`,
        run: async () => {
          const dispatch = makeDispatcher()
          const bridge = new GrindRouteBridge({
            dispatch,
            isGrindEnabled: () => true,
            verifyPrefixOwnership: () => true,
          })
          const params: GrindRouteCallParams = path === '/diagnostic-tutor/picture/one'
            ? { method: 'GET', path, query: { pick: 'lesson-01/fig-1.png' } }
            : { method: 'GET', path }
          const result = await bridge.call(params)
          expect(result.status).toBe(200)
          expect(dispatch).toHaveBeenCalledTimes(1)
        },
      })),
      ...Array.from(GRIND_ALLOWED_POST_PATHS).map(path => ({
        name: `POST ${path} allowed`,
        run: async () => {
          const dispatch = makeDispatcher()
          const bridge = new GrindRouteBridge({
            dispatch,
            isGrindEnabled: () => true,
            verifyPrefixOwnership: () => true,
          })
          const result = await bridge.call({ method: 'POST', path, body: { courseId: 'c1' } })
          expect(result.status).toBe(200)
          expect(dispatch).toHaveBeenCalledTimes(1)
        },
      })),
    ]

    await runScenarios(allowedScenarios)

    const deniedRoutes: Array<{ method: 'GET' | 'POST'; path: string }> = [
      // Denied mutating / local-import / TTS / web / obsidian / share routes
      { method: 'POST', path: '/diagnostic-tutor/study/update' },
      { method: 'POST', path: '/diagnostic-tutor/course/notes/save' },
      { method: 'POST', path: '/diagnostic-tutor/book/import' },
      { method: 'POST', path: '/diagnostic-tutor/voice/gptsovits/config' },
      { method: 'POST', path: '/diagnostic-tutor/voice/community/login' },
      { method: 'POST', path: '/diagnostic-tutor/voice/openai/endpoint' },
      { method: 'GET', path: '/diagnostic-tutor/voice/sapi/voices' },
      { method: 'POST', path: '/diagnostic-tutor/hear/text' },
      { method: 'POST', path: '/diagnostic-tutor/web/search' },
      { method: 'POST', path: '/diagnostic-tutor/web/add' },
      { method: 'GET', path: '/diagnostic-tutor/obsidian/vault' },
      { method: 'POST', path: '/diagnostic-tutor/obsidian/sync' },
      { method: 'GET', path: '/diagnostic-tutor/share/list' },
      { method: 'POST', path: '/diagnostic-tutor/share/create' },
      // Wrong HTTP methods for allowed paths
      { method: 'POST', path: '/diagnostic-tutor/course/state' },
      { method: 'GET', path: '/diagnostic-tutor/course/start' },
      { method: 'POST', path: '/diagnostic-tutor/book/page' },
      { method: 'GET', path: '/diagnostic-tutor/voice/speak' },
      // Foreign plugin paths
      { method: 'GET', path: '/ds-bot/status' },
      { method: 'GET', path: '/other-plugin/state' },
    ]

    await runScenarios(deniedRoutes.map(item => ({
      name: `DENY ${item.method} ${item.path}`,
      run: async () => {
        const dispatch = makeDispatcher()
        const bridge = new GrindRouteBridge({
          dispatch,
          isGrindEnabled: () => true,
          verifyPrefixOwnership: () => true,
        })
        await expect(bridge.call({ method: item.method, path: item.path })).rejects.toMatchObject({
          code: 'METHOD_NOT_ALLOWED',
        })
        expect(dispatch).not.toHaveBeenCalled()
      },
    })))
  })

  it('rejects path traversal, query/hash injection, null bytes, and args.request alias shadowing', async () => {
    const malformedPaths = [
      '/diagnostic-tutor/course/state/../obsidian/vault',
      '/diagnostic-tutor/%2e%2e/obsidian/vault',
      '/diagnostic-tutor/%2E%2E/course/state',
      '/diagnostic-tutor//course/state',
      '/diagnostic-tutor\\course\\state',
      '/diagnostic-tutor/course/state?foo=bar',
      '/diagnostic-tutor/course/state#frag',
      '/diagnostic-tutor/course/state\0',
      'http://127.0.0.1:8080/diagnostic-tutor/course/state',
    ]

    await runScenarios(malformedPaths.map(path => ({
      name: `reject malformed path ${JSON.stringify(path)}`,
      run: async () => {
        expect(() => normalizeGrindRoutePath(path)).toThrow(RpcError)
        const dispatch = makeDispatcher()
        const bridge = new GrindRouteBridge({
          dispatch,
          isGrindEnabled: () => true,
          verifyPrefixOwnership: () => true,
        })
        await expect(bridge.call({ method: 'GET', path })).rejects.toMatchObject({
          code: 'INVALID_MESSAGE',
        })
        expect(dispatch).not.toHaveBeenCalled()
      },
    })))

    const shadowedPayloads: Array<{ name: string; params: unknown }> = [
      {
        name: 'extra top-level request key',
        params: { method: 'POST', path: '/diagnostic-tutor/course/start', request: { path: '/diagnostic-tutor/obsidian/sync' } },
      },
      {
        name: 'args.request nested alias shadowing in body',
        params: {
          method: 'POST',
          path: '/diagnostic-tutor/course/start',
          body: { args: { request: { method: 'POST', path: '/diagnostic-tutor/obsidian/sync' } } },
        },
      },
      {
        name: 'deeply nested args.request shadowing',
        params: {
          method: 'POST',
          path: '/diagnostic-tutor/course/start',
          body: { nested: { args: { request: { url: 'http://evil' } } } },
        },
      },
      {
        name: 'query with forbidden prototype key',
        params: {
          method: 'GET',
          path: '/diagnostic-tutor/course/state',
          query: JSON.parse('{"__proto__":"polluted"}'),
        },
      },
    ]

    await runScenarios(shadowedPayloads.map(item => ({
      name: item.name,
      run: async () => {
        const dispatch = makeDispatcher()
        const bridge = new GrindRouteBridge({
          dispatch,
          isGrindEnabled: () => true,
          verifyPrefixOwnership: () => true,
        })
        await expect(bridge.call(item.params)).rejects.toMatchObject({
          code: 'INVALID_MESSAGE',
        })
        expect(dispatch).not.toHaveBeenCalled()
      },
    })))
  })

  it('validates /picture/one PICK safely (linear time, rejects arbitrary URLs) and enforces size caps', async () => {
    const validPicks = ['fig-1.png', 'chapter_2/img-01.webp', '12345', 'course.1/page_3']
    for (const pick of validPicks) {
      expect(isValidGrindPickValue(pick)).toBe(true)
    }

    const invalidPicks = [
      '',
      'http://127.0.0.1/secret.png',
      'https://evil.example/a.png',
      '//evil.example/a.png',
      '/leading-slash.png',
      'trailing-slash/',
      'file:///etc/passwd',
      'javascript:alert(1)',
      'data:image/png;base64,abc',
      '../etc/passwd',
      'foo/../../bar',
      'foo\\bar.png',
      'url=https://evil.example',
      'a'.repeat(300),
      // ReDoS-style repeated pattern that must fail in linear time
      `${'a/'.repeat(5000)}!`,
    ]
    const startedAt = Date.now()
    for (const pick of invalidPicks) {
      expect(isValidGrindPickValue(pick)).toBe(false)
    }
    expect(Date.now() - startedAt).toBeLessThan(200)

    const bridge = new GrindRouteBridge({
      dispatch: makeDispatcher(),
      isGrindEnabled: () => true,
      verifyPrefixOwnership: () => true,
    })

    // Missing pick -> INVALID_MESSAGE
    await expect(bridge.call({
      method: 'GET',
      path: '/diagnostic-tutor/picture/one',
    })).rejects.toMatchObject({ code: 'INVALID_MESSAGE' })

    // Arbitrary url query key -> INVALID_MESSAGE
    await expect(bridge.call({
      method: 'GET',
      path: '/diagnostic-tutor/picture/one',
      query: { pick: 'fig-1.png', url: 'https://evil.example/x.png' },
    })).rejects.toMatchObject({ code: 'INVALID_MESSAGE' })

    // Oversized /picture/one response (> 2 MiB) -> RESPONSE_TOO_LARGE
    const largePictureBridge = new GrindRouteBridge({
      dispatch: makeDispatcher(async () => ({
        status: 200,
        contentType: 'image/png',
        bodyBytes: new Uint8Array(2 * 1024 * 1024 + 64),
      })),
      isGrindEnabled: () => true,
      verifyPrefixOwnership: () => true,
    })
    await expect(largePictureBridge.call({
      method: 'GET',
      path: '/diagnostic-tutor/picture/one',
      query: { pick: 'fig-1.png' },
    })).rejects.toMatchObject({ code: 'RESPONSE_TOO_LARGE' })

    // Oversized /book/page response (> 3 MiB base64) -> RESPONSE_TOO_LARGE
    const largeBookBridge = new GrindRouteBridge({
      dispatch: makeDispatcher(async () => ({
        status: 200,
        contentType: 'application/json',
        bodyBytes: jsonBytes({ imageBase64: 'A'.repeat(3 * 1024 * 1024 + 64) }),
      })),
      isGrindEnabled: () => true,
      verifyPrefixOwnership: () => true,
    })
    await expect(largeBookBridge.call({
      method: 'GET',
      path: '/diagnostic-tutor/book/page',
      query: { bookId: 'b1', page: '1' },
    })).rejects.toMatchObject({ code: 'RESPONSE_TOO_LARGE' })
  })

  it('sanitizes /diagnostic-tutor/voice/state recursively to strip keys, endpoints, and local TTS config', async () => {
    const raw = {
      enabled: true,
      mode: 'browser',
      activeEngine: 'edge',
      apiKey: 'sk-secret-123',
      accessToken: 'tok-abc',
      endpoint: 'http://127.0.0.1:9880',
      localPath: '/Users/alice/models/gptsovits',
      gptsovits: { endpoint: 'http://127.0.0.1:9880', refAudio: '/tmp/a.wav' },
      community: { token: 'secret-token' },
      openai: { apiKey: 'sk-openai', baseUrl: 'https://api.openai.com' },
      sapi: { voices: ['Microsoft David'] },
      voices: ['voice-1'],
      nested: {
        safeCount: 2,
        secretKey: 'drop-me',
        customEndpoint: 'http://internal',
        items: [
          { label: 'ok', password: 'drop', localPath: '/etc/shadow' },
        ],
      },
    }

    const sanitized = sanitizeGrindVoiceState(raw) as Record<string, unknown>
    expect(sanitized).toEqual({
      enabled: true,
      mode: 'browser',
      activeEngine: 'edge',
      nested: {
        safeCount: 2,
        items: [{ label: 'ok' }],
      },
    })

    const bridge = new GrindRouteBridge({
      dispatch: makeDispatcher(async () => ({
        status: 200,
        contentType: 'application/json',
        bodyBytes: jsonBytes(raw),
      })),
      isGrindEnabled: () => true,
      verifyPrefixOwnership: () => true,
    })
    const result = await bridge.call({ method: 'GET', path: '/diagnostic-tutor/voice/state' })
    expect(result.json).toEqual(sanitized)
  })

  it('fails closed when disabled, ownership is revoked, or aborted across await boundaries', async () => {
    // Disabled before call
    const disabledBridge = new GrindRouteBridge({
      dispatch: makeDispatcher(),
      isGrindEnabled: () => false,
      verifyPrefixOwnership: () => true,
    })
    await expect(disabledBridge.call({ method: 'GET', path: '/diagnostic-tutor/course/state' }))
      .rejects.toMatchObject({ code: 'PERMISSION_DENIED' })

    // Mid-flight toggle off across await
    let enabled = true
    const toggleOffBridge = new GrindRouteBridge({
      dispatch: makeDispatcher(async () => {
        enabled = false
        return { status: 200, contentType: 'application/json', bodyBytes: jsonBytes({ ok: true }) }
      }),
      isGrindEnabled: () => enabled,
      verifyPrefixOwnership: () => true,
    })
    await expect(toggleOffBridge.call({ method: 'GET', path: '/diagnostic-tutor/course/state' }))
      .rejects.toMatchObject({ code: 'PERMISSION_DENIED' })

    // Mid-flight ownership loss across await
    let owned = true
    const ownershipLossBridge = new GrindRouteBridge({
      dispatch: makeDispatcher(async () => {
        owned = false
        return { status: 200, contentType: 'application/json', bodyBytes: jsonBytes({ ok: true }) }
      }),
      isGrindEnabled: () => true,
      verifyPrefixOwnership: () => owned,
    })
    await expect(ownershipLossBridge.call({ method: 'GET', path: '/diagnostic-tutor/course/state' }))
      .rejects.toMatchObject({ code: 'PERMISSION_DENIED' })

    // AbortSignal already aborted
    const controller = new AbortController()
    controller.abort()
    const abortBridge = new GrindRouteBridge({
      dispatch: makeDispatcher(),
      isGrindEnabled: () => true,
      verifyPrefixOwnership: () => true,
    })
    await expect(abortBridge.call({ method: 'GET', path: '/diagnostic-tutor/course/state' }, controller.signal))
      .rejects.toThrow()
  })
})

describe('observeWebRoutes, prefix ownership & Host pluginAccess resolution', () => {
  it('tracks real Cordis fiber ownership of webServer prefix routes and fails closed when spoofed or disposed', () => {
    const webServer: ObservableWebServerLike = {
      port: 3000,
      register() {
        return () => {}
      },
    }
    const ctx: PluginHttpContextLike = {
      get: name => (name === 'webServer' ? webServer : undefined),
    }

    const observer = observeWebRoutes(ctx)
    const grindFiber = {
      active: true,
      runtime: { name: 'dsh-grind' },
      entry: { options: { name: 'dsh-grind' } },
    }
    const grindBoundServer = Object.create(webServer)
    grindBoundServer[CORDIS_FIBER] = grindFiber

    const disposeGrind = grindBoundServer.register({ kind: 'prefix', path: '/diagnostic-tutor/' })
    expect(observer.webPrefixOwners.get('/diagnostic-tutor')?.pluginName).toBe('dsh-grind')
    expect(observer.verifyPrefixOwner('/diagnostic-tutor/course/state', isGrindPrefixOwner)).toBe(true)

    // Dispose fiber -> ownership check fails closed
    grindFiber.active = false
    expect(observer.verifyPrefixOwner('/diagnostic-tutor/course/state', isGrindPrefixOwner)).toBe(false)

    // Re-register with a foreign plugin -> fails closed
    const foreignFiber = {
      active: true,
      runtime: { name: 'evil-spoof-plugin' },
      entry: { options: { name: 'evil-spoof-plugin' } },
    }
    const foreignBoundServer = Object.create(webServer)
    foreignBoundServer[CORDIS_FIBER] = foreignFiber
    foreignBoundServer.register({ kind: 'prefix', path: '/diagnostic-tutor' })
    expect(observer.verifyPrefixOwner('/diagnostic-tutor/course/state', isGrindPrefixOwner)).toBe(false)

    // Original dispose does not clear a newer owner, and observer.dispose restores register
    disposeGrind?.()
    expect(observer.webPrefixOwners.get('/diagnostic-tutor')?.pluginName).toBe('evil-spoof-plugin')
    observer.dispose()
  })

  it('unwraps Cordis proxy via Symbol.for("cordis.original") and recognizes Grind / ds-bot identifiers', () => {
    expect(isGrindPluginIdentifier('dsh-grind')).toBe(true)
    expect(isGrindPluginIdentifier('@deepseek-ai/dsh-grind')).toBe(true)
    expect(isGrindPluginIdentifier('dsh-diagnostic-tutor')).toBe(true)
    expect(isGrindPluginIdentifier('diagnostic-tutor')).toBe(true)
    expect(isGrindPluginIdentifier('evil-dsh-grind-clone')).toBe(false)

    expect(isDsBotPluginIdentifier('dsh-bot')).toBe(true)
    expect(isDsBotPluginIdentifier('ds-bot')).toBe(true)
    expect(isDsBotPluginIdentifier('other-bot')).toBe(false)

    const underlying: ObservableWebServerLike = {
      port: 4000,
      register() {
        return () => {}
      },
    }
    const proxy = {
      [CORDIS_ORIGINAL]: underlying,
    } as unknown as ObservableWebServerLike

    const ctx: PluginHttpContextLike = {
      get: name => (name === 'webServer' ? proxy : undefined),
    }

    const observer = observeWebRoutes(ctx)
    const fiber = { active: true, runtime: { name: 'dsh-grind' } }
    const bound = Object.create(underlying)
    bound[CORDIS_FIBER] = fiber
    bound.register({ kind: 'prefix', path: '/diagnostic-tutor' })
    expect(observer.verifyPrefixOwner('/diagnostic-tutor/course/state', isGrindPrefixOwner)).toBe(true)
    observer.dispose()
  })

  it('resolves pluginAccess summary states accurately (not-installed, disabled, host-auth-required, ready)', async () => {
    // 1. Not installed
    const notInstalled = await resolveHostPluginAccess({
      webPrefixOwners: new Map(),
      isPluginRouteAvailable: () => false,
      isGrindRemoteEnabled: () => false,
    })
    expect(notInstalled.plugins.find(p => p.id === 'grind')).toEqual({
      id: 'grind',
      installed: false,
      enabled: false,
      remoteEnabled: false,
      status: 'not-installed',
      capability: PLUGIN_GRIND_CAPABILITY,
    })

    // 2. Installed & disabled locally on Host (loader entry disabled: true)
    const disabledCtx: PluginHttpContextLike = {
      get: name => name === 'loader'
        ? { entries: () => [{ id: 'dsh-grind', options: { id: 'dsh-grind', name: 'dsh-grind', disabled: true } }] }
        : undefined,
    }
    const disabled = await resolveHostPluginAccess({
      ctx: disabledCtx,
      webPrefixOwners: new Map(),
      isPluginRouteAvailable: () => false,
      isGrindRemoteEnabled: () => true,
    })
    expect(disabled.plugins.find(p => p.id === 'grind')).toMatchObject({
      id: 'grind',
      installed: true,
      enabled: false,
      remoteEnabled: true,
      status: 'disabled',
    })

    // 3. Installed & enabled locally, but Host remote switch is OFF -> host-auth-required
    const owners = new Map([
      ['/diagnostic-tutor', {
        prefix: '/diagnostic-tutor',
        pluginName: 'dsh-grind',
        token: Symbol('grind'),
        active: () => true,
      }],
    ])
    const hostAuthRequired = await resolveHostPluginAccess({
      webPrefixOwners: owners,
      isPluginRouteAvailable: () => false,
      isGrindRemoteEnabled: () => false,
    })
    expect(hostAuthRequired.plugins.find(p => p.id === 'grind')).toMatchObject({
      id: 'grind',
      installed: true,
      enabled: true,
      remoteEnabled: false,
      status: 'host-auth-required',
    })

    // 4. Installed, enabled, and Host remote switch is ON -> ready
    const ready = await resolveHostPluginAccess({
      webPrefixOwners: owners,
      isPluginRouteAvailable: () => true,
      isGrindRemoteEnabled: () => true,
    })
    expect(ready.plugins.find(p => p.id === 'grind')).toMatchObject({
      id: 'grind',
      installed: true,
      enabled: true,
      remoteEnabled: true,
      status: 'ready',
    })
  })
})

describe('createGrindHttpDispatcher loopback auth & no mutation replay', () => {
  it('uses loopback 127.0.0.1 + browserCookie, retries GET once on 401, and never replays POST on 401', async () => {
    const calls: Array<{ url: string; method: string; cookie: string | null }> = []
    let cookieVersion = 1
    let getAttempts = 0

    const fetchImpl = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      const method = init?.method ?? 'GET'
      const headers = new Headers(init?.headers)
      calls.push({ url, method, cookie: headers.get('cookie') })
      if (method === 'GET') {
        getAttempts += 1
        if (getAttempts === 1) {
          return new Response(JSON.stringify({ error: 'unauthorized' }), {
            status: 401,
            headers: { 'content-type': 'application/json' },
          })
        }
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      }
      return new Response(JSON.stringify({ error: 'unauthorized' }), {
        status: 401,
        headers: { 'content-type': 'application/json' },
      })
    }) as unknown as typeof fetch

    const dispatch = createGrindHttpDispatcher({
      readWebServer: () => ({ port: 18765 }),
      readConnection: () => ({
        authenticatedUrl: (origin: string) => `${origin}?token=boot`,
        authorizeIndex: (_req, res) => {
          res.writeHead(303, { 'set-cookie': `dsh_session=v${cookieVersion++}; Path=/; HttpOnly` })
          res.end()
          return true
        },
        requestRejection: () => undefined,
      }),
      assertAuthorized: () => {},
      fetchImpl,
    })

    const signal = new AbortController().signal

    // GET 401 retries once with refreshed cookie
    const getResult = await dispatch({
      method: 'GET',
      path: '/diagnostic-tutor/course/state',
      query: { courseId: 'c1' },
      maxResponseBytes: 1024 * 1024,
    }, signal)
    expect(getResult.status).toBe(200)
    expect(calls).toHaveLength(2)
    expect(calls[0]).toEqual({
      url: 'http://127.0.0.1:18765/diagnostic-tutor/course/state?courseId=c1',
      method: 'GET',
      cookie: 'dsh_session=v1',
    })
    expect(calls[1]).toEqual({
      url: 'http://127.0.0.1:18765/diagnostic-tutor/course/state?courseId=c1',
      method: 'GET',
      cookie: 'dsh_session=v2',
    })

    // POST 401 must NOT retry (no mutation replay)
    const postResult = await dispatch({
      method: 'POST',
      path: '/diagnostic-tutor/course/start',
      body: { title: 'Test' },
      maxResponseBytes: 1024 * 1024,
    }, signal)
    expect(postResult.status).toBe(401)
    expect(calls).toHaveLength(3)
    expect(calls[2].method).toBe('POST')
  })

  it('re-checks assertAuthorized after await and fails closed on revocation', async () => {
    let authorized = true
    const fetchImpl = vi.fn(async () => {
      authorized = false
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      })
    }) as unknown as typeof fetch

    const dispatch = createGrindHttpDispatcher({
      readWebServer: () => ({ port: 18765 }),
      readConnection: () => ({
        authenticatedUrl: (origin: string) => `${origin}?token=boot`,
        authorizeIndex: (_req, res) => {
          res.writeHead(303, { 'set-cookie': 'dsh_session=ok; Path=/; HttpOnly' })
          res.end()
          return true
        },
        requestRejection: () => undefined,
      }),
      assertAuthorized: () => {
        if (!authorized) {
          throw new RpcError('PERMISSION_DENIED', 'revoked mid-flight')
        }
      },
      fetchImpl,
    })

    await expect(dispatch({
      method: 'GET',
      path: '/diagnostic-tutor/course/state',
      maxResponseBytes: 1024 * 1024,
    }, new AbortController().signal)).rejects.toMatchObject({
      code: 'PERMISSION_DENIED',
    })
  })
})

describe('RpcRouter integration for pluginAccess and plugin.grind.call', () => {
  it('exposes pluginAccess and plugin.grind.v1 in harness.transport.describe and routes plugin.grind.call', async () => {
    const grindBridge = new GrindRouteBridge({
      dispatch: makeDispatcher(async () => ({
        status: 200,
        contentType: 'application/json',
        bodyBytes: jsonBytes({ topics: ['t1'] }),
      })),
      isGrindEnabled: () => true,
      verifyPrefixOwnership: () => true,
    })

    const router = new RpcRouter({
      grindRoute: grindBridge,
      pluginAccess: async () => ({
        plugins: [
          {
            id: 'grind',
            installed: true,
            enabled: true,
            remoteEnabled: true,
            status: 'ready',
            capability: PLUGIN_GRIND_CAPABILITY,
          },
        ],
      }),
    })

    const describeResponse = await router.handle(createRpcRequest('harness.transport.describe', {}))
    expect(describeResponse.type).toBe('rpc.response')
    if (describeResponse.type === 'rpc.response') {
      const value = describeResponse.payload as {
        result: {
          capabilities: string[]
          pluginAccess?: { plugins: Array<{ id: string; status: string }> }
        }
      }
      expect(value.result.capabilities).toContain(PLUGIN_GRIND_CAPABILITY)
      expect(value.result.pluginAccess?.plugins).toEqual([
        {
          id: 'grind',
          installed: true,
          enabled: true,
          remoteEnabled: true,
          status: 'ready',
          capability: PLUGIN_GRIND_CAPABILITY,
        },
      ])
    }

    const callResponse = await router.handle(createRpcRequest(PLUGIN_GRIND_RPC_METHOD, {
      method: 'GET',
      path: '/diagnostic-tutor/study/topics',
    }))
    expect(callResponse.type).toBe('rpc.response')
    if (callResponse.type === 'rpc.response') {
      expect((callResponse.payload as { result: unknown }).result).toMatchObject({
        status: 200,
        json: { topics: ['t1'] },
      })
    }
  })
})
