import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useReduceMotion } from '../use-reduce-motion'
import { getNativeGlassCapabilities, isAndroidLiquidGlassNativeAvailable } from './native-bridge'
import { resolveGlassTier, tierToNativeInt } from './policy'
import type { GlassRuntimeState, LiquidGlassMode } from './types'

const DEFAULT_CAPABILITIES = getNativeGlassCapabilities()

const GlassRuntimeContext = createContext<GlassRuntimeState>({
  mode: 'auto',
  tier: resolveGlassTier({ mode: 'auto', capabilities: DEFAULT_CAPABILITIES, reduceMotion: false }),
  nativeTier: tierToNativeInt(resolveGlassTier({ mode: 'auto', capabilities: DEFAULT_CAPABILITIES, reduceMotion: false })),
  capabilities: DEFAULT_CAPABILITIES,
  reduceMotion: false,
  isAndroidGlassActive: false,
})

export interface GlassBackdropScopeValue {
  backdropId: string | undefined
  topOverflow: number
  bottomOverflow: number
}

export const GlassBackdropScopeContext = createContext<GlassBackdropScopeValue>({
  backdropId: undefined,
  topOverflow: 0,
  bottomOverflow: 0,
})

export function GlassProvider({
  mode,
  children,
}: {
  mode: LiquidGlassMode
  children: ReactNode
}) {
  const reduceMotion = useReduceMotion()
  const value = useMemo<GlassRuntimeState>(() => {
    const capabilities = getNativeGlassCapabilities()
    const tier = resolveGlassTier({ mode, capabilities, reduceMotion })
    const nativeAvailable = isAndroidLiquidGlassNativeAvailable()
    return {
      mode,
      tier,
      nativeTier: tierToNativeInt(tier),
      capabilities,
      reduceMotion,
      isAndroidGlassActive:
        capabilities.platform === 'android'
        && nativeAvailable
        && (tier === 'tier1' || tier === 'tier2' || tier === 'tier3'),
    }
  }, [mode, reduceMotion])

  return <GlassRuntimeContext.Provider value={value}>{children}</GlassRuntimeContext.Provider>
}

export function useGlass(): GlassRuntimeState {
  return useContext(GlassRuntimeContext)
}

export function useGlassBackdropScope(): GlassBackdropScopeValue {
  return useContext(GlassBackdropScopeContext)
}
