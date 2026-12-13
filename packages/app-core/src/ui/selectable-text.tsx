import { createContext, useContext, useRef, useState } from 'react'
import { Platform, Pressable, Text, TextInput, View, useWindowDimensions, type TextProps } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { X } from 'lucide-react-native'
import { strings } from '../locales/i18n'
import { Alert } from './alert'
import { IconButton } from './components'
import { extractSelectedText } from './quote-helpers'
import { SheetModal } from './sheet'
import { useTheme } from './theme-context'

export { extractSelectedText }
export const TextSelectionAskAgentContext = createContext<((text: string) => void) | undefined>(undefined)

/** Mount with a stable text snapshot so a streaming update cannot move the selection. */
export function TextSelectionSheet({
  text,
  onClosed,
  onAskAgent,
}: {
  text: string
  onClosed: () => void
  onAskAgent?: (selectedText: string) => void
}) {
  const { colors } = useTheme()
  const { height } = useWindowDimensions()
  const contextAskAgent = useContext(TextSelectionAskAgentContext)
  const resolvedAskAgent = onAskAgent ?? contextAskAgent
  const [snapshot] = useState(text)
  const [visible, setVisible] = useState(true)
  const [selection, setSelection] = useState({ start: 0, end: snapshot.length })
  const [copied, setCopied] = useState(false)
  const pendingAskAgentRef = useRef<string | undefined>(undefined)
  const selected = extractSelectedText(snapshot, selection)
  const trimmedSelected = selected.trim()
  const canAskAgent = resolvedAskAgent !== undefined && trimmedSelected.length > 0
  const copy = async (content: string) => {
    try {
      await Clipboard.setStringAsync(content)
      setCopied(true)
    } catch {
      Alert.alert(strings.tools.copyContent, strings.tools.failed)
    }
  }
  const askAgent = () => {
    if (!canAskAgent) return
    pendingAskAgentRef.current = trimmedSelected
    setVisible(false)
  }
  const handleClosed = () => {
    const pending = pendingAskAgentRef.current
    pendingAskAgentRef.current = undefined
    onClosed()
    if (pending !== undefined && pending.length > 0) {
      resolvedAskAgent?.(pending)
    }
  }
  return (
    <SheetModal visible={visible} onClose={() => setVisible(false)} onClosed={handleClosed}>
      <View style={{ height: Math.min(540, height * 0.65), flexShrink: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ flex: 1, color: colors.ink, fontSize: 17, fontWeight: '600' }}>{strings.messageActions.selectText}</Text>
          <IconButton label={strings.common.close} icon={X} onPress={() => setVisible(false)} />
        </View>
        <Text style={{ color: colors.muted, fontSize: 12 }}>{strings.tools.selectionHelp}</Text>
        <TextInput
          accessibilityLabel={strings.messageActions.selectText}
          value={snapshot}
          multiline
          editable={false}
          autoFocus
          showSoftInputOnFocus={false}
          contextMenuHidden={false}
          scrollEnabled
          textAlignVertical="top"
          selection={selection}
          onSelectionChange={event => {
            setSelection(event.nativeEvent.selection)
            setCopied(false)
          }}
          style={{ flex: 1, color: colors.ink, fontSize: 16, lineHeight: 24, paddingVertical: 12 }}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 16 }}>
          {resolvedAskAgent !== undefined && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.tools.askAgent}
              accessibilityState={{ disabled: !canAskAgent }}
              disabled={!canAskAgent}
              onPress={askAgent}
              style={{ minHeight: 44, justifyContent: 'center', opacity: canAskAgent ? 1 : 0.4 }}
            >
              <Text style={{ color: colors.primary, fontWeight: '600' }}>{strings.tools.askAgent}</Text>
            </Pressable>
          )}
          <Pressable accessibilityRole="button" accessibilityState={{ disabled: selected.length === 0 }} disabled={selected.length === 0}
            onPress={() => void copy(selected)} style={{ minHeight: 44, justifyContent: 'center', opacity: selected.length === 0 ? 0.4 : 1 }}>
            <Text style={{ color: colors.ink, fontWeight: '600' }}>{strings.tools.copySelection}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => void copy(snapshot)} style={{ minHeight: 44, justifyContent: 'center' }}>
            <Text style={{ color: colors.ink }}>{strings.tools.copyContent}</Text>
          </Pressable>
          {copied && <Text accessibilityLiveRegion="polite" style={{ color: colors.muted }}>{strings.messageActions.copied}</Text>}
        </View>
      </View>
    </SheetModal>
  )
}

/** iOS Text's native copy menu has no visible range; open an actual text view instead. */
export function SelectableText({ selectionText, children, ...props }: TextProps & { selectionText: string }) {
  const [snapshot, setSnapshot] = useState<string>()
  return (
    <>
      <Text {...props} selectable={Platform.OS !== 'ios'}
        onLongPress={Platform.OS === 'ios' ? () => setSnapshot(selectionText) : props.onLongPress}>
        {children}
      </Text>
      {snapshot !== undefined && <TextSelectionSheet text={snapshot} onClosed={() => setSnapshot(undefined)} />}
    </>
  )
}
