import type { View } from './App.tsx'

/** Press and hold the app's icon: these open one screen directly. Also used to build the manifest. */
export const SHORTCUTS = [
  { name: 'How do I say?', url: './?open=search' },
  { name: 'Show and reply', url: './?open=board' },
  { name: 'Start today', url: './?open=today' },
] as const

const OPEN = SHORTCUTS.map((s) => new URLSearchParams(s.url.slice(2)).get('open'))

/** The screen a shortcut asked for, from the address the app was opened with. */
export function shortcutFrom(search: string): Exclude<View, { id: string }> | undefined {
  const name = new URLSearchParams(search.replace(/^\//, '')).get('open')
  return OPEN.includes(name) ? { name: name as 'search' | 'board' | 'today' } : undefined
}
