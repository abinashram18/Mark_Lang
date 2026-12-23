import type { Line } from '../content/types.ts'

export type Verdict = { kind: 'correct' } | { kind: 'mistake'; note: string } | { kind: 'unknown' }

const CHILLU: Record<string, string> = {
  '\u0d23': '\u0d7a', '\u0d28': '\u0d7b', '\u0d30': '\u0d7c', '\u0d32': '\u0d7d', '\u0d33': '\u0d7e', '\u0d15': '\u0d7f',
}

/** Makes two answers comparable. Hindi vowel signs are kept; only Latin long marks are dropped. */
export function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .toLowerCase()
    // Older Malayalam keyboards write a final consonant as three code points.
    .replace(/([\u0d23\u0d28\u0d30\u0d32\u0d33\u0d15])\u0d4d\u200d/g, (_, consonant: string) => CHILLU[consonant])
    .replace(/[\u200c\u200d]/g, '')
    // "don't" and "dont" are the same word.
    .replace(/(?<=\p{Script=Latin})['’‘ʼ](?=\p{Script=Latin})/gu, '')
    .replace(/[\p{P}\p{S}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Spellings of the same word that people really type. */
const SAME_WORD: Record<string, string> = {
  hum: 'ham',
  vo: 'voh', wo: 'voh', woh: 'voh',
  ye: 'yeh',
  mai: 'main',
  hu: 'hoon', hun: 'hoon',
  muje: 'mujhe',
}

/** For Hindi: keyboards and learners differ on dots, "ये" and "ए" endings and a few Roman words. */
function spelling(text: string): string {
  return (
    text
      .normalize('NFD')
      .replace(/\u093c/g, '') // the dot under a letter
      .replace(/\u0901/g, '\u0902') // the two nasal marks
      .replace(/[\u0928\u092e]\u094d(?=[\u0924-\u0928\u092a-\u092e])/g, '\u0902') // हिन्दी and हिंदी
      .normalize('NFC')
      .replace(/(?<=\S)\u092f(?=\u0947(\s|$))\u0947/g, '\u090f') // बोलिये and बोलिए
      .replace(/(?<=\S)\u092f\u0940(?=\s|$)/g, '\u0908') // गयी and गई
      .split(' ')
      .map((word) => SAME_WORD[word] ?? word.replace(/iye$/, 'ie'))
      .join(' ')
  )
}

/** Indian learners write a long vowel as one letter or two: "nam" or "naam", "dhire" or "dheere". */
const foldVowels = (text: string) => text.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u')

export function checkAnswer(input: string, line: Line, mistakes: { answer: string; note: string }[] = []): Verdict {
  const given = normalise(input)
  if (!given) return { kind: 'unknown' }
  // Only for another script typed in any way: in English, "ship" is not "sheep".
  const otherScript = /[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(line.native)
  const hindi = /\p{Script=Devanagari}/u.test(line.native)
  const written = (answer: string) => (hindi ? spelling(normalise(answer)) : normalise(answer))
  const loose = (answer: string) => (otherScript ? foldVowels(written(answer)) : written(answer))
  if ([line.native, line.roman, ...line.accept].some((answer) => loose(answer) === loose(input))) return { kind: 'correct' }
  // A listed mistake keeps its vowel lengths, because a long vowel may be the mistake itself.
  const mistake = mistakes.find((m) => written(m.answer) === written(input))
  return mistake ? { kind: 'mistake', note: mistake.note } : { kind: 'unknown' }
}
