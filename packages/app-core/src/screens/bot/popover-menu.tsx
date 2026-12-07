import { Pressable, StyleSheet, Text, View } from 'react-native'
import type { LucideIcon } from 'lucide-react-native'
import { GlassMorphMenu } from '../../ui/glass'
import type { Rect } from '../../ui/motion'
import { useTheme, type ThemeColors } from '../../ui/theme-context'
import { useThemedStyles } from '../../ui/use-themed-styles'

export interface BotPopoverAction {
  key: string
  label: string
  icon?: LucideIcon
  danger?: boolean
  selected?: boolean
  disabled?: boolean
  onPress: () => void
}

/**
 * Floating anchored glass popover menu.
 * On Android Tier 1/2 with a valid `anchorRect`, morphs directly out of the
 * trigger capsule via `GlassMorphMenu`; otherwise falls back cleanly to a
 * corner-anchored translucent card.
 */
export function BotFloatingPopover({
  visible,
  actions,
  onClose,
  anchor = 'top-right',
  anchorRect,
  topOffset = 54,
  bottomOffset = 72,
}: {
  visible: boolean
  actions: BotPopoverAction[]
  onClose: () => void
  anchor?: 'top-right' | 'top-left' | 'bottom-left'
  anchorRect?: Rect
  topOffset?: number
  bottomOffset?: number
}) {
  const { colors } = useTheme()
  const styles = useThemedStyles(createPopoverStyles)

  if (actions.length === 0) return null

  const preferredHeight = Math.min(400, actions.length * 46 + 16)

  return (
    <GlassMorphMenu
      visible={visible}
      onClose={onClose}
      anchor={anchorRect}
      fallback="popover"
      popoverAnchorCorner={anchor}
      topOffset={topOffset}
      bottomOffset={bottomOffset}
      preferredWidth={248}
      preferredHeight={preferredHeight}
      anchorRadius={21}
      targetRadius={22}
    >
      <View style={styles.list}>
        {actions.map(action => {
          const Icon = action.icon
          const inkColor = action.danger ? colors.danger : colors.ink
          return (
            <Pressable
              key={action.key}
              accessibilityRole="menuitem"
              accessibilityLabel={action.label}
              disabled={action.disabled}
              onPress={() => {
                onClose()
                setTimeout(() => action.onPress(), 32)
              }}
              style={({ pressed }) => [
                styles.row,
                action.selected && styles.rowSelected,
                pressed && styles.rowPressed,
                action.disabled && styles.rowDisabled,
              ]}
            >
              {Icon && <Icon size={19} color={inkColor} strokeWidth={1.9} />}
              <Text numberOfLines={1} style={[styles.label, action.danger && styles.labelDanger]}>
                {action.label}
              </Text>
            </Pressable>
          )
        })}
      </View>
    </GlassMorphMenu>
  )
}

const createPopoverStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    list: {
      paddingVertical: 8,
      paddingHorizontal: 6,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      minHeight: 46,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 16,
    },
    rowSelected: {
      backgroundColor: colors.primarySoft,
    },
    rowPressed: {
      backgroundColor: colors.grouped,
    },
    rowDisabled: {
      opacity: 0.4,
    },
    label: {
      flex: 1,
      fontSize: 16,
      fontWeight: '400',
      color: colors.ink,
    },
    labelDanger: {
      color: colors.danger,
    },
  })
