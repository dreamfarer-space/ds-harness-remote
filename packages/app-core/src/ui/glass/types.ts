import type { ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import type { Rect } from '../motion'

export type LiquidGlassMode = 'auto' | 'on' | 'off'

export type GlassTier = 'tier1' | 'tier2' | 'tier3' | 'ios-blur' | 'off'

export type GlassSurfaceRole = 'chip' | 'composer' | 'panel' | 'menu' | 'button'

export interface NativeGlassCapabilities {
  platform: 'android' | 'ios' | 'other'
  apiLevel: number
  hardwareAccelerated: boolean
  supportsRuntimeShader: boolean
  supportsRenderEffect: boolean
  isLowRamDevice: boolean
  maxTier: 1 | 2 | 3
}

export interface GlassRuntimeState {
  mode: LiquidGlassMode
  tier: GlassTier
  nativeTier: 1 | 2 | 3
  capabilities: NativeGlassCapabilities
  reduceMotion: boolean
  /** True when Android native liquid glass views are loaded and active (tier1/tier2/tier3). */
  isAndroidGlassActive: boolean
}

export interface GlassSurfaceProps {
  role: GlassSurfaceRole
  backdropId?: string
  cornerRadius: number
  /** When false (e.g. overflow == 0), uses zero-sampling solid fast path on Android. */
  backdropActive?: boolean
  /** Enables spring press expansion, finger-follow elastic shift, and touch highlight glow. */
  interactive?: boolean
  /** Subtly blends the active ChatAccentPreset into the specular rim and glow. */
  accentTint?: boolean
  /** Optional shadow pad (dp) outside bounds for Tier 1 in-shader soft shadow. */
  shadowPad?: number
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

export interface GlassGroupProps {
  /** Smooth-min metaball merge radius in dp (Tier 1 only). */
  mergeRadius?: number
  style?: StyleProp<ViewStyle>
  children?: ReactNode
}

export interface GlassEdgeFeatherProps {
  edge: 'top' | 'bottom'
  height: number
  /** 0..1 normalized scroll overflow; <= 0.001 skips rendering completely. */
  overflowProgress: number
  maxOpacity?: number
  style?: StyleProp<ViewStyle>
}

export interface GlassMorphMenuProps {
  visible: boolean
  onClose: () => void
  onDismiss?: () => void
  /** Window-space rect of the trigger button (from measureInWindow). */
  anchor?: Rect
  /** Fallback presentation when anchored morph cannot run. */
  fallback?: 'sheet' | 'popover'
  /** Force fallback (e.g., while IME is dismissing or in compact landscape height). */
  forceFallback?: boolean
  /** Preferred target card dimensions before viewport clamping. */
  preferredWidth?: number
  preferredHeight?: number
  /** Corner radius of the anchor pill (dp). */
  anchorRadius?: number
  /** Corner radius of the expanded menu card (dp). */
  targetRadius?: number
  backdropId?: string
  popoverAnchorCorner?: 'top-right' | 'top-left' | 'bottom-left'
  topOffset?: number
  bottomOffset?: number
  sheetPresentation?: 'adaptive' | 'sheet'
  sheetStyle?: StyleProp<ViewStyle>
  dismissLabel?: string
  children: ReactNode
}
