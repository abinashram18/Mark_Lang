import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createSpeaker, type Watcher } from '../src/audio/speaker.ts'
import type { Line } from '../src/content/types.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { createTalk } from '../src/ui/mascot/talk.ts'
import { LIPS, speechPlan } from '../src/ui/mascot/visemes.ts'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1]) => t('ta', key)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const line = (native: string): Line => ({ id: native, native, roman: '', register: 'neutral', pron: '', meaning: '', verified: false, accept: [] })
const sounds = (text: string) => speechPlan(text).sounds.map((s) => s.viseme)

afterEach(() => vi.unstubAllGlobals())

describe('the sounds in a line, read from its own script', () => {
  it('says धन्यवाद the way it is spoken: no vowel after the last d', () => {
    expect(sounds('धन्यवाद')).toEqual(['tongue', 'a', 'tongue', 'narrow', 'a', 'fv', 'aa', 'tongue'])
  })
  it('holds a long vowel longer than a short one', () => {
    const plan = speechPlan('धन्यवाद').sounds
    expect(plan[6].units).toBeGreaterThan(plan[1].units)
  })
  it('keeps the vowel inside every Tamil consonant that has no dot', () => {
    expect(sounds('வணக்கம்')).toEqual(['fv', 'a', 'tongue', 'a', 'back', 'back', 'a', 'mbp'])
  })
  it.each(['നമസ്കാരം', 'నమస్కారం', 'ನಮಸ್ಕಾರ'])('reads %s too', (text) => {
    expect(sounds(text).slice(0, 3)).toEqual(['tongue', 'a', 'mbp'])
  })
  it('reads English letters, with th as one sound', () => {
    expect(sounds('Thank you')).toEqual(['tongue', 'a', 'tongue', 'back', 'rest', 'narrow', 'u'])
  })
  it('closes the lips for m and rounds them for u', () => {
    expect(LIPS.mbp.press).toBe(1)
    expect(LIPS.u.wide).toBeLessThan(0)
    expect(LIPS.fv.bite).toBe(1)
  })
})

/** A voice that reports when the sound starts, as a phone does. */
function watched() {
  let watcher: Watcher
  const ends: (() => void)[] = []
  const speaker = {
    available: async () => true,
    say: () => new Promise<void>((resolve) => ends.push(resolve)),
    watch(next: Watcher) {
      watcher = next
      return () => {}
    },
  }
  return { speaker, ends, hear: () => watcher }
}

describe('keeping the lips with the voice', () => {
  it('waits for the sound to start, then follows the line', () => {
    let now = 0
    const talk = createTalk(() => now)
    const voice = watched()
    void talk.wrap(voice.speaker).say(line('माम'), 'hi-IN', 1)
    now = 400
    expect(talk.lipsAt()).toEqual(LIPS.rest)
    voice.hear().start(line('माम'))
    expect(talk.lipsAt()).toEqual(LIPS.mbp)
    now += 150
    expect(talk.lipsAt()).toEqual(LIPS.aa)
    now += 5000
    expect(talk.lipsAt()).toEqual(LIPS.rest)
  })

  it('jumps to the right place when the phone says which word it is on', () => {
    let now = 0
    const talk = createTalk(() => now)
    const voice = watched()
    void talk.wrap(voice.speaker).say(line('आ ऊ'), 'hi-IN', 1)
    voice.hear().start(line('आ ऊ'))
    voice.hear().word(line('आ ऊ'), 2)
    expect(talk.lipsAt()).toEqual(LIPS.u)
  })

  it('spreads a recording over its real length', () => {
    let now = 0
    const talk = createTalk(() => now)
    const voice = watched()
    void talk.wrap(voice.speaker).say(line('आ ऊ'), 'hi-IN', 1)
    voice.hear().start(line('आ ऊ'), { seconds: 10 })
    now = 9500
    expect(talk.lipsAt()).toEqual(LIPS.u)
  })

  it('learns how fast this phone talks', async () => {
    let now = 0
    const talk = createTalk(() => now)
    const voice = watched()
    const before = talk.msPerUnit()
    const said = talk.wrap(voice.speaker).say(line('धन्यवाद'), 'hi-IN', 1)
    voice.hear().start(line('धन्यवाद'))
    now = 2000
    voice.ends[0]()
    await said
    expect(talk.msPerUnit()).toBeGreaterThan(before)
  })

  it('hears the start and each word from the phone voice', async () => {
    const spoken: any[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', class {})
    const synth = Object.assign(new EventTarget(), { getVoices: () => [{ lang: 'hi-IN' }], cancel() {}, speak: (u: any) => spoken.push(u) })
    const speaker = createSpeaker(synth as unknown as SpeechSynthesis)
    const heard: unknown[] = []
    speaker.watch!({ start: (l) => heard.push(l.native), word: (_, at) => heard.push(at) })
    const done = speaker.say(line('आ ऊ'), 'hi-IN', 1)
    await waitFor(() => expect(spoken.length).toBe(1))
    spoken[0].onstart()
    spoken[0].onboundary({ name: 'word', charIndex: 2 })
    spoken[0].onend()
    await done
    expect(heard).toEqual(['आ ऊ', 2])
  })
})

describe('tapping the buddy', () => {
  async function setup() {
    const say = vi.fn((_line: Line, _tag: string, _rate: number) => Promise.resolve())
    const deps = await makeDeps({ courses: fixtureCourses(2), speaker: { available: async () => true, say } })
    render(<App deps={deps} />)
    await screen.findByTestId('pick-base')
    return { say }
  }

  it('greets you in the language you are learning and shows its power', async () => {
    const { say } = await setup()
    await press(ta('buddy_tap'))
    expect(say.mock.calls.at(-1)![0].native).toBe('नमस्ते! धन्यवाद!')
    expect(say.mock.calls.at(-1)![1]).toBe('hi-IN')
    await waitFor(() => expect(document.querySelector('[data-power]')).toBeTruthy())
  })

  it('offers the 3D buddy on the Me tab', async () => {
    await setup()
    await press(ta('tab_me'))
    fireEvent.change(await screen.findByLabelText(ta('buddy')), { target: { value: 'nova' } })
    await waitFor(() => expect(document.querySelector('.companion [data-mascot]')!.getAttribute('data-mascot')).toBe('nova'))
  })
})
