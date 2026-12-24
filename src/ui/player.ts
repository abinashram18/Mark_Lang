import { useEffect, useRef, useState } from 'preact/hooks'
import type { LoadedCourse, LoadedLesson } from '../content/types.ts'

export interface Turn {
  /** False once the learner has stopped or left; check it after every wait. */
  alive(): boolean
  wait(ms: number): Promise<unknown>
}

/** Hands-free playing: one run at a time, with the screen kept on. */
export function usePlayer(restartOn: unknown) {
  const run = useRef(0)
  const lock = useRef<WakeLockSentinel | null>(null)
  const [playing, setPlaying] = useState(false)

  function stop() {
    run.current++
    void lock.current?.release().catch(() => {})
    lock.current = null
    setPlaying(false)
  }
  useEffect(() => stop, [restartOn])

  async function play(body: (turn: Turn) => Promise<void>) {
    const mine = ++run.current
    const alive = () => run.current === mine
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    setPlaying(true)
    // Keeping the screen on is a comfort; a phone that refuses still plays.
    void navigator.wakeLock?.request('screen').then(
      (sentinel) => (alive() ? (lock.current = sentinel) : void sentinel.release()),
      () => {},
    )
    await body({ alive, wait })
    if (alive()) stop()
  }

  return { playing, play, stop }
}

/** The lessons already done, and the one the learner is on. */
export function openLessons(course: LoadedCourse, completed: string[]): LoadedLesson[] {
  return course.lessons.filter(
    (l, i) => completed.includes(l.id) || course.lessons.slice(0, i).every((p) => completed.includes(p.id)),
  )
}
