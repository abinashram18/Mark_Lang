import { describe, expect, it } from 'vitest'
import { pace } from '../src/ui/mascot/three/pace.ts'

describe('how often the 3D buddy is drawn', () => {
  it('is smooth and sharp on a quick phone', () => {
    expect(pace(5, 3, false)).toEqual({ wait: 30, ratio: 2 })
  })

  it('never goes sharper than the screen', () => {
    expect(pace(5, 1, false).ratio).toBe(1)
  })

  it('draws less sharply and less often on a slow one, leaving most of the time for the app', () => {
    const slow = pace(60, 3, false)
    expect(slow.ratio).toBe(1)
    expect(slow.wait).toBeGreaterThanOrEqual(60 * 4)
  })

  it('keeps up with the voice while the buddy is talking', () => {
    expect(pace(20, 3, true).wait).toBeLessThanOrEqual(34)
    expect(pace(20, 3, false).wait).toBeGreaterThanOrEqual(90)
  })

  it('is sharper for the big head on a learning screen', () => {
    expect(pace(5, 3, false, true).ratio).toBe(2.5)
    expect(pace(60, 3, false, true).ratio).toBe(1.5)
  })
})
