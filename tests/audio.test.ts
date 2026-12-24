import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRecorder } from '../src/audio/recorder.ts'
import { playSfx } from '../src/audio/sfx.ts'
import { createSpeaker, findVoice } from '../src/audio/speaker.ts'
import type { Line } from '../src/content/types.ts'

const line: Line = { id: 'x', native: 'नमस्ते', roman: 'namaste', register: 'neutral', pron: 'p', meaning: 'm', verified: false, accept: [] }

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('findVoice', () => {
  it('matches the tag, treating "_" as "-"', () => {
    expect(findVoice([{ lang: 'en-US' }, { lang: 'hi_IN' }], 'hi-IN')).toEqual({ lang: 'hi_IN' })
  })
  it('falls back to the same language', () => {
    expect(findVoice([{ lang: 'hi' }], 'hi-IN')).toEqual({ lang: 'hi' })
  })
  it('is null without the language', () => {
    expect(findVoice([{ lang: 'en-US' }], 'hi-IN')).toBeNull()
  })
})

function fakeSynth(initial: { lang: string }[] = []) {
  const synth = Object.assign(new EventTarget(), {
    voices: initial,
    spoken: [] as { text: string; rate: number; lang: string }[],
    ends: 'end' as 'end' | 'error' | 'never',
    getVoices: () => synth.voices,
    cancel: vi.fn(),
    speak(u: { text: string; rate: number; lang: string; onend?: () => void; onerror?: () => void }) {
      synth.spoken.push(u)
      if (synth.ends === 'end') queueMicrotask(() => u.onend?.())
      if (synth.ends === 'error') queueMicrotask(() => u.onerror?.())
    },
  })
  return synth
}

describe('speaker', () => {
  beforeEach(() => {
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      text: string
      constructor(text: string) {
        this.text = text
      }
    })
  })
  const speakerOn = (synth: ReturnType<typeof fakeSynth>) => createSpeaker(synth as unknown as SpeechSynthesis)

  it('waits for voices that arrive late', async () => {
    const synth = fakeSynth()
    const answer = speakerOn(synth).available('hi-IN')
    synth.voices = [{ lang: 'hi-IN' }]
    synth.dispatchEvent(new Event('voiceschanged'))
    expect(await answer).toBe(true)
  })

  it('gives up after 2 seconds', async () => {
    vi.useFakeTimers()
    const answer = speakerOn(fakeSynth()).available('hi-IN')
    await vi.advanceTimersByTimeAsync(2000)
    expect(await answer).toBe(false)
  })

  it('speaks the line at the chosen speed', async () => {
    const synth = fakeSynth([{ lang: 'hi-IN' }])
    await speakerOn(synth).say(line, 'hi-IN', 0.7)
    expect(synth.spoken).toMatchObject([{ text: 'नमस्ते', rate: 0.7, lang: 'hi-IN' }])
  })

  it('finishes even when the engine fails or stays silent', async () => {
    const synth = fakeSynth([{ lang: 'hi-IN' }])
    synth.ends = 'error'
    await speakerOn(synth).say(line, 'hi-IN', 1)
    synth.ends = 'never'
    vi.useFakeTimers()
    const said = speakerOn(synth).say(line, 'hi-IN', 1)
    await vi.advanceTimersByTimeAsync(20_000)
    await said
  })

  it.each(['play is refused', 'the file is broken'])('uses the phone voice when a recording cannot be played: %s', async (how) => {
    vi.stubGlobal('Audio', class {
      playbackRate = 1
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      play() {
        if (how === 'play is refused') return Promise.reject(new Error('no'))
        queueMicrotask(() => this.onerror?.())
        return Promise.resolve()
      }
    })
    const synth = fakeSynth([{ lang: 'hi-IN' }])
    await speakerOn(synth).say({ ...line, audio: 'data:audio/webm;base64,AA==' }, 'hi-IN', 1)
    expect(synth.spoken).toMatchObject([{ text: 'नमस्ते' }])
  })

  it('says nothing and finishes without a speech engine', async () => {
    const speaker = createSpeaker(undefined)
    expect(await speaker.available('hi-IN')).toBe(false)
    await speaker.say(line, 'hi-IN', 1)
  })
})

describe('recorder', () => {
  const track = { stop: vi.fn() }
  const stream = { getTracks: () => [track] }

  class FakeRecorder {
    static isTypeSupported = (type: string) => type === 'audio/mp4'
    mimeType: string
    ondataavailable: ((e: { data: Blob }) => void) | null = null
    onstop: (() => void) | null = null
    state = 'inactive'
    static last: FakeRecorder
    constructor(_stream: unknown, options?: { mimeType: string }) {
      this.mimeType = options?.mimeType ?? ''
      FakeRecorder.last = this
    }
    start() {
      this.state = 'recording'
    }
    stop() {
      // Like the real one: once it has stopped, stopping again does nothing at all.
      if (this.state === 'inactive') return
      this.state = 'inactive'
      this.ondataavailable?.({ data: new Blob(['abc']) })
      this.onstop?.()
    }
  }

  const microphone = (getUserMedia: () => Promise<unknown>) => vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })

  it('is unsupported without MediaRecorder', async () => {
    microphone(async () => stream)
    expect(await createRecorder().start()).toBe('unsupported')
  })

  it('reports a refused microphone', async () => {
    vi.stubGlobal('MediaRecorder', FakeRecorder)
    microphone(async () => {
      throw new Error('NotAllowedError')
    })
    expect(await createRecorder().start()).toBe('denied')
  })

  it('records, measures the time and releases the microphone', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('MediaRecorder', FakeRecorder)
    microphone(async () => stream)
    const recorder = createRecorder()
    expect(await recorder.start()).toBe('recording')
    vi.advanceTimersByTime(3000)
    const take = await recorder.stop()
    expect(take.seconds).toBe(3)
    expect(take.blob.size).toBe(3)
    expect(take.blob.type).toBe('audio/mp4')
    expect(track.stop).toHaveBeenCalled()
  })

  it('still gives the take when a phone call ends the recording by itself', { timeout: 1000 }, async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.stubGlobal('MediaRecorder', FakeRecorder)
    microphone(async () => stream)
    const recorder = createRecorder()
    await recorder.start()
    vi.setSystemTime(Date.now() + 3000)
    FakeRecorder.last.stop()
    vi.setSystemTime(Date.now() + 60_000)
    const take = await recorder.stop()
    expect(take.seconds).toBe(3)
    expect(take.blob.size).toBe(3)
  })

  it('gives an empty take when nothing was recorded', async () => {
    expect((await createRecorder().stop()).seconds).toBe(0)
  })
})

describe('sounds', () => {
  it('makes no sound when turned off', () => {
    const Context = vi.fn()
    vi.stubGlobal('AudioContext', Context)
    playSfx('ok', false)
    expect(Context).not.toHaveBeenCalled()
  })

  it('does not crash without audio support', () => {
    vi.stubGlobal('AudioContext', undefined)
    expect(() => playSfx('done', true)).not.toThrow()
  })
})
