import type { Line, LoadedLesson } from '../content/types.ts'
import { shuffle } from './shuffle.ts'

export interface Question {
  lineId: string
  options: string[]
}

/** Questions taken one lesson after another, so the whole level is covered. */
export function buildLevelTest(lessons: LoadedLesson[], random: () => number, count = 20): Question[] {
  const piles = shuffle(lessons, random).map((lesson) => shuffle(lesson.lineIds, random).map(lesson.line))
  const all = piles.flat()
  const picked: Line[] = []
  for (let round = 0; picked.length < count && round < all.length; round++) {
    for (const pile of piles) if (pile[round] && picked.length < count) picked.push(pile[round])
  }

  return shuffle(picked, random).map((line) => {
    const used = new Set([line.meaning])
    const wrong: string[] = []
    for (const other of shuffle(all, random)) {
      if (wrong.length === 3) break
      if (used.has(other.meaning)) continue
      used.add(other.meaning)
      wrong.push(other.id)
    }
    return { lineId: line.id, options: shuffle([line.id, ...wrong], random) }
  })
}

export function passed(correct: number, total: number): boolean {
  return total > 0 && correct / total >= 0.8
}
