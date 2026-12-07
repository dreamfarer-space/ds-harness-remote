import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type LayoutChangeEvent,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { strings } from '../../locales/i18n'
import { useResponsiveLayout } from '../responsive'
import { SheetModal } from '../sheet'
import { useTheme } from '../theme-context'
import { useGlass, useGlassBackdropScope } from './context'
import { getNativeGlassMenuMorphView } from './native-bridge'
import {
  canUseGlassMorphMenu,
  computeMorphTargetRect,
  resolveGlassSurfaceColors,
} from './policy'
import type { GlassMorphMenuProps } from './types'

const CLOSE_SAFETY_TIMEOUT_MS = 340

export function GlassMorphMenu({
  visible,
  onClose,
  onDismiss,
  anchor,
  fallback = 'sheet',
  forceFallback = false,
  preferredWidth = 264,
  preferredHeight = 240,
  anchorRadius = 22,
  targetRadius = 22,
  backdropId: explicitBackdropId,
  popoverAnchorCorner = 'top-right',
  topOffset = 54,
  bottomOffset = 72,
  sheetPresentation = 'sheet',
  sheetStyle,
  dismissLabel,
  children,
}: GlassMorphMenuProps) {
  const { colors, scheme } = useTheme()
  const insets = useSafeAreaInsets()
  const { width: windowWidth, height: windowHeight } = useWindowDimensions()
  const { compactHeight } = useResponsiveLayout()
  const { isAndroidGlassActive, nativeTier, reduceMotion, tier } = useGlass()
  const scope = useGlassBackdropScope()
  const backdropId = explicitBackdropId ?? scope.backdropId

  const NativeMenuMorph = isAndroidGlassActive ? getNativeGlassMenuMorphView() : null
  const morphEligible = NativeMenuMorph !== null && canUseGlassMorphMenu({
    tier,
    reduceMotion,
    anchor,
    viewportWidth: windowWidth,
    viewportHeight: windowHeight,
    compactHeight,
    forceFallback,
  })

  // Latch whether the active presentation uses morph so closing never switches modes mid-exit.
  const [mountedMorph, setMountedMorph] = useState(false)
  const [measuredHeight, setMeasuredHeight] = useState<number | undefined>(undefined)
  const retainedChildrenRef = useRef(children)
  const retainedAnchorRef = useRef(anchor)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const onDismissRef = useRef(onDismiss)
  onDismissRef.current = onDismiss

  if (visible) {
    retainedChildrenRef.current = children
    if (anchor !== undefined) retainedAnchorRef.current = anchor
  }

  const finishMorphClose = useCallback(() => {
    if (closeTimerRef.current !== undefined) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = undefined
    }
    setMountedMorph(false)
    onDismissRef.current?.()
  }, [])

  useEffect(() => {
    if (visible && morphEligible) {
      if (closeTimerRef.current !== undefined) {
        clearTimeout(closeTimerRef.current)
        closeTimerRef.current = undefined
      }
      setMountedMorph(true)
      return
    }
    if (!visible && mountedMorph) {
      closeTimerRef.current = setTimeout(finishMorphClose, CLOSE_SAFETY_TIMEOUT_MS)
      return () => {
        if (closeTimerRef.current !== undefined) {
          clearTimeout(closeTimerRef.current)
          closeTimerRef.current = undefined
        }
      }
    }
    return undefined
  }, [visible, morphEligible, mountedMorph, finishMorphClose])

  useEffect(() => () => {
    if (closeTimerRef.current !== undefined) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = undefined
    }
  }, [])

  const resolvedColors = useMemo(
    () => resolveGlassSurfaceColors(colors, scheme, 'menu', true),
    [colors, scheme],
  )

  const handleContentLayout = useCallback((event: LayoutChangeEvent) => {
    const h = Math.ceil(event.nativeEvent.layout.height)
    if (h > 40) {
      setMeasuredHeight(prev => (prev === undefined || Math.abs(prev - h) > 2 ? h : prev))
    }
  }, [])

  // Active or closing Android Liquid Glass anchored morph presentation.
  if (NativeMenuMorph !== null && (mountedMorph || (visible && morphEligible))) {
    const activeAnchor = (visible ? anchor : retainedAnchorRef.current) ?? {
      x: windowWidth - 60,
      y: insets.top + 12,
      width: 44,
      height: 44,
    }
    const maxCardH = Math.max(140, windowHeight - insets.top - insets.bottom - 32)
    const desiredH = Math.min(measuredHeight ?? preferredHeight, maxCardH)
    const targetRect = computeMorphTargetRect(
      activeAnchor,
      preferredWidth,
      desiredH,
      windowWidth,
      windowHeight,
      Math.max(12, insets.left, insets.right),
    )

    return (
      <Modal
        visible
        transparent
        animationType="none"
        onRequestClose={() => { if (visible) onClose() }}
        statusBarTranslucent
      >
        <View style={styles.overlay} pointerEvents={visible ? 'box-none' : 'none'}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dismissLabel ?? strings.common.close}
            disabled={!visible}
            onPress={onClose}
            style={[
              StyleSheet.absoluteFill,
              { backgroundColor: scheme === 'dark' ? 'rgba(0,0,0,0.28)' : 'rgba(15,15,15,0.12)' },
            ]}
          />
          <NativeMenuMorph
            open={visible}
            anchorRect={activeAnchor}
            targetRect={targetRect}
            anchorRadius={anchorRadius}
            targetRadius={targetRadius}
            backdropId={backdropId ?? ''}
            tier={nativeTier}
            reduceMotion={reduceMotion}
            darkMode={scheme === 'dark'}
            tintColor={resolvedColors.tintInt}
            accentColor={resolvedColors.accentInt}
            canvasColor={resolvedColors.canvasInt}
            borderColor={resolvedColors.borderInt}
            onMorphCloseComplete={finishMorphClose}
            style={StyleSheet.absoluteFill}
            pointerEvents="box-none"
          >
            <View
              onLayout={handleContentLayout}
              style={{
                position: 'absolute',
                left: targetRect.x,
                top: targetRect.y,
                width: targetRect.width,
                maxHeight: maxCardH,
              }}
            >
              {visible ? children : retainedChildrenRef.current}
            </View>
          </NativeMenuMorph>
        </View>
      </Modal>
    )
  }

  // Deterministic fallback: SheetModal or standard anchored popover.
  if (fallback === 'sheet') {
    return (
      <SheetModal
        visible={visible}
        onClose={onClose}
        onDismiss={onDismiss}
        anchor={anchor}
        presentation={sheetPresentation}
        sheetStyle={sheetStyle}
        dismissLabel={dismissLabel}
      >
        {children}
      </SheetModal>
    )
  }

  if (!visible) return null
  const positionStyle =
    popoverAnchorCorner === 'top-left'
      ? { top: insets.top + topOffset, left: 16 }
      : popoverAnchorCorner === 'bottom-left'
        ? { bottom: insets.bottom + bottomOffset, left: 16 }
        : { top: insets.top + topOffset, right: 16 }

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={dismissLabel ?? strings.common.close}
        />
        <View
          style={[
            styles.fallbackPopoverCard,
            positionStyle,
            {
              width: preferredWidth,
              backgroundColor: scheme === 'light' ? 'rgba(255, 255, 255, 0.96)' : colors.surface,
              borderColor: scheme === 'light' ? 'rgba(0, 0, 0, 0.06)' : colors.border,
            },
          ]}
        >
          {children}
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  overlay: { flex: 1 },
  fallbackPopoverCard: {
    position: 'absolute',
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
    overflow: 'hidden',
  },
})
