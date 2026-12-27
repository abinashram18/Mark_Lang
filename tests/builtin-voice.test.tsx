import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBuiltIn } from '../src/audio/builtin.ts'
import { createSpeaker, type Speaker, type Watcher } from '../src/audio/speaker.ts'
import voices from '../src/audio/voices.json'
import { voiceKey } from '../src/audio/voiceKey.ts'
import { spoken } from '../src/content/load.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { createTalk } from '../src/ui/mascot/talk.ts'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

afterEach(() => vi.unstubAllGlobals())

/** A web server that has these sound files for Hindi, and counts what is asked of it. */
function server(sentences: string[]) {
  const asked: string[] = []
  const get = vi.fn(async (url: string) => {
    asked.push(url)
    if (url === 'voice/hi.json') return new Response(JSON.stringify({ version: 2, bytes: 3_000_000, keys: sentences.map(voiceKey) }))
    if (url.endsWith('.m4a?v=2')) return new Response('sound')
    return new Response('no', { status: 404 })
  })
  return { asked, get: get as unknown as typeof fetch }
}

/** The phone's own store of downloaded files. */
function phoneCache() {
  const kept = new Map<string, string>()
  return {
    kept,
    storage: {
      open: async () => ({
        match: async (url: string) => (kept.has(url) ? new Response(kept.get(url)) : undefined),
        put: async (url: string, response: Response) => void kept.set(url, await response.text()),
      }),
    } as unknown as CacheStorage,
  }
}

const address = async (blob: Blob) => `blob:${await blob.text()}`

describe('the name of a sound file', () => {
  it('is the same for the same sentence, however it is spaced', () => {
    expect(voiceKey('  नमस्ते!   धन्यवाद! ')).toBe(voiceKey('नमस्ते! धन्यवाद!'))
    expect(voiceKey('नमस्ते')).toMatch(/^[0-9a-f]{16}$/)
  })

  it('differs when a sentence differs by a single mark', () => {
    expect(voiceKey('आप कहाँ हैं?')).not.toBe(voiceKey('आप कहाँ हैं।'))
  })
})

describe('the sound files that come with the app', () => {
  it('gives an address for a sentence it has, and fetches the file only once', async () => {
    const web = server(['नमस्ते'])
    const phone = phoneCache()
    const voice = createBuiltIn({ get: web.get, caches: phone.storage, address })
    expect(await voice.file('नमस्ते', 'hi-IN')).toBe('blob:sound')
    expect(await voice.file('नमस्ते', 'hi-IN')).toBe('blob:sound')
    expect(web.asked.filter((u) => u.includes('.m4a'))).toEqual([`voice/hi/${voiceKey('नमस्ते')}.m4a?v=2`])
    expect(phone.kept.size).toBe(1)
  })

  it('plays a kept file without the network', async () => {
    const phone = phoneCache()
    phone.kept.set(`voice/hi/${voiceKey('नमस्ते')}.m4a?v=2`, 'kept sound')
    const web = server(['नमस्ते'])
    const voice = createBuiltIn({ get: web.get, caches: phone.storage, address })
    expect(await voice.file('नमस्ते', 'hi-IN')).toBe('blob:kept sound')
    expect(web.asked).toEqual(['voice/hi.json'])
  })

  it('gives nothing for a sentence it does not have, or a language with no files', async () => {
    const voice = createBuiltIn({ get: server(['नमस्ते']).get, caches: phoneCache().storage, address })
    expect(await voice.file('धन्यवाद', 'hi-IN')).toBeNull()
    expect(await voice.file('Hallo', 'de-DE')).toBeNull()
    expect(await voice.has('de-DE')).toBe(false)
    expect(await voice.has('hi-IN')).toBe(true)
  })

  it('gives nothing when the network is down, and tries again the next time', async () => {
    const web = server(['नमस्ते'])
    let down = true
    const get = (async (url: string) => {
      if (down) throw new TypeError('offline')
      return web.get(url)
    }) as typeof fetch
    const voice = createBuiltIn({ get, caches: phoneCache().storage, address })
    expect(await voice.file('नमस्ते', 'hi-IN')).toBeNull()
    down = false
    expect(await voice.file('नमस्ते', 'hi-IN')).toBe('blob:sound')
  })

  it('fetches several files at once when keeping a language, but not all of them', async () => {
    const sentences = Array.from({ length: 30 }, (_, i) => `line ${i}`)
    const web = server(sentences)
    let open = 0
    let most = 0
    const get = (async (url: string) => {
      most = Math.max(most, ++open)
      await new Promise((done) => setTimeout(done, 2))
      open--
      return web.get(url)
    }) as typeof fetch
    const phone = phoneCache()
    expect(await createBuiltIn({ get, caches: phone.storage, address }).keep('hi-IN', () => {})).toBe(0)
    expect(phone.kept.size).toBe(30)
    expect(most).toBe(6)
  })

  it('keeps a whole language on the phone and says how many failed', async () => {
    const web = server(['एक', 'दो', 'तीन'])
    const get = (async (url: string) => (url.includes(voiceKey('दो')) ? new Response('', { status: 500 }) : web.get(url))) as typeof fetch
    const phone = phoneCache()
    const voice = createBuiltIn({ get, caches: phone.storage, address })
    const steps: string[] = []
    expect(await voice.keep('hi-IN', (done, total) => steps.push(`${done}/${total}`))).toBe(1)
    expect(phone.kept.size).toBe(2)
    expect(steps.at(-1)).toBe('3/3')
    expect(await voice.size('hi-IN')).toBe(3_000_000)
  })
})

describe('which voice is heard', () => {
  const played: string[] = []
  function sound(works = true) {
    played.length = 0
    vi.stubGlobal('Audio', class {
      playbackRate = 1
      duration = 2
      onplaying: (() => void) | null = null
      onended: (() => void) | null = null
      onerror: (() => void) | null = null
      src: string
      constructor(src: string) {
        this.src = src
      }
      play() {
        played.push(this.src)
        queueMicrotask(() => {
          if (!works) return this.onerror?.()
          this.onplaying?.()
          this.onended?.()
        })
        return Promise.resolve()
      }
    })
  }

  function phoneVoice() {
    const said: string[] = []
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      onend: (() => void) | null = null
      text: string
      constructor(text: string) {
        this.text = text
      }
    })
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => [{ lang: 'hi-IN' }],
      cancel() {},
      speak: (u: { text: string; onend(): void }) => {
        said.push(u.text)
        u.onend()
      },
    })
    return { said, synth: synth as unknown as SpeechSynthesis }
  }

  const builtIn = () => createBuiltIn({ get: server(['नमस्ते']).get, caches: phoneCache().storage, address })

  it('plays the file that comes with the app, not the phone voice', async () => {
    sound()
    const phone = phoneVoice()
    const heard: unknown[] = []
    const speaker = createSpeaker(phone.synth, builtIn())
    speaker.watch!({ start: (line, how) => heard.push([line.native, how]), word: () => {} })
    await speaker.say(spoken('नमस्ते'), 'hi-IN', 1)
    expect(played).toEqual(['blob:sound'])
    expect(phone.said).toEqual([])
    expect(heard).toEqual([['नमस्ते', { seconds: 2, file: 'blob:sound' }]])
  })

  it('prefers a friend’s recording', async () => {
    sound()
    await createSpeaker(phoneVoice().synth, builtIn()).say(spoken('नमस्ते', 'namaste', 'blob:friend'), 'hi-IN', 1)
    expect(played).toEqual(['blob:friend'])
  })

  it('uses the phone voice when there is no file, or the file will not play', async () => {
    sound(false)
    const phone = phoneVoice()
    const speaker = createSpeaker(phone.synth, builtIn())
    await speaker.say(spoken('धन्यवाद'), 'hi-IN', 1)
    await speaker.say(spoken('नमस्ते'), 'hi-IN', 1)
    expect(phone.said).toEqual(['धन्यवाद', 'नमस्ते'])
  })

  it('stops the line before when a new one is asked for', async () => {
    const stopped: string[] = []
    const started: string[] = []
    vi.stubGlobal('Audio', class {
      playbackRate = 1
      onended = null
      onerror = null
      src: string
      constructor(src: string) {
        this.src = src
      }
      play() {
        started.push(this.src)
        return Promise.resolve()
      }
      pause() {
        stopped.push(this.src)
      }
    })
    const speaker = createSpeaker(undefined, builtIn())
    const first = speaker.say(spoken('नमस्ते', 'namaste', 'blob:one'), 'hi-IN', 1)
    void speaker.say(spoken('नमस्ते', 'namaste', 'blob:two'), 'hi-IN', 1)
    await first
    await waitFor(() => expect(started).toEqual(['blob:one', 'blob:two']))
    expect(stopped).toEqual(['blob:one'])
  })

  it('needs no phone voice for a language that has files', async () => {
    expect(await createSpeaker(undefined, builtIn()).available('hi-IN')).toBe(true)
    expect(await createSpeaker(undefined, builtIn()).available('de-DE')).toBe(false)
  })

  it('lets the buddy listen to the file, so its mouth follows the loudness', async () => {
    const decode = vi.fn(async () => ({ samples: new Float32Array(100), rate: 50 }))
    let watcher!: Watcher
    const speaker: Speaker = {
      available: async () => true,
      watch: (w) => {
        watcher = w
        return () => {}
      },
      say: async (line) => watcher.start(line, { seconds: 2, file: 'blob:sound' }),
    }
    await createTalk(() => 0, decode).wrap(speaker).say(spoken('नमस्ते'), 'hi-IN', 1)
    expect(decode).toHaveBeenCalledWith('blob:sound')
  })
})

describe('keeping the voice for offline use', () => {
  async function me(keep: (tag: string, progress: (done: number, total: number) => void) => Promise<number>) {
    const voice = {
      file: async () => null,
      has: async () => true,
      size: async () => 12_400_000,
      keep: vi.fn(keep),
    }
    const deps = await makeDeps({ courses: fixtureCourses(2), voice })
    render(<App deps={deps} />)
    await screen.findByTestId('pick-base')
    await press(ta('tab_me'))
    return voice
  }

  it('says how big it is and keeps it all', async () => {
    const voice = await me(async (_tag, progress) => {
      progress(3, 3)
      return 0
    })
    await press(ta('voice_keep', { mb: 12 }))
    expect(await screen.findByText(ta('voice_kept'))).toBeTruthy()
    // The licences ask for the makers of a voice to be named.
    expect(screen.getByText(ta('voice_credit', { name: voices.hi.credit }))).toBeTruthy()
    expect(voice.keep).toHaveBeenCalledWith('hi-IN', expect.any(Function))
  })

  it('says when some could not be saved', async () => {
    await me(async () => 4)
    await press(ta('voice_keep', { mb: 12 }))
    await waitFor(() => expect(screen.getByText(ta('voice_missed', { n: 4 }))).toBeTruthy())
  })
})
