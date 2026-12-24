import { describe, expect, it } from 'vitest'
import { compareRhythm, type Sound } from '../src/core/rhythm.ts'

const RATE = 48000

/** A made-up voice: each part is [seconds, pitch at the start, pitch at the end, loudness]. Pitch 0 is a pause. */
function voice(parts: [number, number, number, number?][], rate = RATE): Sound {
  const samples: number[] = []
  let phase = 0
  for (const [seconds, from, to, loud = 0.5] of parts) {
    const n = Math.round(seconds * rate)
    for (let i = 0; i < n; i++) {
      phase += (2 * Math.PI * (from + ((to - from) * i) / n)) / rate
      // A short fade at both ends, like a syllable.
      const fade = Math.min(1, i / (rate * 0.02), (n - i) / (rate * 0.02))
      samples.push(from === 0 ? 0 : loud * fade * (Math.sin(phase) + 0.4 * Math.sin(2 * phase)))
    }
  }
  return { samples: Float32Array.from(samples), rate }
}

const PAUSE: [number, number, number] = [0.12, 0, 0]
const friend = voice([[0.25, 200, 210], PAUSE, [0.2, 220, 220], PAUSE, [0.4, 230, 170]])
const result = (mine: Sound) => compareRhythm(friend, mine).result

describe('comparing rhythm and tune', () => {
  it('calls the same saying close', () => {
    expect(result(friend)).toBe('close')
  })

  it('does not mind how loud it is, or silence before and after', () => {
    expect(result(voice([[1, 0, 0], [0.25, 200, 210, 0.1], PAUSE, [0.2, 220, 220, 0.1], PAUSE, [0.4, 230, 170, 0.1], [0.8, 0, 0]]))).toBe('close')
  })

  it('does not mind a deeper voice, or a different kind of microphone', () => {
    expect(result(voice([[0.25, 100, 105], PAUSE, [0.2, 110, 110], PAUSE, [0.4, 115, 85]], 16000))).toBe('close')
  })

  it('notices saying it much more slowly', () => {
    expect(result(voice([[0.4, 200, 210], [0.19, 0, 0], [0.32, 220, 220], [0.19, 0, 0], [0.64, 230, 170]]))).toBe('bit')
  })

  it('notices a tune that goes up where the friend goes down', () => {
    expect(result(voice([[0.25, 210, 200], PAUSE, [0.2, 180, 180], PAUSE, [0.4, 170, 260]]))).not.toBe('close')
  })

  it('calls a completely different rhythm very different', () => {
    expect(result(voice([[1.4, 150, 150]]))).toBe('very')
    expect(result(voice([[0.3, 200, 200]]))).toBe('very')
  })

  it.each([
    ['nothing at all', voice([[1, 0, 0]])],
    ['only a faint hiss', { samples: Float32Array.from({ length: RATE }, (_, i) => 0.003 * Math.sin(i * 12.9898)), rate: RATE }],
    ['a single click', voice([[0.5, 0, 0], [0.03, 200, 200], [0.5, 0, 0]])],
  ])('says it could not hear: %s', (_name, mine) => {
    expect(compareRhythm(friend, mine).result).toBe('silent')
  })

  it('does not blame the learner when the friend’s recording is empty', () => {
    expect(compareRhythm(voice([[1, 0, 0]]), friend).result).toBe('no_reference')
  })

  it('only looks at the first half minute of a recording left running', () => {
    const found = compareRhythm(friend, voice([[60, 200, 200]], 8000))
    expect(found.mine.seconds).toBeLessThanOrEqual(30)
    expect(found.result).toBe('very')
  })

  it('gives back both loudness curves and how long each took, without the silence', () => {
    const { friend: a, mine: b } = compareRhythm(friend, voice([[0.5, 0, 0], [0.5, 200, 200], [0.5, 0, 0]]))
    expect(a.seconds).toBeCloseTo(1.09, 1)
    expect(b.seconds).toBeCloseTo(0.5, 1)
    expect(Math.max(...a.loudness)).toBeCloseTo(1, 5)
    expect(b.loudness.length).toBeLessThan(a.loudness.length)
  })
})
