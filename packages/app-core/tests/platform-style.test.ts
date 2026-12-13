import { afterEach, describe, expect, it, vi } from 'vitest'

const mockPlatform = vi.hoisted(() => ({
  OS: 'ios',
  select: <T,>(spec: { ios?: T; android?: T; default?: T }): T | undefined =>
    spec[mockPlatform.OS as 'ios' | 'android'] ?? spec.default,
}))

vi.mock('react-native', () => ({
  Platform: mockPlatform,
}))

import {
  continuousRadius,
  continuousRightRadius,
  continuousTopRadius,
} from '../src/ui/platform-style'

describe('platform-style continuous corner helpers', () => {
  afterEach(() => {
    mockPlatform.OS = 'ios'
  })

  it('returns continuous curve styles on iOS', () => {
    mockPlatform.OS = 'ios'

    expect(continuousRadius(16)).toEqual({
      borderRadius: 16,
      borderCurve: 'continuous',
    })
    expect(continuousTopRadius(28)).toEqual({
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      borderCurve: 'continuous',
    })
    expect(continuousRightRadius(12)).toEqual({
      borderTopRightRadius: 12,
      borderBottomRightRadius: 12,
      borderCurve: 'continuous',
    })
  })

  it('omits borderCurve on non-iOS platforms', () => {
    for (const os of ['android', 'web'] as const) {
      mockPlatform.OS = os

      expect(continuousRadius(16)).toEqual({
        borderRadius: 16,
      })
      expect(continuousTopRadius(28)).toEqual({
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
      })
      expect(continuousRightRadius(12)).toEqual({
        borderTopRightRadius: 12,
        borderBottomRightRadius: 12,
      })
    }
  })
})
