import type { Level } from '../content/types.ts'
import type { Profile, StoredCard } from '../store/store.ts'

const DAY = 86_400_000
const two = (n: number) => String(n).padStart(2, '0')

/** The day in the phone's time zone, as YYYY-MM-DD. */
export function localDate(d: Date): string {
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
}

function dayNumber(date: string): number {
  return Math.round(Date.parse(`${date}T00:00:00Z`) / DAY)
}

export function recordStudy(p: Profile, today: string): Profile {
  const gap = p.lastStudy === null ? null : dayNumber(today) - dayNumber(p.lastStudy)
  // Same day, or the phone clock moved backwards: nothing changes.
  if (gap !== null && gap <= 0) return p
  let { restPass } = p
  let streak = 1
  if (gap === 1) streak = p.streak + 1
  else if (gap === 2 && restPass) {
    streak = p.streak + 1
    restPass = false
  }
  if (streak % 7 === 0) restPass = true
  return { ...p, streak, restPass, lastStudy: today }
}

const POINTS = { correct: 10, attempt: 2, lesson: 50, mission: 20 }

export function awardPoints(p: Profile, kind: keyof typeof POINTS): Profile {
  return { ...p, points: p.points + POINTS[kind] }
}

/** Days with speaking in the week (Monday to Sunday) that holds `today`. */
export function weekDays(log: Record<string, number>, today: string): number {
  const end = dayNumber(today)
  // Day 0, 1 January 1970, was a Thursday.
  const monday = end - ((end + 3) % 7)
  return Object.entries(log).filter(([date, seconds]) => seconds > 0 && dayNumber(date) >= monday && dayNumber(date) < monday + 7)
    .length
}

/** The weekly challenge: speak on this many days. */
export const WEEK_GOAL = 5

export function addBadges(
  p: Profile,
  facts: { lessonsDone: number; levelPassed?: Level; lessonsTotal?: number; weekDays?: number },
): Profile {
  const earned = [
    facts.lessonsDone >= 1 && 'first-stamp',
    p.streak >= 7 && 'streak-7',
    facts.levelPassed === 'A0' && 'a0-passed',
    p.points >= 500 && 'points-500',
    p.streak >= 30 && 'streak-30',
    (facts.weekDays ?? 0) >= WEEK_GOAL && 'week-5',
    !!facts.lessonsTotal && facts.lessonsDone >= facts.lessonsTotal && 'all-lessons',
  ].filter((b): b is string => typeof b === 'string' && !p.badges.includes(b))
  return { ...p, badges: [...p.badges, ...earned] }
}

export function lessonState(id: string, order: string[], completed: string[]): 'done' | 'current' | 'locked' {
  if (completed.includes(id)) return 'done'
  return order.find((other) => !completed.includes(other)) === id ? 'current' : 'locked'
}

/** Seconds of speech that count: nothing below 1, at most 180 for one take. */
export function countableSeconds(seconds: number): number {
  return seconds >= 1 ? Math.min(180, Math.floor(seconds)) : 0
}

export function speakingTotals(log: Record<string, number>, today: string): { today: number; week: number } {
  const end = dayNumber(today)
  const week = Object.entries(log)
    .filter(([date]) => {
      const age = end - dayNumber(date)
      return age >= 0 && age < 7
    })
    .reduce((sum, [, seconds]) => sum + seconds, 0)
  return { today: log[today] ?? 0, week }
}

/** Seconds spoken as minutes with at most one decimal. */
export const minutes = (seconds: number) => String(Math.round(seconds / 6) / 10)

/** The last `count` days ending today, oldest first, with zero for a day with no speaking. */
export function lastDays(log: Record<string, number>, today: string, count = 7): { date: string; seconds: number }[] {
  const end = dayNumber(today)
  return Array.from({ length: count }, (_, i) => {
    const date = new Date((end - count + 1 + i) * DAY).toISOString().slice(0, 10)
    return { date, seconds: log[date] ?? 0 }
  })
}

/** One of the lines, a different one each day. */
export const ofTheDay = <T>(items: T[], today: string): T => items[dayNumber(today) % items.length]

export function dailyPlan(a: { due: StoredCard[]; order: string[]; completed: string[]; today: string }): {
  review: string[]
  lesson: string | null
  game: 'echo' | 'twins'
} {
  return {
    review: [...a.due].sort((x, y) => x.card.dueAt.getTime() - y.card.dueAt.getTime()).slice(0, 15).map((c) => c.id),
    lesson: a.order.find((id) => !a.completed.includes(id)) ?? null,
    game: dayNumber(a.today) % 2 === 0 ? 'echo' : 'twins',
  }
}
