import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Info,
  Puzzle,
} from 'lucide-react-native'
import type {
  DeclarativeUiActionBinding,
  DeclarativeUiActionButtonNode,
  DeclarativeUiBadgeNode,
  DeclarativeUiBannerNode,
  DeclarativeUiCardNode,
  DeclarativeUiConfirm,
  DeclarativeUiDividerNode,
  DeclarativeUiEmptyStateNode,
  DeclarativeUiFormField,
  DeclarativeUiFormNode,
  DeclarativeUiFormSelectField,
  DeclarativeUiInlineBadge,
  DeclarativeUiKeyValueNode,
  DeclarativeUiListNode,
  DeclarativeUiMetricNode,
  DeclarativeUiNode,
  DeclarativeUiProgressNode,
  DeclarativeUiSectionNode,
  DeclarativeUiTabsNode,
  DeclarativeUiTextNode,
  DeclarativeUiTextTone,
  DeclarativeUiTone,
  DeclarativeUiUnknownNode,
} from '@ds-harness-remote/protocol'
import {
  createDeclarativeFormInitialValues,
  validateDeclarativeFormValues,
  type DeclarativeFormValues,
} from '@ds-harness-remote/client-core'
import { strings } from '../../locales/i18n'
import { Button } from '../../ui/components'
import { NativeMarkdown } from '../../ui/markdown'
import { continuousRadius, monoFontFamily } from '../../ui/platform-style'
import { SheetModal } from '../../ui/sheet'
import { radius, spacing, type } from '../../ui/theme'
import { useTheme, type ThemeColors } from '../../ui/theme-context'
import { ThemedTextInput } from '../../ui/themed-text-input'
import { Toggle } from '../../ui/toggle'
import { useThemedStyles } from '../../ui/use-themed-styles'
import { resolvePluginIcon } from './icon-map'

export interface DeclarativeActionRequest {
  actionId: string
  payload?: Record<string, unknown>
  confirm?: DeclarativeUiConfirm
}

export interface DeclarativeUiRendererProps {
  nodes: readonly DeclarativeUiNode[]
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}

export function DeclarativeUiRenderer({
  nodes,
  inFlightActionId,
  onAction,
}: DeclarativeUiRendererProps) {
  const styles = useThemedStyles(createStyles)
  if (nodes.length === 0) return null
  return (
    <View style={styles.nodeList}>
      {nodes.map((node, index) => (
        <DeclarativeNodeView
          key={node.id ?? `${node.type}-${index}`}
          node={node}
          inFlightActionId={inFlightActionId}
          onAction={onAction}
        />
      ))}
    </View>
  )
}

function DeclarativeNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  switch (node.type) {
    case 'text':
      return <TextNodeView node={node} />
    case 'markdown':
      return <MarkdownNodeView content={node.content} />
    case 'badge':
      return <BadgeNodeView node={node} />
    case 'metric':
      return <MetricNodeView node={node} />
    case 'key-value':
      return <KeyValueNodeView node={node} />
    case 'banner':
      return <BannerNodeView node={node} inFlightActionId={inFlightActionId} onAction={onAction} />
    case 'progress':
      return <ProgressNodeView node={node} />
    case 'empty-state':
      return <EmptyStateNodeView node={node} inFlightActionId={inFlightActionId} onAction={onAction} />
    case 'divider':
      return <DividerNodeView node={node} />
    case 'section':
      return <SectionNodeView node={node} inFlightActionId={inFlightActionId} onAction={onAction} />
    case 'card':
      return <CardNodeView node={node} inFlightActionId={inFlightActionId} onAction={onAction} />
    case 'list':
      return <ListNodeView node={node} inFlightActionId={inFlightActionId} onAction={onAction} />
    case 'tabs':
      return <TabsNodeView node={node} inFlightActionId={inFlightActionId} onAction={onAction} />
    case 'action-button':
      return <ActionButtonNodeView node={node} inFlightActionId={inFlightActionId} onAction={onAction} />
    case 'form':
      return <FormNodeView node={node} inFlightActionId={inFlightActionId} onAction={onAction} />
    case 'unknown':
      return <UnknownNodeView node={node} />
  }
}

function toneTextColor(colors: ThemeColors, tone?: DeclarativeUiTextTone | DeclarativeUiTone): string {
  switch (tone) {
    case 'muted':
    case 'neutral':
      return colors.muted
    case 'info':
      return colors.primary
    case 'success':
      return colors.success
    case 'warning':
      return colors.warning
    case 'danger':
      return colors.danger
    default:
      return colors.ink
  }
}

function badgeColors(colors: ThemeColors, tone?: DeclarativeUiTone) {
  switch (tone) {
    case 'info':
      return { bg: colors.primarySoft, fg: colors.primary, border: colors.border }
    case 'success':
      return { bg: colors.successSoft, fg: colors.success, border: colors.successBorder ?? colors.border }
    case 'warning':
      return { bg: colors.warningSoft, fg: colors.warning, border: colors.warningBorder ?? colors.border }
    case 'danger':
      return { bg: colors.dangerSoft, fg: colors.danger, border: colors.dangerBorder ?? colors.border }
    default:
      return { bg: colors.surfaceStrong, fg: colors.muted, border: colors.border }
  }
}

function InlineBadgePill({ badge }: { badge: DeclarativeUiInlineBadge }) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const palette = badgeColors(colors, badge.tone)
  return (
    <View style={[styles.badgePill, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.badgeText, { color: palette.fg }]} numberOfLines={1}>{badge.label}</Text>
    </View>
  )
}

function TextNodeView({ node }: { node: DeclarativeUiTextNode }) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const sizeStyle = node.size === 'lg' ? styles.textLg : node.size === 'sm' ? styles.textSm : styles.textMd
  const weightStyle = node.weight === 'bold'
    ? styles.weightBold
    : node.weight === 'semibold'
      ? styles.weightSemibold
      : node.weight === 'medium'
        ? styles.weightMedium
        : undefined
  return (
    <Text style={[sizeStyle, weightStyle, { color: toneTextColor(colors, node.tone) }]}>
      {node.content}
    </Text>
  )
}

function MarkdownNodeView({ content }: { content: string }) {
  const styles = useThemedStyles(createStyles)
  return (
    <View style={styles.markdownWrap}>
      <NativeMarkdown text={content} suppressReferencedFiles trimLastParagraph />
    </View>
  )
}

function BadgeNodeView({ node }: { node: DeclarativeUiBadgeNode }) {
  const styles = useThemedStyles(createStyles)
  return (
    <View style={styles.badgeWrap}>
      <InlineBadgePill badge={{ label: node.label, tone: node.tone }} />
    </View>
  )
}

function MetricNodeView({ node }: { node: DeclarativeUiMetricNode }) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{node.label}</Text>
      <View style={styles.metricValueRow}>
        <Text style={[styles.metricValue, { color: toneTextColor(colors, node.tone ?? 'default') }]}>
          {node.value}
        </Text>
        {node.delta !== undefined && (
          <View style={styles.metricDeltaChip}>
            <Text style={[styles.metricDeltaText, { color: toneTextColor(colors, node.tone ?? 'muted') }]}>
              {node.delta}
            </Text>
          </View>
        )}
      </View>
      {node.hint !== undefined && node.hint.length > 0 && (
        <Text style={styles.metricHint}>{node.hint}</Text>
      )}
    </View>
  )
}

function KeyValueNodeView({ node }: { node: DeclarativeUiKeyValueNode }) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  if (node.items.length === 0) return null
  return (
    <View style={styles.kvCard}>
      {node.items.map((item, index) => (
        <View key={`${item.key}-${index}`} style={[styles.kvRow, index > 0 && styles.rowDivider]}>
          <Text style={styles.kvKey}>{item.key}</Text>
          <Text
            style={[
              styles.kvValue,
              item.monospace === true && styles.monoText,
              { color: toneTextColor(colors, item.tone) },
            ]}
          >
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  )
}

function BannerNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiBannerNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const palette = node.variant === 'error'
    ? { bg: colors.dangerSoft, border: colors.dangerBorder ?? colors.danger, fg: colors.danger, Icon: AlertCircle }
    : node.variant === 'warning'
      ? { bg: colors.warningSoft, border: colors.warningBorder ?? colors.warning, fg: colors.warning, Icon: AlertTriangle }
      : node.variant === 'success'
        ? { bg: colors.successSoft, border: colors.successBorder ?? colors.success, fg: colors.success, Icon: CheckCircle2 }
        : { bg: colors.primarySoft, border: colors.border, fg: colors.primary, Icon: Info }

  const Icon = palette.Icon
  const action = node.action
  const busy = action !== undefined && inFlightActionId === action.actionId

  return (
    <View style={[styles.banner, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <View style={styles.bannerHeader}>
        <Icon size={17} color={palette.fg} strokeWidth={2} />
        <View style={styles.bannerBody}>
          {node.title !== undefined && (
            <Text style={[styles.bannerTitle, { color: palette.fg }]}>{node.title}</Text>
          )}
          <Text style={styles.bannerMessage}>{node.message}</Text>
        </View>
      </View>
      {action !== undefined && (
        <View style={styles.bannerAction}>
          <ActionBindingChip action={action} busy={busy} disabled={inFlightActionId !== undefined} onAction={onAction} />
        </View>
      )}
    </View>
  )
}

function ProgressNodeView({ node }: { node: DeclarativeUiProgressNode }) {
  const styles = useThemedStyles(createStyles)
  const max = node.max ?? 100
  const ratio = node.indeterminate === true ? 0.45 : Math.max(0, Math.min(1, max > 0 ? node.value / max : 0))
  const percentText = node.indeterminate === true ? '…' : `${Math.round(ratio * 100)}%`

  return (
    <View style={styles.progressBox}>
      {(node.label !== undefined || node.indeterminate !== true) && (
        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel} numberOfLines={1}>{node.label ?? ''}</Text>
          <Text style={styles.progressPercent}>{percentText}</Text>
        </View>
      )}
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.round(ratio * 100)}%` }]} />
      </View>
      {node.hint !== undefined && node.hint.length > 0 && (
        <Text style={styles.progressHint}>{node.hint}</Text>
      )}
    </View>
  )
}

function EmptyStateNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiEmptyStateNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const Icon = resolvePluginIcon(node.icon)
  const action = node.action

  return (
    <View style={styles.emptyCard}>
      <View style={styles.emptyIconWrap}>
        <Icon size={24} color={colors.muted} strokeWidth={1.8} />
      </View>
      <Text style={styles.emptyTitle}>{node.title}</Text>
      {node.description !== undefined && node.description.length > 0 && (
        <Text style={styles.emptyDescription}>{node.description}</Text>
      )}
      {action !== undefined && (
        <View style={styles.emptyAction}>
          <Button
            label={action.label ?? strings.pluginPlatform.openAction}
            variant="secondary"
            loading={inFlightActionId === action.actionId}
            disabled={inFlightActionId !== undefined}
            onPress={() => onAction({
              actionId: action.actionId,
              payload: action.payload,
              confirm: action.confirm,
            })}
          />
        </View>
      )}
    </View>
  )
}

function DividerNodeView({ node }: { node: DeclarativeUiDividerNode }) {
  const styles = useThemedStyles(createStyles)
  if (node.label === undefined) {
    return <View style={styles.dividerLine} />
  }
  return (
    <View style={styles.dividerWithLabel}>
      <View style={styles.dividerHairline} />
      <Text style={styles.dividerLabel}>{node.label}</Text>
      <View style={styles.dividerHairline} />
    </View>
  )
}

function SectionNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiSectionNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const [collapsed, setCollapsed] = useState(node.collapsed === true)

  const headerContent = (
    <View style={styles.sectionHeaderRow}>
      <View style={styles.sectionHeaderCopy}>
        {node.title !== undefined && <Text style={styles.sectionTitle}>{node.title}</Text>}
        {node.subtitle !== undefined && node.subtitle.length > 0 && (
          <Text style={styles.sectionSubtitle}>{node.subtitle}</Text>
        )}
      </View>
      {node.collapsible === true && (
        collapsed
          ? <ChevronDown size={18} color={colors.muted} strokeWidth={2} />
          : <ChevronUp size={18} color={colors.muted} strokeWidth={2} />
      )}
    </View>
  )

  return (
    <View style={styles.sectionWrap}>
      {(node.title !== undefined || node.subtitle !== undefined || node.collapsible === true) && (
        node.collapsible === true ? (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: !collapsed }}
            onPress={() => setCollapsed(prev => !prev)}
            style={({ pressed }) => [styles.sectionHeaderPressable, pressed && styles.pressedFade]}
          >
            {headerContent}
          </Pressable>
        ) : (
          headerContent
        )
      )}
      {!collapsed && (
        <DeclarativeUiRenderer
          nodes={node.children}
          inFlightActionId={inFlightActionId}
          onAction={onAction}
        />
      )}
    </View>
  )
}

function CardNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiCardNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const styles = useThemedStyles(createStyles)
  const action = node.action
  const hasHeader = node.title !== undefined || node.subtitle !== undefined || node.badge !== undefined

  return (
    <View style={styles.card}>
      {hasHeader && (
        <View style={styles.cardHeader}>
          <View style={styles.cardHeaderCopy}>
            {node.title !== undefined && <Text style={styles.cardTitle}>{node.title}</Text>}
            {node.subtitle !== undefined && node.subtitle.length > 0 && (
              <Text style={styles.cardSubtitle}>{node.subtitle}</Text>
            )}
          </View>
          {node.badge !== undefined && <InlineBadgePill badge={node.badge} />}
        </View>
      )}
      {node.children.length > 0 && (
        <DeclarativeUiRenderer
          nodes={node.children}
          inFlightActionId={inFlightActionId}
          onAction={onAction}
        />
      )}
      {action !== undefined && (
        <View style={styles.cardFooter}>
          <ActionBindingChip
            action={action}
            busy={inFlightActionId === action.actionId}
            disabled={inFlightActionId !== undefined}
            onAction={onAction}
          />
        </View>
      )}
    </View>
  )
}

function ListNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiListNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  if (node.items.length === 0) {
    return (
      <View style={styles.listEmptyBox}>
        <Text style={styles.listEmptyText}>{node.emptyText ?? strings.pluginPlatform.listEmpty}</Text>
      </View>
    )
  }
  return (
    <View style={styles.listCard}>
      {node.items.map((item, index) => {
        const Icon = item.icon !== undefined ? resolvePluginIcon(item.icon) : undefined
        const action = item.action
        const interactive = action !== undefined && item.disabled !== true && inFlightActionId === undefined
        const busy = action !== undefined && inFlightActionId === action.actionId

        const rowBody = (
          <View style={[styles.listRow, index > 0 && styles.rowDivider, item.disabled === true && styles.disabledRow]}>
            {Icon !== undefined && (
              <View style={styles.listIconWrap}>
                <Icon size={18} color={colors.muted} strokeWidth={1.9} />
              </View>
            )}
            <View style={styles.listCopy}>
              <Text style={styles.listTitle}>{item.title}</Text>
              {item.subtitle !== undefined && item.subtitle.length > 0 && (
                <Text style={styles.listSubtitle}>{item.subtitle}</Text>
              )}
            </View>
            <View style={styles.listTrailing}>
              {item.badge !== undefined && <InlineBadgePill badge={item.badge} />}
              {item.trailingText !== undefined && item.trailingText.length > 0 && (
                <Text style={styles.listTrailingText}>{item.trailingText}</Text>
              )}
              {busy ? (
                <ActivityIndicator size="small" color={colors.muted} />
              ) : action !== undefined ? (
                <ChevronRight size={16} color={colors.subtle} strokeWidth={2} />
              ) : null}
            </View>
          </View>
        )

        if (action === undefined) {
          return <View key={item.id}>{rowBody}</View>
        }

        return (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityState={{ disabled: !interactive, busy }}
            disabled={!interactive}
            onPress={() => onAction({
              actionId: action.actionId,
              payload: action.payload,
              confirm: action.confirm,
            })}
            style={({ pressed }) => [pressed && interactive && styles.pressedRow]}
          >
            {rowBody}
          </Pressable>
        )
      })}
    </View>
  )
}

function TabsNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiTabsNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const styles = useThemedStyles(createStyles)
  const initialTabId = node.activeTabId !== undefined && node.tabs.some(tab => tab.id === node.activeTabId)
    ? node.activeTabId
    : node.tabs[0]?.id ?? ''
  const [selectedTabId, setSelectedTabId] = useState(initialTabId)

  useEffect(() => {
    if (!node.tabs.some(tab => tab.id === selectedTabId)) {
      setSelectedTabId(initialTabId)
    }
  }, [initialTabId, node.tabs, selectedTabId])

  const activeTab = node.tabs.find(tab => tab.id === selectedTabId) ?? node.tabs[0]

  return (
    <View style={styles.tabsWrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsBar}>
        {node.tabs.map(tab => {
          const selected = tab.id === activeTab?.id
          return (
            <Pressable
              key={tab.id}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setSelectedTabId(tab.id)}
              style={({ pressed }) => [
                styles.tabChip,
                selected && styles.tabChipSelected,
                pressed && styles.pressedFade,
              ]}
            >
              <Text style={[styles.tabLabel, selected && styles.tabLabelSelected]}>{tab.label}</Text>
              {tab.badge !== undefined && tab.badge.length > 0 && (
                <Text style={[styles.tabBadge, selected && styles.tabBadgeSelected]}>{tab.badge}</Text>
              )}
            </Pressable>
          )
        })}
      </ScrollView>
      {activeTab !== undefined && (
        <DeclarativeUiRenderer
          nodes={activeTab.children}
          inFlightActionId={inFlightActionId}
          onAction={onAction}
        />
      )}
    </View>
  )
}

function ActionButtonNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiActionButtonNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const Icon = node.icon !== undefined ? resolvePluginIcon(node.icon) : undefined
  const busy = inFlightActionId === node.actionId
  const disabled = node.disabled === true || inFlightActionId !== undefined
  return (
    <Button
      label={node.label}
      icon={Icon}
      variant={node.variant ?? 'primary'}
      loading={busy}
      loadingLabel={strings.pluginPlatform.actionSubmitting}
      disabled={disabled}
      onPress={() => onAction({
        actionId: node.actionId,
        payload: node.payload,
        confirm: node.confirm,
      })}
    />
  )
}

function ActionBindingChip({
  action,
  busy,
  disabled,
  onAction,
}: {
  action: DeclarativeUiActionBinding
  busy: boolean
  disabled: boolean
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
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
        styles.inlineActionChip,
        pressed && !disabled && styles.pressedFade,
        disabled && styles.disabledRow,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={colors.primary} />
      ) : (
        <Text style={styles.inlineActionText}>{action.label ?? strings.pluginPlatform.openAction}</Text>
      )}
    </Pressable>
  )
}

function FormNodeView({
  node,
  inFlightActionId,
  onAction,
}: {
  node: DeclarativeUiFormNode
  inFlightActionId?: string
  onAction: (request: DeclarativeActionRequest) => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  const [values, setValues] = useState<DeclarativeFormValues>(() => createDeclarativeFormInitialValues(node))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [selectField, setSelectField] = useState<DeclarativeUiFormSelectField>()

  useEffect(() => {
    setValues(createDeclarativeFormInitialValues(node))
    setErrors({})
  }, [node.formId])

  const submitting = inFlightActionId === node.submitActionId
  const locked = inFlightActionId !== undefined

  const updateField = (name: string, nextValue: string | number | boolean | undefined) => {
    setValues(current => ({ ...current, [name]: nextValue }))
    setErrors(current => {
      if (!(name in current)) return current
      const next = { ...current }
      delete next[name]
      return next
    })
  }

  const handleSubmit = () => {
    if (locked) return
    const validation = validateDeclarativeFormValues(node, values)
    if (!validation.valid) {
      setErrors(validation.errors)
      return
    }
    setErrors({})
    onAction({
      actionId: node.submitActionId,
      payload: {
        formId: node.formId,
        values: validation.sanitizedValues,
      },
      confirm: node.confirm,
    })
  }

  return (
    <View style={styles.formCard}>
      {node.title !== undefined && <Text style={styles.cardTitle}>{node.title}</Text>}
      {node.description !== undefined && node.description.length > 0 && (
        <Text style={styles.cardSubtitle}>{node.description}</Text>
      )}

      <View style={styles.formFields}>
        {node.fields.map(field => (
          <FormFieldRow
            key={field.name}
            field={field}
            value={values[field.name]}
            error={errors[field.name]}
            disabled={locked || field.disabled === true}
            onChange={next => updateField(field.name, next)}
            onOpenSelect={setSelectField}
          />
        ))}
      </View>

      <Button
        label={node.submitLabel ?? strings.pluginPlatform.actionSubmit}
        variant={node.submitVariant ?? 'primary'}
        loading={submitting}
        loadingLabel={strings.pluginPlatform.actionSubmitting}
        disabled={locked}
        onPress={handleSubmit}
      />

      <SheetModal
        visible={selectField !== undefined}
        onClose={() => setSelectField(undefined)}
        dismissLabel={strings.common.close}
      >
        {selectField !== undefined && (
          <View style={styles.selectSheet}>
            <Text style={styles.selectSheetTitle}>{selectField.label}</Text>
            <ScrollView style={styles.selectSheetList}>
              {selectField.options.map(option => {
                const selected = values[selectField.name] === option.value
                const optionDisabled = option.disabled === true
                return (
                  <Pressable
                    key={option.value}
                    accessibilityRole="button"
                    accessibilityState={{ selected, disabled: optionDisabled }}
                    disabled={optionDisabled}
                    onPress={() => {
                      updateField(selectField.name, option.value)
                      setSelectField(undefined)
                    }}
                    style={({ pressed }) => [
                      styles.selectOptionRow,
                      pressed && !optionDisabled && styles.pressedRow,
                      optionDisabled && styles.disabledRow,
                    ]}
                  >
                    <Text style={styles.selectOptionLabel}>{option.label}</Text>
                    {selected && <Check size={18} color={colors.primary} strokeWidth={2.2} />}
                  </Pressable>
                )
              })}
            </ScrollView>
          </View>
        )}
      </SheetModal>
    </View>
  )
}

function FormFieldRow({
  field,
  value,
  error,
  disabled,
  onChange,
  onOpenSelect,
}: {
  field: DeclarativeUiFormField
  value: string | number | boolean | undefined
  error?: string
  disabled: boolean
  onChange: (value: string | number | boolean | undefined) => void
  onOpenSelect: (field: DeclarativeUiFormSelectField) => void
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)

  if (field.type === 'toggle') {
    const checked = value === true
    return (
      <View style={styles.fieldGroup}>
        <View style={styles.toggleRow}>
          <View style={styles.toggleCopy}>
            <Text style={styles.fieldLabel}>
              {field.label}
              {field.required === true ? ' *' : ''}
            </Text>
            {field.helpText !== undefined && field.helpText.length > 0 && (
              <Text style={styles.fieldHelp}>{field.helpText}</Text>
            )}
          </View>
          <Toggle
            value={checked}
            disabled={disabled}
            accessibilityLabel={field.label}
            onValueChange={onChange}
          />
        </View>
        {error !== undefined && <Text style={styles.fieldError}>{error}</Text>}
      </View>
    )
  }

  if (field.type === 'select') {
    const selectedOption = field.options.find(option => option.value === value)
    return (
      <View style={styles.fieldGroup}>
        <Text style={styles.fieldLabel}>
          {field.label}
          {field.required === true ? ' *' : ''}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => onOpenSelect(field)}
          style={({ pressed }) => [
            styles.selectTrigger,
            error !== undefined && styles.inputInvalid,
            pressed && !disabled && styles.pressedFade,
            disabled && styles.disabledRow,
          ]}
        >
          <Text style={[styles.selectTriggerText, selectedOption === undefined && styles.selectPlaceholder]}>
            {selectedOption?.label ?? strings.pluginPlatform.selectPlaceholder}
          </Text>
          <ChevronDown size={16} color={colors.muted} strokeWidth={2} />
        </Pressable>
        {field.helpText !== undefined && field.helpText.length > 0 && (
          <Text style={styles.fieldHelp}>{field.helpText}</Text>
        )}
        {error !== undefined && <Text style={styles.fieldError}>{error}</Text>}
      </View>
    )
  }

  const textValue = value === undefined ? '' : String(value)
  const isTextarea = field.type === 'textarea'
  const isNumber = field.type === 'number'

  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>
        {field.label}
        {field.required === true ? ' *' : ''}
      </Text>
      <ThemedTextInput
        value={textValue}
        editable={!disabled}
        invalid={error !== undefined}
        placeholder={field.placeholder}
        placeholderTextColor={colors.subtle}
        multiline={isTextarea}
        numberOfLines={isTextarea ? (field.rows ?? 4) : 1}
        keyboardType={isNumber ? 'decimal-pad' : 'default'}
        onChangeText={next => onChange(next)}
        style={[
          styles.textInput,
          isTextarea && styles.textareaInput,
          disabled && styles.disabledRow,
        ]}
      />
      {field.helpText !== undefined && field.helpText.length > 0 && (
        <Text style={styles.fieldHelp}>{field.helpText}</Text>
      )}
      {error !== undefined && <Text style={styles.fieldError}>{error}</Text>}
    </View>
  )
}

function UnknownNodeView({ node }: { node: DeclarativeUiUnknownNode }) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createStyles)
  return (
    <View style={styles.unknownCard}>
      <View style={styles.unknownHeader}>
        <Puzzle size={16} color={colors.muted} strokeWidth={1.9} />
        <Text style={styles.unknownTitle}>{strings.pluginPlatform.unknownNodeTitle}</Text>
      </View>
      <Text style={styles.unknownBody}>
        {node.fallbackText ?? strings.pluginPlatform.unknownNodeBody(node.originalType)}
      </Text>
    </View>
  )
}

function createStyles(colors: ThemeColors) {
  return StyleSheet.create({
    nodeList: {
      gap: spacing.md,
    },
    textSm: {
      ...type.caption,
    },
    textMd: {
      ...type.body,
    },
    textLg: {
      ...type.title,
    },
    weightMedium: {
      fontWeight: '500',
    },
    weightSemibold: {
      fontWeight: '600',
    },
    weightBold: {
      fontWeight: '700',
    },
    markdownWrap: {
      gap: spacing.xs,
    },
    badgeWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
    },
    badgePill: {
      ...continuousRadius(radius.pill),
      borderWidth: 1,
      paddingHorizontal: spacing.sm,
      paddingVertical: 2,
    },
    badgeText: {
      ...type.caption,
      fontWeight: '600',
    },
    metricCard: {
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.xs,
    },
    metricLabel: {
      ...type.caption,
      color: colors.muted,
    },
    metricValueRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.sm,
      flexWrap: 'wrap',
    },
    metricValue: {
      ...type.heading,
      fontWeight: '700',
    },
    metricDeltaChip: {
      backgroundColor: colors.surfaceStrong,
      ...continuousRadius(radius.sm),
      paddingHorizontal: spacing.xs,
      paddingVertical: 2,
    },
    metricDeltaText: {
      ...type.caption,
      fontWeight: '600',
    },
    metricHint: {
      ...type.caption,
      color: colors.subtle,
    },
    kvCard: {
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    kvRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      gap: spacing.md,
    },
    kvKey: {
      ...type.caption,
      color: colors.muted,
      flexShrink: 0,
    },
    kvValue: {
      ...type.body,
      textAlign: 'right',
      flex: 1,
    },
    monoText: {
      fontFamily: monoFontFamily,
    },
    rowDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: colors.separator,
    },
    banner: {
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      padding: spacing.md,
      gap: spacing.sm,
    },
    bannerHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.sm,
    },
    bannerBody: {
      flex: 1,
      gap: 2,
    },
    bannerTitle: {
      ...type.body,
      fontWeight: '600',
    },
    bannerMessage: {
      ...type.caption,
      color: colors.ink,
    },
    bannerAction: {
      alignItems: 'flex-start',
    },
    progressBox: {
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.xs,
    },
    progressHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: spacing.sm,
    },
    progressLabel: {
      ...type.body,
      color: colors.ink,
      flex: 1,
    },
    progressPercent: {
      ...type.caption,
      color: colors.muted,
      fontWeight: '600',
    },
    progressTrack: {
      height: 8,
      borderRadius: radius.pill,
      backgroundColor: colors.surfaceStrong,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: radius.pill,
      backgroundColor: colors.progressActive ?? colors.primary,
    },
    progressHint: {
      ...type.caption,
      color: colors.muted,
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
    emptyIconWrap: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: colors.surfaceStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyTitle: {
      ...type.title,
      color: colors.ink,
      textAlign: 'center',
    },
    emptyDescription: {
      ...type.body,
      color: colors.muted,
      textAlign: 'center',
    },
    emptyAction: {
      marginTop: spacing.xs,
      alignSelf: 'stretch',
    },
    dividerLine: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.separator,
      marginVertical: spacing.xs,
    },
    dividerWithLabel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginVertical: spacing.xs,
    },
    dividerHairline: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
      backgroundColor: colors.separator,
    },
    dividerLabel: {
      ...type.caption,
      color: colors.subtle,
    },
    sectionWrap: {
      gap: spacing.sm,
    },
    sectionHeaderPressable: {
      ...continuousRadius(radius.sm),
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    sectionHeaderCopy: {
      flex: 1,
      gap: 2,
    },
    sectionTitle: {
      ...type.title,
      color: colors.ink,
    },
    sectionSubtitle: {
      ...type.caption,
      color: colors.muted,
    },
    card: {
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.md,
    },
    cardHeader: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    cardHeaderCopy: {
      flex: 1,
      gap: 2,
    },
    cardTitle: {
      ...type.title,
      color: colors.ink,
    },
    cardSubtitle: {
      ...type.caption,
      color: colors.muted,
    },
    cardFooter: {
      flexDirection: 'row',
      justifyContent: 'flex-end',
    },
    listCard: {
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    listRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.md,
      gap: spacing.sm,
    },
    listIconWrap: {
      width: 32,
      height: 32,
      ...continuousRadius(radius.sm),
      backgroundColor: colors.surfaceStrong,
      alignItems: 'center',
      justifyContent: 'center',
    },
    listCopy: {
      flex: 1,
      gap: 2,
    },
    listTitle: {
      ...type.body,
      color: colors.ink,
      fontWeight: '500',
    },
    listSubtitle: {
      ...type.caption,
      color: colors.muted,
    },
    listTrailing: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    listTrailingText: {
      ...type.caption,
      color: colors.muted,
    },
    listEmptyBox: {
      backgroundColor: colors.grouped,
      ...continuousRadius(radius.md),
      padding: spacing.md,
      alignItems: 'center',
    },
    listEmptyText: {
      ...type.caption,
      color: colors.muted,
    },
    tabsWrap: {
      gap: spacing.md,
    },
    tabsBar: {
      gap: spacing.xs,
    },
    tabChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      ...continuousRadius(radius.pill),
      backgroundColor: colors.surfaceStrong,
      borderWidth: 1,
      borderColor: colors.border,
    },
    tabChipSelected: {
      backgroundColor: colors.primary,
      borderColor: colors.primary,
    },
    tabLabel: {
      ...type.caption,
      fontWeight: '600',
      color: colors.ink,
    },
    tabLabelSelected: {
      color: colors.onPrimary ?? colors.white,
    },
    tabBadge: {
      ...type.caption,
      color: colors.muted,
    },
    tabBadgeSelected: {
      color: colors.onPrimary ?? colors.white,
    },
    inlineActionChip: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
      ...continuousRadius(radius.pill),
      backgroundColor: colors.primarySoft,
      borderWidth: 1,
      borderColor: colors.border,
    },
    inlineActionText: {
      ...type.caption,
      fontWeight: '600',
      color: colors.primary,
    },
    formCard: {
      backgroundColor: colors.card,
      ...continuousRadius(radius.lg),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.md,
    },
    formFields: {
      gap: spacing.md,
    },
    fieldGroup: {
      gap: spacing.xs,
    },
    fieldLabel: {
      ...type.caption,
      fontWeight: '600',
      color: colors.ink,
    },
    fieldHelp: {
      ...type.caption,
      color: colors.muted,
    },
    fieldError: {
      ...type.caption,
      color: colors.danger,
    },
    textInput: {
      backgroundColor: colors.surface,
      ...continuousRadius(radius.md),
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      ...type.body,
      color: colors.ink,
    },
    textareaInput: {
      minHeight: 96,
      textAlignVertical: 'top',
    },
    inputInvalid: {
      borderColor: colors.danger,
    },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.md,
    },
    toggleCopy: {
      flex: 1,
      gap: 2,
    },
    selectTrigger: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: colors.surface,
      ...continuousRadius(radius.md),
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      gap: spacing.sm,
    },
    selectTriggerText: {
      ...type.body,
      color: colors.ink,
      flex: 1,
    },
    selectPlaceholder: {
      color: colors.subtle,
    },
    selectSheet: {
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
      gap: spacing.sm,
    },
    selectSheetTitle: {
      ...type.title,
      color: colors.ink,
    },
    selectSheetList: {
      maxHeight: 320,
    },
    selectOptionRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.separator,
    },
    selectOptionLabel: {
      ...type.body,
      color: colors.ink,
      flex: 1,
    },
    unknownCard: {
      backgroundColor: colors.grouped,
      ...continuousRadius(radius.md),
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacing.md,
      gap: spacing.xs,
    },
    unknownHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    unknownTitle: {
      ...type.caption,
      fontWeight: '600',
      color: colors.muted,
    },
    unknownBody: {
      ...type.caption,
      color: colors.subtle,
    },
    pressedFade: {
      opacity: 0.72,
    },
    pressedRow: {
      backgroundColor: colors.surfaceStrong,
    },
    disabledRow: {
      opacity: 0.5,
    },
  })
}
