import { describe, expect, it } from 'vitest'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'
import {
  DECLARATIVE_UI_SCHEMA_VERSION,
  MAX_DECLARATIVE_UI_DEPTH,
  MAX_DECLARATIVE_UI_NODES,
  MAX_PLUGIN_CATALOG_ENTRIES,
  PLUGIN_DECLARATIVE_UI_CAPABILITY,
  PLUGIN_PLATFORM_CAPABILITY,
  PLUGIN_PLATFORM_METHODS,
  formatPluginUiActionEndpoint,
  formatPluginUiDescribeEndpoint,
  harnessTransportDescriptionSchema,
  isValidPluginUiEndpoint,
  parseDeclarativeUiDocument,
  parsePluginCatalogListRequest,
  parsePluginCatalogListResult,
  parsePluginCatalogSummary,
  parsePluginManifest,
  parsePluginUiActionRequest,
  parsePluginUiActionResult,
  parsePluginUiDescribeRequest,
  parsePluginUiDescribeResult,
  parsePluginUiEndpoint,
  rpcMethods,
  rpcRequestPayloadSchema,
  type DeclarativeUiDocument,
  type PluginManifest,
} from '../src/index.js'

function makeManifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
  return {
    pluginId: 'notes-helper',
    packageName: 'dsh-notes-helper',
    displayName: 'Notes Helper',
    description: 'Browse and update host notes safely.',
    version: '1.2.0',
    uiProtocolVersion: 1,
    icon: 'notebook',
    category: 'productivity',
    status: 'ready',
    uiMode: 'declarative-native',
    capabilities: [PLUGIN_DECLARATIVE_UI_CAPABILITY],
    permissionsSummary: {
      readOnly: false,
      declaredActions: ['note.create', 'note.delete'],
      grantedEndpoints: ['ui notes-helper/describe', 'ui notes-helper/action/note.create'],
      pendingEndpoints: ['ui notes-helper/action/note.delete'],
      scopes: ['notes.read', 'notes.write'],
      notes: 'Accesses local notes plugin endpoints only.',
    },
    badge: { count: 3, tone: 'info' },
    entryScreen: 'home',
    ...overrides,
  }
}

function makeDocument(overrides: Partial<DeclarativeUiDocument> = {}): DeclarativeUiDocument {
  return {
    version: DECLARATIVE_UI_SCHEMA_VERSION,
    screenId: 'home',
    title: 'Notes Helper',
    subtitle: 'Synced on Host',
    refreshable: true,
    headerActions: [
      {
        type: 'action-button',
        id: 'refresh-btn',
        label: 'Refresh',
        actionId: 'notes.refresh',
        variant: 'secondary',
      },
    ],
    nodes: [
      { type: 'banner', variant: 'info', title: 'Connected', message: 'Plugin is ready.' },
      { type: 'text', content: 'Overview', tone: 'muted', size: 'sm', weight: 'medium' },
      { type: 'markdown', content: '## Summary\n- All notes indexed' },
      { type: 'badge', label: 'Synced', tone: 'success' },
      { type: 'metric', label: 'Total Notes', value: '42', delta: '+3', tone: 'info' },
      { type: 'key-value', items: [{ key: 'Mode', value: 'Local', monospace: true }] },
      { type: 'progress', label: 'Indexing', value: 75, max: 100 },
      { type: 'divider', label: 'Items' },
      {
        type: 'list',
        items: [
          {
            id: 'note-1',
            title: 'Architecture Plan',
            subtitle: 'Updated 5m ago',
            badge: { label: 'Pinned', tone: 'warning' },
            action: { actionId: 'note.open', payload: { noteId: 'note-1' } },
          },
        ],
      },
      {
        type: 'section',
        title: 'Quick Create',
        children: [
          {
            type: 'card',
            title: 'New Note',
            children: [
              {
                type: 'form',
                formId: 'create-note',
                submitActionId: 'note.create',
                submitLabel: 'Save',
                submitVariant: 'primary',
                fields: [
                  { name: 'title', type: 'text', label: 'Title', required: true, minLength: 2, maxLength: 80 },
                  { name: 'body', type: 'textarea', label: 'Body', rows: 4, maxLength: 2000 },
                  { name: 'priority', type: 'number', label: 'Priority', min: 1, max: 5, defaultValue: 3 },
                  {
                    name: 'folder',
                    type: 'select',
                    label: 'Folder',
                    options: [{ value: 'work', label: 'Work' }, { value: 'personal', label: 'Personal' }],
                    defaultValue: 'work',
                  },
                  { name: 'pinned', type: 'toggle', label: 'Pin note', defaultValue: false },
                ],
              },
            ],
          },
        ],
      },
      {
        type: 'tabs',
        activeTabId: 'recent',
        tabs: [
          {
            id: 'recent',
            label: 'Recent',
            children: [{ type: 'empty-state', icon: 'inbox', title: 'No drafts' }],
          },
        ],
      },
    ],
    footerActions: [
      {
        type: 'action-button',
        label: 'Clear Cache',
        actionId: 'cache.clear',
        variant: 'danger',
        confirm: {
          title: 'Clear plugin cache?',
          message: 'Cached entries will be rebuilt on next refresh.',
          confirmLabel: 'Clear',
          cancelLabel: 'Cancel',
        },
      },
    ],
    ...overrides,
  }
}

describe('plugin platform protocol registration & transport describe compatibility', () => {
  it('registers plugin.platform.v1 capability and the three declarative UI RPC methods (without duplicate plugin.rpc.call)', () => {
    expect(PLUGIN_PLATFORM_CAPABILITY).toBe('plugin.platform.v1')
    expect(PLUGIN_PLATFORM_METHODS).toEqual(['plugin.catalog.list', 'plugin.ui.describe', 'plugin.ui.action'])
    expect(rpcMethods).not.toContain('plugin.rpc.call')
    for (const method of PLUGIN_PLATFORM_METHODS) {
      expect(rpcMethods).toContain(method)
      expect(() => rpcRequestPayloadSchema.parse({ method, params: {} })).not.toThrow()
    }
  })

  it('keeps harness.transport.describe backward compatible with legacy Hosts and validates optional pluginCatalog', () => {
    const legacy = harnessTransportDescriptionSchema.parse({
      capabilities: ['harness.remote.v3', 'plugin.route.v1'],
    })
    expect(legacy.pluginCatalog).toBeUndefined()

    const modern = harnessTransportDescriptionSchema.parse({
      capabilities: ['harness.remote.v3', PLUGIN_PLATFORM_CAPABILITY],
      pluginCatalog: {
        version: 1,
        revision: 4,
        updatedAt: 1_786_000_000_000,
        plugins: [makeManifest()],
      },
    })
    expect(modern.pluginCatalog?.plugins).toHaveLength(1)
    expect(modern.pluginCatalog?.plugins[0]?.pluginId).toBe('notes-helper')
  })
})

describe('plugin manifest & catalog security validation', () => {
  it('validates plugin manifests and rejects invalid slugs, unsafe icons, secret/path leaks, and prototype pollution', async () => {
    expect(parsePluginManifest(makeManifest()).pluginId).toBe('notes-helper')

    const protoPolluted = JSON.parse(
      JSON.stringify(makeManifest()).replace('{"pluginId"', '{"__proto__":{"admin":true},"pluginId"'),
    ) as unknown

    await runScenarios([
      {
        name: 'rejects uppercase or traversal pluginId',
        run: () => {
          expect(() => parsePluginManifest(makeManifest({ pluginId: 'Notes/../../etc' }))).toThrow()
          expect(() => parsePluginManifest(makeManifest({ pluginId: 'UPPERCASE' }))).toThrow()
          expect(() => parsePluginManifest(makeManifest({ pluginId: '' }))).toThrow()
        },
      },
      {
        name: 'rejects external URLs or scripts in icon',
        run: () => {
          expect(() => parsePluginManifest(makeManifest({ icon: 'https://evil.example/icon.png' }))).toThrow()
          expect(() => parsePluginManifest(makeManifest({ icon: 'javascript:alert(1)' }))).toThrow()
          expect(() => parsePluginManifest(makeManifest({ icon: '<svg onload=alert(1)>' }))).toThrow()
        },
      },
      {
        name: 'rejects secrets, tokens, and host absolute paths in permissionsSummary',
        run: () => {
          expect(() => parsePluginManifest(makeManifest({
            permissionsSummary: { notes: 'Uses Bearer eyJhbGciOiJIUzI1NiJ9.secret' },
          }))).toThrow()
          expect(() => parsePluginManifest(makeManifest({
            permissionsSummary: { notes: 'Reads /Users/alice/.ssh/id_rsa' },
          }))).toThrow()
          expect(() => parsePluginManifest(makeManifest({
            permissionsSummary: { notes: 'Reads C:\\Users\\alice\\secrets.txt' },
          }))).toThrow()
          expect(() => parsePluginManifest(makeManifest({
            permissionsSummary: { grantedEndpoints: ['ui notes-helper/describe Bearer eyJhbGciOiJIUzI1NiJ9.secret'] },
          }))).toThrow()
        },
      },
      {
        name: 'rejects unknown sensitive keys and prototype pollution keys',
        run: () => {
          expect(() => parsePluginManifest({ ...makeManifest(), apiKey: 'sk-1234567890' })).toThrow()
          expect(() => parsePluginManifest({ ...makeManifest(), localPath: '/etc/passwd' })).toThrow()
          expect(() => parsePluginManifest(protoPolluted)).toThrow()
        },
      },
      {
        name: 'enforces MAX_PLUGIN_CATALOG_ENTRIES and unique pluginId',
        run: () => {
          const tooMany = Array.from({ length: MAX_PLUGIN_CATALOG_ENTRIES + 1 }, (_, index) =>
            makeManifest({ pluginId: `plugin-${index}` }),
          )
          expect(parsePluginCatalogSummary({ version: 1, plugins: tooMany })).toBeUndefined()
          expect(() => parsePluginCatalogListResult({
            version: 1,
            revision: 1,
            updatedAt: 1000,
            plugins: [makeManifest({ pluginId: 'dup' }), makeManifest({ pluginId: 'dup' })],
          })).toThrow()
        },
      },
    ])
  })
})

describe('declarative native UI schema validation & safety bounds', () => {
  it('accepts a complete cross-platform declarative UI document with all primitive nodes', () => {
    const parsed = parseDeclarativeUiDocument(makeDocument())
    expect(parsed.version).toBe(1)
    expect(parsed.nodes).toHaveLength(11)
    expect(parsed.headerActions).toHaveLength(1)
    expect(parsed.footerActions).toHaveLength(1)
  })

  it('downgrades unknown slug node types safely while failing closed on malformed known nodes and executable markup', async () => {
    await runScenarios([
      {
        name: 'downgrades unrecognized slug node type to unknown fallback node',
        run: () => {
          const doc = parseDeclarativeUiDocument({
            version: 1,
            screenId: 'home',
            title: 'Future Plugin',
            nodes: [
              {
                type: 'sparkline-chart',
                id: 'chart-1',
                fallbackText: 'Upgrade app to view chart',
                points: [1, 2, 3],
              },
            ],
          })
          expect(doc.nodes).toEqual([
            {
              type: 'unknown',
              id: 'chart-1',
              originalType: 'sparkline-chart',
              fallbackText: 'Upgrade app to view chart',
            },
          ])
        },
      },
      {
        name: 'rejects unknown node when allowUnknownNodes is false',
        run: () => {
          expect(() => parseDeclarativeUiDocument({
            version: 1,
            screenId: 'home',
            title: 'Strict',
            nodes: [{ type: 'sparkline-chart' }],
          }, { allowUnknownNodes: false })).toThrow()
        },
      },
      {
        name: 'rejects script/HTML injection and inline event handlers in text/markdown',
        run: () => {
          expect(() => parseDeclarativeUiDocument(makeDocument({
            nodes: [{ type: 'markdown', content: 'Hello <script>alert(1)</script>' }],
          }))).toThrow()
          expect(() => parseDeclarativeUiDocument(makeDocument({
            nodes: [{ type: 'text', content: 'Click javascript:alert(1)' }],
          }))).toThrow()
          expect(() => parseDeclarativeUiDocument(makeDocument({
            nodes: [{ type: 'markdown', content: '<img src=x onerror=alert(1)>' }],
          }))).toThrow()
        },
      },
      {
        name: 'enforces MAX_DECLARATIVE_UI_NODES ceiling',
        run: () => {
          const nodes = Array.from({ length: MAX_DECLARATIVE_UI_NODES + 1 }, (_, i) => ({
            type: 'text',
            content: `line ${i}`,
          }))
          expect(() => parseDeclarativeUiDocument({
            version: 1,
            screenId: 'big',
            title: 'Too Many Nodes',
            nodes,
          })).toThrow(/maximum node count/i)
        },
      },
      {
        name: 'enforces MAX_DECLARATIVE_UI_DEPTH ceiling',
        run: () => {
          let nested: Record<string, unknown> = { type: 'text', content: 'leaf' }
          for (let depth = 0; depth <= MAX_DECLARATIVE_UI_DEPTH; depth += 1) {
            nested = { type: 'section', children: [nested] }
          }
          expect(() => parseDeclarativeUiDocument({
            version: 1,
            screenId: 'deep',
            title: 'Too Deep',
            nodes: [nested],
          })).toThrow(/maximum depth/i)
        },
      },
      {
        name: 'rejects prototype pollution keys inside action payloads',
        run: () => {
          const pollutedDoc = JSON.parse(
            '{"version":1,"screenId":"home","title":"T","nodes":[{"type":"action-button","label":"Go","actionId":"go","payload":{"__proto__":{"polluted":true}}}]}',
          ) as unknown
          expect(() => parseDeclarativeUiDocument(pollutedDoc)).toThrow()
        },
      },
      {
        name: 'accepts bounded form.payload for resource binding and rejects prototype pollution inside form.payload',
        run: () => {
          const validDoc = parseDeclarativeUiDocument({
            version: 1,
            screenId: 'edit',
            title: 'Edit Note',
            nodes: [{
              type: 'form',
              formId: 'edit-note',
              submitActionId: 'save',
              payload: { id: 'note-1', version: 2 },
              fields: [{ name: 'title', label: 'Title', type: 'text', required: true }],
            }],
          })
          expect(validDoc.nodes?.[0]).toMatchObject({
            type: 'form',
            formId: 'edit-note',
            payload: { id: 'note-1', version: 2 },
          })

          const pollutedForm = JSON.parse(
            '{"version":1,"screenId":"edit","title":"T","nodes":[{"type":"form","formId":"f1","submitActionId":"save","payload":{"__proto__":{"polluted":true}},"fields":[{"name":"title","label":"Title","type":"text"}]}]}',
          ) as unknown
          expect(() => parseDeclarativeUiDocument(pollutedForm)).toThrow()
        },
      },
    ])
  })

  it('validates all PluginUiActionResult variants', () => {
    expect(parsePluginUiActionResult({ kind: 'document', document: makeDocument() }).kind).toBe('document')
    expect(parsePluginUiActionResult({
      kind: 'patch',
      screenId: 'home',
      nodes: [{ type: 'text', content: 'Updated' }],
      toast: { message: 'Saved', tone: 'success' },
    }).kind).toBe('patch')
    expect(parsePluginUiActionResult({
      kind: 'navigate',
      screenId: 'detail',
      params: { itemId: 'abc', page: 2, compact: true },
    }).kind).toBe('navigate')
    expect(parsePluginUiActionResult({
      kind: 'toast',
      toast: { message: 'Done', tone: 'info' },
    }).kind).toBe('toast')
    expect(parsePluginUiActionResult({
      kind: 'open-harness-session',
      sessionId: 'ses-123',
      backend: 'harness',
    }).kind).toBe('open-harness-session')
    expect(parsePluginUiActionResult({ kind: 'noop' }).kind).toBe('noop')
    expect(() => parsePluginUiActionResult({ kind: 'eval-js', code: 'alert(1)' })).toThrow()
  })
})

describe('plugin lifecycle & bridge RPC contracts', () => {
  it('validates plugin.catalog.list, plugin.ui.describe, and plugin.ui.action requests/responses', () => {
    expect(parsePluginCatalogListRequest({})).toEqual({})
    expect(parsePluginUiDescribeRequest({
      pluginId: 'notes-helper',
      screenId: 'home',
      params: { filter: 'pinned', limit: 20, archived: false },
    }).pluginId).toBe('notes-helper')
    expect(parsePluginUiDescribeResult({
      pluginId: 'notes-helper',
      document: makeDocument(),
      updatedAt: 1_786_000_000_000,
    }).document.screenId).toBe('home')
    expect(parsePluginUiActionRequest({
      pluginId: 'notes-helper',
      screenId: 'home',
      actionId: 'note.create',
      payload: { title: 'Hello' },
      idempotencyKey: 'idem-01',
    }).idempotencyKey).toBe('idem-01')
  })

  it('validates exact declarative UI endpoint snapshot keys and rejects wildcards or prototype keys', () => {
    const describeKey = formatPluginUiDescribeEndpoint('notes-helper')
    const actionKey = formatPluginUiActionEndpoint('notes-helper', 'note.create')
    expect(describeKey).toBe('ui notes-helper/describe')
    expect(actionKey).toBe('ui notes-helper/action/note.create')
    expect(parsePluginUiEndpoint(describeKey)).toEqual({ kind: 'describe', pluginId: 'notes-helper' })
    expect(parsePluginUiEndpoint(actionKey)).toEqual({ kind: 'action', pluginId: 'notes-helper', actionId: 'note.create' })
    expect(isValidPluginUiEndpoint(describeKey)).toBe(true)
    expect(isValidPluginUiEndpoint(actionKey)).toBe(true)

    for (const invalid of [
      '',
      'ui notes-helper',
      'ui notes-helper/*',
      'ui notes-helper/action/*',
      'ui notes-helper/action/a/b',
      'ui __proto__/describe',
      'ui notes-helper/action/constructor',
      'ui UPPER/describe',
      'rpc notes-helper/describe',
    ]) {
      expect(isValidPluginUiEndpoint(invalid)).toBe(false)
      expect(parsePluginUiEndpoint(invalid)).toBeUndefined()
    }
  })
})
