import type { Deps } from './ui/deps.ts'

interface InstallOffer extends Event {
  prompt(): Promise<unknown>
}

/** Keeps the browser's offer to install the app, so a button can use it later. */
export function watchForInstall(page: EventTarget = window): NonNullable<Deps['install']> {
  let pending: (() => void) | null = null
  const listeners = new Set<(install: (() => void) | null) => void>()
  const tell = () => listeners.forEach((show) => show(pending))

  page.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    pending = () => {
      // The browser allows one use of an offer.
      pending = null
      tell()
      void (event as InstallOffer).prompt()
    }
    tell()
  })
  page.addEventListener('appinstalled', () => {
    pending = null
    tell()
  })

  return {
    subscribe(show) {
      listeners.add(show)
      if (pending) show(pending)
      return () => listeners.delete(show)
    },
  }
}
