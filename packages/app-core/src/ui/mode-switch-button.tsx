import { useEffect, useRef, useState } from 'react'
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Gauge, LayoutGrid, X } from 'lucide-react-native'
import type { PluginManifest } from '@ds-harness-remote/protocol'
import { GrindIcon } from './grind-icon'
import { SheetModal } from './sheet'
import { radius, spacing, type } from './theme'
import { useTheme } from './theme-context'
import { strings } from '../locales/i18n'
import { BotAvatar } from '../screens/bot/avatar'
import { resolvePluginIcon } from '../screens/plugin-platform/icon-map'
import { PermissionsSheet } from '../screens/plugin-platform/permissions-sheet'
import { usePluginPlatformStore } from '../state/plugin-platform-store'
import { IconButton } from './components'

const DS_BOT_BRAND = { id: '', avatar: { shape: 'whale' }, color: 'deepseek' }
const BUILT_IN_MODULE_IDS = new Set(['ds-bot', 'dsh-grind', 'dsh-diagnostic-tutor', 'usage-quota'])

export function ModeSwitchButton({
  onPress,
  round = false,
  onGrind,
  onOpenUsageQuota,
  onOpenPlugin,
}: {
  onPress: () => void
  onGrind?: () => void
  onOpenUsageQuota?: () => void
  onOpenPlugin?: (plugin: PluginManifest) => void
  /** Draws the control on an elevated circular surface, for standalone header slots. */
  round?: boolean
}) {
  const pending = useRef<(() => void) | undefined>(undefined)
  const [visible, setVisible] = useState(false)
  const [blockedManifest, setBlockedManifest] = useState<PluginManifest | undefined>(undefined)
  const { colors } = useTheme()
  const [catalog, setCatalog] = useState(() => usePluginPlatformStore.getState().catalog)

  useEffect(() => {
    setCatalog(usePluginPlatformStore.getState().catalog)
    return usePluginPlatformStore.subscribe(state => {
      setCatalog(state.catalog)
    })
  }, [])

  useEffect(() => {
    if (!visible) return
    void usePluginPlatformStore.getState().refreshCatalog()
  }, [visible])

  const dynamicPlugins = (catalog?.plugins ?? []).filter(plugin => !BUILT_IN_MODULE_IDS.has(plugin.pluginId))

  const modules: Array<{
    key: string
    name: string
    icon: React.ReactNode
    muted?: boolean
    statusLabel?: string
    open: () => void
  }> = [
    { key: 'builtin:ds-bot', name: 'DS Bot', icon: <BotAvatar bot={DS_BOT_BRAND} size={44} />, open: onPress },
    ...(onGrind ? [{ key: 'builtin:dsh-grind', name: 'DSH Grind', icon: <GrindIcon size={34} color={colors.primary} />, open: onGrind }] : []),
    ...(onOpenUsageQuota ? [{ key: 'builtin:usage-quota', name: strings.usageQuota.nav, icon: <Gauge size={32} color={colors.primary} />, open: onOpenUsageQuota }] : []),
    ...dynamicPlugins.map(plugin => {
      const Icon = resolvePluginIcon(plugin.icon)
      const isReady = plugin.status === 'ready'
      const statusLabel = isReady
        ? undefined
        : plugin.status === 'disabled-on-host'
          ? strings.pluginPlatform.statusDisabledOnHost
          : plugin.status === 'host-upgrade-required'
            ? strings.pluginPlatform.statusHostUpgradeRequired
            : plugin.status === 'unavailable'
              ? strings.pluginPlatform.statusUnavailable
              : strings.pluginPlatform.statusError
      return {
        key: `plugin:${plugin.pluginId}`,
        name: plugin.displayName,
        icon: <Icon size={30} color={isReady ? colors.primary : colors.muted} />,
        muted: !isReady,
        statusLabel,
        open: () => {
          if (isReady) {
            onOpenPlugin?.(plugin)
          } else {
            setBlockedManifest(plugin)
          }
        },
      }
    }),
  ]

  const close = () => setVisible(false)
  const openAfterDismiss = () => {
    const open = pending.current
    pending.current = undefined
    open?.()
  }
  return (
    <>
      <IconButton
        dense
        round={round}
        label={strings.modules}
        icon={LayoutGrid}
        onPress={() => { Keyboard.dismiss(); setVisible(true) }}
      />
      <SheetModal presentation="top" visible={visible} onClose={close} onClosed={openAfterDismiss}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>{strings.modules}</Text>
          <IconButton dense label={strings.common.close} icon={X} onPress={close} />
        </View>
        <ScrollView contentContainerStyle={styles.grid}>
          {modules.map(module => (
            <Pressable
              key={module.key}
              accessibilityRole="button"
              accessibilityLabel={module.statusLabel ? `${module.name} · ${module.statusLabel}` : module.name}
              onPress={() => { pending.current = module.open; close() }}
              style={({ pressed }) => [styles.item, module.muted && styles.mutedItem, pressed && styles.pressed]}
            >
              <View style={[styles.icon, { backgroundColor: module.muted ? colors.surfaceStrong : colors.primarySoft }]}>{module.icon}</View>
              <Text style={[styles.label, { color: module.muted ? colors.muted : colors.ink }]} numberOfLines={2}>{module.name}</Text>
              {module.statusLabel !== undefined && (
                <Text style={[styles.statusBadge, { color: colors.muted }]} numberOfLines={1}>{module.statusLabel}</Text>
              )}
            </Pressable>
          ))}
        </ScrollView>
      </SheetModal>
      <PermissionsSheet
        visible={blockedManifest !== undefined}
        manifest={blockedManifest}
        onClose={() => setBlockedManifest(undefined)}
      />
    </>
  )
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: spacing.md },
  title: { ...type.heading, flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: spacing.md },
  item: { width: '25%', minWidth: 84, alignItems: 'center', gap: spacing.xs },
  mutedItem: { opacity: 0.72 },
  icon: { width: 56, height: 56, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center' },
  label: { ...type.smallStrong, textAlign: 'center' },
  statusBadge: { ...type.caption, textAlign: 'center', fontSize: 10 },
  pressed: { opacity: 0.6 },
})
