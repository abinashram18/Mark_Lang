/**
 * Which mouth shape each sound needs, read straight from the written line.
 * The five Indic scripts share one layout in Unicode, so one table reads them all.
 * English, German and French are first turned into sounds (see `spelling.ts`).
 */
import { respell, type Spelled } from './spelling.ts'

export type Viseme = 'rest' | 'a' | 'aa' | 'i' | 'u' | 'e' | 'o' | 'mbp' | 'fv' | 'tongue' | 'back' | 'sh' | 'narrow' | 'r'

/** How the mouth is held. `wide` goes from -1 (rounded) to 1 (spread). */
export interface Lips {
  open: number
  wide: number
  press: number
  bite: number
  tongue: number
}

const lips = (open: number, wide: number, press = 0, bite = 0, tongue = 0): Lips => ({ open, wide, press, bite, tongue })

export const LIPS: Record<Viseme, Lips> = {
  rest: lips(0.02, 0),
  a: lips(0.68, 0.15),
  aa: lips(1, 0.05),
  i: lips(0.24, 0.9),
  u: lips(0.26, -1),
  e: lips(0.46, 0.6),
  o: lips(0.62, -0.7),
  mbp: lips(0, 0, 1),
  fv: lips(0.16, 0.15, 0, 1),
  tongue: lips(0.36, 0.2, 0, 0, 1),
  back: lips(0.42, 0.05),
  sh: lips(0.18, -0.55),
  narrow: lips(0.2, 0.7),
  r: lips(0.3, -0.25, 0, 0, 0.7),
}

export interface SoundAt {
  viseme: Viseme
  /** Length, where a short vowel is 1. */
  units: number
  /** How far the mouth opens for it, 1 if not set. Later syllables are said more softly. */
  force?: number
}

export interface Plan {
  sounds: SoundAt[]
  total: number
  /** Where each written word begins, in units. */
  starts: number[]
}

const SHORT = 1
const LONG = 1.75
const CONSONANT = 0.6

const at = (viseme: Viseme, units: number): SoundAt => ({ viseme, units })
const vowelOf = (long: boolean, viseme: Viseme) => [at(viseme, long ? LONG : SHORT)]

/** Vowel letters and vowel signs, by their place inside a script's Unicode block. */
const INDIC_VOWELS: Record<number, () => SoundAt[]> = (() => {
  const table: Record<number, () => SoundAt[]> = {}
  const set = (codes: number[], sounds: () => SoundAt[]) => codes.forEach((c) => (table[c] = sounds))
  set([0x05], () => vowelOf(false, 'a'))
  set([0x06, 0x3e], () => vowelOf(true, 'aa'))
  set([0x07, 0x3f], () => vowelOf(false, 'i'))
  set([0x08, 0x40], () => vowelOf(true, 'i'))
  set([0x09, 0x41], () => vowelOf(false, 'u'))
  set([0x0a, 0x42], () => vowelOf(true, 'u'))
  set([0x0b, 0x43], () => [at('r', CONSONANT), at('i', SHORT)])
  set([0x0e, 0x46], () => vowelOf(false, 'e'))
  set([0x0d, 0x0f, 0x45, 0x47], () => vowelOf(true, 'e'))
  set([0x10, 0x48], () => [at('a', SHORT), at('i', 0.8)])
  set([0x12, 0x4a], () => vowelOf(false, 'o'))
  set([0x11, 0x13, 0x49, 0x4b], () => vowelOf(true, 'o'))
  set([0x14, 0x4c, 0x57], () => [at('a', SHORT), at('u', 0.8)])
  return table
})()

function indicConsonant(offset: number): Viseme {
  if (offset <= 0x19) return 'back'
  if (offset <= 0x1e) return 'sh'
  if (offset <= 0x29) return 'tongue'
  if (offset <= 0x2e) return 'mbp'
  if (offset === 0x2f) return 'narrow'
  if (offset === 0x30 || offset === 0x31) return 'r'
  if (offset <= 0x34) return 'tongue'
  if (offset === 0x35) return 'fv'
  if (offset <= 0x37) return 'sh'
  if (offset === 0x38) return 'narrow'
  return 'back'
}

const VOWELS = new Set<Viseme>(['a', 'aa', 'i', 'u', 'e', 'o'])
const isVowel = (sound?: SoundAt) => sound !== undefined && VOWELS.has(sound.viseme)

/**
 * Hindi drops many of the short "a" sounds its letters carry: the last one in a word, and one
 * between two syllables, so सकता is said "sak-taa" and not "sa-ka-taa".
 */
function dropSilent(sounds: (SoundAt & { inherent?: boolean })[]): SoundAt[] {
  const out = [...sounds]
  if (out.length > 2 && out.at(-1)!.inherent) out.pop()
  for (let i = out.length - 3; i >= 2; i--) {
    const between = !isVowel(out[i - 1]) && isVowel(out[i - 2]) && !isVowel(out[i + 1]) && isVowel(out[i + 2])
    if (out[i].inherent && between) out.splice(i, 1)
  }
  return out
}

/** Tamil's stop consonants: after one of these, a last "u" is only half said. */
const HARD = new Set([0x0b95, 0x0b9a, 0x0b9f, 0x0ba4, 0x0baa, 0x0bb1])

/** One word written in an Indic script. */
function indicWord(word: string): SoundAt[] {
  const out: (SoundAt & { inherent?: boolean })[] = []
  const codes = [...word].map((c) => c.codePointAt(0)!)
  const devanagari = codes.some((c) => c >= 0x900 && c < 0x980)
  codes.forEach((code, i) => {
    if (code >= 0x0d7a && code <= 0x0d7f) return void out.push(at('tongue', CONSONANT))
    if (code < 0x900 || code >= 0x0d80) return
    const offset = code & 0x7f
    if (offset >= 0x15 && offset <= 0x39) {
      // फ़ and ज़ carry a dot below that changes the sound.
      const dotted = codes[i + 1] === 0x93c
      const viseme = dotted && offset === 0x2b ? 'fv' : indicConsonant(offset)
      out.push(at(viseme, viseme === 'mbp' ? 0.8 : CONSONANT))
      const next = codes[i + (dotted ? 2 : 1)]
      const nextOffset = next === undefined ? -1 : next & 0x7f
      // A consonant carries its own short "a" unless a vowel sign or a killer mark follows.
      if (!(nextOffset >= 0x3e && nextOffset <= 0x4d) && nextOffset !== 0x57) out.push({ ...at('a', SHORT), inherent: true })
    } else if (code === 0x0bc1 && i === codes.length - 1 && HARD.has(codes[i - 1])) {
      out.push(at('narrow', 0.7))
    } else if (INDIC_VOWELS[offset]) {
      out.push(...INDIC_VOWELS[offset]())
    } else if (offset === 0x01 || offset === 0x02) {
      const next = codes[i + 1]
      const labial = next !== undefined && (next & 0x7f) >= 0x2a && (next & 0x7f) <= 0x2e
      out.push(at(labial ? 'mbp' : 'back', CONSONANT))
    }
  })
  return (devanagari ? dropSilent(out) : out).map(({ viseme, units }) => at(viseme, units))
}

/** What each letter of a respelled word looks like on the lips. */
const LETTERS: Record<string, Viseme> = {
  a: 'a', A: 'aa', e: 'e', E: 'e', i: 'i', I: 'i', o: 'o', O: 'o', u: 'u', U: 'u', y: 'narrow', w: 'u', m: 'mbp',
  b: 'mbp', p: 'mbp', f: 'fv', v: 'fv', t: 'tongue', T: 'tongue', d: 'tongue', n: 'tongue', l: 'tongue', r: 'r',
  s: 'narrow', z: 'narrow', S: 'sh', x: 'back', c: 'back', k: 'back', g: 'back', q: 'back', h: 'back', j: 'sh',
}

/** One word in English letters (also German and French). */
function latinWord(word: string, lang: Spelled): SoundAt[] {
  const said = respell(word, lang).normalize('NFD').replace(/\p{M}/gu, '')
  const out: SoundAt[] = []
  for (let i = 0; i < said.length; i++) {
    const viseme = LETTERS[said[i]]
    // A second copy of the same letter only holds the sound longer.
    if (!viseme || said[i] === said[i - 1]) continue
    const glide = (said[i] === 'i' || said[i] === 'u') && /[aeo]/.test(said[i - 1] ?? '')
    const units = VOWELS.has(viseme) && said[i] !== 'w'
      ? glide ? 0.8 : said[i] === said[i].toUpperCase() ? LONG : SHORT
      : viseme === 'mbp' ? 0.8 : CONSONANT
    out.push(at(viseme, units))
  }
  return out
}

/** The first vowel of a word is said with more force than the rest. */
function stress(sounds: SoundAt[]): SoundAt[] {
  const first = sounds.findIndex(isVowel)
  return sounds.map((sound, i) => (i > first && isVowel(sound) ? { ...sound, force: 0.82 } : sound))
}

const PUNCTUATION = /([.,!?;:।॥…-]+)/
/** The last vowel before a pause is drawn out. */
const HELD = 1.35

/**
 * The mouth shapes of a whole line, in order. People do not shut their mouths between words,
 * so there is a rest only where the line has a pause. `tag` is the language, like "de-DE".
 */
export function speechPlan(text: string, tag = 'en'): Plan {
  const lang: Spelled = tag.startsWith('de') ? 'de' : tag.startsWith('fr') ? 'fr' : 'en'
  const sounds: SoundAt[] = []
  const starts: number[] = []
  const sum = () => sounds.reduce((total, s) => total + s.units, 0)
  /** Draws out the last vowel before a pause or the end. */
  const hold = () => {
    for (let i = sounds.length - 1; i >= 0 && sounds[i].viseme !== 'rest'; i--) {
      if (isVowel(sounds[i])) return void (sounds[i] = { ...sounds[i], units: sounds[i].units * HELD })
    }
  }
  for (const word of text.split(/\s+/)) {
    if (!word) continue
    starts.push(sum())
    for (const piece of word.split(PUNCTUATION)) {
      if (!piece) continue
      if (/^[.,!?;:।॥…-]+$/.test(piece)) {
        const units = /[.,!?;:।॥…]/.test(piece) ? 1.6 : 0
        const last = sounds.at(-1)
        if (units && last && last.viseme !== 'rest') {
          hold()
          sounds.push(at('rest', units))
        }
        continue
      }
      sounds.push(...stress(/[\u0900-\u0d7f]/.test(piece) ? indicWord(piece) : latinWord(piece, lang)))
    }
  }
  while (sounds.at(-1)?.viseme === 'rest') sounds.pop()
  hold()
  return { sounds, total: sum(), starts }
}

/** The sound being made `units` after the start; rest before the start and after the end. */
export function soundAt(plan: Plan, units: number): Viseme {
  let end = 0
  if (units >= 0) {
    for (const sound of plan.sounds) {
      end += sound.units
      if (units < end) return sound.viseme
    }
  }
  return 'rest'
}

/** How long the mouth takes to travel from one shape to the next. */
const GLIDE_MS = 70
/** How early the lips start pushing forward for a rounded sound. */
const ROUND_MS = 140

/** Lips together (m, b, p) or teeth on the lip (f, v) must be fully there for the whole sound. */
const firm = (viseme: Viseme) => viseme === 'mbp' || viseme === 'fv'
const ease = (k: number) => k * k * (3 - 2 * k)

function mix(from: Lips, to: Lips, k: number): Lips {
  if (k <= 0) return from
  const t = ease(Math.min(1, k))
  const part = (name: keyof Lips) => from[name] + (to[name] - from[name]) * t
  return { open: part('open'), wide: part('wide'), press: part('press'), bite: part('bite'), tongue: part('tongue') }
}

/**
 * How the mouth is held `units` after the start, when one unit lasts `unitMs`.
 * Real mouths never jump: each shape runs into the next, and gets ready for what is coming.
 */
export function lipsOn(plan: Plan, units: number, unitMs: number): Lips {
  if (units < 0 || units >= plan.total) return LIPS.rest
  let index = 0
  let start = 0
  while (units >= start + plan.sounds[index].units) start += plan.sounds[index++].units
  const sound = plan.sounds[index]
  const before = plan.sounds[index - 1]
  const after = plan.sounds[index + 1]
  const open = (s: SoundAt): Lips => (s.force ? { ...LIPS[s.viseme], open: LIPS[s.viseme].open * s.force } : LIPS[s.viseme])
  let shape = open(sound)

  /** Where the change from one sound to the next happens: around the join, or all on one side. */
  const share = (a: SoundAt, b: SoundAt) => {
    const glide = Math.min(GLIDE_MS, a.units * unitMs * 0.6, b.units * unitMs * 0.8)
    // The mouth gets ready during a silence, and before the lips must close.
    if (firm(b.viseme) || a.viseme === 'rest') return { glide, early: glide }
    if (firm(a.viseme) || b.viseme === 'rest') return { glide, early: 0 }
    return { glide, early: glide / 2 }
  }
  if (after) {
    const { glide, early } = share(sound, after)
    const left = (start + sound.units - units) * unitMs
    if (left < early) shape = mix(shape, open(after), (early - left) / glide)
  }
  if (before) {
    const { glide, early } = share(before, sound)
    const since = (units - start) * unitMs
    const late = glide - early
    if (since < late) shape = mix(open(before), shape, (early + since) / glide)
  }

  // Rounded lips start forming well before the sound arrives.
  let ahead = start + sound.units
  for (const next of plan.sounds.slice(index + 1, index + 3)) {
    const wide = LIPS[next.viseme].wide
    const away = (ahead - units) * unitMs
    if (wide < 0 && away < ROUND_MS && !firm(sound.viseme) && shape.wide > wide) {
      return { ...shape, wide: shape.wide + (wide - shape.wide) * (1 - away / ROUND_MS) }
    }
    ahead += next.units
  }
  return shape
}
