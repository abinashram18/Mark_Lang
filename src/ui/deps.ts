import type { Recorder } from '../audio/recorder.ts'
import type { Speaker } from '../audio/speaker.ts'
import type { loadCourse } from '../content/load.ts'
import type { Srs } from '../core/srs.ts'
import type { Store } from '../store/store.ts'

/** Everything the screens need from outside. Tests pass fakes. */
export interface Deps {
  store: Store
  srs: Srs
  speaker: Speaker
  recorder: Recorder
  now(): Date
  random(): number
  courses: typeof loadCourse
  updates: {
    /** Calls `show` when a new version waits. Returns a function that stops listening. */
    subscribe(show: (apply: () => void) => void): () => void
  }
}
