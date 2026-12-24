import type { Line } from '../content/types.ts'

const tidy = (tag: string) => tag.replace(/_/g, '-').toLowerCase()

/** The exact voice for a tag, else any voice of the same language, else null. */
export function findVoice<T extends { lang: string }>(voices: T[], tag: string): T | null {
  const want = tidy(tag)
  const language = want.split('-')[0]
  return (
    voices.find((v) => tidy(v.lang) === want) ?? voices.find((v) => tidy(v.lang).split('-')[0] === language) ?? null
  )
}

export interface Speaker {
  available(tag: string): Promise<boolean>
  say(line: Line, tag: string, rate: number): Promise<void>
}

export function createSpeaker(synth: SpeechSynthesis | undefined = globalThis.speechSynthesis): Speaker {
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

  /** False when this phone cannot play the recording. */
  function playFile(url: string, rate: number): Promise<boolean> {
    return new Promise((resolve) => {
      const audio = new Audio(url)
      audio.playbackRate = rate
      audio.onended = () => resolve(true)
      audio.onerror = () => resolve(false)
      audio.play().catch(() => resolve(false))
    })
  }

  return {
    async available(tag) {
      return findVoice(await voices(), tag) !== null
    },
    async say(line, tag, rate) {
      if (line.audio && (await playFile(line.audio, rate))) return
      if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return
      const voice = findVoice(await voices(), tag)
      await new Promise<void>((resolve) => {
        const utterance = new SpeechSynthesisUtterance(line.native)
        utterance.lang = tag
        utterance.rate = rate
        if (voice) utterance.voice = voice
        // Some phones never report the end, so we also stop waiting after a while.
        const timer = setTimeout(resolve, 3000 + (line.native.length * 200) / rate)
        utterance.onend = utterance.onerror = () => {
          clearTimeout(timer)
          resolve()
        }
        synth.cancel()
        synth.speak(utterance)
      })
    },
  }
}
