import type { BuiltInVoice } from '../audio/builtin.ts'
import type { SpeedMemory } from './mascot/talk.ts'
import type { Recorder } from '../audio/recorder.ts'
import type { Speaker } from '../audio/speaker.ts'
import type { loadCourse } from '../content/load.ts'
import type { Sound } from '../core/rhythm.ts'
import type { Srs } from '../core/srs.ts'
import type { Store } from '../store/store.ts'
import type { TargetLang } from '../content/types.ts'
import type { CardFacts } from './card.ts'
import type { View } from './App.tsx'

/** Everything the screens need from outside. Tests pass fakes. */
export interface Deps {
  store: Store
  srs: Srs
  speaker: Speaker
  recorder: Recorder
  /** Reads a recording's samples for the rhythm check; absent when the phone cannot. */
  decode?(source: Blob | string): Promise<Sound>
  /** The sound files that come with the app, when it runs in a browser. */
  voice?: BuiltInVoice
  /** Keeps how fast each voice talks, so the lips are right from the first word next time. */
  speeds?: SpeedMemory
  now(): Date
  random(): number
  courses: typeof loadCourse
  /** Fetches a language before `courses` can give it. Tests leave it out. */
  prepare?(lang: TargetLang): Promise<void>
  /** A small copy of a photo, as a data URL. Rejects a file that is not a picture. */
  shrink(file: Blob): Promise<string>
  /** Saves a file to the phone's downloads. */
  download(name: string, blob: Blob): void
  /** Opens the phone's share sheet, or saves the file when there is none. */
  /** Gives false when the learner closed the sheet without sending. */
  share(name: string, blob: Blob): void | Promise<boolean>
  /** Sends some words through the phone's share sheet, or copies them when there is none. */
  tell(text: string): Promise<'sent' | 'copied' | 'cancelled' | 'failed'>
  /** The screen the app's icon shortcut asked for. */
  start?: View
  /** Draws the progress picture the learner can send to a friend. */
  picture(facts: CardFacts): Promise<Blob>
  /** The phone's offer to install the app; absent or silent when it cannot. */
  install?: {
    subscribe(show: (install: (() => void) | null) => void): () => void
  }
  updates: {
    /** Calls `show` when a new version waits. Returns a function that stops listening. */
    subscribe(show: (apply: () => void) => void): () => void
  }
}
