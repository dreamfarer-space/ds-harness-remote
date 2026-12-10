import { useEffect, useRef } from 'react'
import { Animated, Easing } from 'react-native'
import type { ModalDismissPhase } from './motion'
import { useReduceMotion } from './use-reduce-motion'

export const POPOVER_ENTRANCE_DURATION_MS = 150
export const POPOVER_ENTRANCE_INITIAL_SCALE = 0.94

/**
 * Runs a reduce-motion-aware fade-scale entrance animation for floating
 * popover menus, snapping immediately when reduced motion is enabled.
 */
export function usePopoverEntranceAnimation(
  visible: boolean,
  phase: ModalDismissPhase,
): {
  opacity: Animated.Value
  scale: Animated.AnimatedInterpolation<number>
} {
  const reduceMotion = useReduceMotion()
  const opacity = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (phase !== 'open' || !visible) {
      opacity.stopAnimation()
      opacity.setValue(0)
      return
    }
    if (reduceMotion) {
      opacity.stopAnimation()
      opacity.setValue(1)
      return
    }
    opacity.setValue(0)
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: POPOVER_ENTRANCE_DURATION_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    })
    animation.start()
    return () => animation.stop()
  }, [opacity, phase, reduceMotion, visible])

  const scale = opacity.interpolate({
    inputRange: [0, 1],
    outputRange: [POPOVER_ENTRANCE_INITIAL_SCALE, 1],
  })

  return { opacity, scale }
}
