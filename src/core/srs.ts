import { DefaultScheduler, Rating } from 'ts-fsrs'
import type { TargetLang } from '../content/types.ts'
import type { StoredCard } from '../store/store.ts'

export interface Srs {
  add(lineId: string, lang: TargetLang, now: Date): StoredCard
  grade(c: StoredCard, correct: boolean, now: Date): StoredCard
}

export async function createSrs(): Promise<Srs> {
  const scheduler = await DefaultScheduler()
  return {
    add: (lineId, lang, now) => ({ id: lineId, lang, card: scheduler.newCard({ now, cardId: lineId }) }),
    grade(stored, correct, now) {
      // The scheduler refuses a review dated before the last one, so a phone clock
      // that moved backwards counts as "same moment as last time".
      const last = stored.card.lastReviewAt
      const at = last && now < last ? last : now
      const grade = correct ? Rating.Good : Rating.Again
      return { ...stored, card: scheduler.review({ card: stored.card, grade, now: at }).card }
    },
  }
}

/** Cards to review now, oldest first, never more than `limit`. */
export function dueCards(cards: StoredCard[], now: Date, limit = 15): StoredCard[] {
  return cards
    .filter((c) => c.card.dueAt <= now)
    .sort((a, b) => a.card.dueAt.getTime() - b.card.dueAt.getTime())
    .slice(0, limit)
}
