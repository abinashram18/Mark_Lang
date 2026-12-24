import { useEffect, useRef, useState } from 'preact/hooks'
import { spoken } from '../content/load.ts'
import { useApp, useLoad } from './context.ts'

const THINK = 3000
const PAUSE = 2000

/** Hands-free: hear the meaning, say it yourself, then hear how it goes. */
export function Travel() {
  const { deps, base, settings, course, tr, say } = useApp()
  const progress = useLoad(() => deps.store.getCourse(settings.target), [settings.target])
  const [picked, setPicked] = useState<string | null>(null)
  const [now, setNow] = useState<{ index: number; shown: boolean } | null>(null)
  const run = useRef(0)
  const lock = useRef<WakeLockSentinel | null>(null)

  function stop() {
    run.current++
    void lock.current?.release().catch(() => {})
    lock.current = null
    setNow(null)
  }
  useEffect(() => stop, [settings.target])

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  // The lessons already done, and the one the learner is on.
  const done = progress?.completed ?? []
  const open = course.lessons.filter((l, i) => done.includes(l.id) || course.lessons.slice(0, i).every((p) => done.includes(p.id)))
  const lesson = open.find((l) => l.id === picked) ?? open.at(-1) ?? course.lessons[0]
  const lines = lesson.lineIds.map((id) => course.line(id))

  async function start() {
    const mine = ++run.current
    const alive = () => run.current === mine
    const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
    // Keeping the screen on is a comfort; a phone that refuses still plays.
    void navigator.wakeLock?.request('screen').then(
      (sentinel) => (alive() ? (lock.current = sentinel) : void sentinel.release()),
      () => {},
    )
    for (let at = 0; alive(); at = (at + 1) % lines.length) {
      const line = lines[at]
      setNow({ index: at, shown: false })
      await deps.speaker.say(spoken(line.meaning), base === 'ta' ? 'ta-IN' : 'en-IN', settings.voiceRate)
      if (!alive()) return
      await wait(THINK)
      if (!alive()) return
      setNow({ index: at, shown: true })
      await say(line)
      await wait(PAUSE)
      if (!alive()) return
      await say(line)
      await wait(PAUSE)
    }
  }

  const line = now && lines[now.index]
  return (
    <>
      <h2>{tr('travel')}</h2>
      <p class="card">{tr('travel_help')}</p>
      <label>
        {tr('which_lesson')}
        <select
          value={lesson.id}
          onChange={(e) => {
            stop()
            setPicked(e.currentTarget.value)
          }}
        >
          {open.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
      </label>
      {line ? (
        <>
          <div class="card">
            <p class="meaning">{line.meaning}</p>
            {now.shown && (
              <>
                <p class="native">{line.native}</p>
                <p class="pron">{line.pron}</p>
              </>
            )}
          </div>
          <button class="big" onClick={stop}>
            {tr('stop')}
          </button>
        </>
      ) : (
        <button class="big" onClick={() => void start()}>
          <span aria-hidden="true">▶ </span>
          {tr('travel_start')}
        </button>
      )}
    </>
  )
}
