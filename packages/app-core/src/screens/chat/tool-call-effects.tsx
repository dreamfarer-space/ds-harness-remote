import { memo, useCallback, useEffect, useRef, type ReactNode } from 'react'
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  View,
  type AccessibilityRole,
  type AccessibilityState,
  type Insets,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Svg, { Circle, Path } from 'react-native-svg'
import { ChevronDown, ChevronRight, Sparkles, X } from 'lucide-react-native'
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
 * Critically damped Apple-style pressable for tool-call and reasoning rows.
 * Preserves layout geometry and degrades to clean opacity press under reduced motion.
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
        duration: 60,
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
        duration: 110,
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
 * Critically damped spring-rotated chevron for accordion disclosures.
 */
export const ToolDisclosureChevron = memo(function ToolDisclosureChevron({
  expanded,
  reduceMotion,
  color,
  size = 14,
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
        ? <ChevronDown size={size} color={color} strokeWidth={1.9} />
        : <ChevronRight size={size} color={color} strokeWidth={1.9} />}
    </Animated.View>
  )
})

/**
 * Crisp fade + subtle vertical settle for expanded tool-call timelines and detail panes.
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
 * Linear / Apple-style precision orbital spinner shown before every active tool use.
 * Uses a hairline neutral track ring and a crisp rotating rounded arc (monochrome ink),
 * degrading to a calm static ring + center dot under reduced motion.
 */
export const ToolOrbitalSpinner = memo(function ToolOrbitalSpinner({
  color,
  dark,
  reduceMotion,
  size = 15,
}: {
  color: string
  dark: boolean
  reduceMotion: boolean
  size?: number
}) {
  const rotation = useRef(new Animated.Value(0)).current
  const effect = resolveToolLiveEffect('running', reduceMotion)

  useEffect(() => {
    if (!effect.spinIcon) {
      rotation.setValue(0)
      return
    }
    rotation.setValue(0)
    const anim = Animated.loop(
      Animated.timing(rotation, {
        toValue: 1,
        duration: toolMotionTokens.orbital.duration,
        easing: Easing.linear,
        useNativeDriver: true,
        isInteraction: false,
      }),
    )
    anim.start()
    return () => anim.stop()
  }, [effect.spinIcon, rotation])

  const rotate = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  })
  const trackColor = hexToRgba(color, dark ? 0.18 : 0.14)

  if (!effect.spinIcon) {
    return (
      <View
        style={[localStyles.iconBox, { width: size, height: size }]}
        importantForAccessibility="no-hide-descendants"
      >
        <Svg width={size} height={size} viewBox="0 0 16 16">
          <Circle cx="8" cy="8" r="5.75" stroke={trackColor} strokeWidth="1.5" fill="none" />
          <Circle cx="8" cy="8" r="2" fill={color} />
        </Svg>
      </View>
    )
  }

  return (
    <Animated.View
      style={[localStyles.iconBox, { width: size, height: size, transform: [{ rotate }] }]}
      importantForAccessibility="no-hide-descendants"
    >
      <Svg width={size} height={size} viewBox="0 0 16 16">
        <Circle cx="8" cy="8" r="5.75" stroke={trackColor} strokeWidth="1.5" fill="none" />
        <Path
          d="M 8 2.25 A 5.75 5.75 0 0 1 13.75 8"
          stroke={color}
          strokeWidth="1.75"
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
    </Animated.View>
  )
})

/**
 * Unified leading icon placed directly before every tool use.
 * Renders the animated Linear/Apple orbital spinner while running, then smoothly
 * morphs into the monochrome semantic tool icon (or danger X on failure) when settled.
 */
export const ToolLeadingGlyph = memo(function ToolLeadingGlyph({
  state,
  colors,
  reduceMotion,
  size = 15,
  settledIcon,
}: {
  state: ToolLifecycleState
  colors: ThemeColors
  reduceMotion: boolean
  size?: number
  settledIcon: ReactNode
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
        duration: 160,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
        isInteraction: false,
      }),
    ])
    anim.start()
    return () => anim.stop()
  }, [opacity, reduceMotion, scale, state])

  const dark = isDarkHex(colors.background)
  const failedSize = Math.max(13, size - 1)

  return (
    <Animated.View
      style={[
        localStyles.iconBox,
        { width: size, height: size, opacity, transform: [{ scale }] },
      ]}
      importantForAccessibility="no-hide-descendants"
    >
      {state === 'running' ? (
        <ToolOrbitalSpinner color={colors.ink} dark={dark} reduceMotion={reduceMotion} size={size} />
      ) : state === 'failed' ? (
        <X size={failedSize} color={colors.danger} strokeWidth={2.1} />
      ) : (
        settledIcon
      )}
    </Animated.View>
  )
})

/**
 * Subtle breathing Sparkles icon for active reasoning / thinking rows.
 * Renders statically in muted ink once reasoning completes or under reduced motion.
 */
export const ReasoningPulseIcon = memo(function ReasoningPulseIcon({
  active,
  colors,
  reduceMotion,
  size = 14.5,
}: {
  active: boolean
  colors: ThemeColors
  reduceMotion: boolean
  size?: number
}) {
  const pulse = useRef(new Animated.Value(0)).current
  const effect = resolveToolLiveEffect(active ? 'running' : 'finished', reduceMotion)

  useEffect(() => {
    if (!effect.labelPulse) {
      pulse.setValue(0)
      return
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: toolMotionTokens.labelPulse.duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: toolMotionTokens.labelPulse.duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    )
    anim.start()
    return () => anim.stop()
  }, [effect.labelPulse, pulse])

  const opacity = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.52],
  })
  const scale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.92],
  })

  return (
    <Animated.View
      style={[
        localStyles.iconBox,
        { width: 16, height: 16 },
        effect.labelPulse ? { opacity, transform: [{ scale }] } : undefined,
      ]}
      importantForAccessibility="no-hide-descendants"
    >
      <Sparkles size={size} color={active ? colors.ink : colors.muted} strokeWidth={1.8} />
    </Animated.View>
  )
})

/**
 * Restrained Apple / Linear luminance breathing for active tool-use and thinking labels.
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
    if (!effect.labelPulse) {
      opacity.setValue(1)
      return
    }
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: toolMotionTokens.labelPulse.minOpacity,
          duration: toolMotionTokens.labelPulse.duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
          isInteraction: false,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: toolMotionTokens.labelPulse.duration,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
          isInteraction: false,
        }),
      ]),
    )
    anim.start()
    return () => anim.stop()
  }, [effect.labelPulse, opacity])

  return (
    <Animated.View style={[style, effect.labelPulse ? { opacity } : undefined]}>
      {children}
    </Animated.View>
  )
})

const localStyles = StyleSheet.create({
  chevronBox: {
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBox: {
    alignItems: 'center',
    justifyContent: 'center',
  },
})
