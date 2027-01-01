import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import {
  PluginPlatformBridge,
  PluginPlatformRegistry,
  REMOTE_PLUGIN_CONTRIBUTION_SYMBOL,
} from '../src/plugin-platform/index.js'
import { RemoteRpcCatalog, RemoteRpcPolicy } from '../src/remote-rpc-plugins.js'

const REPO_ROOT = resolve(import.meta.dirname, '../../..')

describe('Plugin Platform E2E — standalone examples & symbol drift guard', () => {
  it('discovers, authorizes, runs full Notes & Todo lifecycle, and revokes examples/dsh-notes-plugin/index.js', async () => {
    const notesSource = readFileSync(resolve(REPO_ROOT, 'examples/dsh-notes-plugin/index.js'), 'utf8')
    // Third-party plugin must have zero imports from DSH Remote private source
    expect(notesSource).not.toMatch(/packages\/plugin|@ds-harness-remote|ds-harness-remote/)

    const mod = await import(resolve(REPO_ROOT, 'examples/dsh-notes-plugin/index.js'))
    const pluginDef = mod.default
    expect(pluginDef?.name).toBe('dsh-notes-plugin')
    expect(typeof pluginDef?.apply).toBe('function')

    const ctx = new Context()
    const loaderOptions = { name: 'dsh-notes-plugin', disabled: false }
    ctx.provide('loader', {
      locate: () => 'entry-dsh-notes',
      resolve: () => ({ options: loaderOptions }),
    })

    const fiber = ctx.plugin((c: Context) => {
      pluginDef.apply(c)
    })

    try {
      await fiber.await()
      const rpcCatalog = new RemoteRpcCatalog(ctx)
      let policy = new RemoteRpcPolicy(
        // Manual allowlist MUST NOT bypass remoteRpcPluginGrants for UI endpoints
        ['ui dsh-notes/describe', 'ui dsh-notes/action/create'],
        [],
        rpcCatalog,
      )
      const registry = new PluginPlatformRegistry(ctx, rpcCatalog, () => policy)
      const bridge = new PluginPlatformBridge(registry, { peerDeviceId: 'peer-e2e' })

      // 1. Fail-closed on discovery — manual remoteRpcAllowlist must NOT bypass plugin grants
      const initialCatalog = await bridge.listCatalog({ includeUnavailable: true })
      const entry = initialCatalog.plugins.find(p => p.pluginId === 'dsh-notes')
      expect(entry).toBeDefined()
      expect(entry?.status).toBe('disabled-on-host')
      expect(entry?.packageName).toBe('dsh-notes-plugin')
      expect(entry?.permissionsSummary?.declaredActions).toEqual(['create', 'delete', 'edit', 'refresh', 'save', 'toggle'])
      expect(entry?.permissionsSummary?.pendingEndpoints).toContain('ui dsh-notes/describe')
      expect(entry?.permissionsSummary?.pendingEndpoints).toContain('ui dsh-notes/action/create')

      await expect(
        bridge.describeUi({ pluginId: 'dsh-notes' }),
      ).rejects.toMatchObject({ code: 'PLUGIN_UNAUTHORIZED' })

      // 2. Grant exact endpoint snapshot via unified remoteRpcPluginGrants
      const snapshotEndpoints = rpcCatalog.list().find(p => p.packageName === 'dsh-notes-plugin')?.endpoints ?? []
      expect(snapshotEndpoints).toEqual([
        'ui dsh-notes/action/create',
        'ui dsh-notes/action/delete',
        'ui dsh-notes/action/edit',
        'ui dsh-notes/action/refresh',
        'ui dsh-notes/action/save',
        'ui dsh-notes/action/toggle',
        'ui dsh-notes/describe',
      ])

      policy = new RemoteRpcPolicy(
        [],
        [{ packageName: 'dsh-notes-plugin', endpoints: snapshotEndpoints }],
        rpcCatalog,
      )
      rpcCatalog.revalidateUi()

      const grantedCatalog = await bridge.listCatalog({ includeUnavailable: true })
      const grantedEntry = grantedCatalog.plugins.find(p => p.pluginId === 'dsh-notes')
      expect(grantedEntry?.status).toBe('ready')
      expect([...(grantedEntry?.permissionsSummary?.grantedEndpoints ?? [])].sort()).toEqual([...snapshotEndpoints].sort())
      expect(grantedEntry?.permissionsSummary?.pendingEndpoints ?? []).toEqual([])

      // 3. Describe home screen
      const homeResp = await bridge.describeUi({ pluginId: 'dsh-notes' })
      expect(homeResp.document.screenId).toBe('home')
      expect(homeResp.document.title).toBe('Notes & Todo')
      expect(homeResp.document.refreshable).toBe(true)
      expect(homeResp.document.headerActions?.length).toBe(1)

      // 4. Create a new note
      const createResp = await bridge.handleAction({
        pluginId: 'dsh-notes',
        screenId: 'home',
        actionId: 'create',
        payload: { title: 'Ship unified PR #95', tag: 'work', body: 'All checks green', done: false },
      })
      expect(createResp.kind).toBe('document')
      if (createResp.kind === 'document') {
        expect(createResp.document.subtitle).toContain('3 items')
      }

      // 5. Toggle existing note completion
      const toggleResp = await bridge.handleAction({
        pluginId: 'dsh-notes',
        screenId: 'home',
        actionId: 'toggle',
        payload: { id: 'note-1' },
      })
      expect(toggleResp.kind).toBe('document')

      // 6. Navigate to edit screen, describe edit screen, and save
      const editNavResp = await bridge.handleAction({
        pluginId: 'dsh-notes',
        screenId: 'home',
        actionId: 'edit',
        payload: { id: 'note-1' },
      })
      expect(editNavResp).toEqual({ kind: 'navigate', screenId: 'edit', params: { id: 'note-1' } })

      const editDoc = await bridge.describeUi({
        pluginId: 'dsh-notes',
        screenId: 'edit',
        params: { id: 'note-1' },
      })
      expect(editDoc.document.screenId).toBe('edit')
      expect(editDoc.document.refreshable).toBe(false)

      const saveResp = await bridge.handleAction({
        pluginId: 'dsh-notes',
        screenId: 'edit',
        actionId: 'save',
        payload: { id: 'note-1', title: 'Updated checklist', tag: 'personal', done: true },
      })
      expect(saveResp.kind).toBe('document')

      // 7. Delete note
      const deleteResp = await bridge.handleAction({
        pluginId: 'dsh-notes',
        screenId: 'home',
        actionId: 'delete',
        payload: { id: 'note-1' },
      })
      expect(deleteResp.kind).toBe('document')
      if (deleteResp.kind === 'document') {
        expect(deleteResp.document.subtitle).toContain('2 items')
      }

      // 8. Undeclared action must fail closed
      await expect(
        bridge.handleAction({
          pluginId: 'dsh-notes',
          screenId: 'home',
          actionId: 'drop-database',
          payload: {},
        }),
      ).rejects.toMatchObject({ code: 'PLUGIN_UNAUTHORIZED' })

      // 9. Revoking grant immediately returns plugin to fail-closed
      policy = new RemoteRpcPolicy([], [], rpcCatalog)
      rpcCatalog.revalidateUi()

      await expect(
        bridge.describeUi({ pluginId: 'dsh-notes' }),
      ).rejects.toMatchObject({ code: 'PLUGIN_UNAUTHORIZED' })
    } finally {
      await fiber.dispose()
    }
  })

  it('preserves upstream examples/dsh-rpc-demo/index.js registration without regression', async () => {
    const mod = await import(resolve(REPO_ROOT, 'examples/dsh-rpc-demo/index.js'))
    const demoPlugin = mod.default
    expect(demoPlugin?.name).toBe('dsh-rpc-demo')

    const registered: unknown[] = []
    const ctx = new Context()
    ctx.provide('typert', {
      register(entry: unknown) {
        registered.push(entry)
      },
    } as never)

    demoPlugin.apply(ctx)
    expect(registered).toHaveLength(1)
    const service = ctx.get('rpcDemo' as never) as { ping?: () => string; hello?: () => string } | undefined
    expect(service?.ping?.()).toBe('pong')
    expect(service?.hello?.()).toBe('Hello from DSH')
  })

  it('keeps REMOTE_PLUGIN_CONTRIBUTION_SYMBOL aligned across code, examples, and docs', () => {
    expect(Symbol.keyFor(REMOTE_PLUGIN_CONTRIBUTION_SYMBOL)).toBe('dsh.remote.plugin.v1')

    const filesToCheck = [
      'examples/dsh-notes-plugin/index.js',
      'examples/dsh-notes-plugin/README.md',
      'docs/plugin-platform.md',
      'docs/protocol.md',
    ]
    for (const rel of filesToCheck) {
      const content = readFileSync(resolve(REPO_ROOT, rel), 'utf8')
      expect(content, `${rel} should reference Symbol.for('dsh.remote.plugin.v1')`).toContain("Symbol.for('dsh.remote.plugin.v1')")
      expect(content, `${rel} must not reference legacy symbol`).not.toContain('ds-harness-remote.pluginContribution.v1')
    }
  })
})
