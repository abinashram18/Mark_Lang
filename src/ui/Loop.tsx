import { useState } from 'preact/hooks'
import { spoken } from '../content/load.ts'
import type { Line, LoadedCourse } from '../content/types.ts'
import type { Mistake, StoredCard } from '../store/store.ts'
import { useApp, useLoad } from './context.ts'
import { openLessons, usePlayer } from './player.ts'
import { findLine } from './lines.ts'
import { Icon } from './icons.tsx'

const MOST = 12
const MINUTES = [5, 10, 20]

/** The lines that need the most work: wrong answers, then shaky reviews, then what was learnt last. */
export function weakLines(course: LoadedCourse, completed: string[], mistakes: Mistake[], cards: StoredCard[]): Line[] {
  const wrong = [...mistakes].sort((a, b) => b.count - a.count || b.lastAt.getTime() - a.lastAt.getTime()).map((m) => m.lineId)
  const shaky = cards
    .filter((c) => c.card.lapses > 0)
    .sort((a, b) => b.card.lapses - a.card.lapses)
    .map((c) => c.id)
  const open = openLessons(course, completed)
  // Finished lessons, newest first; a new learner gets the lesson they are on.
  const done = open.filter((l) => completed.includes(l.id)).reverse()
  const learnt = (done.length ? done : open).flatMap((l) => l.lineIds)
  const ids = [...new Set([...wrong, ...shaky, ...learnt])]
  return ids
    .map((id) => findLine(course, id))
    .filter((l): l is Line => l !== null)
    .slice(0, MOST)
}

/** For the bus or before sleep: the weakest lines, over and over, until the time is up. */
export function Loop() {
  const { deps, base, settings, course, tr, say, speak } = useApp()
  const data = useLoad(
    async () => ({
      progress: await deps.store.getCourse(settings.target),
      mistakes: await deps.store.getMistakes(settings.target),
      cards: await deps.store.getCards(settings.target),
    }),
    [settings.target],
  )
  const [minutes, setMinutes] = useState(10)
  const [line, setLine] = useState<Line | null>(null)
  const [dark, setDark] = useState(false)
  const player = usePlayer(settings.target)

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  if (!data) return <p>{tr('loading')}</p>
  const lines = weakLines(course, data.progress.completed, data.mistakes, data.cards)

  const start = () =>
    player.play(async ({ alive, wait }) => {
      const end = Date.now() + minutes * 60_000
      for (let at = 0; alive() && Date.now() < end; at = (at + 1) % lines.length) {
        const next = lines[at]
        setLine(next)
        await speak(spoken(next.meaning), base === 'ta' ? 'ta-IN' : 'en-IN', settings.voiceRate)
        await wait(1000)
        for (let time = 0; time < 2 && alive(); time++) {
          await say(next)
          await wait(2500)
        }
      }
      if (alive()) setDark(false)
    })

  return (
    <>
      <h2>{tr('loop')}</h2>
      <p class="card">{tr('loop_help')}</p>
      <label>
        {tr('loop_for')}
        <select value={minutes} disabled={player.playing} onChange={(e) => setMinutes(Number(e.currentTarget.value))}>
          {MINUTES.map((n) => (
            <option key={n} value={n}>
              {tr('loop_minutes', { n })}
            </option>
          ))}
        </select>
      </label>
      {player.playing && line ? (
        <>
          <div class="card">
            <p class="native">{line.native}</p>
            <p class="pron">{line.pron}</p>
            <p class="meaning">{line.meaning}</p>
          </div>
          <button class="big" onClick={player.stop}>
            {tr('stop')}
          </button>
          <button onClick={() => setDark(true)}>
            <Icon name="moon" />
            {tr('dark_screen')}
          </button>
          {dark && (
            <button class="dark-screen" onClick={() => setDark(false)}>
              {tr('wake_screen')}
            </button>
          )}
        </>
      ) : (
        <button class="big" onClick={() => void start()}>
          <Icon name="play" />
          {tr('loop_start')}
        </button>
      )}
    </>
  )
}
