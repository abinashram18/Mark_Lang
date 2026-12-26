import type { Line } from '../content/types.ts'

export interface Searchable {
  line: Line
  /** The meaning in the other language the learner may type in. */
  also?: string
}

const LIMIT = 30

/** Lower case, no punctuation, and no accents on Latin letters, so "arret" finds "arrêt". */
function clean(text: string): string {
  return text
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .toLowerCase()
    .replace(/['’\u200c\u200d]/g, '')
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim()
}

/** How well a text answers the query: 0 is best. Null when a typed word is not in it. */
function score(text: string, query: string, typed: string[]): number | null {
  if (text === query) return 0
  const words = text.split(' ')
  if (!typed.every((t) => words.some((w) => w.startsWith(t)))) return null
  if (text.startsWith(query)) return 1
  return typed.every((t) => words.includes(t)) ? 2 : 3
}

/** True when there is enough typed to look for. */
export const searchable = (query: string) => clean(query).length >= 2

/** The sentences that match, best first. Each sentence appears once. */
export function searchLines(query: string, entries: Searchable[]): Line[] {
  if (!searchable(query)) return []
  const wanted = clean(query)
  const typed = wanted.split(' ')
  const found: { line: Line; rank: number }[] = []
  for (const { line, also } of entries) {
    let rank: number | null = null
    for (const text of [line.meaning, also ?? '', line.native, line.roman]) {
      const here = score(clean(text), wanted, typed)
      if (here !== null && (rank === null || here < rank)) rank = here
    }
    if (rank !== null) found.push({ line, rank })
  }
  found.sort((a, b) => a.rank - b.rank || a.line.meaning.length - b.line.meaning.length)
  const seen = new Set<string>()
  return found
    .map((f) => f.line)
    .filter((line) => !seen.has(line.native) && seen.add(line.native))
    .slice(0, LIMIT)
}
