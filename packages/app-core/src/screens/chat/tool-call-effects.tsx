import { memo, useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type Insets,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { ChevronDown, ChevronRight, CircleCheck, X } from 'lucide-react-native'
import {
  easingCurve,
  resolveToolDisclosureMotion,
  resolveToolLiveEffect,
  resolveToolPressMotion,
  shouldAnimateStatusTransition,
  toolMotionTokens,
  type ToolLifecycleState,
} from '../../ui/motion'
import { hexToRgba, isDarkHex, type ThemeColors } from '../../ui/theme'

/**
 * Spring-damped pressable for interactive tool-call headers and disclosure pills.
 * Preserves layout geometry and degrades to a crisp opacity press under reduced motion.
 */
export const ToolInteractivePressable = memo(function ToolInteractivePressable({
  children,
  onPress,
  disabled = false,
  reduceMotion,
  style,
  pressedStyle,
  hitSlop,
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
  testID,
}: {
  children: ReactNode
  onPress?: () => void
  disabled?: boolean
  reduceMotion: boolean
  style?: StyleProp<ViewStyle>
  pressedStyle?: StyleProp<ViewStyle>
  hitSlop?: Insets | number
  accessibilityRole?: AccessibilityRole
  accessibilityLabel?: string
  accessibilityState?: AccessibilityState
  testID?: string
}) {
  const scale = useRef(new Animated.Value(1)).current
  const opacity = useRef(new Animated.Value(1)).current
  const pressMotion = resolveToolPressMotion(reduceMotion)

  useEffect(() => {
    if (!pressMotion.animated) {
      scale.setValue(1)
      opacity.setValue(1)
    }
  }, [pressMotion.animated, scale, opacity])

  const handlePressIn = useCallback(() => {
    if (disabled || !pressMotion.animated) return
    Animated.parallel([
      Animated.spring(scale, {
        toValue: pressMotion.pressedScale,
        bounciness: pressMotion.spring.bounciness,
        speed: pressMotion.spring.speed,
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.timing(opacity, {
        toValue: pressMotion.pressedOpacity,
        duration: 70,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]).start()
  }, [disabled, opacity, pressMotion, scale])

  const handlePressOut = useCallback(() => {
    if (!pressMotion.animated) return
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        bounciness: pressMotion.spring.bounciness,
        speed: pressMotion.spring.speed,
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 120,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
        isInteraction: false,
      }),
    ]).start()
  }, [opacity, pressMotion, scale])

  return (
    <Animated.View style={pressMotion.animated ? { transform: [{ scale }], opacity } : undefined}>
      <Pressable
        accessibilityRole={accessibilityRole}
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
        disabled={disabled}
        hitSlop={hitSlop}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        testID={testID}
        style={({ pressed }) => [
          style,
          pressed && !disabled && pressedStyle,
          pressed && !disabled && !pressMotion.animated && { opacity: pressMotion.pressedOpacity },
        ]}
      >
        {children}
      </Pressable>
    </Animated.View>
  )
})

/**
 * Spring-rotated chevron indicator for accordion disclosures.
 * Uses a single icon with native-driver rotation instead of abrupt icon swaps.
 */
export const ToolDisclosureChevron = memo(function ToolDisclosureChevron({
  expanded,
  reduceMotion,
  color,
  size = 16,
  variant = 'right',
}: {
  expanded: boolean
  reduceMotion: boolean
  color: string
  size?: number
  /** `'right'` rotates 0deg -> 90deg; `'down'` rotates 0deg -> 180deg. */
  variant?: 'right' | 'down'
}) {
  const progress = useRef(new Animated.Value(expanded ? 1 : 0)).current
  const motion = resolveToolDisclosureMotion(reduceMotion)

  useEffect(() => {
    const target = expanded ? 1 : 0
    if (!motion.animated) {
      progress.setValue(target)
      return
    }
    const anim = Animated.spring(progress, {
      toValue: target,
      bounciness: motion.spring.bounciness,
      speed: motion.spring.speed,
      useNativeDriver: true,
      isInteraction: false,
    })
    anim.start()
    return () => anim.stop()
  }, [expanded, motion.animated, motion.spring.bounciness, motion.spring.speed, progress])

  const rotate = progress.interpolate({
    inputRange: [0, 1],
    outputRange: variant === 'down' ? ['0deg', '180deg'] : ['0deg', '90deg'],
  })

  return (
    <Animated.View
      style={[localStyles.chevronBox, { transform: [{ rotate }] }]}
      importantForAccessibility="no-hide-descendants"
    >
      {variant === 'down'
        ? <ChevronDown size={size} color={color} />
        : <ChevronRight size={size} color={color} />}
    </Animated.View>
  )
})

/**
 * Smooth reveal wrapper for expanded tool-call timelines and detail panes.
 * Uses native-driver opacity + gentle vertical slide so it never disrupts chat scrolling.
 */
export const ToolDisclosureBody = memo(function ToolDisclosureBody({
  children,
  reduceMotion,
  style,
}: {
  children: ReactNode
  reduceMotion: boolean
  style?: StyleProp<ViewStyle>
}) {
  const motion = resolveToolDisclosureMotion(reduceMotion)
  const opacity = useRef(new Animated.Value(motion.animated ? 0 : 1)).current
  const translateY = useRef(new Animated.Value(motion.animated ? motion.translateY : 0)).current

  useEffect(() => {
    if (!motion.animated) {
      opacity.setValue(1)
      translateY.setValue(0)
      return
    }
    opacity.setValue(0)
    translateY.setValue(motion.translateY)
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: motion.duration,
        easing: Easing.bezier(...easingCurve('expand')),
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: motion.duration,
        easing: Easing.bezier(...easingCurve('expand')),
        useNativeDriver: true,
        isInteraction: false,
      }),
    ])
    anim.start()
    return () => anim.stop()
  }, [motion.animated, motion.duration, motion.translateY, opacity, translateY])

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  )
})

/**
 * Subtle luminous shimmer sheen sweeping across active tool-call headers/pills.
 * Automatically disabled when idle or when reduced motion is enabled.
 */
export const ToolLiveShimmer = memo(function ToolLiveShimmer({
  active,
  reduceMotion,
  colors,
}: {
  active: boolean
  reduceMotion: boolean
  colors: ThemeColors
}) {
  const effect = resolveToolLiveEffect(active ? 'running' : 'finished', reduceMotion)
  const [width, setWidth] = useState(240)
  const progress = useRef(new Animated.Value(0)).current
  const rawId = useId()
  const gradientId = `toolShimmer${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`

  useEffect(() => {
    if (!effect.shimmer) {
      progress.setValue(0)
      return
    }
    progress.setValue(0)
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(progress, {
          toValue: 1,
          duration: toolMotionTokens.shimmer.duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.delay(toolMotionTokens.shimmer.pauseMs),
      ]),
    )
    anim.start()
    return () => anim.stop()
  }, [effect.shimmer, progress])

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.round(event.nativeEvent.layout.width)
    if (nextWidth > 0 && Math.abs(nextWidth - width) > 8) {
      setWidth(nextWidth)
    }
  }, [width])

  if (!effect.shimmer) return null

  const dark = isDarkHex(colors.background)
  const bandWidth = Math.max(96, Math.round(width * 0.46))
  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-bandWidth, width + 12],
  })
  const peakColor = dark ? colors.primary : colors.primary
  const peakOpacity = dark ? 0.16 : 0.11
  const midOpacity = dark ? 0.06 : 0.04

  return (
    <View
      pointerEvents="none"
      onLayout={handleLayout}
      style={localStyles.shimmerClip}
      importantForAccessibility="no-hide-descendants"
    >
      <Animated.View
        style={[
          localStyles.shimmerBand,
          { width: bandWidth, transform: [{ translateX }] },
        ]}
      >
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={peakColor} stopOpacity={0} />
              <Stop offset="32%" stopColor={peakColor} stopOpacity={midOpacity} />
              <Stop offset="50%" stopColor={peakColor} stopOpacity={peakOpacity} />
              <Stop offset="68%" stopColor={peakColor} stopOpacity={midOpacity} />
              <Stop offset="100%" stopColor={peakColor} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
        </Svg>
      </Animated.View>
    </View>
  )
})

/**
 * Gentle breathing live status beacon (expanding translucent halo + solid core dot).
 * Renders a calm static beacon when reduced motion is enabled.
 */
export const ToolLiveBeacon = memo(function ToolLiveBeacon({
  color,
  reduceMotion,
  size = 14,
}: {
  color: string
  reduceMotion: boolean
  size?: number
}) {
  const pulse = useRef(new Animated.Value(0)).current
  const effect = resolveToolLiveEffect('running', reduceMotion)

  useEffect(() => {
    if (!effect.beaconPulse) {
      pulse.setValue(0)
      return
    }
    pulse.setValue(0)
    const anim = Animated.loop(
      Animated.timing(pulse, {
        toValue: 1,
        duration: toolMotionTokens.beacon.duration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
        isInteraction: false,
      }),
    )
    anim.start()
    return () => anim.stop()
  }, [effect.beaconPulse, pulse])

  const coreSize = Math.max(6, Math.round(size * 0.44))
  const haloScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, toolMotionTokens.beacon.maxScale],
  })
  const haloOpacity = pulse.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0.42, 0.22, 0],
  })

  return (
    <View
      style={[localStyles.beaconBox, { width: size, height: size }]}
      importantForAccessibility="no-hide-descendants"
    >
      {effect.beaconPulse ? (
        <Animated.View
          style={[
            localStyles.beaconHalo,
            {
              width: coreSize,
              height: coreSize,
              borderRadius: coreSize / 2,
              backgroundColor: color,
              opacity: haloOpacity,
              transform: [{ scale: haloScale }],
            },
          ]}
        />
      ) : (
        <View
          style={[
            localStyles.beaconHalo,
            {
              width: coreSize + 4,
              height: coreSize + 4,
              borderRadius: (coreSize + 4) / 2,
              backgroundColor: hexToRgba(color, 0.22),
            },
          ]}
        />
      )}
      <View
        style={{
          width: coreSize,
          height: coreSize,
          borderRadius: coreSize / 2,
          backgroundColor: color,
        }}
      />
    </View>
  )
})

/**
 * Fixed-size tool status glyph that smoothly morphs with a crisp spring settle
 * when transitioning live from `running` to `finished` or `failed`.
 */
export const ToolStatusGlyph = memo(function ToolStatusGlyph({
  state,
  colors,
  reduceMotion,
  size = 16,
  mutedFinished = false,
}: {
  state: ToolLifecycleState
  colors: ThemeColors
  reduceMotion: boolean
  size?: number
  mutedFinished?: boolean
}) {
  const prevStateRef = useRef<ToolLifecycleState | undefined>(undefined)
  const scale = useRef(new Animated.Value(1)).current
  const opacity = useRef(new Animated.Value(1)).current

  useEffect(() => {
    const prev = prevStateRef.current
    prevStateRef.current = state
    if (!shouldAnimateStatusTransition(prev, state, reduceMotion)) {
      scale.setValue(1)
      opacity.setValue(1)
      return
    }
    scale.setValue(toolMotionTokens.statusMorph.fromScale)
    opacity.setValue(toolMotionTokens.statusMorph.fromOpacity)
    const anim = Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        bounciness: toolMotionTokens.statusMorph.spring.bounciness,
        speed: toolMotionTokens.statusMorph.spring.speed,
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
        isInteraction: false,
      }),
    ])
    anim.start()
    return () => anim.stop()
  }, [opacity, reduceMotion, scale, state])

  const iconSize = Math.max(13, size - 2)

  return (
    <Animated.View
      style={[
        localStyles.statusGlyphBox,
        { width: size, height: size, opacity, transform: [{ scale }] },
      ]}
      importantForAccessibility="no-hide-descendants"
    >
      {state === 'running' ? (
        <ToolLiveBeacon color={colors.primary} reduceMotion={reduceMotion} size={size} />
      ) : state === 'failed' ? (
        <X size={iconSize} color={colors.danger} strokeWidth={2.2} />
      ) : (
        <CircleCheck size={iconSize} color={mutedFinished ? colors.muted : colors.success} />
      )}
    </Animated.View>
  )
})

/**
 * Gentle breathing luminance wrapper for active tool-use labels.
 * Remains static at full opacity when inactive or when reduced motion is enabled.
 */
export const ToolLiveLabel = memo(function ToolLiveLabel({
  active,
  reduceMotion,
  children,
  style,
}: {
  active: boolean
  reduceMotion: boolean
  children: ReactNode
  style?: StyleProp<ViewStyle>
}) {
  const opacity = useRef(new Animated.Value(1)).current
  const effect = resolveToolLiveEffect(active ? 'running' : 'finished', reduceMotion)

  useEffect(() => {
    if (!effect.shimmer) {
      opacity.setValue(1)
      return
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.68,
          duration: 820,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 820,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    )
    anim.start()
    return () => anim.stop()
  }, [effect.shimmer, opacity])

  return (
    <Animated.View style={[style, effect.shimmer ? { opacity } : undefined]}>
      {children}
    </Animated.View>
  )
})

const localStyles = StyleSheet.create({
  chevronBox: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shimmerClip: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
  },
  shimmerBand: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
  },
  beaconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  beaconHalo: {
    position: 'absolute',
  },
  statusGlyphBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
})
