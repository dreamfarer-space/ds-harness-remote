import { useCallback, useState } from 'react'
import { BackHandler, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useEffect } from 'react'
import {
  ArrowLeft,
  Check,
  Copy,
  Menu,
  Puzzle,
  RefreshCw,
  Settings,
  ShieldAlert,
  Sparkles,
  WifiOff,
} from 'lucide-react-native'
import Svg, { Path, Rect } from 'react-native-svg'
import { strings } from '../locales/i18n'
import { browseScope, getCachedPluginAccess } from '../services/browse-memory'
import { useAppStore } from '../state/store'
import {
  BlurHeaderFrame,
  Button,
  GroupCard,
  GroupRow,
  IconButton,
  RefreshAction,
  Screen,
  SectionTitle,
  TopBar,
} from '../ui/components'
import { copyText } from '../ui/copy-text'
import { SETTINGS_DETAIL_MAX_WIDTH, useResponsiveLayout } from '../ui/responsive'
import { radius, spacing, type } from '../ui/theme'
import { useTheme, type ThemeColors } from '../ui/theme-context'
import { useThemedStyles } from '../ui/use-themed-styles'
import { PluginsModal } from '../screens/plugins-modal'
import { getWorkspacePluginMetadata } from './catalog'
import { resolvePluginReadiness } from './readiness'
import type { PluginReadiness } from './types'

const GRIND_META = getWorkspacePluginMetadata('grind')

/**
 * Geometric brand mark for Grind, painted exclusively with theme tokens so it
 * stays legible in light, dark, and high-contrast palettes.
 */
export function GrindBrandIcon({ size = 22, color }: { size?: number; color?: string }) {
  const { colors } = useTheme()
  const strokeColor = color ?? colors.primary
  const fillColor = colors.primarySoft
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessible={false}>
      <Rect
        x={2.5}
        y={2.5}
        width={19}
        height={19}
        rx={5.5}
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth={1.8}
      />
      <Path
        d="M8.5 12.2L11 14.7L15.8 9.4"
        fill="none"
        stroke={strokeColor}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  )
}

function statusDescriptionForGrind(readiness: PluginReadiness): { title: string; body: string; pill: string } {
  switch (readiness) {
    case 'ready':
      return {
        title: strings.extensions.grindStagePlaceholderTitle,
        body: strings.extensions.grindStagePlaceholderBody,
        pill: strings.extensions.statusReady,
      }
    case 'host-auth-required':
      return {
        title: strings.extensions.grindAuthGuideTitle,
        body: strings.extensions.grindAuthGuideBody,
        pill: strings.extensions.statusHostAuthRequired,
      }
    case 'disabled':
      return {
        title: strings.extensions.statusDisabled,
        body: strings.extensions.manageHostPluginsSubtitle,
        pill: strings.extensions.statusDisabled,
      }
    case 'host-upgrade-required':
      return {
        title: strings.extensions.statusHostUpgradeRequired,
        body: strings.extensions.grindAuthGuideBody,
        pill: strings.extensions.statusHostUpgradeRequired,
      }
    case 'offline':
      return {
        title: strings.extensions.offlineBadge,
        body: strings.extensions.offlineBlocked('Grind'),
        pill: strings.extensions.statusOffline,
      }
    case 'not-installed':
      return {
        title: strings.extensions.installGuideTitle('Grind'),
        body: strings.extensions.installGuideHostAuth,
        pill: strings.extensions.statusNotInstalled,
      }
  }
}

export function GrindSidebarSkeleton({
  readiness,
  onOpenSettings,
  onOpenPlugins,
}: {
  readiness: PluginReadiness
  onOpenSettings?: () => void
  onOpenPlugins?: () => void
}) {
  const styles = useThemedStyles(createStyles)
  const { colors } = useTheme()
  const copy = statusDescriptionForGrind(readiness)
  const connected = useAppStore(state => state.connection.phase === 'connected')

  return (
    <ScrollView
      style={styles.sidebarScroll}
      contentContainerStyle={styles.sidebarContent}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.sidebarCard}>
        <View style={styles.sidebarHeader}>
          <GrindBrandIcon size={28} />
          <View style={styles.sidebarTitleWrap}>
            <Text style={styles.sidebarTitle}>Grind</Text>
            <View style={[styles.statusPill, readiness === 'ready' ? styles.statusPillReady : styles.statusPillMuted]}>
              <Text
                numberOfLines={1}
                style={[styles.statusPillText, readiness === 'ready' ? styles.statusPillTextReady : styles.statusPillTextMuted]}
              >
                {copy.pill}
              </Text>
            </View>
          </View>
        </View>
        <Text style={styles.cardTitle}>{copy.title}</Text>
        <Text style={styles.cardBody}>{copy.body}</Text>
        <View style={styles.actionStack}>
          {onOpenSettings !== undefined && (
            <Button
              label={strings.extensions.grindSettingsTitle}
              icon={Settings}
              variant="secondary"
              onPress={onOpenSettings}
            />
          )}
          {onOpenPlugins !== undefined && connected && (
            <Button
              label={strings.extensions.manageHostPlugins}
              icon={Puzzle}
              variant="quiet"
              onPress={onOpenPlugins}
            />
          )}
        </View>
      </View>
      {readiness === 'offline' && (
        <View style={styles.hintRow}>
          <WifiOff size={15} color={colors.muted} />
          <Text style={styles.hintText}>{strings.extensions.statusOffline}</Text>
        </View>
      )}
    </ScrollView>
  )
}

export function GrindMainSkeleton({
  readiness,
  onOpenDrawer,
  onBackToAgent,
  onOpenSettings,
  onOpenPlugins,
  splitView = false,
}: {
  readiness: PluginReadiness
  onOpenDrawer?: () => void
  onBackToAgent: () => void
  onOpenSettings?: () => void
  onOpenPlugins?: () => void
  splitView?: boolean
}) {
  const styles = useThemedStyles(createStyles)
  const copy = statusDescriptionForGrind(readiness)
  const connected = useAppStore(state => state.connection.phase === 'connected')

  return (
    <BlurHeaderFrame
      inset
      header={
        <TopBar
          title="Grind"
          subtitle={copy.pill}
          backIcon={!splitView && onOpenDrawer !== undefined ? Menu : undefined}
          backLabel={!splitView && onOpenDrawer !== undefined ? strings.chat.openHostSessions : undefined}
          onBack={!splitView ? onOpenDrawer : undefined}
          action={
            onOpenSettings !== undefined ? (
              <IconButton
                dense
                label={strings.extensions.grindSettingsTitle}
                icon={Settings}
                onPress={onOpenSettings}
              />
            ) : undefined
          }
        />
      }
    >
      <ScrollView
        style={styles.mainScroll}
        contentContainerStyle={styles.mainContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.mainCard}>
          <GrindBrandIcon size={44} />
          <View style={[styles.statusPill, readiness === 'ready' ? styles.statusPillReady : styles.statusPillMuted]}>
            <Text style={[styles.statusPillText, readiness === 'ready' ? styles.statusPillTextReady : styles.statusPillTextMuted]}>
              {copy.pill}
            </Text>
          </View>
          <Text style={styles.mainTitle}>{copy.title}</Text>
          <Text style={styles.mainBody}>{copy.body}</Text>
          <View style={styles.mainActions}>
            {onOpenSettings !== undefined && (
              <Button
                label={strings.extensions.grindSettingsTitle}
                icon={Settings}
                variant="primary"
                onPress={onOpenSettings}
              />
            )}
            {onOpenPlugins !== undefined && connected && (
              <Button
                label={strings.extensions.manageHostPlugins}
                icon={Puzzle}
                variant="secondary"
                onPress={onOpenPlugins}
              />
            )}
            <Button
              label={strings.extensions.switchBackToAgent}
              icon={ArrowLeft}
              variant="quiet"
              onPress={onBackToAgent}
            />
          </View>
        </View>
      </ScrollView>
    </BlurHeaderFrame>
  )
}

export function GrindSettingsModal({
  visible,
  onClose,
  embeddedTitle,
  active = true,
}: {
  visible: boolean
  onClose: () => void
  embeddedTitle?: string
  active?: boolean
}) {
  const styles = useThemedStyles(createStyles)
  const { colors } = useTheme()
  const { splitNav } = useResponsiveLayout()
  const connected = useAppStore(state => state.connection.phase === 'connected')
  const hostPluginAccess = useAppStore(state => state.hostPluginAccess)
  const hostPluginRouteSupported = useAppStore(state => state.hostPluginRouteSupported)
  const refreshPluginAccess = useAppStore(state => state.refreshPluginAccess)
  const scope = useAppStore(browseScope)
  const cachedPluginAccess = scope ? getCachedPluginAccess(scope) : undefined
  const [refreshing, setRefreshing] = useState(false)
  const [copied, setCopied] = useState(false)
  const [pluginsModalOpen, setPluginsModalOpen] = useState(false)

  const readiness = resolvePluginReadiness(GRIND_META, {
    connected,
    pluginAccess: hostPluginAccess,
    cachedPluginAccess,
    pluginRouteSupported: hostPluginRouteSupported,
  })
  const copy = statusDescriptionForGrind(readiness)
  const embedded = embeddedTitle !== undefined

  useEffect(() => {
    if (!visible || embedded) return
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (pluginsModalOpen) {
        setPluginsModalOpen(false)
        return true
      }
      onClose()
      return true
    })
    return () => sub.remove()
  }, [visible, embedded, pluginsModalOpen, onClose])

  const handleRefresh = useCallback(async () => {
    if (!connected || refreshing) return
    setRefreshing(true)
    try {
      await refreshPluginAccess()
    } finally {
      setRefreshing(false)
    }
  }, [connected, refreshing, refreshPluginAccess])

  const handleCopyCommand = useCallback(() => {
    void copyText(GRIND_META.installCommand).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    })
  }, [])

  if (!visible && !embedded) return null

  const body = (
    <BlurHeaderFrame
      inset
      header={
        <TopBar
          title={embeddedTitle ?? strings.extensions.grindSettingsTitle}
          onBack={embedded ? undefined : onClose}
          action={connected ? <RefreshAction refreshing={refreshing} onPress={() => void handleRefresh()} /> : undefined}
        />
      }
    >
      <Screen>
        <View style={splitNav ? { maxWidth: SETTINGS_DETAIL_MAX_WIDTH, width: '100%', alignSelf: 'center' } : undefined}>
          <SectionTitle>{strings.extensions.grindStatusSection}</SectionTitle>
          <GroupCard>
            <GroupRow
              first
              icon={readiness === 'ready' ? Sparkles : ShieldAlert}
              label="Grind"
              detail={copy.body}
              value={copy.pill}
            />
            <GroupRow
              icon={Puzzle}
              label={strings.extensions.installGuidePackage}
              value={GRIND_META.packageName}
            />
            {connected && (
              <GroupRow
                icon={RefreshCw}
                label={strings.extensions.refresh}
                disabled={refreshing}
                onPress={() => void handleRefresh()}
              />
            )}
          </GroupCard>

          <SectionTitle>{strings.extensions.grindAuthGuideTitle}</SectionTitle>
          <GroupCard>
            <View style={styles.guideBox}>
              <Text style={styles.guideBody}>{strings.extensions.grindAuthGuideBody}</Text>
              <Text style={styles.guideCommandLabel}>{strings.extensions.installGuideCommand}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.extensions.installGuideCopy}
                onPress={handleCopyCommand}
                style={({ pressed }) => [styles.commandBox, pressed && styles.commandBoxPressed]}
              >
                <Text style={styles.commandText} selectable>
                  {GRIND_META.installCommand}
                </Text>
                <View style={styles.copyBadge}>
                  {copied ? <Check size={14} color={colors.success} /> : <Copy size={14} color={colors.muted} />}
                  <Text style={[styles.copyBadgeText, copied && { color: colors.success }]}>
                    {copied ? strings.extensions.installGuideCopied : strings.extensions.installGuideCopy}
                  </Text>
                </View>
              </Pressable>
            </View>
          </GroupCard>

          <SectionTitle>{strings.extensions.hostManagementSection}</SectionTitle>
          <GroupCard>
            <GroupRow
              first
              icon={Puzzle}
              label={strings.extensions.manageHostPlugins}
              detail={connected ? strings.extensions.manageHostPluginsSubtitle : strings.extensions.statusOffline}
              disabled={!connected}
              onPress={connected ? () => setPluginsModalOpen(true) : undefined}
            />
          </GroupCard>
        </View>
        <PluginsModal visible={active && pluginsModalOpen} onClose={() => setPluginsModalOpen(false)} />
      </Screen>
    </BlurHeaderFrame>
  )

  if (embedded) return body

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {body}
    </Modal>
  )
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    sidebarScroll: { flex: 1 },
    sidebarContent: { padding: spacing.md, gap: spacing.md },
    sidebarCard: {
      backgroundColor: colors.card,
      borderRadius: radius.lg,
      borderWidth: colors.outlineWidth > 0 ? colors.outlineWidth : StyleSheet.hairlineWidth,
      borderColor: colors.outlineWidth > 0 ? colors.outline : colors.border,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    sidebarHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    sidebarTitleWrap: { flex: 1, gap: 4 },
    sidebarTitle: { ...type.title, color: colors.ink, fontSize: 16 },
    cardTitle: { ...type.body, fontWeight: '600', color: colors.ink, marginTop: spacing.xs },
    cardBody: { ...type.caption, color: colors.muted, lineHeight: 19 },
    actionStack: { gap: spacing.sm, marginTop: spacing.sm },
    hintRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
    hintText: { ...type.caption, color: colors.muted },
    statusPill: {
      alignSelf: 'flex-start',
      borderRadius: radius.pill,
      paddingHorizontal: spacing.sm,
      paddingVertical: 3,
      borderWidth: colors.outlineWidth > 0 ? colors.outlineWidth : 0,
      borderColor: colors.outline,
    },
    statusPillReady: { backgroundColor: colors.successSoft },
    statusPillMuted: { backgroundColor: colors.surfaceStrong },
    statusPillText: { ...type.caption, fontWeight: '600' },
    statusPillTextReady: { color: colors.success },
    statusPillTextMuted: { color: colors.muted },
    mainScroll: { flex: 1 },
    mainContent: {
      flexGrow: 1,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.xl,
    },
    mainCard: {
      width: '100%',
      maxWidth: 440,
      backgroundColor: colors.card,
      borderRadius: radius.xl,
      borderWidth: colors.outlineWidth > 0 ? colors.outlineWidth : StyleSheet.hairlineWidth,
      borderColor: colors.outlineWidth > 0 ? colors.outline : colors.border,
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.md,
    },
    mainTitle: { ...type.title, color: colors.ink, textAlign: 'center' },
    mainBody: { ...type.body, color: colors.muted, textAlign: 'center', lineHeight: 22 },
    mainActions: { width: '100%', gap: spacing.sm, marginTop: spacing.sm },
    guideBox: { padding: spacing.md, gap: spacing.sm },
    guideBody: { ...type.caption, color: colors.muted, lineHeight: 19 },
    guideCommandLabel: { ...type.caption, color: colors.ink, fontWeight: '600', marginTop: spacing.xs },
    commandBox: {
      backgroundColor: colors.surfaceStrong,
      borderRadius: radius.md,
      padding: spacing.sm,
      gap: spacing.xs,
      borderWidth: colors.outlineWidth > 0 ? colors.outlineWidth : StyleSheet.hairlineWidth,
      borderColor: colors.outlineWidth > 0 ? colors.outline : colors.border,
    },
    commandBoxPressed: { opacity: 0.8 },
    commandText: { ...type.caption, color: colors.ink, fontFamily: 'monospace' },
    copyBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' },
    copyBadgeText: { ...type.caption, color: colors.muted, fontWeight: '600' },
  })
}
