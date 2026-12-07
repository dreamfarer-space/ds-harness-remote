import type { ComponentType } from 'react'
import { Platform, type ViewProps } from 'react-native'
import type { Rect } from '../motion'
import type { NativeGlassCapabilities } from './types'

interface ExpoModuleLoader {
  requireOptionalNativeModule?: <T>(name: string) => T | null
  requireNativeView?: <P>(moduleName: string, viewName?: string) => ComponentType<P>
}

function loadExpoBridge(): ExpoModuleLoader | null {
  if (getPlatformOs() !== 'android') return null
  try {
    // Lazy require avoids pulling Expo's winter runtime into Node unit tests or iOS bundles.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo') as ExpoModuleLoader
  } catch {
    return null
  }
}

interface NativeLiquidGlassModule {
  getCapabilities?: () => Partial<NativeGlassCapabilities>
}

export interface NativeBackdropHostProps extends ViewProps {
  backdropId: string
  tier: number
}

export interface NativeGlassSurfaceProps extends ViewProps {
  backdropId?: string
  surfaceRole: string
  tier: number
  cornerRadius: number
  backdropActive: boolean
  interactive: boolean
  reduceMotion: boolean
  darkMode: boolean
  tintColor: number
  accentColor: number
  canvasColor: number
  borderColor: number
  shadowPad: number
}

export interface NativeGlassGroupProps extends ViewProps {
  tier: number
  mergeRadius: number
  darkMode: boolean
  tintColor: number
  borderColor: number
}

export interface NativeGlassEdgeFeatherProps extends ViewProps {
  edge: 'top' | 'bottom'
  color: number
  overflowProgress: number
  maxOpacity: number
}

export interface NativeGlassMenuMorphProps extends ViewProps {
  open: boolean
  anchorRect: Rect
  targetRect: Rect
  anchorRadius: number
  targetRadius: number
  backdropId?: string
  tier: number
  reduceMotion: boolean
  darkMode: boolean
  tintColor: number
  accentColor: number
  canvasColor: number
  borderColor: number
  onMorphCloseComplete?: () => void
}

function getPlatformOs(): string {
  try {
    return Platform?.OS ?? 'other'
  } catch {
    return 'other'
  }
}

let cachedModule: NativeLiquidGlassModule | null | undefined
let cachedCapabilities: NativeGlassCapabilities | undefined

function loadNativeModule(): NativeLiquidGlassModule | null {
  if (cachedModule !== undefined) return cachedModule
  const expoBridge = loadExpoBridge()
  if (expoBridge === null || typeof expoBridge.requireOptionalNativeModule !== 'function') {
    cachedModule = null
    return null
  }
  try {
    cachedModule = expoBridge.requireOptionalNativeModule<NativeLiquidGlassModule>('DshLiquidGlass') ?? null
  } catch {
    cachedModule = null
  }
  return cachedModule
}

export function isAndroidLiquidGlassNativeAvailable(): boolean {
  return loadNativeModule() !== null
}

export function getNativeGlassCapabilities(): NativeGlassCapabilities {
  if (cachedCapabilities !== undefined) return cachedCapabilities
  const os = getPlatformOs()
  if (os === 'ios') {
    cachedCapabilities = {
      platform: 'ios',
      apiLevel: 0,
      hardwareAccelerated: true,
      supportsRuntimeShader: false,
      supportsRenderEffect: false,
      isLowRamDevice: false,
      maxTier: 2,
    }
    return cachedCapabilities
  }
  if (os !== 'android') {
    cachedCapabilities = {
      platform: 'other',
      apiLevel: 0,
      hardwareAccelerated: false,
      supportsRuntimeShader: false,
      supportsRenderEffect: false,
      isLowRamDevice: false,
      maxTier: 3,
    }
    return cachedCapabilities
  }

  const mod = loadNativeModule()
  const raw = typeof mod?.getCapabilities === 'function' ? mod.getCapabilities() : undefined
  const fallbackApi = typeof Platform?.Version === 'number' ? Platform.Version : 26
  const apiLevel = typeof raw?.apiLevel === 'number' ? raw.apiLevel : fallbackApi
  const hardwareAccelerated = raw?.hardwareAccelerated ?? (mod !== null)
  const supportsRuntimeShader = raw?.supportsRuntimeShader ?? (mod !== null && apiLevel >= 33)
  const supportsRenderEffect = raw?.supportsRenderEffect ?? (mod !== null && apiLevel >= 31)
  const isLowRamDevice = raw?.isLowRamDevice === true
  const maxTier: 1 | 2 | 3 =
    raw?.maxTier === 1 || raw?.maxTier === 2 || raw?.maxTier === 3
      ? raw.maxTier
      : supportsRuntimeShader ? 1 : supportsRenderEffect ? 2 : 3

  cachedCapabilities = {
    platform: 'android',
    apiLevel,
    hardwareAccelerated,
    supportsRuntimeShader,
    supportsRenderEffect,
    isLowRamDevice,
    maxTier,
  }
  return cachedCapabilities
}

function loadNativeView<TProps>(viewName: string): ComponentType<TProps> | null {
  if (!isAndroidLiquidGlassNativeAvailable()) return null
  const expoBridge = loadExpoBridge()
  if (expoBridge === null || typeof expoBridge.requireNativeView !== 'function') return null
  try {
    return expoBridge.requireNativeView<TProps>('DshLiquidGlass', viewName)
  } catch {
    return null
  }
}

let cachedBackdropHost: ComponentType<NativeBackdropHostProps> | null | undefined
let cachedSurface: ComponentType<NativeGlassSurfaceProps> | null | undefined
let cachedGroup: ComponentType<NativeGlassGroupProps> | null | undefined
let cachedEdgeFeather: ComponentType<NativeGlassEdgeFeatherProps> | null | undefined
let cachedMenuMorph: ComponentType<NativeGlassMenuMorphProps> | null | undefined

export function getNativeBackdropHostView(): ComponentType<NativeBackdropHostProps> | null {
  if (cachedBackdropHost === undefined) cachedBackdropHost = loadNativeView<NativeBackdropHostProps>('DshGlassBackdropHostView')
  return cachedBackdropHost
}

export function getNativeGlassSurfaceView(): ComponentType<NativeGlassSurfaceProps> | null {
  if (cachedSurface === undefined) cachedSurface = loadNativeView<NativeGlassSurfaceProps>('DshGlassSurfaceView')
  return cachedSurface
}

export function getNativeGlassGroupView(): ComponentType<NativeGlassGroupProps> | null {
  if (cachedGroup === undefined) cachedGroup = loadNativeView<NativeGlassGroupProps>('DshGlassGroupView')
  return cachedGroup
}

export function getNativeGlassEdgeFeatherView(): ComponentType<NativeGlassEdgeFeatherProps> | null {
  if (cachedEdgeFeather === undefined) cachedEdgeFeather = loadNativeView<NativeGlassEdgeFeatherProps>('DshGlassEdgeFeatherView')
  return cachedEdgeFeather
}

export function getNativeGlassMenuMorphView(): ComponentType<NativeGlassMenuMorphProps> | null {
  if (cachedMenuMorph === undefined) cachedMenuMorph = loadNativeView<NativeGlassMenuMorphProps>('DshGlassMenuMorphView')
  return cachedMenuMorph
}
