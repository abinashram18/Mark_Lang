import type { Line } from '../content/types.ts'
import type { BuiltInVoice } from './builtin.ts'

const tidy = (tag: string) => tag.replace(/_/g, '-').toLowerCase()

/** The exact voice for a tag, else any voice of the same language, else null. */
export function findVoice<T extends { lang: string }>(voices: T[], tag: string): T | null {
  const want = tidy(tag)
  const language = want.split('-')[0]
  return (
    voices.find((v) => tidy(v.lang) === want) ?? voices.find((v) => tidy(v.lang).split('-')[0] === language) ?? null
  )
}

/** Told when the sound of a line really begins, and as each word comes, where the phone says so. */
export interface Watcher {
  /** `file` is given when the sound is one of the files that come with the app. */
  start(line: Line, sound?: { seconds?: number; file?: string }): void
  word(line: Line, charIndex: number): void
}

export interface Speaker {
  available(tag: string): Promise<boolean>
  say(line: Line, tag: string, rate: number): Promise<void>
  watch?(watcher: Watcher): () => void
}

export function createSpeaker(synth: SpeechSynthesis | undefined = globalThis.speechSynthesis, builtIn?: BuiltInVoice): Speaker {
  /** Phones often load their voices a moment after the page. */
  function voices(): Promise<SpeechSynthesisVoice[]> {
    if (!synth) return Promise.resolve([])
    const now = synth.getVoices()
    if (now.length > 0) return Promise.resolve(now)
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer)
        synth.removeEventListener('voiceschanged', done)
        resolve(synth.getVoices())
      }
      const timer = setTimeout(done, 2000)
      synth.addEventListener('voiceschanged', done)
    })
  }

  const watchers = new Set<Watcher>()

  /** Counts the lines asked for, so that only the newest one is heard. */
  let turn = 0
  let stop: (() => void) | null = null

  /** False when this phone cannot play the recording. */
  function playFile(line: Line, src: string, rate: number, file?: string): Promise<boolean> {
    return new Promise((resolve) => {
      const audio = new Audio(src)
      audio.playbackRate = rate
      const finish = (played: boolean) => {
        stop = null
        resolve(played)
      }
      stop = () => {
        audio.pause()
        finish(true)
      }
      audio.onplaying = () => watchers.forEach((w) => w.start(line, { seconds: audio.duration / rate, ...(file && { file }) }))
      audio.onended = () => finish(true)
      audio.onerror = () => finish(false)
      audio.play().catch(() => finish(false))
    })
  }

  return {
    watch(watcher) {
      watchers.add(watcher)
      return () => void watchers.delete(watcher)
    },
    async available(tag) {
      return (await builtIn?.has(tag)) || findVoice(await voices(), tag) !== null
    },
    async say(line, tag, rate) {
      const mine = ++turn
      stop?.()
      synth?.cancel()
      if (line.audio && (await playFile(line, line.audio, rate))) return
      if (builtIn) {
        const file = await builtIn.file(line.native, tag)
        if (mine !== turn) return
        if (file && (await playFile(line, file, rate, file))) return
      }
      if (mine !== turn || !synth || typeof SpeechSynthesisUtterance === 'undefined') return
      const voice = findVoice(await voices(), tag)
      await new Promise<void>((resolve) => {
        const utterance = new SpeechSynthesisUtterance(line.native)
        utterance.lang = tag
        utterance.rate = rate
        if (voice) utterance.voice = voice
        // Some phones never report the end, so we also stop waiting after a while.
        const timer = setTimeout(resolve, 3000 + (line.native.length * 200) / rate)
        utterance.onstart = () => watchers.forEach((w) => w.start(line))
        utterance.onboundary = (event) => {
          if (event.name === 'word') watchers.forEach((w) => w.word(line, event.charIndex))
        }
        utterance.onend = utterance.onerror = () => {
          clearTimeout(timer)
          resolve()
        }
        synth.speak(utterance)
      })
    },
  }
}
