import { shuffle } from './shuffle.ts'

export interface TwinRound {
  pair: [string, string]
  answer: string
}

/** Each round asks for one of a pair; every pair comes once before any repeats. */
export function makeTwinRounds(pairs: [string, string][], rounds: number, random: () => number): TwinRound[] {
  if (pairs.length === 0) return []
  const bag: [string, string][] = []
  while (bag.length < rounds) bag.push(...shuffle(pairs, random))
  return bag.slice(0, rounds).map((pair) => ({ pair, answer: pair[random() < 0.5 ? 0 : 1] }))
}

/** How long the learner has to repeat a line. */
export function echoSeconds(native: string): number {
  return Math.min(10, Math.max(3, Math.ceil(native.length / 6) + 2))
}
