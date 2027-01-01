import { ScrollView, StyleSheet, Text, View } from 'react-native'
import { Lock, Shield } from 'lucide-react-native'
import type { PluginManifest } from '@ds-harness-remote/protocol'
import { strings } from '../../locales/i18n'
import { Button } from '../../ui/components'
import { continuousRadius, monoFontFamily } from '../../ui/platform-style'
import { SheetModal } from '../../ui/sheet'
import { radius, spacing, type } from '../../ui/theme'
import { useTheme, type ThemeColors } from '../../ui/theme-context'
import { useThemedStyles } from '../../ui/use-themed-styles'

export interface PermissionsSheetProps {
  visible: boolean
  manifest?: PluginManifest
  onClose: () => void
}

export function PermissionsSheet({ visible, manifest, onClose }: PermissionsSheetProps) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const summary = manifest?.permissionsSummary
  const declaredActions = summary?.declaredActions ?? []
  const grantedEndpoints = summary?.grantedEndpoints ?? []
  const pendingEndpoints = summary?.pendingEndpoints ?? []
  const capabilities = manifest?.capabilities ?? []
  const readOnly = summary?.readOnly !== false

  return (
    <SheetModal visible={visible && manifest !== undefined} onClose={onClose} dismissLabel={strings.common.close}>
      {manifest !== undefined && (
        <View style={styles.root}>
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Shield size={18} color={colors.ink} strokeWidth={1.9} />
              <Text style={styles.title} numberOfLines={1}>{strings.pluginPlatform.permissionsTitle}</Text>
            </View>
            <Text style={styles.subtitle} numberOfLines={1}>
              {manifest.displayName}
              {manifest.version !== undefined ? ` · v${manifest.version}` : ''}
              {manifest.packageName !== undefined ? ` · ${manifest.packageName}` : ''}
            </Text>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <View style={[styles.accessPill, readOnly ? styles.accessPillReadOnly : styles.accessPillReadWrite]}>
              <Lock size={14} color={readOnly ? colors.success : colors.warning} strokeWidth={2} />
              <Text style={[styles.accessText, readOnly ? styles.accessTextReadOnly : styles.accessTextReadWrite]}>
                {readOnly ? strings.pluginPlatform.permissionsReadOnly : strings.pluginPlatform.permissionsReadWrite}
              </Text>
            </View>

            <View style={styles.block}>
              <Text style={styles.blockLabel}>{strings.pluginPlatform.permissionsMethods}</Text>
              {declaredActions.length === 0 ? (
                <Text style={styles.emptyValue}>{strings.pluginPlatform.permissionsNone}</Text>
              ) : (
                <View style={styles.chipWrap}>
                  {declaredActions.map(actionId => (
                    <View key={actionId} style={styles.chip}>
                      <Text style={styles.monoText}>{actionId}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.block}>
              <Text style={styles.blockLabel}>{strings.pluginPlatform.permissionsPaths}</Text>
              {grantedEndpoints.length === 0 && pendingEndpoints.length === 0 ? (
                <Text style={styles.emptyValue}>{strings.pluginPlatform.permissionsNone}</Text>
              ) : (
                <View style={styles.pathList}>
                  {grantedEndpoints.map(endpoint => (
                    <View key={`granted:${endpoint}`} style={styles.pathRow}>
                      <Text style={styles.monoText}>{endpoint}</Text>
                    </View>
                  ))}
                  {pendingEndpoints.map(endpoint => (
                    <View key={`pending:${endpoint}`} style={styles.pathRow}>
                      <Text style={styles.monoText}>{`[pending] ${endpoint}`}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.block}>
              <Text style={styles.blockLabel}>{strings.pluginPlatform.permissionsCapabilities}</Text>
              {capabilities.length === 0 ? (
                <Text style={styles.emptyValue}>{strings.pluginPlatform.permissionsNone}</Text>
              ) : (
                <View style={styles.chipWrap}>
                  {capabilities.map(capability => (
                    <View key={capability} style={styles.chip}>
                      <Text style={styles.monoText}>{capability}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View style={styles.noticeBox}>
              <Text style={styles.noticeText}>{strings.pluginPlatform.permissionsLocalOnlyHint}</Text>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Button label={strings.common.close} variant="secondary" onPress={onClose} />
          </View>
        </View>
      )}
    </SheetModal>
  )
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    root: {
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.xs,
      paddingBottom: spacing.md,
      gap: spacing.md,
    },
    header: {
      gap: spacing.xs,
    },
    titleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    title: {
      ...type.title,
      color: colors.ink,
      flex: 1,
    },
    subtitle: {
      ...type.caption,
      color: colors.muted,
    },
    scroll: {
      maxHeight: 360,
    },
    scrollContent: {
      gap: spacing.md,
      paddingBottom: spacing.xs,
    },
    accessPill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      ...continuousRadius(radius.pill),
      borderWidth: 1,
    },
    accessPillReadOnly: {
      backgroundColor: colors.successSoft,
      borderColor: colors.successBorder ?? colors.border,
    },
    accessPillReadWrite: {
      backgroundColor: colors.warningSoft,
      borderColor: colors.warningBorder ?? colors.border,
    },
    accessText: {
      ...type.caption,
      fontWeight: '600',
    },
    accessTextReadOnly: {
      color: colors.success,
    },
    accessTextReadWrite: {
      color: colors.warning,
    },
    block: {
      gap: spacing.xs,
    },
    blockLabel: {
      ...type.caption,
      fontWeight: '600',
      color: colors.muted,
    },
    emptyValue: {
      ...type.body,
      color: colors.subtle,
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    chip: {
      backgroundColor: colors.surfaceStrong,
      ...continuousRadius(radius.sm),
      borderWidth: colors.outlineWidth,
      borderColor: colors.outline,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    pathList: {
      gap: spacing.xs,
    },
    pathRow: {
      backgroundColor: colors.surfaceStrong,
      ...continuousRadius(radius.sm),
      borderWidth: colors.outlineWidth,
      borderColor: colors.outline,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    monoText: {
      ...type.caption,
      fontFamily: monoFontFamily,
      color: colors.ink,
    },
    noticeBox: {
      backgroundColor: colors.grouped,
      ...continuousRadius(radius.md),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
    },
    noticeText: {
      ...type.caption,
      color: colors.muted,
    },
    footer: {
      paddingTop: spacing.xs,
    },
  })
}
