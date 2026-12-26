import { createContext } from 'preact'
import { useContext, useEffect, useState } from 'preact/hooks'
import type { BaseLang, Line, LoadedCourse } from '../content/types.ts'
import { t, type StringKey } from '../i18n/index.ts'
import type { Settings, VoicePack } from '../store/store.ts'
import type { Deps } from './deps.ts'
import type { Talk } from './mascot/talk.ts'

export interface AppState {
  deps: Deps
  settings: Settings
  course: LoadedCourse | null
  /** null while we are still asking the phone. */
  voice: boolean | null
  update(part: Partial<Settings>): Promise<void>
  /** Reads the settings again, for example after restoring a backup. */
  reload(): Promise<void>
  /** The friend whose voice was chosen for this language. */
  friend: VoicePack | null
  say(line: Line): Promise<void>
  /** Like say, for a line in another language or at another speed. */
  speak(line: Line, tag: string, rate: number): Promise<void>
  /** What is being said right now, for the buddy to act out. */
  talk: Talk
  /** What the open screen should still have after the app is closed and opened again. */
  place: {
    kept(key: string): unknown
    keep(key: string, value: unknown): void
    /** The screen has nothing left to come back to: open Home next time. */
    close(): void
  }
}

export const AppContext = createContext<AppState | null>(null)

export function useApp(): AppState & { base: BaseLang; tr(key: StringKey, vars?: Record<string, string | number>): string } {
  const state = useContext(AppContext)!
  const base = state.settings.base
  return { ...state, base, tr: (key, vars) => t(base, key, vars) }
}

/** Loads something from the store and reloads it when the keys change. */
export function useLoad<T>(load: () => Promise<T>, keys: unknown[]): T | undefined {
  const [value, setValue] = useState<T>()
  useEffect(() => {
    let current = true
    void load().then((loaded) => {
      if (current) setValue(() => loaded)
    })
    return () => {
      current = false
    }
  }, keys)
  return value
}

/** State that is still there when the app is closed and opened again. */
export function useKept<T>(key: string, initial: T): [T, (value: T) => void] {
  const { place } = useContext(AppContext)!
  const [value, setValue] = useState<T>(() => (place.kept(key) as T | undefined) ?? initial)
  return [
    value,
    (next) => {
      place.keep(key, next)
      setValue(() => next)
    },
  ]
}
