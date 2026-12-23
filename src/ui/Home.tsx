import { useEffect, useMemo, useState } from 'preact/hooks'
import { courseOptions } from '../content/load.ts'
import type { BaseLang, TargetLang } from '../content/types.ts'
import { lessonState, localDate, speakingTotals } from '../core/progress.ts'
import type { View } from './App.tsx'
import { Compare } from './Compare.tsx'
import { useApp, useLoad } from './context.ts'
import { Kili, type Mood } from './kili/Kili.tsx'
import { kiliLine } from './kili/lines.ts'

const STOPS = ['☕', '🛺', '🚆', '🏢', '🛒', '🍛', '🏥', '📱', '🎬', '🏏']
const minutes = (seconds: number) => String(Math.round(seconds / 6) / 10)

export function Home({ go }: { go(view: View): void }) {
  const app = useApp()
  const { deps, base, settings, course, tr } = app
  const today = localDate(deps.now())

  const data = useLoad(
    async () => ({
      profile: await deps.store.getProfile(),
      progress: await deps.store.getCourse(settings.target),
      speaking: await deps.store.getSpeaking(),
    }),
    [settings.target],
  )

  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null)
  useEffect(() => deps.updates.subscribe((apply) => setApplyUpdate(() => apply)), [deps])

  const mood = moodFor(data?.profile.lastStudy ?? null, today)
  const line = useMemo(() => kiliLine(mood, base, deps.random), [mood, base])

  const order = course?.lessons.map((l) => l.id) ?? []
  const completed = data?.progress.completed ?? []
  const next = order.find((id) => !completed.includes(id))
  const speaking = speakingTotals(data?.speaking ?? {}, today)

  return (
    <>
      <header>
        <h1>Mozhi</h1>
        <div class="pickers">
          <label>
            {tr('i_speak')}
            <select data-testid="pick-base" value={base} onChange={(e) => app.update({ base: e.currentTarget.value as BaseLang })}>
              <option value="ta">தமிழ்</option>
              <option value="en">English</option>
            </select>
          </label>
          <label>
            {tr('learning')}
            <select
              data-testid="pick-target"
              value={settings.target}
              onChange={(e) => app.update({ target: e.currentTarget.value as TargetLang })}
            >
              {courseOptions(base).map(({ lang, ready }) => (
                <option key={lang} value={lang}>
                  {tr(`lang_${lang}`)}
                  {ready ? '' : ` (${tr('coming_soon')})`}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>

      {applyUpdate && (
        <div class="card banner">
          {tr('update_ready')}
          <button onClick={applyUpdate}>{tr('update_now')}</button>
        </div>
      )}
      {!deps.store.persistent && <p class="card warn">{tr('not_saved')}</p>}

      <section class="hero">
        <Kili mood={mood} badges={data?.profile.badges ?? []} />
        <p class="bubble">{line}</p>
      </section>

      {!course ? (
        <p class="card">{tr('coming_soon_lang')}</p>
      ) : (
        <>
          <div class="stats">
            <span>🔥 {tr('streak', { n: data?.profile.streak ?? 0 })}</span>
            <span>⭐ {tr('points', { n: data?.profile.points ?? 0 })}</span>
          </div>
          <p class="small">{tr('speaking', { today: minutes(speaking.today), week: minutes(speaking.week) })}</p>

          {app.voice === false && (
            <div class="card warn">
              <strong>{tr('no_voice_title', { lang: tr(`lang_${settings.target}`) })}</strong>
              <p>{tr('no_voice_intro')}</p>
              <p>{tr('voice_help_android')}</p>
              <p>{tr('voice_help_windows')}</p>
            </div>
          )}

          {next ? (
            <button class="big" onClick={() => go({ name: 'lesson', id: next })}>
              <span aria-hidden="true">▶ </span>
              {tr('start_today')}
            </button>
          ) : (
            data && <p class="card">{tr('all_done')}</p>
          )}

          <Compare />

          <h2>{tr('map_title')}</h2>
          <ol class="map">
            {course.lessons.map((lesson, i) => {
              const status = lessonState(lesson.id, order, completed)
              return (
                <li key={lesson.id} data-state={status}>
                  <button disabled={status === 'locked'} onClick={() => go({ name: 'lesson', id: lesson.id })}>
                    <span class="icon" aria-hidden="true">
                      {status === 'locked' ? '🔒' : STOPS[i % STOPS.length]}
                    </span>
                    <span class="title">{lesson.title}</span>
                    <span class="state">{tr(`stop_${status}`)}</span>
                  </button>
                </li>
              )
            })}
          </ol>

          <button class="plain" onClick={() => go({ name: 'exam' })}>
            <span aria-hidden="true">🎓 </span>
            {tr('exam_room')}
          </button>
        </>
      )}
    </>
  )
}

/** Kili cheers after study today and sulks a little after a skipped day. */
function moodFor(lastStudy: string | null, today: string): Mood {
  if (lastStudy === null) return 'happy'
  if (lastStudy === today) return 'cheer'
  const gap = (Date.parse(today) - Date.parse(lastStudy)) / 86_400_000
  return gap > 1 ? 'sulk' : 'happy'
}
