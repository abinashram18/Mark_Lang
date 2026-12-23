import { useEffect, useRef, useState } from 'preact/hooks'
import type { Take } from '../../audio/recorder.ts'
import { useApp } from '../context.ts'

type State = 'idle' | 'starting' | 'recording' | 'done' | 'denied' | 'unsupported'

/** Record, stop and replay. `max` stops the recording by itself after that many seconds. */
export function Record({ onTake, onFail, max }: { onTake(take: Take): void; onFail?(): void; max?: number }) {
  const { deps, tr } = useApp()
  const [state, setState] = useState<State>('idle')
  const [url, setUrl] = useState<string | null>(null)
  const [left, setLeft] = useState(max ?? 0)
  const alive = useRef(true)
  const active = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      clearTimeout(timer.current)
      // Leaving the screen must always free the microphone.
      if (active.current) void deps.recorder.stop()
    }
  }, [])
  useEffect(() => () => void (url && URL.revokeObjectURL?.(url)), [url])
  useEffect(() => {
    if (!max || state !== 'recording') return
    setLeft(max)
    const tick = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000)
    return () => clearInterval(tick)
  }, [state])

  async function start() {
    setState('starting')
    const result = await deps.recorder.start()
    if (!alive.current) {
      if (result === 'recording') void deps.recorder.stop()
      return
    }
    if (result !== 'recording') {
      setState(result)
      onFail?.()
      return
    }
    active.current = true
    setState('recording')
    if (max) timer.current = setTimeout(() => void stop(), max * 1000)
  }

  async function stop() {
    if (!active.current) return
    active.current = false
    clearTimeout(timer.current)
    const take = await deps.recorder.stop()
    if (!alive.current) return
    setState('done')
    // Count the speaking first: playback is a bonus and must not get in the way.
    onTake(take)
    try {
      setUrl(URL.createObjectURL(take.blob))
    } catch {
      setUrl(null)
    }
  }

  if (state === 'denied' || state === 'unsupported') {
    return <p class="card warn">{tr(state === 'denied' ? 'mic_denied' : 'mic_unsupported')}</p>
  }
  return (
    <div class="row">
      {state === 'recording' ? (
        <button onClick={() => void stop()}>
          <span aria-hidden="true">⏹ </span>
          {tr('stop')}
        </button>
      ) : (
        <button disabled={state === 'starting'} onClick={() => void start()}>
          <span aria-hidden="true">🎙 </span>
          {tr('record')}
        </button>
      )}
      {max && state === 'recording' && <span class="badge">{tr('seconds_left', { n: left })}</span>}
      {url && state === 'done' && (
        <button onClick={() => void new Audio(url).play()?.catch(() => {})}>
          <span aria-hidden="true">▶ </span>
          {tr('play_mine')}
        </button>
      )}
    </div>
  )
}
