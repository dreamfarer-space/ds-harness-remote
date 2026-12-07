import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '../theme-context'
import { useGlass } from './context'
import { getNativeGlassEdgeFeatherView } from './native-bridge'
import { generateSmoothstepStops, parseCssColorToArgbInt } from './policy'
import type { GlassEdgeFeatherProps } from './types'

const FALLBACK_BANDS = generateSmoothstepStops(6, 0.92)

export function GlassEdgeFeather({
  edge,
  height,
  overflowProgress,
  maxOpacity = 0.96,
  style,
}: GlassEdgeFeatherProps) {
  const { colors } = useTheme()
  const { isAndroidGlassActive, tier } = useGlass()

  const colorInt = useMemo(
    () => parseCssColorToArgbInt(colors.background),
    [colors.background],
  )

  // Idle / zero-overflow fast skip: zero draw calls, zero overdraw, no grey tint.
  if (tier === 'off' || height <= 0 || overflowProgress <= 0.001) {
    return null
  }

  const NativeEdgeFeather = isAndroidGlassActive
    ? getNativeGlassEdgeFeatherView()
    : null

  if (NativeEdgeFeather !== null) {
    return (
      <NativeEdgeFeather
        pointerEvents="none"
        edge={edge}
        color={colorInt}
        overflowProgress={overflowProgress}
        maxOpacity={maxOpacity}
        style={[{ height }, style]}
      />
    )
  }

  // Lightweight fallback feathering (iOS / non-native) using stepped translucent bands.
  const bands = edge === 'top' ? [...FALLBACK_BANDS].reverse() : FALLBACK_BANDS
  return (
    <View pointerEvents="none" style={[styles.fallbackWrap, { height, opacity: overflowProgress }, style]}>
      {bands.map((alpha, idx) => (
        <View
          key={idx}
          style={{
            flex: 1,
            backgroundColor: colors.background,
            opacity: alpha * maxOpacity,
          }}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  fallbackWrap: {
    width: '100%',
    flexDirection: 'column',
  },
})
