/**
 * Compares the rhythm and tune of two recordings: when the voice is loud or soft, when the pitch goes
 * up or down, and how long it takes. It knows nothing about words.
 */

/** Samples of one recording. */
export interface Sound {
  samples: Float32Array
  rate: number
}

/** One recording as the learner sees it: its loudness from 0 to 1, without the silence around it. */
export interface Shape {
  loudness: number[]
  seconds: number
}

export interface Rhythm {
  /** 'silent': we did not hear the learner. 'no_reference': the recording to copy has no sound. */
  result: 'close' | 'bit' | 'very' | 'silent' | 'no_reference'
  friend: Shape
  mine: Shape
}

/** Samples per second after shrinking: enough for the pitch of any voice, and quick on a cheap phone. */
const SMALL = 8000
const WINDOW = 256
const HOP = 128
const LOWEST = 75
const HIGHEST = 400
/** Quieter than this is a silent room. */
const QUIET = 0.012
/** A line takes a few seconds; more than this is a recording left running. */
const MOST_SECONDS = 30
/** Less sound than this (about a quarter of a second) cannot be judged. */
const SHORTEST = 14

interface Frame {
  loud: number
  /** Semitones above or below this speaker's usual pitch; null where there is no tune. */
  tune: number | null
}

function shrink({ samples, rate }: Sound): Float32Array {
  const step = rate / SMALL
  const small = new Float32Array(Math.min(MOST_SECONDS * SMALL, Math.floor(samples.length / step)))
  for (let i = 0; i < small.length; i++) {
    const from = Math.floor(i * step)
    const to = Math.max(from + 1, Math.floor((i + 1) * step))
    let sum = 0
    for (let j = from; j < to; j++) sum += samples[j]
    small[i] = sum / (to - from)
  }
  return small
}

/** The pitch in Hz, found where the sound best repeats itself; null for hiss and silence. */
function pitch(s: Float32Array, at: number): number | null {
  const scores: number[] = []
  let best = 0
  const shortest = Math.floor(SMALL / HIGHEST)
  const longest = Math.ceil(SMALL / LOWEST)
  for (let lag = shortest; lag <= longest; lag++) {
    let same = 0
    let a = 0
    let b = 0
    for (let i = at; i < at + WINDOW && i + lag < s.length; i++) {
      same += s[i] * s[i + lag]
      a += s[i] * s[i]
      b += s[i + lag] * s[i + lag]
    }
    const score = a && b ? same / Math.sqrt(a * b) : 0
    scores[lag] = score
    best = Math.max(best, score)
  }
  if (best < 0.55) return null
  // The first strong peak, so that two periods are not mistaken for one.
  let lag = shortest
  while (scores[lag] < best * 0.9) lag++
  while (lag < longest && scores[lag + 1] > scores[lag]) lag++
  return SMALL / lag
}

function frames(sound: Sound): { frames: Frame[]; heard: boolean } {
  const s = shrink(sound)
  const loud: number[] = []
  for (let at = 0; at + WINDOW <= s.length; at += HOP) {
    let sum = 0
    for (let i = at; i < at + WINDOW; i++) sum += s[i] * s[i]
    loud.push(Math.sqrt(sum / WINDOW))
  }
  const peak = loud.reduce((a, b) => Math.max(a, b), 0)
  const floor = Math.max(QUIET, peak * 0.1)
  const first = loud.findIndex((v) => v >= floor)
  if (first < 0) return { frames: [], heard: false }
  let last = loud.length - 1
  while (loud[last] < floor) last--

  const hz = loud.slice(first, last + 1).map((v, i) => (v >= floor ? pitch(s, (first + i) * HOP) : null))
  const sorted = hz.filter((v): v is number => v !== null).sort((a, b) => a - b)
  const usual = sorted[Math.floor(sorted.length / 2)]
  return {
    frames: hz.map((v, i) => ({ loud: loud[first + i] / peak, tune: v === null ? null : 12 * Math.log2(v / usual) })),
    heard: loud.filter((v) => v >= floor).length >= SHORTEST,
  }
}

/** How unlike two moments are, from 0 (the same) to about 2. */
function unlike(a: Frame, b: Frame): number {
  const loud = Math.abs(a.loud - b.loud)
  if (a.tune !== null && b.tune !== null) return loud + Math.min(Math.abs(a.tune - b.tune), 8) / 8
  return loud + (a.tune === b.tune ? 0 : 0.3)
}

/**
 * Lines the two up, letting one stretch against the other, and gives the average difference.
 * ("Dynamic time warping".)
 */
function distance(a: Frame[], b: Frame[]): number {
  let cost = new Array<number>(b.length + 1).fill(Infinity)
  let steps = new Array<number>(b.length + 1).fill(0)
  cost[0] = 0
  for (let i = 1; i <= a.length; i++) {
    const nextCost = new Array<number>(b.length + 1).fill(Infinity)
    const nextSteps = new Array<number>(b.length + 1).fill(0)
    // Only moments at about the same point of the sentence may be matched.
    const middle = (i * b.length) / a.length
    const reach = Math.max(8, b.length * 0.2)
    for (let j = Math.max(1, Math.floor(middle - reach)); j <= Math.min(b.length, Math.ceil(middle + reach)); j++) {
      const from = [
        [cost[j - 1], steps[j - 1]],
        [cost[j], steps[j]],
        [nextCost[j - 1], nextSteps[j - 1]],
      ].reduce((x, y) => (y[0] < x[0] ? y : x))
      nextCost[j] = from[0] + unlike(a[i - 1], b[j - 1])
      nextSteps[j] = from[1] + 1
    }
    cost = nextCost
    steps = nextSteps
  }
  return cost[b.length] / steps[b.length]
}

const shape = (f: Frame[]): Shape => ({ loudness: f.map((x) => x.loud), seconds: (f.length * HOP) / SMALL })

export function compareRhythm(friend: Sound, mine: Sound): Rhythm {
  const a = frames(friend)
  const b = frames(mine)
  const shapes = { friend: shape(a.frames), mine: shape(b.frames) }
  if (!a.heard) return { result: 'no_reference', ...shapes }
  if (!b.heard) return { result: 'silent', ...shapes }

  // 0 at the same speed, 1 at twice or half the speed.
  const speed = Math.abs(Math.log2(b.frames.length / a.frames.length))
  // Twice as long or half as long: no need to line them up.
  if (speed > 0.9) return { result: 'very', ...shapes }
  const difference = distance(a.frames, b.frames)
  // Limits measured on computer speech: the same sentence in other voices stayed under 0.12,
  // other sentences came out above 0.23. Real people vary more, so "close" is kept generous.
  const result = difference > 0.28 ? 'very' : difference > 0.16 || speed > 0.5 ? 'bit' : 'close'
  return { result, ...shapes }
}
