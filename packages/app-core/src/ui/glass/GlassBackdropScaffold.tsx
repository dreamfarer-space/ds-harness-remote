import { useId, useMemo, type ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { GlassBackdropScopeContext, useGlass } from './context'
import { getNativeBackdropHostView } from './native-bridge'

export interface GlassBackdropScaffoldProps {
  /** Scrollable content recorded once by the single-pass backdrop host. */
  children: ReactNode
  /** Sibling floating glass overlays (TopBar, Floating Composer, Edge Feathers). */
  overlay?: ReactNode
  /** Current scroll overflow at top edge (dp). 0 enables idle/solid fast-path. */
  topOverflow?: number
  /** Current scroll overflow at bottom edge (dp). 0 enables idle/solid fast-path. */
  bottomOverflow?: number
  /** Explicit backdrop id; auto-generated per mount when omitted. */
  backdropId?: string
  style?: StyleProp<ViewStyle>
}

export function GlassBackdropScaffold({
  children,
  overlay,
  topOverflow = 0,
  bottomOverflow = 0,
  backdropId: explicitId,
  style,
}: GlassBackdropScaffoldProps) {
  const autoId = useId()
  const backdropId = explicitId ?? `glass-backdrop-${autoId}`
  const { isAndroidGlassActive, nativeTier, tier } = useGlass()
  const NativeBackdropHost = isAndroidGlassActive && (tier === 'tier1' || tier === 'tier2')
    ? getNativeBackdropHostView()
    : null

  const scopeValue = useMemo(
    () => ({
      backdropId: NativeBackdropHost !== null ? backdropId : undefined,
      topOverflow,
      bottomOverflow,
    }),
    [NativeBackdropHost, backdropId, topOverflow, bottomOverflow],
  )

  return (
    <GlassBackdropScopeContext.Provider value={scopeValue}>
      <View style={[styles.root, style]}>
        {NativeBackdropHost !== null ? (
          <NativeBackdropHost
            backdropId={backdropId}
            tier={nativeTier}
            style={styles.host}
          >
            {children}
          </NativeBackdropHost>
        ) : (
          <View style={styles.host}>{children}</View>
        )}
        {overlay}
      </View>
    </GlassBackdropScopeContext.Provider>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  host: { flex: 1 },
})
