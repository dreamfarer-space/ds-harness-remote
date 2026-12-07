import { useMemo } from 'react'
import { StyleSheet, View } from 'react-native'
import { continuousRadius } from '../platform-style'
import { useTheme } from '../theme-context'
import { useGlass, useGlassBackdropScope } from './context'
import { getNativeGlassSurfaceView } from './native-bridge'
import { resolveGlassSurfaceColors } from './policy'
import type { GlassSurfaceProps } from './types'

export function GlassSurface({
  role,
  backdropId: explicitBackdropId,
  cornerRadius,
  backdropActive = false,
  interactive = false,
  accentTint = false,
  shadowPad = 10,
  style,
  children,
}: GlassSurfaceProps) {
  const { colors, scheme } = useTheme()
  const { isAndroidGlassActive, nativeTier, reduceMotion, tier } = useGlass()
  const scope = useGlassBackdropScope()
  const backdropId = explicitBackdropId ?? scope.backdropId

  const resolvedColors = useMemo(
    () => resolveGlassSurfaceColors(colors, scheme, role, accentTint),
    [colors, scheme, role, accentTint],
  )

  const NativeSurface = isAndroidGlassActive ? getNativeGlassSurfaceView() : null

  if (NativeSurface !== null && tier !== 'off') {
    const canSample = (tier === 'tier1' || tier === 'tier2') && backdropActive && backdropId !== undefined
    return (
      <NativeSurface
        backdropId={backdropId ?? ''}
        surfaceRole={role}
        tier={nativeTier}
        cornerRadius={cornerRadius}
        backdropActive={canSample}
        interactive={interactive}
        reduceMotion={reduceMotion}
        darkMode={scheme === 'dark'}
        tintColor={resolvedColors.tintInt}
        accentColor={resolvedColors.accentInt}
        canvasColor={resolvedColors.canvasInt}
        borderColor={resolvedColors.borderInt}
        shadowPad={tier === 'tier1' ? shadowPad : 0}
        style={[
          style,
          styles.nativeOverride,
          { borderRadius: cornerRadius },
        ]}
      >
        {children}
      </NativeSurface>
    )
  }

  // iOS / Tier-off / non-native fallback: preserve existing platform styling cleanly.
  return (
    <View
      style={[
        style,
        continuousRadius(cornerRadius),
        tier === 'tier3' && {
          backgroundColor: resolvedColors.fallbackBackground,
          borderColor: resolvedColors.fallbackBorder,
        },
      ]}
    >
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  nativeOverride: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
})
