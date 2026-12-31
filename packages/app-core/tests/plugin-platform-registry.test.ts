import { describe, expect, it, vi } from 'vitest'
import type { ResolvedHostPluginCatalog } from '@ds-harness-remote/client-core'
import type { PluginManifest } from '@ds-harness-remote/protocol'

vi.mock('lucide-react-native', () => {
  const names = [
    'Activity', 'AlertTriangle', 'BarChart3', 'BookOpen', 'Bot', 'CheckCircle2',
    'Clock', 'Code2', 'Database', 'Edit3', 'ExternalLink', 'FileText', 'Folder',
    'Globe', 'GraduationCap', 'Info', 'Layers', 'List', 'Lock', 'MessageSquare',
    'Play', 'Plus', 'Puzzle', 'RefreshCw', 'Search', 'Settings', 'Shield',
    'Sparkles', 'Terminal', 'Trash2', 'Wrench', 'Zap',
  ]
  const mod: Record<string, () => null> = {}
  for (const name of names) {
    mod[name] = () => null
  }
  return mod
})

import { Puzzle } from 'lucide-react-native'
import {
  DS_BOT_PLUGIN_ID,
  buildAppCenterCatalog,
  clientPluginRegistry,
  createClientPluginRegistry,
  createLegacyDsBotManifest,
  resolvePluginDispatch,
} from '../src/plugins/registry'
import { resolvePluginIcon } from '../src/screens/plugin-platform/icon-map'

function makeManifest(overrides: Partial<PluginManifest> = {}): PluginManifest {
  return {
    pluginId: 'dsh-grind',
    displayName: 'DSH Grind',
    description: 'Practice coding problems',
    version: '1.0.0',
    icon: 'code',
    category: 'learning',
    uiMode: 'declarative-native',
    status: 'ready',
    entryScreen: 'home',
    capabilities: ['declarative-ui.v1'],
    permissionsSummary: {
      readOnly: true,
      allowedMethods: ['GET'],
      allowedPathPrefixes: ['/api/grind'],
    },
    ...overrides,
  }
}

describe('ClientPluginRegistry & App Center dispatch', () => {
  it('routes built-in ds-bot to custom-native without breaking existing Bot flow', () => {
    const openDsBot = vi.fn()
    const openDeclarativePlugin = vi.fn()
    const dsBotManifest = createLegacyDsBotManifest()

    const launchContext = {
      manifest: dsBotManifest,
      openDsBot,
      openDeclarativePlugin,
    }
    const target = resolvePluginDispatch(dsBotManifest, clientPluginRegistry, launchContext)
    expect(target.kind).toBe('custom-native')
    if (target.kind === 'custom-native') {
      target.entry.launch(launchContext)
    }
    expect(openDsBot).toHaveBeenCalledTimes(1)
    expect(openDeclarativePlugin).not.toHaveBeenCalled()
  })

  it('auto-dispatches unregistered declarative-native and hybrid plugins to the universal host', () => {
    const registry = createClientPluginRegistry()

    const grindTarget = resolvePluginDispatch(
      makeManifest({ pluginId: 'dsh-grind', uiMode: 'declarative-native', status: 'ready' }),
      registry,
    )
    expect(grindTarget.kind).toBe('declarative-native')

    const hybridTarget = resolvePluginDispatch(
      makeManifest({ pluginId: 'dsh-notes', uiMode: 'hybrid', status: 'ready' }),
      registry,
    )
    expect(hybridTarget.kind).toBe('declarative-native')
  })

  it('blocks non-ready plugins regardless of UI mode or custom-native registration', () => {
    const registry = createClientPluginRegistry()
    const statuses: Array<PluginManifest['status']> = [
      'disabled-on-host',
      'host-upgrade-required',
      'unavailable',
      'error',
    ]

    for (const status of statuses) {
      const target = resolvePluginDispatch(
        makeManifest({ pluginId: DS_BOT_PLUGIN_ID, uiMode: 'custom-native', status }),
        registry,
      )
      expect(target.kind).toBe('blocked')
      if (target.kind === 'blocked') {
        expect(target.reason).toBe(status)
      }
    }
  })

  it('blocks unregistered custom-native-only plugins cleanly', () => {
    const registry = createClientPluginRegistry()
    const target = resolvePluginDispatch(
      makeManifest({ pluginId: 'vendor-native-only', uiMode: 'custom-native', status: 'ready' }),
      registry,
    )
    expect(target.kind).toBe('blocked')
    if (target.kind === 'blocked') {
      expect(target.reason).toBe('unavailable')
    }
  })

  it('builds App Center catalog with deterministic status grouping and legacy Host DS Bot preservation', () => {
    const legacyCatalog: ResolvedHostPluginCatalog = {
      supported: false,
      legacyHost: true,
      plugins: [],
    }
    const legacyView = buildAppCenterCatalog(legacyCatalog, { includeLegacyDsBot: true })
    expect(legacyView.legacyHost).toBe(true)
    expect(legacyView.supported).toBe(false)
    expect(legacyView.grouped.ready.map(p => p.pluginId)).toEqual([DS_BOT_PLUGIN_ID])

    const modernCatalog: ResolvedHostPluginCatalog = {
      supported: true,
      legacyHost: false,
      revision: 7,
      updatedAt: 1700000000000,
      plugins: [
        makeManifest({ pluginId: 'plugin-err', displayName: 'Err', status: 'error' }),
        makeManifest({ pluginId: 'dsh-grind', displayName: 'Grind', status: 'ready' }),
        makeManifest({ pluginId: 'plugin-disabled', displayName: 'Disabled', status: 'disabled-on-host' }),
        makeManifest({ pluginId: 'plugin-upgrade', displayName: 'Upgrade', status: 'host-upgrade-required' }),
        makeManifest({ pluginId: 'plugin-down', displayName: 'Down', status: 'unavailable' }),
        createLegacyDsBotManifest(),
      ],
    }

    const modernView = buildAppCenterCatalog(modernCatalog, { includeLegacyDsBot: true })
    expect(modernView.revision).toBe(7)
    // DS Bot is already present in modernCatalog so it must not be duplicated
    expect(modernView.plugins.filter(p => p.pluginId === DS_BOT_PLUGIN_ID)).toHaveLength(1)
    expect(modernView.grouped.ready.map(p => p.pluginId)).toEqual([DS_BOT_PLUGIN_ID, 'dsh-grind'])
    expect(modernView.grouped.disabledOnHost.map(p => p.pluginId)).toEqual(['plugin-disabled'])
    expect(modernView.grouped.hostUpgradeRequired.map(p => p.pluginId)).toEqual(['plugin-upgrade'])
    expect(modernView.grouped.unavailable.map(p => p.pluginId)).toEqual(['plugin-down'])
    expect(modernView.grouped.error.map(p => p.pluginId)).toEqual(['plugin-err'])
  })

  it('maps controlled icon tokens safely and falls back to Puzzle for unknown or unsafe tokens', () => {
    const codeIcon = resolvePluginIcon('code')
    const botIcon = resolvePluginIcon('bot')
    expect(codeIcon).not.toBe(Puzzle)
    expect(botIcon).not.toBe(Puzzle)
    expect(codeIcon).not.toBe(botIcon)

    expect(resolvePluginIcon(undefined)).toBe(Puzzle)
    expect(resolvePluginIcon('')).toBe(Puzzle)
    expect(resolvePluginIcon('nonexistent-icon')).toBe(Puzzle)
    expect(resolvePluginIcon('https://evil.example/icon.svg')).toBe(Puzzle)
    expect(resolvePluginIcon('../etc/passwd')).toBe(Puzzle)
  })
})
