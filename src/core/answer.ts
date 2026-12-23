import type { Line } from '../content/types.ts'

export type Verdict = { kind: 'correct' } | { kind: 'mistake'; note: string } | { kind: 'unknown' }

/** Makes two answers comparable. Hindi vowel signs are kept; only Latin long marks are dropped. */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u200c\u200d]/g, '')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function checkAnswer(input: string, line: Line, mistakes: { answer: string; note: string }[] = []): Verdict {
  const given = normalise(input)
  if (!given) return { kind: 'unknown' }
  if ([line.native, line.roman, ...line.accept].some((answer) => normalise(answer) === given)) return { kind: 'correct' }
  const mistake = mistakes.find((m) => normalise(m.answer) === given)
  return mistake ? { kind: 'mistake', note: mistake.note } : { kind: 'unknown' }
}
