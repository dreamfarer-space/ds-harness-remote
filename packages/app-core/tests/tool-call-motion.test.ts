import { describe, expect, it } from 'vitest'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'
import { canTriggerHaptics, invokeNativeHaptic } from '../src/ui/haptics-gate'
import {
  resolveToolDisclosureMotion,
  resolveToolLiveEffect,
  resolveToolPressMotion,
  shouldAnimateStatusTransition,
  toolMotionTokens,
  type ToolLifecycleState,
} from '../src/ui/motion'

describe('tool-call motion and reduced-motion contracts', () => {
  it('resolves disclosure motion with smooth spring/slide normally and instant fallback under reduced motion', () => {
    const standard = resolveToolDisclosureMotion(false)
    expect(standard.animated).toBe(true)
    expect(standard.duration).toBe(toolMotionTokens.disclosure.duration)
    expect(standard.translateY).toBe(toolMotionTokens.disclosure.translateY)
    expect(standard.spring.speed).toBeGreaterThan(0)

    const reduced = resolveToolDisclosureMotion(true)
    expect(reduced.animated).toBe(false)
    expect(reduced.duration).toBe(0)
    expect(reduced.translateY).toBe(0)
  })

  it('resolves press physics with damped scale normally and scale-free opacity feedback under reduced motion', () => {
    const standard = resolveToolPressMotion(false)
    expect(standard.animated).toBe(true)
    expect(standard.pressedScale).toBeLessThan(1)
    expect(standard.pressedScale).toBeGreaterThan(0.95)
    expect(standard.pressedOpacity).toBeLessThan(1)

    const reduced = resolveToolPressMotion(true)
    expect(reduced.animated).toBe(false)
    expect(reduced.pressedScale).toBe(1)
    expect(reduced.pressedOpacity).toBeLessThan(1)
  })

  it('gates continuous leading icon spin and label pulse effects by lifecycle state and reduced motion', async () => {
    await runScenarios([
      {
        name: 'running state enables leading icon spin and label pulse when motion is enabled',
        run: () => {
          expect(resolveToolLiveEffect('running', false)).toEqual({
            spinIcon: true,
            labelPulse: true,
            morphOnSettle: false,
          })
        },
      },
      {
        name: 'finished state disables continuous icon spin/label pulse and allows settle morph',
        run: () => {
          expect(resolveToolLiveEffect('finished', false)).toEqual({
            spinIcon: false,
            labelPulse: false,
            morphOnSettle: true,
          })
        },
      },
      {
        name: 'failed state disables continuous icon spin/label pulse and allows settle morph',
        run: () => {
          expect(resolveToolLiveEffect('failed', false)).toEqual({
            spinIcon: false,
            labelPulse: false,
            morphOnSettle: true,
          })
        },
      },
      {
        name: 'reduced motion disables icon spin, label pulse, and settle morph for every state',
        run: () => {
          const states: ToolLifecycleState[] = ['running', 'finished', 'failed']
          for (const state of states) {
            expect(resolveToolLiveEffect(state, true)).toEqual({
              spinIcon: false,
              labelPulse: false,
              morphOnSettle: false,
            })
          }
        },
      },
    ])
  })

  it('animates status-glyph morph only on live running -> settled transitions when motion is enabled', async () => {
    await runScenarios([
      {
        name: 'running -> finished animates when reduced motion is off',
        run: () => {
          expect(shouldAnimateStatusTransition('running', 'finished', false)).toBe(true)
        },
      },
      {
        name: 'running -> failed animates when reduced motion is off',
        run: () => {
          expect(shouldAnimateStatusTransition('running', 'failed', false)).toBe(true)
        },
      },
      {
        name: 'initial mount (undefined -> finished/failed/running) does not animate',
        run: () => {
          expect(shouldAnimateStatusTransition(undefined, 'finished', false)).toBe(false)
          expect(shouldAnimateStatusTransition(undefined, 'failed', false)).toBe(false)
          expect(shouldAnimateStatusTransition(undefined, 'running', false)).toBe(false)
        },
      },
      {
        name: 'same-state or settled -> settled transitions do not animate',
        run: () => {
          expect(shouldAnimateStatusTransition('running', 'running', false)).toBe(false)
          expect(shouldAnimateStatusTransition('finished', 'finished', false)).toBe(false)
          expect(shouldAnimateStatusTransition('finished', 'failed', false)).toBe(false)
          expect(shouldAnimateStatusTransition('failed', 'finished', false)).toBe(false)
        },
      },
      {
        name: 'reduced motion suppresses status-glyph morph even on running -> settled',
        run: () => {
          expect(shouldAnimateStatusTransition('running', 'finished', true)).toBe(false)
          expect(shouldAnimateStatusTransition('running', 'failed', true)).toBe(false)
        },
      },
    ])
  })
})

describe('cross-platform haptics gating', () => {
  it('allows native haptics only on ios and android', () => {
    expect(canTriggerHaptics('ios')).toBe(true)
    expect(canTriggerHaptics('android')).toBe(true)
    expect(canTriggerHaptics('web')).toBe(false)
    expect(canTriggerHaptics('macos')).toBe(false)
    expect(canTriggerHaptics('')).toBe(false)
    expect(canTriggerHaptics(undefined)).toBe(false)
  })

  it('invokes trigger on supported platforms and safely no-ops on unsupported platforms or errors', async () => {
    await runScenarios([
      {
        name: 'invokes trigger on ios and android',
        run: () => {
          let calls = 0
          const trigger = async () => { calls += 1 }
          expect(invokeNativeHaptic('ios', trigger)).toBe(true)
          expect(invokeNativeHaptic('android', trigger)).toBe(true)
          expect(calls).toBe(2)
        },
      },
      {
        name: 'does not invoke trigger on web or undefined platform',
        run: () => {
          let calls = 0
          const trigger = async () => { calls += 1 }
          expect(invokeNativeHaptic('web', trigger)).toBe(false)
          expect(invokeNativeHaptic(undefined, trigger)).toBe(false)
          expect(calls).toBe(0)
        },
      },
      {
        name: 'swallows rejected promises and synchronous throws without propagating',
        run: async () => {
          expect(invokeNativeHaptic('ios', () => Promise.reject(new Error('unsupported')))).toBe(true)
          expect(invokeNativeHaptic('android', () => { throw new Error('sync failure') })).toBe(false)
          // Allow microtask queue to flush to ensure no unhandled rejection occurs.
          await Promise.resolve()
        },
      },
    ])
  })
})
