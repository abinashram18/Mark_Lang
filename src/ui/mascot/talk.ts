import { useEffect, useState } from 'preact/hooks'
import type { Speaker, Watcher } from '../../audio/speaker.ts'
import type { Line } from '../../content/types.ts'
import type { Sound as Samples } from '../../core/rhythm.ts'
import { LIPS, lipsOn, speechPlan, type Lips, type Plan } from './visemes.ts'

/** How open the mouth of a drawn (2D) buddy is. */
export type Shape = 'closed' | 'half' | 'wide' | 'round'

/** The line being spoken right now. `turn` tells one line from the next. */
export interface Saying {
  text: string
  /** What it means, for the caption; empty for the learner's own words. */
  meaning: string
  turn: number
  plan: Plan
  /** When the sound began; null while the phone is still getting ready. */
  from: number | null
  /** Milliseconds for one unit of the plan. */
  unit: number
}

/** The phone's usual speed at rate 1, until we have heard it. */
const USUAL_UNIT = 95
/** If a phone never says that it started, begin anyway after this long. */
const START_WAIT = 900

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))

/** How loud a recording is, moment by moment, from 0 to 1. */
function loudness({ samples, rate }: Samples): (seconds: number) => number {
  const step = Math.max(1, Math.round(rate / 50))
  const levels: number[] = []
  for (let i = 0; i < samples.length; i += step) {
    let peak = 0
    for (let j = i; j < Math.min(samples.length, i + step); j++) peak = Math.max(peak, Math.abs(samples[j]))
    levels.push(peak)
  }
  const top = Math.max(...levels, 0.01)
  return (seconds) => (levels[Math.floor(seconds * 50)] ?? 0) / top
}

/** Keeps each voice's speed between visits. */
export interface SpeedMemory {
  get(tag: string): number | undefined
  set(tag: string, unit: number): void
}

/**
 * Remembers what is being said and when the sound began, so the buddy can move its lips with it.
 * Only the buddy redraws when this changes.
 */
export function createTalk(clock: () => number = () => performance.now(), decode?: (url: string) => Promise<Samples>, memory?: SpeedMemory) {
  let now: Saying | null = null
  let turn = 0
  /** Milliseconds for one unit at rate 1, for each voice heard so far. */
  const speeds = new Map<string, number>()
  let lastTag = ''
  const usualFor = (tag: string) => speeds.get(tag) ?? memory?.get(tag) ?? USUAL_UNIT
  /** The learner's own correction: a positive number moves the lips later. */
  let shift = 0
  let level: ((seconds: number) => number) | null = null
  let heard = false
  let measured = true
  const listeners = new Set<() => void>()

  function set(next: Saying | null) {
    now = next
    listeners.forEach((tell) => tell())
  }

  const watcher: Watcher = {
    start(line, sound) {
      if (!now || line.native !== now.text) return
      heard = true
      // A file that comes with the app is only known now, so its loudness is read now.
      if (sound?.file && decode) {
        const mine = turn
        void decode(sound.file).then(
          (samples) => {
            if (mine === turn) level = loudness(samples)
          },
          () => {},
        )
      }
      const seconds = sound?.seconds
      if (seconds && Number.isFinite(seconds) && now.plan.total > 0) {
        // A recording has a known length, so the line is spread over exactly that.
        measured = false
        set({ ...now, from: clock(), unit: (seconds * 1000) / now.plan.total })
      } else set({ ...now, from: clock() })
    },
    word(line, charIndex) {
      if (!now || line.native !== now.text || charIndex <= 0) return
      const index = now.text.slice(0, charIndex).split(/\s+/).filter(Boolean).length
      const start = now.plan.starts[index]
      if (start !== undefined) set({ ...now, from: clock() - start * now.unit })
    },
  }
  const watching = new WeakSet<Speaker>()

  const passed = () => clock() - now!.from! - shift

  return {
    get: () => now,
    msPerUnit: (tag = lastTag) => usualFor(tag),
    setShift(ms: number) {
      shift = ms
    },
    /** Which written word is being said, counting from 0, or -1. */
    wordAt(): number {
      if (!now || now.from === null) return -1
      const units = passed() / now.unit
      return now.plan.starts.findLastIndex((start) => units >= start)
    },
    /** The mouth at this very moment. */
    lipsAt(): Lips {
      if (!now || now.from === null) return LIPS.rest
      const time = passed()
      const shape = lipsOn(now.plan, time / now.unit, now.unit)
      if (!level || time < 0) return shape
      // With a recording we can also hear how loud it is, and go quiet when it does.
      const loud = level(time / 1000)
      if (loud < 0.06) return LIPS.rest
      return { ...shape, open: clamp(shape.open * (0.5 + loud * 0.8), 0, 1) }
    },
    subscribe(tell: () => void) {
      listeners.add(tell)
      return () => void listeners.delete(tell)
    },
    /** The same voice, telling the buddy what it says and when. */
    wrap(speaker: Speaker): Speaker {
      if (speaker.watch && !watching.has(speaker)) {
        watching.add(speaker)
        speaker.watch(watcher)
      }
      return {
        available: (tag) => speaker.available(tag),
        async say(line: Line, tag, rate) {
          const mine = ++turn
          heard = false
          measured = true
          level = null
          const plan = speechPlan(line.native, tag)
          lastTag = tag
          set({ text: line.native, meaning: line.meaning, turn: mine, plan, unit: usualFor(tag) / rate, from: speaker.watch ? null : clock() })
          const late = speaker.watch
            ? setTimeout(() => mine === turn && now && now.from === null && set({ ...now, from: clock() }), START_WAIT)
            : undefined
          if (line.audio && decode) {
            void decode(line.audio).then(
              (samples) => {
                if (mine === turn) level = loudness(samples)
              },
              () => {},
            )
          }
          try {
            await speaker.say(line, tag, rate)
          } finally {
            clearTimeout(late)
            // A newer line may have taken over while this one was ending.
            if (mine === turn) {
              if (heard && measured && now?.from != null && plan.total >= 4) {
                const unit = ((clock() - now.from) * rate) / plan.total
                if (unit >= 40) {
                  // The first line heard from a voice teaches the most.
                  const trust = speeds.has(tag) || memory?.get(tag) ? 0.4 : 0.8
                  const next = usualFor(tag) * (1 - trust) + clamp(unit, 55, 220) * trust
                  speeds.set(tag, next)
                  memory?.set(tag, next)
                }
              }
              level = null
              set(null)
            }
          }
        },
      }
    },
  }
}

export type Talk = ReturnType<typeof createTalk>

export function useSaying(talk: Talk): Saying | null {
  const [saying, setSaying] = useState(talk.get)
  useEffect(() => {
    setSaying(talk.get())
    return talk.subscribe(() => setSaying(talk.get()))
  }, [talk])
  return saying
}

/** The nearest of the drawn buddy's four mouths. */
export function shapeOf(lips: Lips): Shape {
  if (lips.press > 0.5 || lips.open < 0.1) return 'closed'
  if (lips.wide < -0.4) return 'round'
  return lips.open > 0.6 ? 'wide' : 'half'
}

/** The phone asks apps to keep still. */
export const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** The mouth shape to draw now, or null while nothing is being said. */
export function useMouth(talk: Talk, motion: boolean): { saying: Saying | null; shape: Shape | null } {
  const saying = useSaying(talk)
  const moving = motion && !reducedMotion()
  const [shape, setShape] = useState<Shape>('closed')
  useEffect(() => {
    if (!saying || !moving) return
    const draw = () => setShape(shapeOf(talk.lipsAt()))
    draw()
    const timer = setInterval(draw, 40)
    return () => clearInterval(timer)
  }, [saying?.turn, saying?.from, moving])
  return { saying, shape: !saying ? null : moving ? shape : 'half' }
}
