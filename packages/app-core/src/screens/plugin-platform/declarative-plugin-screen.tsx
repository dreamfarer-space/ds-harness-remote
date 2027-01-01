import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { ArrowLeft, RefreshCw, Shield, X } from 'lucide-react-native'
import type { DeclarativeUiActionButtonNode, PluginManifest } from '@ds-harness-remote/protocol'
import { strings } from '../../locales/i18n'
import {
  usePluginPlatformStore,
  type PluginOpenHarnessSessionTarget,
  type PluginToastItem,
} from '../../state/plugin-platform-store'
import { Button } from '../../ui/components'
import { continuousRadius } from '../../ui/platform-style'
import { CONTENT_MAX_WIDTH } from '../../ui/responsive'
import { radius, spacing, type } from '../../ui/theme'
import { useTheme, type ThemeColors } from '../../ui/theme-context'
import { useThemedStyles } from '../../ui/use-themed-styles'
import { ConfirmDialog } from '../chat/confirm-dialog'
import { DeclarativeUiRenderer, type DeclarativeActionRequest } from './declarative-ui-renderer'
import { resolvePluginIcon } from './icon-map'
import { PermissionsSheet } from './permissions-sheet'

export interface DeclarativePluginScreenProps {
  manifest?: PluginManifest
  onExit: () => void
  onOpenHarnessSession?: (target: PluginOpenHarnessSessionTarget) => void | Promise<void>
}

export function DeclarativePluginScreen({
  manifest,
  onExit,
  onOpenHarnessSession,
}: DeclarativePluginScreenProps) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const activePluginId = usePluginPlatformStore(state => state.activePluginId)
  const connectionGeneration = usePluginPlatformStore(state => state.connectionGeneration)
  const document = usePluginPlatformStore(state => state.document)
  const navigationStack = usePluginPlatformStore(state => state.navigationStack)
  const screenLoading = usePluginPlatformStore(state => state.screenLoading)
  const screenError = usePluginPlatformStore(state => state.screenError)
  const inFlightActionId = usePluginPlatformStore(state => state.inFlightActionId)
  const toasts = usePluginPlatformStore(state => state.toasts)
  const refreshScreen = usePluginPlatformStore(state => state.refreshScreen)
  const navigateBack = usePluginPlatformStore(state => state.navigateBack)
  const dispatchAction = usePluginPlatformStore(state => state.dispatchAction)
  const dismissToast = usePluginPlatformStore(state => state.dismissToast)
  const consumePendingSessionOpen = usePluginPlatformStore(state => state.consumePendingSessionOpen)

  const [permissionsOpen, setPermissionsOpen] = useState(false)
  const [pendingConfirm, setPendingConfirm] = useState<DeclarativeActionRequest>()

  useEffect(() => {
    setPendingConfirm(undefined)
    setPermissionsOpen(false)
  }, [activePluginId, document?.screenId, connectionGeneration])

  const activeToast = toasts.at(-1)
  useEffect(() => {
    if (activeToast === undefined) return
    const timer = setTimeout(() => {
      dismissToast(activeToast.id)
    }, activeToast.durationMs)
    return () => clearTimeout(timer)
  }, [activeToast, dismissToast])

  const executeAction = async (request: DeclarativeActionRequest) => {
    const outcome = await dispatchAction({
      actionId: request.actionId,
      payload: request.payload,
    })
    if (outcome.openHarnessSession !== undefined) {
      const target = consumePendingSessionOpen() ?? outcome.openHarnessSession
      await onOpenHarnessSession?.(target)
    }
  }

  const handleAction = (request: DeclarativeActionRequest) => {
    if (request.confirm !== undefined) {
      setPendingConfirm(request)
      return
    }
    void executeAction(request)
  }

  const handleBack = () => {
    if (navigationStack.length > 1) {
      void navigateBack()
    } else {
      onExit()
    }
  }

  const title = document?.title ?? manifest?.displayName ?? strings.pluginPlatform.title
  const subtitle = document?.subtitle ?? manifest?.description
  const canRefresh = document?.refreshable !== false
  const headerActions = document?.headerActions ?? []
  const footerActions = document?.footerActions ?? []

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.common.back}
          onPress={handleBack}
          hitSlop={8}
          style={({ pressed }) => [styles.headerBtn, pressed && styles.pressedFade]}
        >
          <ArrowLeft size={20} color={colors.ink} strokeWidth={2} />
        </Pressable>

        <View style={styles.headerTitleWrap}>
          <Text style={styles.headerTitle} numberOfLines={1}>{title}</Text>
          {subtitle !== undefined && subtitle.length > 0 && (
            <Text style={styles.headerSubtitle} numberOfLines={1}>{subtitle}</Text>
          )}
        </View>

        <View style={styles.headerRight}>
          {manifest !== undefined && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.pluginPlatform.permissionsAction}
              onPress={() => setPermissionsOpen(true)}
              hitSlop={8}
              style={({ pressed }) => [styles.headerBtn, pressed && styles.pressedFade]}
            >
              <Shield size={18} color={colors.ink} strokeWidth={1.9} />
            </Pressable>
          )}
          {canRefresh && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.common.refresh}
              disabled={screenLoading}
              onPress={() => void refreshScreen()}
              hitSlop={8}
              style={({ pressed }) => [styles.headerBtn, pressed && styles.pressedFade]}
            >
              {screenLoading
                ? <ActivityIndicator size="small" color={colors.muted} />
                : <RefreshCw size={18} color={colors.ink} strokeWidth={1.9} />}
            </Pressable>
          )}
        </View>
      </View>

      {headerActions.length > 0 && (
        <View style={styles.headerActionsRow}>
          {headerActions.map((action, index) => (
            <HeaderActionPill
              key={action.id ?? `${action.actionId}-${index}`}
              action={action}
              inFlightActionId={inFlightActionId}
              onAction={handleAction}
            />
          ))}
        </View>
      )}

      {document === undefined ? (
        <View style={styles.center}>
          {screenError === undefined ? (
            <>
              <ActivityIndicator color={colors.muted} />
              <Text style={styles.muted}>{strings.pluginPlatform.loadingScreen}</Text>
            </>
          ) : (
            <>
              <Text style={styles.errorText}>{screenError}</Text>
              <Button label={strings.common.retry} variant="secondary" onPress={() => void refreshScreen()} />
            </>
          )}
        </View>
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={canRefresh ? (
            <RefreshControl
              refreshing={screenLoading}
              onRefresh={() => void refreshScreen()}
              tintColor={colors.muted}
            />
          ) : undefined}
        >
          <View style={styles.contentColumn}>
            {screenError !== undefined && (
              <View style={styles.inlineErrorBox}>
                <Text style={styles.inlineErrorText}>{screenError}</Text>
              </View>
            )}
            {document.nodes !== undefined && document.nodes.length > 0 && (
              <DeclarativeUiRenderer
                nodes={document.nodes}
                inFlightActionId={inFlightActionId}
                onAction={handleAction}
              />
            )}
            {document.sections !== undefined && document.sections.length > 0 && (
              <DeclarativeUiRenderer
                nodes={document.sections}
                inFlightActionId={inFlightActionId}
                onAction={handleAction}
              />
            )}
          </View>
        </ScrollView>
      )}

      {footerActions.length > 0 && (
        <View style={styles.footerBar}>
          <View style={styles.footerColumn}>
            {footerActions.map((action, index) => {
              const Icon = action.icon !== undefined ? resolvePluginIcon(action.icon) : undefined
              return (
                <View key={action.id ?? `${action.actionId}-${index}`} style={styles.footerBtnSlot}>
                  <Button
                    label={action.label}
                    icon={Icon}
                    variant={action.variant ?? 'primary'}
                    loading={inFlightActionId === action.actionId}
                    loadingLabel={strings.pluginPlatform.actionSubmitting}
                    disabled={action.disabled === true || inFlightActionId !== undefined}
                    onPress={() => handleAction({
                      actionId: action.actionId,
                      payload: action.payload,
                      confirm: action.confirm,
                    })}
                  />
                </View>
              )
            })}
          </View>
        </View>
      )}

      {activeToast !== undefined && (
        <ToastBanner toast={activeToast} onDismiss={() => dismissToast(activeToast.id)} />
      )}

      <PermissionsSheet
        visible={permissionsOpen}
        manifest={manifest}
        onClose={() => setPermissionsOpen(false)}
      />

      <ConfirmDialog
        visible={pendingConfirm !== undefined}
        title={pendingConfirm?.confirm?.title ?? ''}
        message={pendingConfirm?.confirm?.message}
        buttons={[
          {
            label: pendingConfirm?.confirm?.cancelLabel ?? strings.pluginPlatform.actionConfirmCancel,
            role: 'cancel',
          },
          {
            label: pendingConfirm?.confirm?.confirmLabel ?? strings.pluginPlatform.actionConfirmOk,
            role: 'default',
            onPress: () => {
              const confirmed = pendingConfirm
              if (confirmed !== undefined) {
                void executeAction(confirmed)
              }
            },
          },
        ]}
        onClose={() => setPendingConfirm(undefined)}
      />
    </View>
  )
}

function HeaderActionPill({
  action,
  inFlightActionId,
  onAction,
}: {
  action: DeclarativeUiActionButtonNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const Icon = action.icon !== undefined ? resolvePluginIcon(action.icon) : undefined
  const busy = inFlightActionId === action.actionId
  const disabled = action.disabled === true || inFlightActionId !== undefined
  const isDanger = action.variant === 'danger'
  const isPrimary = action.variant === 'primary'

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={() => onAction({
        actionId: action.actionId,
        payload: action.payload,
        confirm: action.confirm,
      })}
      style={({ pressed }) => [
        styles.headerActionPill,
        isPrimary && styles.headerActionPillPrimary,
        isDanger && styles.headerActionPillDanger,
        pressed && !disabled && styles.pressedFade,
        disabled && styles.disabledOpacity,
      ]}
    >
      {busy ? (
        <ActivityIndicator
          size="small"
          color={isPrimary ? (colors.onPrimary ?? colors.white) : isDanger ? colors.danger : colors.ink}
        />
      ) : (
        <>
          {Icon !== undefined && (
            <Icon
              size={14}
              color={isPrimary ? (colors.onPrimary ?? colors.white) : isDanger ? colors.danger : colors.ink}
              strokeWidth={2}
            />
          )}
          <Text
            style={[
              styles.headerActionText,
              isPrimary && styles.headerActionTextPrimary,
              isDanger && styles.headerActionTextDanger,
            ]}
            numberOfLines={1}
          >
            {action.label}
          </Text>
        </>
      )}
    </Pressable>
  )
}

function ToastBanner({ toast, onDismiss }: { toast: PluginToastItem; onDismiss: () => void }) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const palette = toast.tone === 'error'
    ? { bg: colors.dangerSoft, border: colors.dangerBorder ?? colors.danger, fg: colors.danger }
    : toast.tone === 'warning'
      ? { bg: colors.warningSoft, border: colors.warningBorder ?? colors.warning, fg: colors.warning }
      : toast.tone === 'success'
        ? { bg: colors.successSoft, border: colors.successBorder ?? colors.success, fg: colors.success }
        : { bg: colors.elevated, border: colors.border, fg: colors.ink }

  return (
    <View style={styles.toastHost} pointerEvents="box-none">
      <View style={[styles.toastCard, { backgroundColor: palette.bg, borderColor: palette.border }]}>
        <Text style={[styles.toastText, { color: palette.fg }]}>{toast.message}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={strings.common.close} onPress={onDismiss} hitSlop={8}>
          <X size={16} color={palette.fg} strokeWidth={2} />
        </Pressable>
      </View>
    </View>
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
    headerTitleWrap: {
      flex: 1,
      gap: 2,
    },
    headerTitle: {
      ...type.title,
      color: colors.ink,
    },
    headerSubtitle: {
      ...type.caption,
      color: colors.muted,
    },
    headerRight: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    headerActionsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.separator,
    },
    headerActionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      ...continuousRadius(radius.pill),
      backgroundColor: colors.surfaceStrong,
      borderWidth: 1,
      borderColor: colors.border,
    },
    headerActionPillPrimary: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    headerActionPillDanger: {
      backgroundColor: colors.dangerSoft,
      borderColor: colors.dangerBorder ?? colors.danger,
    },
    headerActionText: {
      ...type.caption,
      fontWeight: '600',
      color: colors.ink,
    },
    headerActionTextPrimary: {
      color: colors.onPrimary ?? colors.white,
    },
    headerActionTextDanger: {
      color: colors.danger,
    },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xl,
      gap: spacing.md,
    },
    muted: {
      ...type.body,
      color: colors.muted,
      textAlign: 'center',
    },
    errorText: {
      ...type.body,
      color: colors.danger,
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
    inlineErrorBox: {
      backgroundColor: colors.dangerSoft,
      ...continuousRadius(radius.md),
      borderWidth: 1,
      borderColor: colors.dangerBorder ?? colors.danger,
      padding: spacing.md,
    },
    inlineErrorText: {
      ...type.caption,
      color: colors.danger,
    },
    footerBar: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.separator,
      backgroundColor: colors.surface,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      alignItems: 'center',
    },
    footerColumn: {
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      flexDirection: 'row',
      gap: spacing.sm,
    },
    footerBtnSlot: {
      flex: 1,
    },
    toastHost: {
      position: 'absolute',
      left: spacing.md,
      right: spacing.md,
      bottom: spacing.lg,
      alignItems: 'center',
    },
    toastCard: {
      width: '100%',
      maxWidth: CONTENT_MAX_WIDTH,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      ...continuousRadius(radius.md),
      borderWidth: 1,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    toastText: {
      ...type.caption,
      fontWeight: '500',
      flex: 1,
    },
    pressedFade: {
      opacity: 0.72,
    },
    disabledOpacity: {
      opacity: 0.5,
    },
  })
}
