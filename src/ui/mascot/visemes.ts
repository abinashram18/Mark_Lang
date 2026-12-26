/**
 * Which mouth shape each sound needs, read straight from the written line.
 * The five Indic scripts share one layout in Unicode, so one table reads them all.
 */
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
}

export interface Plan {
  sounds: SoundAt[]
  total: number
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
  if (offset <= 0x38) return 'sh'
  return 'back'
}

const INHERENT = 0x10000

/** One word written in an Indic script. */
function indicWord(word: string): SoundAt[] {
  const out: (SoundAt & { inherent?: number })[] = []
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
      if (!(nextOffset >= 0x3e && nextOffset <= 0x4d) && nextOffset !== 0x57) out.push({ ...at('a', SHORT), inherent: INHERENT })
    } else if (INDIC_VOWELS[offset]) {
      out.push(...INDIC_VOWELS[offset]())
    } else if (offset === 0x01 || offset === 0x02) {
      const next = codes[i + 1]
      const labial = next !== undefined && (next & 0x7f) >= 0x2a && (next & 0x7f) <= 0x2e
      out.push(at(labial ? 'mbp' : 'back', CONSONANT))
    }
  })
  // Hindi leaves out the "a" after the last consonant.
  if (devanagari && out.length > 2 && out.at(-1)!.inherent) out.pop()
  return out.map(({ viseme, units }) => at(viseme, units))
}

const PAIRS: [string, SoundAt[]][] = [
  ['sch', [at('sh', CONSONANT)]],
  ['th', [at('tongue', CONSONANT)]],
  ['sh', [at('sh', CONSONANT)]],
  ['ch', [at('sh', CONSONANT)]],
  ['ph', [at('fv', CONSONANT)]],
  ['oo', [at('u', LONG)]],
  ['ou', [at('u', LONG)]],
  ['ee', [at('i', LONG)]],
  ['ea', [at('i', LONG)]],
  ['ie', [at('i', LONG)]],
  ['ei', [at('a', SHORT), at('i', 0.8)]],
  ['ai', [at('e', LONG)]],
  ['au', [at('o', LONG)]],
]

const LETTERS: Record<string, Viseme> = {
  a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', y: 'narrow', w: 'u', m: 'mbp', b: 'mbp', p: 'mbp', f: 'fv', v: 'fv',
  t: 'tongue', d: 'tongue', n: 'tongue', l: 'tongue', r: 'r', s: 'narrow', z: 'narrow', x: 'back', c: 'back',
  k: 'back', g: 'back', q: 'back', h: 'back', j: 'sh',
}

/** One word in English letters (also German and French). Spelling is only a guide here. */
function latinWord(word: string): SoundAt[] {
  const plain = word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/ß/g, 's')
  const out: SoundAt[] = []
  for (let i = 0; i < plain.length; ) {
    const pair = PAIRS.find(([text]) => plain.startsWith(text, i))
    if (pair) {
      out.push(...pair[1])
      i += pair[0].length
      continue
    }
    const viseme = LETTERS[plain[i]]
    const vowel = 'aeiou'.includes(plain[i])
    // A second copy of the same letter only holds the sound longer.
    if (viseme && plain[i] !== plain[i - 1]) out.push(at(viseme, vowel ? SHORT : viseme === 'mbp' ? 0.8 : CONSONANT))
    i++
  }
  return out
}

/** The mouth shapes of a whole line, in order, with a short rest between words. */
export function speechPlan(text: string): Plan {
  const sounds: SoundAt[] = []
  for (const piece of text.split(/(\s+|[.,!?;:।॥…-]+)/)) {
    if (!piece) continue
    if (/^[\s.,!?;:।॥…-]+$/.test(piece)) {
      const units = /[.,!?;:।॥…]/.test(piece) ? 1.6 : 0.5
      const last = sounds.at(-1)
      if (last?.viseme === 'rest') last.units = Math.max(last.units, units)
      else if (last) sounds.push(at('rest', units))
      continue
    }
    sounds.push(...(/[\u0900-\u0d7f]/.test(piece) ? indicWord(piece) : latinWord(piece)))
  }
  while (sounds.at(-1)?.viseme === 'rest') sounds.pop()
  return { sounds, total: sounds.reduce((sum, s) => sum + s.units, 0) }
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
  let shape = LIPS[sound.viseme]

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
    if (left < early) shape = mix(shape, LIPS[after.viseme], (early - left) / glide)
  }
  if (before) {
    const { glide, early } = share(before, sound)
    const since = (units - start) * unitMs
    const late = glide - early
    if (since < late) shape = mix(LIPS[before.viseme], shape, (early + since) / glide)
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
