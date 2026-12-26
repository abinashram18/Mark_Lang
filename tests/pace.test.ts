import { describe, expect, it } from 'vitest'
import { pace } from '../src/ui/mascot/three/pace.ts'

describe('how often the 3D buddy is drawn', () => {
  it('is smooth and sharp on a quick phone', () => {
    expect(pace(5, 3)).toEqual({ wait: 30, ratio: 2 })
  })

  it('never goes sharper than the screen', () => {
    expect(pace(5, 1).ratio).toBe(1)
  })

  it('draws less sharply and less often on a slow one, leaving most of the time for the app', () => {
    const slow = pace(60, 3)
    expect(slow.ratio).toBe(1)
    expect(slow.wait).toBeGreaterThanOrEqual(60 * 4)
  })
})
