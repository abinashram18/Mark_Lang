import { registerSW } from 'virtual:pwa-register'
import type { Deps } from './ui/deps.ts'

/** Tells the app when a new version is waiting, so it can ask the learner. */
export function watchForUpdates(): Deps['updates'] {
  let pending: (() => void) | null = null
  const listeners = new Set<(apply: () => void) => void>()
  const update = registerSW({
    onNeedRefresh() {
      pending = () => void update(true)
      listeners.forEach((show) => show(pending!))
    },
  })
  return {
    subscribe(show) {
      listeners.add(show)
      if (pending) show(pending)
      return () => listeners.delete(show)
    },
  }
}
