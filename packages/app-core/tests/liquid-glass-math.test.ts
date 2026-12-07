import { describe, expect, it } from 'vitest'
import {
  canUseGlassMorphMenu,
  computeElasticOffset,
  computeMorphTargetRect,
  computePressScale,
  generateSmoothstepStops,
  isValidAnchorRect,
  resolveOverflowProgress,
  smoothstep,
} from '../src/ui/glass/policy'

describe('liquid glass math, edge feathering, press physics, and menu morph geometry', () => {
  it('computes smoothstep stops monotonically and clamps overflow cleanly at zero', () => {
    expect(smoothstep(0, 1, -1)).toBe(0)
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5, 5)
    expect(smoothstep(0, 1, 2)).toBe(1)

    const stops = generateSmoothstepStops(9, 0.96)
    expect(stops).toHaveLength(9)
    expect(stops[0]).toBe(0)
    expect(stops[8]).toBeCloseTo(0.96, 5)
    for (let i = 1; i < stops.length; i++) {
      expect(stops[i]!).toBeGreaterThanOrEqual(stops[i - 1]!)
    }

    expect(resolveOverflowProgress(0, 48)).toBe(0)
    expect(resolveOverflowProgress(0.4, 48)).toBe(0)
    expect(resolveOverflowProgress(24, 48)).toBeCloseTo(0.5, 5)
    expect(resolveOverflowProgress(120, 48)).toBe(1)
  })

  it('adapts press expansion inversely to aspect ratio and bounds rubber-band displacement', () => {
    const circle = computePressScale(44, 44)
    const headerPill = computePressScale(128, 44)
    const composer = computePressScale(360, 52)
    expect(circle).toBeGreaterThan(1.05)
    expect(headerPill).toBeLessThan(circle)
    expect(composer).toBeLessThan(headerPill)
    expect(composer).toBeGreaterThanOrEqual(1.012)

    expect(computeElasticOffset(0, 12, 80)).toBe(0)
    expect(computeElasticOffset(40, 12, 80)).toBeGreaterThan(0)
    expect(computeElasticOffset(10_000, 12, 80)).toBeLessThanOrEqual(12)
    expect(computeElasticOffset(-10_000, 12, 80)).toBeGreaterThanOrEqual(-12)
  })

  it('gates anchored morph menus strictly and clamps expanded card inside viewport', () => {
    const anchor = { x: 16, y: 760, width: 36, height: 36 }
    expect(isValidAnchorRect(anchor, 412, 915)).toBe(true)
    expect(isValidAnchorRect({ x: -120, y: 20, width: 36, height: 36 }, 412, 915)).toBe(false)
    expect(isValidAnchorRect({ x: 16, y: 20, width: 4, height: 4 }, 412, 915)).toBe(false)

    expect(canUseGlassMorphMenu({
      tier: 'tier1',
      reduceMotion: false,
      anchor,
      viewportWidth: 412,
      viewportHeight: 915,
      compactHeight: false,
    })).toBe(true)

    expect(canUseGlassMorphMenu({
      tier: 'tier1',
      reduceMotion: true,
      anchor,
      viewportWidth: 412,
      viewportHeight: 915,
      compactHeight: false,
    })).toBe(false)

    expect(canUseGlassMorphMenu({
      tier: 'tier3',
      reduceMotion: false,
      anchor,
      viewportWidth: 412,
      viewportHeight: 915,
      compactHeight: false,
    })).toBe(false)

    expect(canUseGlassMorphMenu({
      tier: 'tier1',
      reduceMotion: false,
      anchor,
      viewportWidth: 412,
      viewportHeight: 915,
      compactHeight: true,
    })).toBe(false)

    expect(canUseGlassMorphMenu({
      tier: 'tier1',
      reduceMotion: false,
      anchor,
      viewportWidth: 412,
      viewportHeight: 915,
      compactHeight: false,
      keyboardVisible: true,
    })).toBe(false)

    const bottomLeft = computeMorphTargetRect(anchor, 280, 320, 412, 915, 14)
    expect(bottomLeft.x).toBeGreaterThanOrEqual(14)
    expect(bottomLeft.x + bottomLeft.width).toBeLessThanOrEqual(398)
    expect(bottomLeft.y).toBeGreaterThanOrEqual(14)
    expect(bottomLeft.y + bottomLeft.height).toBeLessThanOrEqual(901)

    const topRightAnchor = { x: 356, y: 52, width: 40, height: 40 }
    const topRight = computeMorphTargetRect(topRightAnchor, 250, 260, 412, 915, 14)
    expect(topRight.x + topRight.width).toBeLessThanOrEqual(398)
    expect(topRight.y).toBeGreaterThanOrEqual(14)
  })
})
