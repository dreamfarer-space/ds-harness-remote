import { useMemo } from 'react'
import { View } from 'react-native'
import { useTheme } from '../theme-context'
import { useGlass } from './context'
import { getNativeGlassGroupView } from './native-bridge'
import { resolveGlassSurfaceColors } from './policy'
import type { GlassGroupProps } from './types'

export function GlassGroup({
  mergeRadius = 14,
  style,
  children,
}: GlassGroupProps) {
  const { colors, scheme } = useTheme()
  const { isAndroidGlassActive, nativeTier, tier } = useGlass()

  const resolvedColors = useMemo(
    () => resolveGlassSurfaceColors(colors, scheme, 'chip', false),
    [colors, scheme],
  )

  const NativeGroup = isAndroidGlassActive && tier === 'tier1'
    ? getNativeGlassGroupView()
    : null

  if (NativeGroup !== null) {
    return (
      <NativeGroup
        tier={nativeTier}
        mergeRadius={mergeRadius}
        darkMode={scheme === 'dark'}
        tintColor={resolvedColors.tintInt}
        borderColor={resolvedColors.borderInt}
        style={style}
      >
        {children}
      </NativeGroup>
    )
  }

  return <View style={style}>{children}</View>
}
