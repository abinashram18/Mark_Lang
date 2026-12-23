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

/** Indian learners write a long vowel as one letter or two: "nam" or "naam", "dhire" or "dheere". */
const foldVowels = (text: string) => text.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u')

export function checkAnswer(input: string, line: Line, mistakes: { answer: string; note: string }[] = []): Verdict {
  const given = normalise(input)
  if (!given) return { kind: 'unknown' }
  // Only for Roman letters typed for another script: in English, "ship" is not "sheep".
  const fold = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(line.native) ? foldVowels : (s: string) => s
  const same = (answer: string) => fold(normalise(answer)) === fold(given)
  if ([line.native, line.roman, ...line.accept].some(same)) return { kind: 'correct' }
  // A listed mistake is compared as written, because a long vowel may be the mistake itself.
  const mistake = mistakes.find((m) => normalise(m.answer) === given)
  return mistake ? { kind: 'mistake', note: mistake.note } : { kind: 'unknown' }
}
