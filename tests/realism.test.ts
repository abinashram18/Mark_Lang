import { describe, expect, it } from 'vitest'
import type { Speaker, Watcher } from '../src/audio/speaker.ts'
import type { Line } from '../src/content/types.ts'
import { createTalk, type SpeedMemory } from '../src/ui/mascot/talk.ts'
import { LIPS, lipsOn, speechPlan } from '../src/ui/mascot/visemes.ts'

const line = (native: string, audio?: string): Line => ({ id: 'x', native, roman: '', register: 'neutral', pron: '', meaning: '', verified: false, accept: [], ...(audio ? { audio } : {}) })

/** A voice that starts and ends when the test says so. */
function voice(seconds?: number) {
  let watcher: Watcher
  let done = () => {}
  let spoken: Line
  const speaker: Speaker = {
    available: async () => true,
    watch: (w) => ((watcher = w), () => {}),
    say: (l) => ((spoken = l), new Promise<void>((resolve) => (done = resolve))),
  }
  return { speaker, start: () => watcher.start(spoken, seconds ? { seconds } : undefined), end: () => done() }
}

describe('lips that move like real ones', () => {
  const unit = 100
  const at = (text: string, ms: number) => lipsOn(speechPlan(text), ms / unit, unit)

  it('glides from one shape to the next instead of jumping', () => {
    // "आ ई": open wide, a short gap, then spread.
    const plan = speechPlan('आई')
    let last = lipsOn(plan, 0, unit)
    for (let ms = 10; ms < plan.total * unit; ms += 10) {
      const next = lipsOn(plan, ms / unit, unit)
      expect(Math.abs(next.open - last.open)).toBeLessThan(0.3)
      last = next
    }
  })

  it('closes the lips fully for m, b and p, even in the middle of a word', () => {
    // आमा: the m runs from 175 to 255 milliseconds.
    for (const ms of [180, 215, 250]) expect(at('आमा', ms).press).toBe(1)
    expect(at('आमा', 90).press).toBe(0)
  })

  it('starts rounding before the u is reached', () => {
    // "तू": the t comes first, and the lips are already pushing forward.
    expect(at('तू', 20).wide).toBeLessThan(0)
    expect(at('ता', 20).wide).toBeGreaterThanOrEqual(0)
  })
})

describe('timing that fits the phone', () => {
  it('remembers how fast each voice speaks, even after the app is closed', async () => {
    const saved = new Map<string, number>()
    const memory: SpeedMemory = { get: (tag) => saved.get(tag), set: (tag, ms) => void saved.set(tag, ms) }
    let now = 0
    const first = createTalk(() => now, undefined, memory)
    const one = voice()
    const said = first.wrap(one.speaker).say(line('धन्यवाद'), 'hi-IN', 1)
    one.start()
    now = 2000
    one.end()
    await said
    expect(saved.get('hi-IN')).toBeGreaterThan(95)

    const again = createTalk(() => now, undefined, memory)
    const two = voice()
    void again.wrap(two.speaker).say(line('धन्यवाद'), 'hi-IN', 1)
    expect(again.get()!.unit).toBeCloseTo(saved.get('hi-IN')!)
  })

  it('lets the learner move the lips earlier or later', () => {
    let now = 0
    const talk = createTalk(() => now)
    const one = voice()
    void talk.wrap(one.speaker).say(line('आ'), 'hi-IN', 1)
    one.start()
    talk.setShift(200)
    now = 100
    expect(talk.lipsAt()).toEqual(LIPS.rest)
    now = 260
    expect(talk.lipsAt().open).toBeGreaterThan(0.8)
  })

  it('follows a recording: still in its silences, moving with its sound', async () => {
    // Half a second of quiet, sound, quiet, sound.
    const rate = 1000
    const samples = new Float32Array(2000)
    for (let i = 0; i < 2000; i++) if (Math.floor(i / 500) % 2 === 1) samples[i] = Math.sin(i) * 0.8
    let now = 0
    const talk = createTalk(() => now, async () => ({ samples, rate }))
    const one = voice(2)
    void talk.wrap(one.speaker).say(line('आ ऊ', 'data:clip'), 'hi-IN', 1)
    await Promise.resolve()
    await Promise.resolve()
    one.start()
    now = 250
    expect(talk.lipsAt()).toEqual(LIPS.rest)
    now = 700
    expect(talk.lipsAt().open).toBeGreaterThan(0.6)
    now = 1250
    expect(talk.lipsAt()).toEqual(LIPS.rest)
    now = 1800
    expect(talk.lipsAt().wide).toBeLessThan(-0.5)
  })

  it('knows which word is being said', () => {
    let now = 0
    const talk = createTalk(() => now)
    const one = voice()
    void talk.wrap(one.speaker).say(line('नमस्ते दोस्त'), 'hi-IN', 1)
    expect(talk.wordAt()).toBe(-1)
    one.start()
    now = 100
    expect(talk.wordAt()).toBe(0)
    now = speechPlan('नमस्ते दोस्त').total * 95 - 60
    expect(talk.wordAt()).toBe(1)
  })
})
