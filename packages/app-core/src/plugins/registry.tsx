import type { ReactNode } from 'react'
import { strings } from '../locales/i18n'
import { BotAvatar } from '../screens/bot/avatar'
import { DsBotSettingsModal } from '../screens/bot/ds-bot-settings-screen'
import { BotModeScreen } from '../screens/bot-mode-screen'
import { BotSidebarSection } from '../screens/bot-sidebar-section'
import { object, pendingBotRequests, text, type BotState } from '../services/bot-catalog'
import { useBotTeamStore } from '../state/bot-store'
import { getWorkspacePluginMetadata } from './catalog'
import { GrindBrandIcon, GrindMainSkeleton, GrindSettingsModal, GrindSidebarSkeleton } from './grind-placeholder'
import type { PluginReadiness, WorkspacePluginId, WorkspacePluginMetadata } from './types'

const DS_BOT_BRAND = { id: '', avatar: { shape: 'whale' }, color: 'deepseek' }

export function DsBotBrandIcon({ size = 22 }: { size?: number }) {
  return <BotAvatar bot={DS_BOT_BRAND} size={size + 4} />
}

export interface PluginDrawerBodyProps {
  readonly readiness: PluginReadiness
  readonly refreshing?: boolean
  readonly onRefresh?: () => void
  readonly searchQuery: string
  readonly onSearchChange: (query: string) => void
  readonly onSelectItem: (itemId: string) => void
  readonly onOpenSettings?: () => void
  readonly onOpenPlugins?: () => void
}

export interface PluginMainPaneProps {
  readonly readiness: PluginReadiness
  readonly selectedItemId?: string
  readonly onSelectItem: (itemId?: string) => void
  readonly onBackToAgent: () => void
  readonly onBack?: () => void
  readonly onOpenDrawer?: () => void
  readonly onDeviceInfo: () => void
  readonly onMore: () => void
  readonly onOpenSettings?: () => void
  readonly onOpenPlugins?: () => void
  readonly splitView?: boolean
  readonly drawerOpen?: boolean
  readonly screenActive?: boolean
}

export interface PluginSettingsModalProps {
  readonly visible: boolean
  readonly onClose: () => void
  readonly embeddedTitle?: string
  readonly active?: boolean
}

export interface WorkspacePluginDefinition extends WorkspacePluginMetadata {
  readonly title: string
  readonly getDescription: () => string
  readonly renderIcon: (size: number) => ReactNode
  readonly getPendingCount: () => number
  readonly getLiveSummary: () => string | undefined
  readonly renderDrawerBody?: (props: PluginDrawerBodyProps) => ReactNode
  readonly renderMainPane: (props: PluginMainPaneProps) => ReactNode
  readonly renderSettingsModal?: (props: PluginSettingsModalProps) => ReactNode
}

export function countDsBotPendingItems(state: BotState | undefined): number {
  if (!state) return 0
  let count = 0
  for (const approval of state.approvals) {
    if (approval.answerable !== false && text(object(approval.review).status) !== 'reviewing') {
      count += 1
    }
  }
  count += Object.keys(state.questions).length
  count += Object.keys(state.views).length
  for (const bot of state.bots) {
    count += pendingBotRequests(state.secretRequests, bot.id, bot.sessionId).length
    count += pendingBotRequests(state.connectorRequests, bot.id, bot.sessionId).length
    count += pendingBotRequests(state.mailRequests, bot.id, bot.sessionId).length
  }
  return count
}

export function resolvePluginStatusLabel(readiness: PluginReadiness, supportsOffline: boolean): string {
  switch (readiness) {
    case 'ready':
      return strings.extensions.statusReady
    case 'disabled':
      return strings.extensions.statusDisabled
    case 'host-auth-required':
      return strings.extensions.statusHostAuthRequired
    case 'host-upgrade-required':
      return strings.extensions.statusHostUpgradeRequired
    case 'not-installed':
      return strings.extensions.statusNotInstalled
    case 'offline':
      return supportsOffline ? strings.extensions.statusOfflineCached : strings.extensions.statusOffline
  }
}

export const WORKSPACE_PLUGIN_REGISTRY: Readonly<Record<WorkspacePluginId, WorkspacePluginDefinition>> = {
  'ds-bot': {
    ...getWorkspacePluginMetadata('ds-bot'),
    title: 'DS Bot',
    getDescription: () => strings.extensions.dsBotDescription,
    renderIcon: size => <DsBotBrandIcon size={size} />,
    getPendingCount: () => countDsBotPendingItems(useBotTeamStore.getState().state),
    getLiveSummary: () => {
      const botState = useBotTeamStore.getState().state
      if (!botState) return undefined
      const botsCount = botState.bots.filter(b => !b.hidden || b.main).length
      const roomsCount = botState.rooms.filter(r => !r.hidden).length
      if (botsCount === 0 && roomsCount === 0) return undefined
      return strings.extensions.dsBotSummary(botsCount, roomsCount)
    },
    renderDrawerBody: props => (
      <BotSidebarSection
        refreshing={props.refreshing}
        onRefresh={props.onRefresh}
        searchQuery={props.searchQuery}
        onSearchChange={props.onSearchChange}
        onSelectBot={props.onSelectItem}
      />
    ),
    renderMainPane: props => (
      <BotModeScreen
        selectedId={props.selectedItemId}
        onSelect={props.onSelectItem}
        onAgentMode={props.onBackToAgent}
        onBack={props.onBack}
        onOpenDrawer={props.onOpenDrawer}
        onDeviceInfo={props.onDeviceInfo}
        onMore={props.onMore}
        onOpenSettings={props.onOpenSettings}
        splitView={props.splitView}
        drawerOpen={props.drawerOpen}
        screenActive={props.screenActive}
      />
    ),
    renderSettingsModal: props => (
      <DsBotSettingsModal
        visible={props.visible}
        onClose={props.onClose}
        embeddedTitle={props.embeddedTitle}
        active={props.active}
      />
    ),
  },
  grind: {
    ...getWorkspacePluginMetadata('grind'),
    title: 'Grind',
    getDescription: () => strings.extensions.grindDescription,
    renderIcon: size => <GrindBrandIcon size={size} />,
    getPendingCount: () => 0,
    getLiveSummary: () => undefined,
    renderDrawerBody: props => (
      <GrindSidebarSkeleton
        readiness={props.readiness}
        onOpenSettings={props.onOpenSettings}
        onOpenPlugins={props.onOpenPlugins}
      />
    ),
    renderMainPane: props => (
      <GrindMainSkeleton
        readiness={props.readiness}
        onOpenDrawer={props.onOpenDrawer}
        onBackToAgent={props.onBackToAgent}
        onOpenSettings={props.onOpenSettings}
        onOpenPlugins={props.onOpenPlugins}
        splitView={props.splitView}
      />
    ),
    renderSettingsModal: props => (
      <GrindSettingsModal
        visible={props.visible}
        onClose={props.onClose}
        embeddedTitle={props.embeddedTitle}
        active={props.active}
      />
    ),
  },
}

const ORDERED_PLUGINS: readonly WorkspacePluginDefinition[] = [
  WORKSPACE_PLUGIN_REGISTRY['ds-bot'],
  WORKSPACE_PLUGIN_REGISTRY.grind,
]

export function getWorkspacePlugin(id: WorkspacePluginId): WorkspacePluginDefinition {
  return WORKSPACE_PLUGIN_REGISTRY[id]
}

export function getAllWorkspacePlugins(): readonly WorkspacePluginDefinition[] {
  return ORDERED_PLUGINS
}

export function getAggregatedPendingCount(): number {
  let total = 0
  for (const plugin of ORDERED_PLUGINS) {
    total += plugin.getPendingCount()
  }
  return total
}
