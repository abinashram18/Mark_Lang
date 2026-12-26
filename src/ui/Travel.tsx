import { useState } from 'preact/hooks'
import { spoken } from '../content/load.ts'
import { useApp, useLoad } from './context.ts'
import { LessonSelect } from './parts.tsx'
import { openLessons, usePlayer } from './player.ts'
import { Icon } from './icons.tsx'

const THINK = 3000
const PAUSE = 2000

/** Hands-free: hear the meaning, say it yourself, then hear how it goes. */
export function Travel() {
  const { deps, base, settings, course, tr, say, speak } = useApp()
  const progress = useLoad(() => deps.store.getCourse(settings.target), [settings.target])
  const [picked, setPicked] = useState<string | null>(null)
  const [now, setNow] = useState<{ index: number; shown: boolean } | null>(null)
  const player = usePlayer(settings.target)

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  const open = openLessons(course, progress?.completed ?? [])
  const lesson = open.find((l) => l.id === picked) ?? open.at(-1) ?? course.lessons[0]
  const lines = lesson.lineIds.map((id) => course.line(id))

  const start = () =>
    player.play(async ({ alive, wait }) => {
      for (let at = 0; alive(); at = (at + 1) % lines.length) {
        const line = lines[at]
        setNow({ index: at, shown: false })
        await speak(spoken(line.meaning), base === 'ta' ? 'ta-IN' : 'en-IN', settings.voiceRate)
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
    })

  const line = player.playing && now ? lines[now.index] : null
  return (
    <>
      <h2>{tr('travel')}</h2>
      <p class="card">{tr('travel_help')}</p>
      <LessonSelect
        lessons={open}
        value={lesson.id}
        onChange={(id) => {
          player.stop()
          setPicked(id)
        }}
      />
      {line ? (
        <>
          <div class="card">
            <p class="meaning">{line.meaning}</p>
            {now!.shown && (
              <>
                <p class="native">{line.native}</p>
                <p class="pron">{line.pron}</p>
              </>
            )}
          </div>
          <button class="big" onClick={player.stop}>
            {tr('stop')}
          </button>
        </>
      ) : (
        <button class="big" onClick={() => void start()}>
          <Icon name="play" />
          {tr('travel_start')}
        </button>
      )}
    </>
  )
}
