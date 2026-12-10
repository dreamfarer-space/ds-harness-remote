import { describe, expect, it } from 'vitest'
import { runScenarios } from '../../../scripts/test-scenarios.mjs'
import { clampPopoverWidth, nextModalDismissPhase } from '../src/ui/motion'

describe('modal dismiss phase and popover geometry helpers', () => {
  it('nextModalDismissPhase handles iOS dismiss, reopen guard, and Android immediate unmount', async () => {
    await runScenarios([
      {
        name: 'opening from unmounted transitions to open on both platforms and stays open while visible',
        run: () => {
          expect(nextModalDismissPhase('unmounted', true, true)).toBe('open')
          expect(nextModalDismissPhase('unmounted', true, false)).toBe('open')
          expect(nextModalDismissPhase('open', true, true)).toBe('open')
          expect(nextModalDismissPhase('open', true, false)).toBe('open')
        },
      },
      {
        name: 'iOS close enters dismissing and guards reopen until native dismissal settles to unmounted',
        run: () => {
          expect(nextModalDismissPhase('open', false, true)).toBe('dismissing')
          expect(nextModalDismissPhase('dismissing', false, true)).toBe('dismissing')
          // Reopen guard: visible=true while dismissing must stay dismissing until settled.
          expect(nextModalDismissPhase('dismissing', true, true)).toBe('dismissing')
          expect(nextModalDismissPhase('dismissing', true, false)).toBe('dismissing')
          // Once settled to unmounted, visible=true opens cleanly.
          expect(nextModalDismissPhase('unmounted', true, true)).toBe('open')
        },
      },
      {
        name: 'Android close unmounts immediately without entering dismissing',
        run: () => {
          expect(nextModalDismissPhase('open', false, false)).toBe('unmounted')
          expect(nextModalDismissPhase('open', false)).toBe('unmounted')
          expect(nextModalDismissPhase('unmounted', false, false)).toBe('unmounted')
          expect(nextModalDismissPhase('unmounted', false, true)).toBe('unmounted')
        },
      },
    ])
  })

  it('clampPopoverWidth clamps narrow, standard, wide, custom, and non-finite viewport widths', async () => {
    await runScenarios([
      {
        name: 'default bounds clamp narrow to 228, scale standard widths inside margins, and cap wide at 288',
        run: () => {
          expect(clampPopoverWidth(240)).toBe(228)
          expect(clampPopoverWidth(260)).toBe(228)
          expect(clampPopoverWidth(290)).toBe(258)
          expect(clampPopoverWidth(300)).toBe(268)
          expect(clampPopoverWidth(320)).toBe(288)
          expect(clampPopoverWidth(390)).toBe(288)
          expect(clampPopoverWidth(1024)).toBe(288)
        },
      },
      {
        name: 'custom bounds support BotFloatingPopover sizing (224..276 with 16px horizontal margin)',
        run: () => {
          const opts = { minWidth: 224, maxWidth: 276, horizontalMargin: 16 }
          expect(clampPopoverWidth(240, opts)).toBe(224)
          expect(clampPopoverWidth(256, opts)).toBe(224)
          expect(clampPopoverWidth(280, opts)).toBe(248)
          expect(clampPopoverWidth(308, opts)).toBe(276)
          expect(clampPopoverWidth(390, opts)).toBe(276)
        },
      },
      {
        name: 'non-finite, non-positive, or inverted options fail safe without returning NaN',
        run: () => {
          expect(clampPopoverWidth(Number.NaN)).toBe(228)
          expect(clampPopoverWidth(Number.POSITIVE_INFINITY)).toBe(228)
          expect(clampPopoverWidth(Number.NEGATIVE_INFINITY)).toBe(228)
          expect(clampPopoverWidth(0)).toBe(228)
          expect(clampPopoverWidth(-320)).toBe(228)
          expect(clampPopoverWidth(390, { minWidth: 240, maxWidth: 200, horizontalMargin: -8 })).toBe(240)
        },
      },
    ])
  })
})
