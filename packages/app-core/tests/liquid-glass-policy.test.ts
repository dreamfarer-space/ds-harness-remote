import { describe, expect, it } from 'vitest'
import { messageCatalogs } from '../src/locales/i18n'
import {
  DEFAULT_CHAT_APPEARANCE,
  isLiquidGlassMode,
  normalizeChatAppearance,
  resolveThemeColors,
  type ChatAccentPreset,
} from '../src/ui/theme'
import {
  parseCssColorToArgbInt,
  resolveGlassSurfaceColors,
  resolveGlassTier,
  shouldSampleBackdrop,
  tierToNativeInt,
} from '../src/ui/glass/policy'
import type { NativeGlassCapabilities } from '../src/ui/glass/types'

function androidCaps(overrides: Partial<NativeGlassCapabilities> = {}): NativeGlassCapabilities {
  const apiLevel = overrides.apiLevel ?? 35
  const hardwareAccelerated = overrides.hardwareAccelerated ?? true
  return {
    platform: 'android',
    apiLevel,
    hardwareAccelerated,
    supportsRuntimeShader: hardwareAccelerated && apiLevel >= 33,
    supportsRenderEffect: hardwareAccelerated && apiLevel >= 31,
    isLowRamDevice: false,
    maxTier: !hardwareAccelerated ? 3 : apiLevel >= 33 ? 1 : apiLevel >= 31 ? 2 : 3,
    ...overrides,
  }
}

describe('liquid glass tier resolution and degradation matrix', () => {
  it('resolves Android API 33+, API 31-32, API 26-30, low-ram, software, and Reduced Motion deterministically', () => {
    const cases: Array<{
      name: string
      mode: 'auto' | 'on' | 'off'
      capabilities: NativeGlassCapabilities
      reduceMotion: boolean
      expected: string
    }> = [
      { name: 'API 35 auto -> tier1', mode: 'auto', capabilities: androidCaps({ apiLevel: 35 }), reduceMotion: false, expected: 'tier1' },
      { name: 'API 33 auto -> tier1', mode: 'auto', capabilities: androidCaps({ apiLevel: 33 }), reduceMotion: false, expected: 'tier1' },
      { name: 'API 32 auto -> tier2', mode: 'auto', capabilities: androidCaps({ apiLevel: 32 }), reduceMotion: false, expected: 'tier2' },
      { name: 'API 31 auto -> tier2', mode: 'auto', capabilities: androidCaps({ apiLevel: 31 }), reduceMotion: false, expected: 'tier2' },
      { name: 'API 30 auto -> tier3', mode: 'auto', capabilities: androidCaps({ apiLevel: 30 }), reduceMotion: false, expected: 'tier3' },
      { name: 'API 26 auto -> tier3', mode: 'auto', capabilities: androidCaps({ apiLevel: 26 }), reduceMotion: false, expected: 'tier3' },
      { name: 'API 35 software -> tier3', mode: 'auto', capabilities: androidCaps({ apiLevel: 35, hardwareAccelerated: false }), reduceMotion: false, expected: 'tier3' },
      { name: 'API 35 low-RAM auto -> tier3', mode: 'auto', capabilities: androidCaps({ apiLevel: 35, isLowRamDevice: true }), reduceMotion: false, expected: 'tier3' },
      { name: 'API 35 low-RAM explicit on -> tier1', mode: 'on', capabilities: androidCaps({ apiLevel: 35, isLowRamDevice: true }), reduceMotion: false, expected: 'tier1' },
      { name: 'API 35 Reduced Motion auto -> tier2 static', mode: 'auto', capabilities: androidCaps({ apiLevel: 35 }), reduceMotion: true, expected: 'tier2' },
      { name: 'API 30 Reduced Motion auto -> tier3', mode: 'auto', capabilities: androidCaps({ apiLevel: 30 }), reduceMotion: true, expected: 'tier3' },
      { name: 'API 35 explicit off -> off', mode: 'off', capabilities: androidCaps({ apiLevel: 35 }), reduceMotion: false, expected: 'off' },
      {
        name: 'iOS auto -> ios-blur',
        mode: 'auto',
        capabilities: {
          platform: 'ios',
          apiLevel: 0,
          hardwareAccelerated: true,
          supportsRuntimeShader: false,
          supportsRenderEffect: false,
          isLowRamDevice: false,
          maxTier: 2,
        },
        reduceMotion: false,
        expected: 'ios-blur',
      },
      {
        name: 'iOS off -> off',
        mode: 'off',
        capabilities: {
          platform: 'ios',
          apiLevel: 0,
          hardwareAccelerated: true,
          supportsRuntimeShader: false,
          supportsRenderEffect: false,
          isLowRamDevice: false,
          maxTier: 2,
        },
        reduceMotion: false,
        expected: 'off',
      },
    ]

    for (const scenario of cases) {
      expect(
        resolveGlassTier({
          mode: scenario.mode,
          capabilities: scenario.capabilities,
          reduceMotion: scenario.reduceMotion,
        }),
        scenario.name,
      ).toBe(scenario.expected)
    }

    expect(tierToNativeInt('tier1')).toBe(1)
    expect(tierToNativeInt('tier2')).toBe(2)
    expect(tierToNativeInt('tier3')).toBe(3)
    expect(tierToNativeInt('off')).toBe(3)
  })

  it('skips backdrop sampling when overflow is zero or tier does not sample', () => {
    expect(shouldSampleBackdrop('tier1', 0)).toBe(false)
    expect(shouldSampleBackdrop('tier1', 0.4)).toBe(false)
    expect(shouldSampleBackdrop('tier1', 12)).toBe(true)
    expect(shouldSampleBackdrop('tier2', 8)).toBe(true)
    expect(shouldSampleBackdrop('tier3', 32)).toBe(false)
    expect(shouldSampleBackdrop('off', 32)).toBe(false)
  })

  it('normalizes liquidGlassMode safely and preserves default auto mode', () => {
    expect(DEFAULT_CHAT_APPEARANCE.liquidGlassMode).toBe('auto')
    expect(isLiquidGlassMode('auto')).toBe(true)
    expect(isLiquidGlassMode('on')).toBe(true)
    expect(isLiquidGlassMode('off')).toBe(true)
    expect(isLiquidGlassMode('invalid')).toBe(false)
    expect(normalizeChatAppearance({ liquidGlassMode: 'off' }).liquidGlassMode).toBe('off')
    expect(normalizeChatAppearance({ liquidGlassMode: 'ultra' }).liquidGlassMode).toBe('auto')
  })

  it('produces valid ARGB tokens for all 5 accent presets in light and dark schemes', () => {
    const accents: ChatAccentPreset[] = ['deepseek', 'emerald', 'violet', 'amber', 'graphite']
    for (const scheme of ['light', 'dark'] as const) {
      for (const accent of accents) {
        const colors = resolveThemeColors(scheme, accent)
        const chip = resolveGlassSurfaceColors(colors, scheme, 'chip', false)
        const composer = resolveGlassSurfaceColors(colors, scheme, 'composer', true)
        expect((composer.tintInt >>> 24) & 0xFF).toBeGreaterThan((chip.tintInt >>> 24) & 0xFF)
        expect((composer.accentInt >>> 24) & 0xFF).toBeGreaterThan((chip.accentInt >>> 24) & 0xFF)
        expect((composer.canvasInt >>> 24) & 0xFF).toBe(255)
      }
    }
    expect(parseCssColorToArgbInt('#4D6BFE') >>> 0).toBe(0xFF4D6BFE)
    expect(parseCssColorToArgbInt('rgba(15, 23, 42, 0.5)') >>> 24).toBe(128)
  })

  it('defines all Liquid Glass settings copy across all 9 supported locales', () => {
    const keys = [
      'liquidGlass',
      'liquidGlassAuto',
      'liquidGlassOn',
      'liquidGlassOff',
      'liquidGlassStatusTier1',
      'liquidGlassStatusTier2',
      'liquidGlassStatusTier3',
      'liquidGlassStatusReducedMotion',
      'liquidGlassStatusOff',
    ] as const
    const locales = Object.keys(messageCatalogs)
    expect(locales).toHaveLength(9)
    for (const locale of locales) {
      const settings = messageCatalogs[locale as keyof typeof messageCatalogs].settings
      for (const key of keys) {
        expect(typeof settings[key], `${locale}.settings.${key}`).toBe('string')
        expect(settings[key].trim().length, `${locale}.settings.${key} non-empty`).toBeGreaterThan(0)
      }
    }
  })
})
