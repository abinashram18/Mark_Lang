import { describe, expect, it } from 'vitest'
import {
  addBadges, awardPoints, countableSeconds, dailyPlan, lessonState, localDate, recordStudy, speakingTotals,
} from '../src/core/progress.ts'
import { DEFAULT_PROFILE, type Profile, type StoredCard } from '../src/store/store.ts'

const profile = (part: Partial<Profile>): Profile => ({ ...DEFAULT_PROFILE, ...part })
const studied = (streak: number, restPass = false) => profile({ streak, restPass, lastStudy: '2026-03-10' })

describe('streak', () => {
  it('starts at 1', () => {
    expect(recordStudy(profile({}), '2026-03-10')).toMatchObject({ streak: 1, lastStudy: '2026-03-10' })
  })
  it('does not change on the same day', () => {
    expect(recordStudy(studied(4), '2026-03-10')).toEqual(studied(4))
  })
  it('grows by one the next day', () => {
    expect(recordStudy(studied(4), '2026-03-11').streak).toBe(5)
  })
  it('counts across a month end', () => {
    expect(recordStudy(profile({ streak: 2, lastStudy: '2026-02-28' }), '2026-03-01').streak).toBe(3)
  })
  it('forgives one missed day with a rest pass', () => {
    expect(recordStudy(studied(4, true), '2026-03-12')).toMatchObject({ streak: 5, restPass: false })
  })
  it('restarts after one missed day without a pass', () => {
    expect(recordStudy(studied(4), '2026-03-12').streak).toBe(1)
  })
  it('restarts after a long absence and keeps the pass', () => {
    expect(recordStudy(studied(40, true), '2026-05-01')).toMatchObject({ streak: 1, restPass: true })
  })
  it('does not change when the clock moved backwards', () => {
    expect(recordStudy(studied(4), '2026-03-01')).toEqual(studied(4))
  })
  it('earns a rest pass at streak 7', () => {
    expect(recordStudy(studied(6), '2026-03-11')).toMatchObject({ streak: 7, restPass: true })
  })
})

describe('points and badges', () => {
  it('gives 10, 2 and 50 points', () => {
    expect(awardPoints(profile({ points: 5 }), 'correct').points).toBe(15)
    expect(awardPoints(profile({ points: 5 }), 'attempt').points).toBe(7)
    expect(awardPoints(profile({ points: 5 }), 'lesson').points).toBe(55)
  })
  it('adds each badge once', () => {
    const once = addBadges(profile({ streak: 7 }), { lessonsDone: 1, levelPassed: 'A0' })
    expect(once.badges).toEqual(['first-stamp', 'streak-7', 'a0-passed'])
    expect(addBadges(once, { lessonsDone: 2 }).badges).toEqual(once.badges)
    expect(addBadges(profile({}), { lessonsDone: 0 }).badges).toEqual([])
  })
})

describe('lessons and plan', () => {
  it('marks lessons done, current and locked', () => {
    const state = (id: string) => lessonState(id, ['a', 'b', 'c'], ['a'])
    expect([state('a'), state('b'), state('c')]).toEqual(['done', 'current', 'locked'])
  })

  const cards: StoredCard[] = Array.from({ length: 40 }, (_, i) => ({
    id: `c${i}`,
    lang: 'hi',
    card: { dueAt: new Date(2026, 0, 1 + i) } as StoredCard['card'],
  }))

  it('plans 15 reviews, the next lesson and a game', () => {
    const plan = dailyPlan({ due: cards, order: ['a', 'b'], completed: ['a'], today: '2026-03-10' })
    expect(plan.review).toHaveLength(15)
    expect(plan.review[0]).toBe('c0')
    expect(plan.lesson).toBe('b')
  })
  it('has no lesson when all are done, and changes game each day', () => {
    const on = (today: string) => dailyPlan({ due: [], order: ['a'], completed: ['a'], today })
    expect(on('2026-03-10').lesson).toBeNull()
    expect(on('2026-03-10').game).not.toBe(on('2026-03-11').game)
  })
})

describe('speaking minutes', () => {
  it('counts whole seconds between 1 and 180', () => {
    expect(countableSeconds(0.4)).toBe(0)
    expect(countableSeconds(7.9)).toBe(7)
    expect(countableSeconds(500)).toBe(180)
    expect(countableSeconds(NaN)).toBe(0)
  })
  it('totals today and the last 7 days', () => {
    const log = { '2026-03-03': 100, '2026-03-04': 1, '2026-03-09': 2, '2026-03-10': 4, '2026-03-11': 100 }
    expect(speakingTotals(log, '2026-03-10')).toEqual({ today: 4, week: 7 })
  })
  it('names a day in the phone time zone', () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
