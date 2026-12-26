import { useEffect, useMemo, useState } from 'preact/hooks'
import type { Speaker } from '../../audio/speaker.ts'

/** How open the mouth is at one moment. */
export type Shape = 'closed' | 'half' | 'wide' | 'round'

/** The line being spoken right now. `turn` tells one line from the next. */
export interface Saying {
  text: string
  roman: string
  rate: number
  turn: number
}

const SOUNDS: Record<string, Shape> = {
  a: 'wide', e: 'half', i: 'half', o: 'round', u: 'round', m: 'closed', b: 'closed', p: 'closed',
}

/** Mouth shapes in the order the sounds come, read from the English-letter spelling. */
export function mouthShapes(text: string): Shape[] {
  const plain = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  if (!/[a-z]/.test(plain)) {
    const cycle: Shape[] = ['half', 'wide', 'closed', 'round']
    return Array.from({ length: Math.max(4, [...plain].length) }, (_, i) => cycle[i % cycle.length])
  }
  const shapes = [...plain].flatMap((c): Shape[] => (SOUNDS[c] ? [SOUNDS[c]] : /[\s.,!?]/.test(c) ? ['closed'] : []))
  return shapes.length > 1 ? shapes : ['half', 'closed']
}

/** Remembers what is being said, so only the buddy has to redraw when it changes. */
export function createTalk() {
  let now: Saying | null = null
  let turn = 0
  const listeners = new Set<() => void>()
  function set(next: Saying | null) {
    now = next
    listeners.forEach((tell) => tell())
  }
  return {
    get: () => now,
    subscribe(tell: () => void) {
      listeners.add(tell)
      return () => void listeners.delete(tell)
    },
    /** The same voice, telling the buddy when it starts and stops. */
    wrap(speaker: Speaker): Speaker {
      return {
        available: (tag) => speaker.available(tag),
        async say(line, tag, rate) {
          const mine = ++turn
          set({ text: line.native, roman: line.roman, rate, turn: mine })
          try {
            await speaker.say(line, tag, rate)
          } finally {
            // A newer line may have taken over while this one was ending.
            if (mine === turn) set(null)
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

const BEAT_MS = 130

/** The phone asks apps to keep still. */
export const reducedMotion = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false

/** The mouth shape to draw now, or null while nothing is being said. */
export function useMouth(talk: Talk, motion: boolean): { saying: Saying | null; shape: Shape | null } {
  const saying = useSaying(talk)
  const moving = motion && !reducedMotion()
  const shapes = useMemo(() => (saying ? mouthShapes(saying.roman || saying.text) : []), [saying?.turn])
  const [beat, setBeat] = useState(0)
  useEffect(() => {
    setBeat(0)
    if (!saying || !moving) return
    const timer = setInterval(() => setBeat((n) => n + 1), BEAT_MS / saying.rate)
    return () => clearInterval(timer)
  }, [saying?.turn, moving])
  const shape = !saying ? null : !moving ? 'half' : shapes[beat % shapes.length]
  return { saying, shape }
}
