import { useState } from 'preact/hooks'
import { useApp, useLoad } from './context.ts'
import { LessonSelect } from './parts.tsx'
import { openLessons, usePlayer } from './player.ts'
import { Icon } from './icons.tsx'

/** A short word still needs a moment to be said back. */
const SHORTEST_GAP = 1200

/** Shadowing: hear a line, then say it in a silent gap exactly as long as the line. */
export function Shadow() {
  const { deps, settings, course, tr, say } = useApp()
  const progress = useLoad(() => deps.store.getCourse(settings.target), [settings.target])
  const [picked, setPicked] = useState<string | null>(null)
  const [now, setNow] = useState<{ index: number; yours: boolean }>({ index: 0, yours: false })
  const player = usePlayer(settings.target)

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  const open = openLessons(course, progress?.completed ?? [])
  const lesson = open.find((l) => l.id === picked) ?? open.at(-1) ?? course.lessons[0]
  const lines = lesson.lineIds.map((id) => course.line(id))

  const start = () =>
    player.play(async ({ alive, wait }) => {
      for (let at = 0; alive(); at = (at + 1) % lines.length) {
        setNow({ index: at, yours: false })
        const from = Date.now()
        await say(lines[at])
        const length = Date.now() - from
        if (!alive()) return
        setNow({ index: at, yours: true })
        await wait(Math.max(SHORTEST_GAP, length))
      }
    })

  const line = lines[now.index]
  return (
    <>
      <h2>{tr('shadow')}</h2>
      <p class="card">{tr('shadow_help')}</p>
      <LessonSelect
        lessons={open}
        value={lesson.id}
        onChange={(id) => {
          player.stop()
          setPicked(id)
        }}
      />
      {player.playing ? (
        <>
          <div class={now.yours ? 'card good' : 'card'}>
            <p role="status">
              <strong>{tr(now.yours ? 'shadow_you' : 'shadow_listen')}</strong>
            </p>
            <p class="native">{line.native}</p>
            <p class="pron">{line.pron}</p>
            <p class="meaning">{line.meaning}</p>
          </div>
          <button class="big" onClick={player.stop}>
            {tr('stop')}
          </button>
        </>
      ) : (
        <button class="big" onClick={() => void start()}>
          <Icon name="play" />
          {tr('shadow_start')}
        </button>
      )}
    </>
  )
}
