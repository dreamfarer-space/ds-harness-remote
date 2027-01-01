import { resolve } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import type {
  DeclarativeUiDocument,
  PluginCatalogListResult,
  PluginManifest,
  PluginUiActionResult,
  PluginUiDescribeResult,
} from '@ds-harness-remote/protocol'
import { describe, expect, it, vi } from 'vitest'
import {
  createPluginPlatformAppCenter,
} from '../src/client/plugin-platform.js'

type PluginPlatformReactLike = Parameters<typeof createPluginPlatformAppCenter>[0]
type PluginPlatformAppCenterProps = Parameters<ReturnType<typeof createPluginPlatformAppCenter>>[0]
import {
  PluginPlatformBridge,
  PluginPlatformRegistry,
} from '../src/plugin-platform/index.js'
import { RemoteRpcCatalog, RemoteRpcPolicy } from '../src/remote-rpc-plugins.js'

const REPO_ROOT = resolve(import.meta.dirname, '../../..')

interface VNode {
  type: unknown
  props: Record<string, unknown>
  children: unknown[]
}

/**
 * Minimal deterministic headless React hook/tree runtime for testing
 * `createPluginPlatformAppCenter` behaviorally without extra DOM dependencies.
 */
function mountPluginPlatformAppCenter(initialProps: PluginPlatformAppCenterProps) {
  const states: unknown[] = []
  const refs: Array<{ current: unknown }> = []
  const memos: Array<{ deps?: unknown[]; value: unknown }> = []
  const effects: Array<{ deps?: unknown[]; fn: () => void | (() => void); cleanup?: () => void }> = []
  let hookCursor = 0
  let pendingEffects: Array<{ index: number; fn: () => void | (() => void) }> = []
  let currentProps = initialProps
  let currentTree: unknown = null

  const depsChanged = (prev?: unknown[], next?: unknown[]): boolean => {
    if (!prev || !next) return true
    if (prev.length !== next.length) return true
    for (let i = 0; i < prev.length; i += 1) {
      if (!Object.is(prev[i], next[i])) return true
    }
    return false
  }

  const reactLike: PluginPlatformReactLike = {
    Fragment: Symbol.for('react.fragment'),
    createElement(type: unknown, props?: Record<string, unknown> | null, ...children: unknown[]): VNode {
      return {
        type,
        props: props ?? {},
        children: children.flat(Infinity).filter(c => c !== null && c !== undefined && c !== false),
      }
    },
    useState<T>(initial: T | (() => T)): [T, (next: T | ((prev: T) => T)) => void] {
      const idx = hookCursor++
      if (!(idx in states)) {
        states[idx] = typeof initial === 'function' ? (initial as () => T)() : initial
      }
      const setState = (next: T | ((prev: T) => T)) => {
        const prev = states[idx] as T
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
        if (!Object.is(prev, resolved)) {
          states[idx] = resolved
          render()
        }
      }
      return [states[idx] as T, setState]
    },
    useEffect(fn: () => void | (() => void), deps?: unknown[]): void {
      const idx = hookCursor++
      const prev = effects[idx]
      if (!prev || depsChanged(prev.deps, deps)) {
        effects[idx] = { deps, fn, cleanup: prev?.cleanup }
        pendingEffects.push({ index: idx, fn })
      }
    },
    useCallback<T>(fn: T, deps: unknown[]): T {
      return reactLike.useMemo(() => fn, deps)
    },
    useMemo<T>(factory: () => T, deps: unknown[]): T {
      const idx = hookCursor++
      const prev = memos[idx]
      if (!prev || depsChanged(prev.deps, deps)) {
        const value = factory()
        memos[idx] = { deps, value }
        return value
      }
      return prev.value as T
    },
    useRef<T>(initial: T): { current: T } {
      const idx = hookCursor++
      if (!refs[idx]) {
        refs[idx] = { current: initial }
      }
      return refs[idx] as { current: T }
    },
    useSyncExternalStore<T>(_subscribe: (onStoreChange: () => void) => () => void, getSnapshot: () => T): T {
      return getSnapshot()
    },
  }

  const Component = createPluginPlatformAppCenter(reactLike)

  const render = () => {
    hookCursor = 0
    pendingEffects = []
    currentTree = Component(currentProps)
    const toRun = pendingEffects
    pendingEffects = []
    for (const item of toRun) {
      effects[item.index]?.cleanup?.()
      const cleanup = item.fn()
      if (typeof cleanup === 'function') {
        effects[item.index]!.cleanup = cleanup
      } else {
        effects[item.index]!.cleanup = undefined
      }
    }
  }

  const prevDocument = (globalThis as { document?: unknown }).document
  if (typeof prevDocument === 'undefined') {
    ;(globalThis as { document?: unknown }).document = {
      addEventListener: () => {},
      removeEventListener: () => {},
    }
  }

  render()

  const collectText = (node: unknown): string => {
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    if (!node || typeof node !== 'object') return ''
    if (Array.isArray(node)) return node.map(collectText).join('')
    const v = node as VNode
    return v.children.map(collectText).join('')
  }

  const findAll = (predicate: (node: VNode) => boolean, root: unknown = currentTree): VNode[] => {
    const out: VNode[] = []
    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object') return
      if (Array.isArray(node)) {
        for (const child of node) walk(child)
        return
      }
      const v = node as VNode
      if (predicate(v)) out.push(v)
      for (const child of v.children) walk(child)
    }
    walk(root)
    return out
  }

  const flush = async (ticks = 3) => {
    for (let i = 0; i < ticks; i += 1) {
      await new Promise(resolve => setTimeout(resolve, 0))
    }
  }

  return {
    getTree: () => currentTree,
    getText: () => collectText(currentTree),
    findAll,
    findButton: (labelSubstr: string) =>
      findAll(n => n.type === 'button' && collectText(n).includes(labelSubstr)),
    rerender: (nextProps: PluginPlatformAppCenterProps) => {
      currentProps = nextProps
      render()
    },
    unmount: () => {
      for (const eff of effects) eff?.cleanup?.()
    },
    flush,
  }
}

describe('PC Client Mode PluginPlatformAppCenter behavioral runtime tests', () => {
  it('completes full Notes & Todo flow including post-navigate consecutive save (P1-1, P1-2, P1-3)', async () => {
    const mod = await import(resolve(REPO_ROOT, 'examples/dsh-notes-plugin/index.js'))
    const pluginDef = mod.default
    const ctx = new Context()
    ctx.provide('loader', {
      locate: () => 'entry-pc-notes',
      resolve: () => ({ options: { name: 'dsh-notes-plugin', disabled: false } }),
    })
    const fiber = ctx.plugin((c: Context) => {
      pluginDef.apply(c)
    })

    try {
      await fiber.await()
      const rpcCatalog = new RemoteRpcCatalog(ctx)
      let policy = new RemoteRpcPolicy([], [], rpcCatalog)
      const registry = new PluginPlatformRegistry(ctx, rpcCatalog, () => policy)
      const snapshotEndpoints = rpcCatalog.list().find(p => p.packageName === 'dsh-notes-plugin')?.endpoints ?? []
      policy = new RemoteRpcPolicy(
        [],
        [{ packageName: 'dsh-notes-plugin', endpoints: snapshotEndpoints }],
        rpcCatalog,
      )
      rpcCatalog.revalidateUi()
      const bridge = new PluginPlatformBridge(registry, { peerDeviceId: 'pc-client-1' })

      const rpcCalls: Array<{ method: string; params: unknown }> = []
      const control = vi.fn(async (method: string, params?: unknown) => {
        rpcCalls.push({ method, params })
        if (method === 'pluginPlatform.catalog.list') return bridge.listCatalog(params)
        if (method === 'pluginPlatform.ui.describe') return bridge.describeUi(params)
        if (method === 'pluginPlatform.ui.action') return bridge.handleAction(params)
        throw new Error(`Unexpected RPC: ${method}`)
      }) as unknown as PluginPlatformAppCenterProps['control']

      const t = (key: string) => key

      const app = mountPluginPlatformAppCenter({
        open: true,
        hostId: 'host-mac-1',
        hostName: 'Mac Studio',
        connectionKey: 'host-mac-1::conn-1',
        control,
        t,
        onClose: vi.fn(),
      })

      await app.flush()
      expect(app.getText()).toContain('Notes & Todo')

      // 1. Open Notes & Todo plugin
      const openBtn = app.findButton('pluginPlatformOpen')[0]
      expect(openBtn).toBeDefined()
      ;(openBtn!.props.onClick as () => void)()
      await app.flush()
      expect(app.getText()).toContain('2 items')

      // 2. Click Edit on note-1 (triggers navigate action -> loadScreen('edit', { id: 'note-1' }))
      const editBtn = app.findButton('Edit')[0]
      expect(editBtn).toBeDefined()
      ;(editBtn!.props.onClick as () => void)()
      await app.flush()

      // Verify we navigated to the Edit screen
      expect(app.getText()).toContain('Edit Note')

      // 3. P1-2 CRITICAL REGRESSION CHECK: Submit button must NOT be stuck disabled after navigate!
      const saveBtn = app.findButton('Save Changes')[0]
      expect(saveBtn).toBeDefined()
      expect(saveBtn!.props.disabled).toBeFalsy()

      // Edit title input and submit the form immediately (consecutive action after navigate!)
      const titleInput = app.findAll(n => n.type === 'input' && n.props.type === 'text')[0]
      expect(titleInput).toBeDefined()
      ;(titleInput!.props.onChange as (e: { target: { value: string } }) => void)({
        target: { value: 'PC Saved After Navigate' },
      })

      const formNode = app.findAll(n => n.type === 'form')[0]
      expect(formNode).toBeDefined()
      ;(formNode!.props.onSubmit as (e: { preventDefault: () => void }) => void)({
        preventDefault: () => {},
      })
      await app.flush()

      // Verify save action was actually dispatched with flat payload + bound form.payload.id
      const saveCall = rpcCalls.find(
        c => c.method === 'pluginPlatform.ui.action' && (c.params as { actionId?: string })?.actionId === 'save',
      )
      expect(saveCall).toBeDefined()
      expect((saveCall!.params as { payload?: Record<string, unknown> }).payload).toMatchObject({
        id: 'note-1',
        title: 'PC Saved After Navigate',
      })
      expect((saveCall!.params as { payload?: Record<string, unknown> }).payload).not.toHaveProperty('formId')
      expect((saveCall!.params as { payload?: Record<string, unknown> }).payload).not.toHaveProperty('values')
      expect(app.getText()).toContain('PC Saved After Navigate')

      app.unmount()
    } finally {
      await fiber.dispose()
    }
  })

  it('isolates state across same-name different hostId switches, same-Host reconnects, and revocation (P2-2)', async () => {
    let resolveHostADescribe: ((val: PluginUiDescribeResult) => void) | undefined
    const manifestA: PluginManifest = {
      pluginId: 'host-a-notes',
      displayName: 'Host A Notes',
      version: '1.0.0',
      status: 'ready',
      uiMode: 'declarative-native',
      capabilities: ['declarative-ui.v1'],
      entryScreen: 'home',
      permissionsSummary: { readOnly: false, declaredActions: ['ping'] },
    }
    const manifestB: PluginManifest = {
      pluginId: 'host-b-tools',
      displayName: 'Host B Tools',
      version: '1.0.0',
      status: 'ready',
      uiMode: 'declarative-native',
      capabilities: ['declarative-ui.v1'],
      entryScreen: 'home',
      permissionsSummary: { readOnly: true, declaredActions: [] },
    }

    let currentHost = 'host-1'
    let revokedOnHostB = false
    const control = vi.fn(async (method: string, params?: unknown) => {
      if (method === 'pluginPlatform.catalog.list') {
        if (currentHost === 'host-1') {
          return { version: 1, revision: 1, updatedAt: 1000, plugins: [manifestA] } satisfies PluginCatalogListResult
        }
        return {
          version: 1,
          revision: revokedOnHostB ? 2 : 1,
          updatedAt: 2000,
          plugins: revokedOnHostB
            ? [{ ...manifestB, status: 'disabled-on-host' as const }]
            : [manifestB],
        } satisfies PluginCatalogListResult
      }
      if (method === 'pluginPlatform.ui.describe') {
        const req = params as { pluginId: string }
        if (req.pluginId === 'host-a-notes') {
          return new Promise<PluginUiDescribeResult>(resolve => {
            resolveHostADescribe = resolve
          })
        }
        const doc: DeclarativeUiDocument = {
          version: 1,
          screenId: 'home',
          title: 'Host B Tools Home',
          nodes: [{ type: 'text', content: 'Welcome to Host B' }],
        }
        return { pluginId: 'host-b-tools', document: doc } satisfies PluginUiDescribeResult
      }
      return { kind: 'noop' } satisfies PluginUiActionResult
    }) as unknown as PluginPlatformAppCenterProps['control']

    const onClose = vi.fn()
    const t = (key: string) => key
    const app = mountPluginPlatformAppCenter({
      open: true,
      hostId: 'host-1',
      hostName: 'Shared Name Mac',
      connectionKey: 'host-1::conn-1',
      control,
      t,
      onClose,
    })

    await app.flush()
    expect(app.getText()).toContain('Host A Notes')

    // Start opening Host A's plugin (leaves describeUi in flight)
    ;(app.findButton('pluginPlatformOpen')[0]!.props.onClick as () => void)()
    await app.flush()

    // Switch to a DIFFERENT Host that has the EXACT SAME hostName!
    currentHost = 'host-2'
    app.rerender({
      open: true,
      hostId: 'host-2',
      hostName: 'Shared Name Mac',
      connectionKey: 'host-2::conn-1',
      control,
      t,
      onClose,
    })
    await app.flush()

    // Host A's late describeUi resolves now — must be discarded!
    resolveHostADescribe?.({
      pluginId: 'host-a-notes',
      document: {
        version: 1,
        screenId: 'home',
        title: 'STALE HOST A SCREEN',
        nodes: [{ type: 'text', content: 'LEAKED' }],
      },
    })
    await app.flush()

    expect(app.getText()).toContain('Host B Tools')
    expect(app.getText()).not.toContain('STALE HOST A SCREEN')
    expect(app.getText()).not.toContain('LEAKED')

    // Open Host B's plugin
    ;(app.findButton('pluginPlatformOpen')[0]!.props.onClick as () => void)()
    await app.flush()
    expect(app.getText()).toContain('Host B Tools Home')

    // Same Host reconnect (same hostId & hostName, new connectionKey) must reset open view
    app.rerender({
      open: true,
      hostId: 'host-2',
      hostName: 'Shared Name Mac',
      connectionKey: 'host-2::conn-2',
      control,
      t,
      onClose,
    })
    await app.flush()
    expect(app.getText()).not.toContain('Host B Tools Home')
    expect(app.getText()).toContain('Host B Tools')

    // Open Host B's plugin again, then revoke it and refresh catalog -> must auto-reset active plugin view
    ;(app.findButton('pluginPlatformOpen')[0]!.props.onClick as () => void)()
    await app.flush()
    expect(app.getText()).toContain('Host B Tools Home')

    revokedOnHostB = true
    app.rerender({
      open: true,
      hostId: 'host-2',
      hostName: 'Shared Name Mac',
      connectionKey: 'host-2::conn-3',
      control,
      t,
      onClose,
    })
    await app.flush()
    expect(app.getText()).not.toContain('Host B Tools Home')
    expect(app.getText()).toContain('pluginPlatformGroupDisabled')

    app.unmount()
  })
})
