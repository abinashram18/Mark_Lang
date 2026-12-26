import type { Place, Store } from '../store/store.ts'
import type { View } from './App.tsx'

const HOME: Place = { view: { name: 'home' }, y: 0, kept: {} }

/** The part of the page that scrolls: the sheet under the buddy's face, or the page itself. */
const scroller = (): Element => document.querySelector('.sheet') ?? document.documentElement

/** Remembers which screen is open, how far down it is, and the small things typed or picked on it. */
export function createPlace(store: Store) {
  let now: Place = { ...HOME, kept: {} }
  /** The open screen is finished, so there is nothing to come back to. */
  let closed = false
  let scrollTo = 0
  const save = () => void store.savePlace(closed ? HOME : now).catch(() => {})

  return {
    async load(): Promise<View> {
      const left = await store.getPlace().catch(() => undefined)
      if (left) {
        now = left
        scrollTo = left.y
      }
      return now.view as View
    },
    go(view: View) {
      now = { view, y: 0, kept: {} }
      closed = false
      scrollTo = 0
      save()
    },
    kept: (key: string) => now.kept[key],
    keep(key: string, value: unknown) {
      now.kept[key] = value
      save()
    },
    close() {
      closed = true
      save()
    },
    /** Returns a function that stops watching. */
    watchScroll() {
      let waiting: ReturnType<typeof setTimeout> | undefined
      const write = () => {
        clearTimeout(waiting)
        waiting = undefined
        now.y = scroller().scrollTop
        save()
      }
      const moved = () => {
        clearTimeout(waiting)
        waiting = setTimeout(write, 250)
      }
      // The phone may close a hidden app at any time, so what is waiting is written at once.
      const hidden = () => {
        if (waiting && document.visibilityState === 'hidden') write()
      }
      document.addEventListener('scroll', moved, true)
      document.addEventListener('visibilitychange', hidden)
      return () => {
        clearTimeout(waiting)
        document.removeEventListener('scroll', moved, true)
        document.removeEventListener('visibilitychange', hidden)
      }
    },
    restoreScroll() {
      if (!scrollTo) return
      const y = scrollTo
      scrollTo = 0
      let tries = 0
      // The screen fills in over a few frames; wait until it is tall enough.
      const step = () => {
        const box = scroller()
        if (box.scrollHeight - box.clientHeight >= y || ++tries > 90) box.scrollTop = y
        else requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    },
  }
}
