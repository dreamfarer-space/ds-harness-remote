import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import {
  AlertTriangle,
  Bot,
  ChevronRight,
  Lock,
  Puzzle,
  RefreshCw,
  Shield,
  SlidersHorizontal,
  X,
} from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import type { PluginManifest, PluginStatus, PluginUiMode } from '@ds-harness-remote/protocol'
import { strings } from '../../locales/i18n'
import {
  buildAppCenterCatalog,
  clientPluginRegistry,
  resolvePluginDispatch,
} from '../../plugins/registry'
import {
  usePluginPlatformStore,
  type PluginOpenHarnessSessionTarget,
} from '../../state/plugin-platform-store'
import { Button } from '../../ui/components'
import { continuousRadius } from '../../ui/platform-style'
import { CONTENT_MAX_WIDTH, resolveTopInset } from '../../ui/responsive'
import { SheetModal } from '../../ui/sheet'
import { radius, spacing, type } from '../../ui/theme'
import { useTheme, type ThemeColors } from '../../ui/theme-context'
import { useThemedStyles } from '../../ui/use-themed-styles'
import { DeclarativePluginScreen } from './declarative-plugin-screen'
import { resolvePluginIcon } from './icon-map'
import { PermissionsSheet } from './permissions-sheet'

export interface AppCenterModalProps {
  visible: boolean
  connected: boolean
  onClose: () => void
  onOpenDsBot?: () => void
  onOpenHostPlugins?: () => void
  onOpenHarnessSession?: (target: PluginOpenHarnessSessionTarget) => void | Promise<void>
}

export function AppCenterModal({
  visible,
  connected,
  onClose,
  onOpenDsBot,
  onOpenHostPlugins,
  onOpenHarnessSession,
}: AppCenterModalProps) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const insets = useSafeAreaInsets()
  const topInset = resolveTopInset(insets.top)

  const catalog = usePluginPlatformStore(state => state.catalog)
  const catalogLoading = usePluginPlatformStore(state => state.catalogLoading)
  const catalogError = usePluginPlatformStore(state => state.catalogError)
  const activePluginId = usePluginPlatformStore(state => state.activePluginId)
  const refreshCatalog = usePluginPlatformStore(state => state.refreshCatalog)
  const openPlugin = usePluginPlatformStore(state => state.openPlugin)
  const closePlugin = usePluginPlatformStore(state => state.closePlugin)

  const [blockedManifest, setBlockedManifest] = useState<PluginManifest>()
  const [permissionsManifest, setPermissionsManifest] = useState<PluginManifest>()

  useEffect(() => {
    if (visible && connected && catalog.supported) {
      void refreshCatalog()
    }
    if (!visible) {
      closePlugin()
      setBlockedManifest(undefined)
      setPermissionsManifest(undefined)
    }
  }, [visible, connected, catalog.supported, refreshCatalog, closePlugin])

  const view = buildAppCenterCatalog(catalog, {
    includeLegacyDsBot: connected && onOpenDsBot !== undefined,
  })
  const activeManifest = activePluginId !== undefined
    ? view.plugins.find(plugin => plugin.pluginId === activePluginId)
    : undefined

  const handleSelectPlugin = (manifest: PluginManifest) => {
    const dispatch = resolvePluginDispatch(manifest, clientPluginRegistry, {
      openDsBot: onOpenDsBot !== undefined
        ? () => {
            onClose()
            onOpenDsBot()
          }
        : undefined,
      openDeclarativePlugin: (pluginId, screenId) => {
        void openPlugin(pluginId, screenId)
      },
    })

    switch (dispatch.kind) {
      case 'custom-native':
        dispatch.entry.launch({
          manifest,
          openDsBot: onOpenDsBot !== undefined
            ? () => {
                onClose()
                onOpenDsBot()
              }
            : undefined,
          openDeclarativePlugin: (pluginId, screenId) => {
            void openPlugin(pluginId, screenId)
          },
        })
        return
      case 'declarative-native':
        void openPlugin(manifest.pluginId, manifest.entryScreen)
        return
      case 'blocked':
        setBlockedManifest(manifest)
        return
    }
  }

  const handleRequestClose = () => {
    if (activePluginId !== undefined) {
      const stackLen = usePluginPlatformStore.getState().navigationStack.length
      if (stackLen > 1) {
        void usePluginPlatformStore.getState().navigateBack()
      } else {
        closePlugin()
      }
      return
    }
    onClose()
  }

  const sections: Array<{ key: string; title: string; items: PluginManifest[] }> = [
    { key: 'ready', title: strings.pluginPlatform.sectionReady, items: view.grouped.ready },
    { key: 'disabled', title: strings.pluginPlatform.sectionDisabledOnHost, items: view.grouped.disabledOnHost },
    { key: 'upgrade', title: strings.pluginPlatform.sectionHostUpgradeRequired, items: view.grouped.hostUpgradeRequired },
    { key: 'unavailable', title: strings.pluginPlatform.sectionUnavailable, items: view.grouped.unavailable },
    { key: 'error', title: strings.pluginPlatform.sectionError, items: view.grouped.error },
  ]

  const containerPaddingTop = Platform.OS === 'ios' && Platform.isPad ? Math.max(topInset, 44) : topInset

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={handleRequestClose}
    >
      <View style={[styles.container, { paddingTop: containerPaddingTop, paddingBottom: insets.bottom }]}>
        {activePluginId !== undefined ? (
          <DeclarativePluginScreen
            manifest={activeManifest}
            onExit={closePlugin}
            onOpenHarnessSession={async target => {
              onClose()
              await onOpenHarnessSession?.(target)
            }}
          />
        ) : (
          <>
            <View style={styles.header}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.common.close}
                onPress={onClose}
                hitSlop={8}
                style={({ pressed }) => [styles.headerBtn, pressed && styles.pressedFade]}
              >
                <X size={20} color={colors.ink} strokeWidth={2} />
              </Pressable>
              <Text style={styles.headerTitle} numberOfLines={1}>{strings.pluginPlatform.title}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={strings.pluginPlatform.refreshCatalog}
                disabled={!connected || !catalog.supported || catalogLoading}
                onPress={() => void refreshCatalog()}
                hitSlop={8}
                style={({ pressed }) => [styles.headerBtn, pressed && styles.pressedFade]}
              >
                {catalogLoading
                  ? <ActivityIndicator size="small" color={colors.muted} />
                  : <RefreshCw size={18} color={connected && catalog.supported ? colors.ink : colors.subtle} strokeWidth={1.9} />}
              </Pressable>
            </View>

            <ScrollView
              style={styles.flex}
              contentContainerStyle={styles.scrollContent}
              refreshControl={connected && catalog.supported ? (
                <RefreshControl
                  refreshing={catalogLoading}
                  onRefresh={() => void refreshCatalog()}
                  tintColor={colors.muted}
                />
              ) : undefined}
            >
              <View style={styles.contentColumn}>
                <Text style={styles.subtitle}>{strings.pluginPlatform.subtitle}</Text>

                {onOpenDsBot !== undefined && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      onClose()
                      onOpenDsBot()
                    }}
                    style={({ pressed }) => [styles.quickCard, pressed && styles.pressedCard]}
                  >
                    <View style={styles.quickIcon}>
                      <Bot size={20} color={colors.primary} strokeWidth={1.9} />
                    </View>
                    <View style={styles.quickCopy}>
                      <Text style={styles.quickTitle}>{strings.pluginPlatform.dsBotQuickTitle}</Text>
                      <Text style={styles.quickSubtitle}>{strings.pluginPlatform.dsBotQuickSubtitle}</Text>
                    </View>
                    <ChevronRight size={18} color={colors.subtle} strokeWidth={2} />
                  </Pressable>
                )}

                {!connected ? (
                  <View style={styles.noticeCard}>
                    <Text style={styles.noticeTitle}>{strings.pluginPlatform.connectHostFirst}</Text>
                  </View>
                ) : (
                  <>
                    {view.legacyHost && (
                      <View style={styles.noticeCard}>
                        <Text style={styles.noticeTitle}>{strings.pluginPlatform.legacyHostTitle}</Text>
                        <Text style={styles.noticeBody}>{strings.pluginPlatform.legacyHostBody}</Text>
                      </View>
                    )}

                    {catalogError !== undefined && (
                      <View style={styles.errorCard}>
                        <Text style={styles.errorText}>{catalogError}</Text>
                      </View>
                    )}

                    {view.plugins.length === 0 && !view.legacyHost && !catalogLoading && (
                      <View style={styles.emptyCard}>
                        <Puzzle size={24} color={colors.muted} strokeWidth={1.8} />
                        <Text style={styles.emptyTitle}>{strings.pluginPlatform.emptyTitle}</Text>
                        <Text style={styles.emptyBody}>{strings.pluginPlatform.emptyBody}</Text>
                      </View>
                    )}

                    {sections.map(section => {
                      if (section.items.length === 0) return null
                      return (
                        <View key={section.key} style={styles.section}>
                          <Text style={styles.sectionTitle}>{section.title}</Text>
                          <View style={styles.groupCard}>
                            {section.items.map((manifest, index) => (
                              <PluginManifestRow
                                key={manifest.pluginId}
                                manifest={manifest}
                                first={index === 0}
                                onPress={() => handleSelectPlugin(manifest)}
                                onInspectPermissions={() => setPermissionsManifest(manifest)}
                              />
                            ))}
                          </View>
                        </View>
                      )
                    })}

                    {onOpenHostPlugins !== undefined && (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => {
                          onClose()
                          onOpenHostPlugins()
                        }}
                        style={({ pressed }) => [styles.manageRow, pressed && styles.pressedCard]}
                      >
                        <SlidersHorizontal size={17} color={colors.muted} strokeWidth={1.9} />
                        <Text style={styles.manageRowText}>{strings.pluginPlatform.hostPluginsManage}</Text>
                        <ChevronRight size={16} color={colors.subtle} strokeWidth={2} />
                      </Pressable>
                    )}
                  </>
                )}
              </View>
            </ScrollView>
          </>
        )}

        <BlockedPluginGuidanceSheet
          manifest={blockedManifest}
          onClose={() => setBlockedManifest(undefined)}
          onViewPermissions={() => {
            const target = blockedManifest
            setBlockedManifest(undefined)
            setPermissionsManifest(target)
          }}
        />

        <PermissionsSheet
          visible={permissionsManifest !== undefined}
          manifest={permissionsManifest}
          onClose={() => setPermissionsManifest(undefined)}
        />
      </View>
    </Modal>
  )
}

function statusLabel(status: PluginStatus): string {
  switch (status) {
    case 'ready':
      return strings.pluginPlatform.statusReady
    case 'disabled-on-host':
      return strings.pluginPlatform.statusDisabledOnHost
    case 'host-upgrade-required':
      return strings.pluginPlatform.statusHostUpgradeRequired
    case 'unavailable':
      return strings.pluginPlatform.statusUnavailable
    case 'error':
      return strings.pluginPlatform.statusError
  }
}

function uiModeLabel(uiMode: PluginUiMode): string {
  switch (uiMode) {
    case 'custom-native':
      return strings.pluginPlatform.modeCustomNative
    case 'hybrid':
      return strings.pluginPlatform.modeHybrid
    case 'declarative-native':
      return strings.pluginPlatform.modeDeclarativeNative
  }
}

function PluginManifestRow({
  manifest,
  first,
  onPress,
  onInspectPermissions,
}: {
  manifest: PluginManifest
  first: boolean
  onPress: () => void
  onInspectPermissions: () => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const Icon = resolvePluginIcon(manifest.icon)
  const readOnly = manifest.permissionsSummary.readOnly
  const statusPalette = manifest.status === 'ready'
    ? { bg: colors.successSoft, fg: colors.success }
    : manifest.status === 'disabled-on-host' || manifest.status === 'host-upgrade-required'
      ? { bg: colors.warningSoft, fg: colors.warning }
      : manifest.status === 'error'
        ? { bg: colors.dangerSoft, fg: colors.danger }
        : { bg: colors.surfaceStrong, fg: colors.muted }

  return (
    <View style={!first ? styles.rowDivider : undefined}>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [styles.pluginRow, pressed && styles.pressedRow]}
      >
        <View style={styles.pluginIconBox}>
          <Icon size={20} color={manifest.status === 'ready' ? colors.ink : colors.muted} strokeWidth={1.9} />
        </View>
        <View style={styles.pluginCopy}>
          <View style={styles.pluginTitleRow}>
            <Text style={styles.pluginTitle} numberOfLines={1}>{manifest.displayName}</Text>
            {manifest.version !== undefined && (
              <Text style={styles.pluginVersion} numberOfLines={1}>v{manifest.version}</Text>
            )}
            {manifest.badge !== undefined && (
              <View style={styles.manifestBadge}>
                <Text style={styles.manifestBadgeText} numberOfLines={1}>
                  {manifest.badge.text ?? (manifest.badge.count !== undefined ? String(manifest.badge.count) : '')}
                </Text>
              </View>
            )}
          </View>
          {manifest.description !== undefined && manifest.description.length > 0 && (
            <Text style={styles.pluginDesc} numberOfLines={2}>{manifest.description}</Text>
          )}
          <View style={styles.metaRow}>
            <View style={[styles.statusChip, { backgroundColor: statusPalette.bg }]}>
              <Text style={[styles.statusChipText, { color: statusPalette.fg }]}>
                {statusLabel(manifest.status)}
              </Text>
            </View>
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>{uiModeLabel(manifest.uiMode)}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.pluginPlatform.permissionsAction}
              onPress={onInspectPermissions}
              hitSlop={4}
              style={({ pressed }) => [styles.metaChip, pressed && styles.pressedFade]}
            >
              <Shield size={11} color={colors.muted} strokeWidth={2} />
              <Text style={styles.metaChipText}>
                {readOnly ? strings.pluginPlatform.permissionsReadOnly : strings.pluginPlatform.permissionsReadWrite}
              </Text>
            </Pressable>
          </View>
        </View>
        <ChevronRight size={17} color={colors.subtle} strokeWidth={2} />
      </Pressable>
    </View>
  )
}

function BlockedPluginGuidanceSheet({
  manifest,
  onClose,
  onViewPermissions,
}: {
  manifest?: PluginManifest
  onClose: () => void
  onViewPermissions: () => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)

  const copy = manifest === undefined
    ? { title: '', body: '' }
    : manifest.status === 'disabled-on-host'
      ? { title: strings.pluginPlatform.blockedDisabledTitle, body: strings.pluginPlatform.blockedDisabledBody }
      : manifest.status === 'host-upgrade-required'
        ? { title: strings.pluginPlatform.blockedUpgradeTitle, body: strings.pluginPlatform.blockedUpgradeBody }
        : manifest.status === 'error'
          ? { title: strings.pluginPlatform.blockedErrorTitle, body: strings.pluginPlatform.blockedErrorBody }
          : { title: strings.pluginPlatform.blockedUnavailableTitle, body: strings.pluginPlatform.blockedUnavailableBody }

  return (
    <SheetModal visible={manifest !== undefined} onClose={onClose} dismissLabel={strings.common.close}>
      {manifest !== undefined && (
        <View style={styles.guidanceSheet}>
          <View style={styles.guidanceHeader}>
            <View style={styles.guidanceIcon}>
              {manifest.status === 'disabled-on-host'
                ? <Lock size={20} color={colors.warning} strokeWidth={2} />
                : <AlertTriangle size={20} color={colors.warning} strokeWidth={2} />}
            </View>
            <View style={styles.guidanceTitleCopy}>
              <Text style={styles.guidanceTitle}>{copy.title}</Text>
              <Text style={styles.guidancePluginName}>{manifest.displayName}</Text>
            </View>
          </View>
          <Text style={styles.guidanceBody}>{copy.body}</Text>
          <View style={styles.guidanceActions}>
            <Button
              label={strings.pluginPlatform.permissionsAction}
              icon={Shield}
              variant="secondary"
              onPress={onViewPermissions}
            />
            <Button label={strings.common.close} variant="primary" onPress={onClose} />
          </View>
        </View>
      )}
    </SheetModal>
  )
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    flex: {
      flex: 1,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.separator,
      gap: spacing.sm,
    },
    headerBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitle: {
      ...type.title,
      color: colors.ink,
      flex: 1,
      textAlign: 'center',
    },
    scrollContent: {
      padding: spacing.md,
      paddingBottom: spacing.xl,
      alignItems: 'center',
    },
    contentColumn: {
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      gap: spacing.md,
    },
    subtitle: {
      ...type.caption,
      color: colors.muted,
    },
    quickCard: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.md,
    },
    quickIcon: {
      width: 40,
      height: 40,
      ...continuousRadius(radius.md),
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickCopy: {
      flex: 1,
      gap: 2,
    },
    quickTitle: {
      ...type.body,
      fontWeight: '600',
      color: colors.ink,
    },
    quickSubtitle: {
      ...type.caption,
      color: colors.muted,
    },
    noticeCard: {
      backgroundColor: colors.grouped,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.xs,
    },
    noticeTitle: {
      ...type.body,
      fontWeight: '600',
      color: colors.ink,
    },
    noticeBody: {
      ...type.caption,
      color: colors.muted,
    },
    errorCard: {
      backgroundColor: colors.dangerSoft,
      ...continuousRadius(radius.md),
      borderWidth: 1,
      borderColor: colors.dangerBorder ?? colors.danger,
      padding: spacing.md,
    },
    errorText: {
      ...type.caption,
      color: colors.danger,
    },
    emptyCard: {
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.xl,
      alignItems: 'center',
      gap: spacing.sm,
    },
    emptyTitle: {
      ...type.title,
      color: colors.ink,
      textAlign: 'center',
    },
    emptyBody: {
      ...type.caption,
      color: colors.muted,
      textAlign: 'center',
    },
    section: {
      gap: spacing.xs,
    },
    sectionTitle: {
      ...type.caption,
      fontWeight: '600',
      color: colors.muted,
      paddingHorizontal: spacing.xs,
    },
    groupCard: {
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    rowDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.separator,
    },
    pluginRow: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: spacing.md,
      gap: spacing.md,
    },
    pluginIconBox: {
      width: 40,
      height: 40,
      ...continuousRadius(radius.md),
      backgroundColor: colors.surfaceStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pluginCopy: {
      flex: 1,
      gap: spacing.xs,
    },
    pluginTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    pluginTitle: {
      ...type.body,
      fontWeight: '600',
      color: colors.ink,
      flexShrink: 1,
    },
    pluginVersion: {
      ...type.caption,
      color: colors.subtle,
    },
    manifestBadge: {
      backgroundColor: colors.primarySoft,
      ...continuousRadius(radius.pill),
      paddingHorizontal: spacing.xs,
      paddingVertical: 1,
    },
    manifestBadgeText: {
      ...type.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    pluginDesc: {
      ...type.caption,
      color: colors.muted,
    },
    metaRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.xs,
    },
    statusChip: {
      ...continuousRadius(radius.pill),
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    statusChipText: {
      ...type.caption,
      fontWeight: '600',
    },
    metaChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: colors.surfaceStrong,
      ...continuousRadius(radius.pill),
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    metaChipText: {
      ...type.caption,
      color: colors.muted,
    },
    manageRow: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      gap: spacing.sm,
    },
    manageRowText: {
      ...type.body,
      color: colors.ink,
      flex: 1,
    },
    guidanceSheet: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.xs,
      paddingBottom: spacing.md,
      gap: spacing.md,
    },
    guidanceHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    guidanceIcon: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: colors.warningSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    guidanceTitleCopy: {
      flex: 1,
      gap: 2,
    },
    guidanceTitle: {
      ...type.title,
      color: colors.ink,
    },
    guidancePluginName: {
      ...type.caption,
      color: colors.muted,
    },
    guidanceBody: {
      ...type.body,
      color: colors.muted,
    },
    guidanceActions: {
      gap: spacing.sm,
    },
    pressedFade: {
      opacity: 0.72,
    },
    pressedCard: {
      backgroundColor: colors.surfaceStrong,
    },
    pressedRow: {
      backgroundColor: colors.surfaceStrong,
    },
  })
}
