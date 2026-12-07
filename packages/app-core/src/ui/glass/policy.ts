/**
 * Pure Liquid Glass tier resolution, optical color tokens, overflow math,
 * spring-press geometry, and anchored menu morph placement helpers.
 *
 * Intentionally imports nothing from `react-native` so all logic stays
 * deterministic and unit-testable in Node (Vitest).
 */
import { clamp, type Rect } from '../motion'
import type { ColorScheme, ThemeColors } from '../theme'
import type {
  GlassSurfaceRole,
  GlassTier,
  LiquidGlassMode,
  NativeGlassCapabilities,
} from './types'

export function isLiquidGlassMode(value: unknown): value is LiquidGlassMode {
  return value === 'auto' || value === 'on' || value === 'off'
}

export function resolveGlassTier({
  mode,
  capabilities,
  reduceMotion,
}: {
  mode: LiquidGlassMode
  capabilities: NativeGlassCapabilities
  reduceMotion: boolean
}): GlassTier {
  if (mode === 'off') return 'off'
  if (capabilities.platform === 'ios') return 'ios-blur'
  if (capabilities.platform !== 'android') return 'off'
  if (!capabilities.hardwareAccelerated) return 'tier3'

  const api = capabilities.apiLevel
  // Respect system Reduced Motion: disable active AGSL refraction/morphing and cap
  // optical effects at static blur (Tier 2 on API 31+) or lightweight tint (Tier 3).
  if (reduceMotion) {
    if (api >= 31 && (!capabilities.isLowRamDevice || mode === 'on')) {
      return 'tier2'
    }
    return 'tier3'
  }

  if (api >= 33 && capabilities.supportsRuntimeShader && (!capabilities.isLowRamDevice || mode === 'on')) {
    return 'tier1'
  }
  if (api >= 31 && capabilities.supportsRenderEffect && (!capabilities.isLowRamDevice || mode === 'on')) {
    return 'tier2'
  }
  return 'tier3'
}

export function tierToNativeInt(tier: GlassTier): 1 | 2 | 3 {
  if (tier === 'tier1') return 1
  if (tier === 'tier2') return 2
  return 3
}

/**
 * Normalizes scroll overflow into [0, 1] for edge feathering and backdrop activation.
 * Values at or below 0.5dp snap to 0 so idle lists at the top/bottom pay zero cost.
 */
export function resolveOverflowProgress(overflowPx: number, bandHeightPx: number): number {
  if (!Number.isFinite(overflowPx) || overflowPx <= 0.5) return 0
  const safeBand = Number.isFinite(bandHeightPx) && bandHeightPx > 1 ? bandHeightPx : 48
  return clamp(overflowPx / safeBand, 0, 1)
}

export function shouldSampleBackdrop(tier: GlassTier, overflowPx: number): boolean {
  if (tier !== 'tier1' && tier !== 'tier2') return false
  return Number.isFinite(overflowPx) && overflowPx > 0.5
}

/** Hermite smoothstep interpolation in [0, 1]. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x < edge0 ? 0 : 1
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1)
  return t * t * (3 - 2 * t)
}

/** Precomputed multi-stop smoothstep alpha curve for zero-saveLayer edge feathering. */
export function generateSmoothstepStops(stops = 9, maxOpacity = 0.96): number[] {
  const count = Math.max(2, Math.round(stops))
  const safeMax = clamp(maxOpacity, 0, 1)
  return Array.from({ length: count }, (_, idx) => smoothstep(0, 1, idx / (count - 1)) * safeMax)
}

/** Aspect-ratio adaptive press scale matching native GlassMath.computePressScale. */
export function computePressScale(width: number, height: number, baseBoost = 0.068): number {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return 1
  const aspect = Math.max(width, height) / Math.max(1, Math.min(width, height))
  const boost = clamp(baseBoost / Math.sqrt(aspect), 0.012, 0.085)
  return 1 + boost
}

/** Soft rubber-band displacement matching native GlassMath.computeElasticOffset. */
export function computeElasticOffset(delta: number, maxShift: number, sensitivity: number): number {
  if (!Number.isFinite(delta) || !Number.isFinite(maxShift) || !Number.isFinite(sensitivity)) return 0
  if (maxShift <= 0 || sensitivity <= 0) return 0
  return maxShift * Math.tanh(delta / sensitivity)
}

/** Validates whether an anchor rectangle is finite and inside the visible viewport. */
export function isValidAnchorRect(
  anchor: Rect | undefined,
  viewportWidth: number,
  viewportHeight: number,
): anchor is Rect {
  if (anchor === undefined) return false
  if (![anchor.x, anchor.y, anchor.width, anchor.height, viewportWidth, viewportHeight].every(Number.isFinite)) {
    return false
  }
  if (anchor.width < 12 || anchor.height < 12 || viewportWidth <= 0 || viewportHeight <= 0) {
    return false
  }
  const centerX = anchor.x + anchor.width * 0.5
  const centerY = anchor.y + anchor.height * 0.5
  return centerX >= -4 && centerX <= viewportWidth + 4 && centerY >= -4 && centerY <= viewportHeight + 4
}

/**
 * Determines whether anchored liquid glass menu morphing should activate,
 * or deterministically fall back to SheetModal / standard popover.
 */
export function canUseGlassMorphMenu({
  tier,
  reduceMotion,
  anchor,
  viewportWidth,
  viewportHeight,
  compactHeight,
  keyboardVisible = false,
  forceFallback = false,
}: {
  tier: GlassTier
  reduceMotion: boolean
  anchor?: Rect
  viewportWidth: number
  viewportHeight: number
  compactHeight: boolean
  keyboardVisible?: boolean
  forceFallback?: boolean
}): boolean {
  if (forceFallback || reduceMotion || compactHeight || keyboardVisible) return false
  if (tier !== 'tier1' && tier !== 'tier2') return false
  return isValidAnchorRect(anchor, viewportWidth, viewportHeight)
}

/** Places the expanded morph menu card inside viewport margins anchored to the trigger pill. */
export function computeMorphTargetRect(
  anchor: Rect,
  preferredWidth: number,
  preferredHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  margin = 14,
): Rect {
  const safeMargin = Math.max(8, margin)
  const maxW = Math.max(160, viewportWidth - safeMargin * 2)
  const maxH = Math.max(120, viewportHeight - safeMargin * 2)
  const width = clamp(preferredWidth, 160, maxW)
  const height = clamp(preferredHeight, 96, maxH)

  const anchorCenterX = anchor.x + anchor.width * 0.5
  const anchorCenterY = anchor.y + anchor.height * 0.5

  const rawX = anchorCenterX > viewportWidth * 0.5 ? anchor.x + anchor.width - width : anchor.x
  const rawY = anchorCenterY > viewportHeight * 0.55 ? anchor.y + anchor.height - height : anchor.y

  const x = clamp(rawX, safeMargin, Math.max(safeMargin, viewportWidth - safeMargin - width))
  const y = clamp(rawY, safeMargin, Math.max(safeMargin, viewportHeight - safeMargin - height))
  return { x, y, width, height }
}

/** Parses `#RGB`, `#RRGGBB`, `#RRGGBBAA`, `rgb(...)`, or `rgba(...)` into a signed 32-bit Android ARGB int. */
export function parseCssColorToArgbInt(input: string, fallbackArgb = 0xFFFFFFFF): number {
  const trimmed = input.trim()
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1)
    if (hex.length === 3) {
      const r = parseInt(hex[0]! + hex[0]!, 16)
      const g = parseInt(hex[1]! + hex[1]!, 16)
      const b = parseInt(hex[2]! + hex[2]!, 16)
      return packArgb(255, r, g, b)
    }
    if (hex.length === 6) {
      const r = parseInt(hex.slice(0, 2), 16)
      const g = parseInt(hex.slice(2, 4), 16)
      const b = parseInt(hex.slice(4, 6), 16)
      return packArgb(255, r, g, b)
    }
    if (hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16)
      const g = parseInt(hex.slice(2, 4), 16)
      const b = parseInt(hex.slice(4, 6), 16)
      const a = parseInt(hex.slice(6, 8), 16)
      return packArgb(a, r, g, b)
    }
  }
  const match = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)$/i.exec(trimmed)
  if (match !== null) {
    const r = Math.round(clamp(Number(match[1]), 0, 255))
    const g = Math.round(clamp(Number(match[2]), 0, 255))
    const b = Math.round(clamp(Number(match[3]), 0, 255))
    const a = match[4] === undefined ? 255 : Math.round(clamp(Number(match[4]) * 255, 0, 255))
    return packArgb(a, r, g, b)
  }
  return fallbackArgb | 0
}

export function withAlphaArgb(rgbHexOrCss: string, alpha01: number): number {
  const base = parseCssColorToArgbInt(rgbHexOrCss)
  const r = (base >>> 16) & 0xFF
  const g = (base >>> 8) & 0xFF
  const b = base & 0xFF
  const a = Math.round(clamp(alpha01, 0, 1) * 255)
  return packArgb(a, r, g, b)
}

function packArgb(a: number, r: number, g: number, b: number): number {
  return (((a & 0xFF) << 24) | ((r & 0xFF) << 16) | ((g & 0xFF) << 8) | (b & 0xFF)) | 0
}

export interface ResolvedGlassColors {
  tintInt: number
  accentInt: number
  canvasInt: number
  borderInt: number
  /** CSS fallback fill for Tier 3 / web / test environments. */
  fallbackBackground: string
  fallbackBorder: string
}

/**
 * Computes optical glass colors tuned for light/dark themes, surface role
 * (compact controls vs. large panels), and all 5 ChatAccentPresets.
 */
export function resolveGlassSurfaceColors(
  colors: ThemeColors,
  scheme: ColorScheme,
  role: GlassSurfaceRole,
  accentTint = false,
): ResolvedGlassColors {
  const isDark = scheme === 'dark'
  const isLarge = role === 'composer' || role === 'panel' || role === 'menu'

  const tintAlpha = isDark
    ? (isLarge ? 0.80 : 0.68)
    : (isLarge ? 0.84 : 0.72)
  const tintBase = isDark ? colors.elevated : colors.white
  const tintInt = withAlphaArgb(tintBase, tintAlpha)

  const accentAlpha = accentTint ? (isDark ? 0.30 : 0.22) : (isDark ? 0.14 : 0.10)
  const accentInt = withAlphaArgb(colors.primary, accentAlpha)

  const canvasInt = parseCssColorToArgbInt(colors.background)

  const borderAlpha = isDark ? (isLarge ? 0.18 : 0.22) : (isLarge ? 0.65 : 0.78)
  const borderBase = isDark ? '#FFFFFF' : '#FFFFFF'
  const borderInt = withAlphaArgb(borderBase, borderAlpha)

  const fallbackBackground = isDark
    ? (isLarge ? 'rgba(29, 34, 43, 0.90)' : 'rgba(29, 34, 43, 0.84)')
    : (isLarge ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 255, 255, 0.86)')
  const fallbackBorder = isDark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.08)'

  return {
    tintInt,
    accentInt,
    canvasInt,
    borderInt,
    fallbackBackground,
    fallbackBorder,
  }
}
