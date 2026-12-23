import { beforeAll, describe, expect, it } from 'vitest'
import { createSrs, dueCards, type Srs } from '../src/core/srs.ts'

const now = new Date('2026-01-01T12:00:00Z')
const addDays = (d: Date, days: number) => new Date(d.getTime() + days * 86_400_000)

let srs: Srs
beforeAll(async () => {
  srs = await createSrs()
})

describe('review schedule', () => {
  it('brings a missed line back on a later day', () => {
    const missed = srs.grade(srs.add('hi-a0-01-01', 'hi', now), false, now)
    expect(missed.id).toBe('hi-a0-01-01')
    expect(missed.lang).toBe('hi')
    expect(dueCards([missed], addDays(now, 1))).toHaveLength(1)
  })

  it('pushes a known line into the future', () => {
    const good = srs.grade(srs.add('hi-a0-01-02', 'hi', now), true, now)
    expect(good.card.dueAt.getTime()).toBeGreaterThan(now.getTime())
    expect(dueCards([good], now)).toHaveLength(0)
  })

  it('shows at most 15, oldest first', () => {
    const forty = Array.from({ length: 40 }, (_, i) =>
      srs.grade(srs.add(`line-${i}`, 'hi', addDays(now, i)), false, addDays(now, i)),
    )
    const due = dueCards([...forty].reverse(), addDays(now, 90))
    expect(due).toHaveLength(15)
    expect(due[0].id).toBe('line-0')
    expect(due[14].id).toBe('line-14')
  })

  it('does not crash when the phone clock moved backwards', () => {
    const good = srs.grade(srs.add('x', 'hi', now), true, now)
    const again = srs.grade(good, true, addDays(now, -7))
    expect(again.card.dueAt.getTime()).toBeGreaterThan(now.getTime())
  })
})
