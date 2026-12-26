import { useEffect, useState } from 'preact/hooks'

/** What a buddy does when it is not speaking. `power` is its own special trick. */
export const ACTS = ['jump', 'look', 'power', 'dance', 'spin'] as const
export type Act = (typeof ACTS)[number]

export const ACT_MS = 2400

/** The activity to show now, one after another; null when the buddy should hold still. */
export function useAct(moving: boolean): Act | null {
  const [turn, setTurn] = useState(0)
  useEffect(() => {
    if (!moving) return
    const timer = setInterval(() => setTurn((n) => n + 1), ACT_MS)
    return () => clearInterval(timer)
  }, [moving])
  return moving ? ACTS[turn % ACTS.length] : null
}
