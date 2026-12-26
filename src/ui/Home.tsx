import { useEffect, useMemo, useState } from 'preact/hooks'
import { addBadges, lessonState, localDate, minutes, speakingTotals, weekDays } from '../core/progress.ts'
import type { View } from './App.tsx'
import { Compare } from './Compare.tsx'
import { Goals } from './Goals.tsx'
import { Mission } from './Mission.tsx'
import { useApp, useLoad } from './context.ts'
import { TapBuddy, chosenMascot, type Mood } from './mascot/Mascot.tsx'
import { LanguagePickers, VoiceHelp } from './parts.tsx'
import { mascotLine } from './mascot/lines.ts'
import { WeekChart } from './WeekChart.tsx'

const STOPS = ['☕', '🛺', '🚆', '🏢', '🛒', '🍛', '🏥', '📱', '🎬', '🏏']

export function Home({ go }: { go(view: View): void }) {
  const app = useApp()
  const { deps, base, settings, course, tr } = app
  const today = localDate(deps.now())

  const data = useLoad(
    async () => {
      const progress = await deps.store.getCourse(settings.target)
      const speaking = await deps.store.getSpeaking()
      const saved = await deps.store.getProfile()
      // Some rewards come from speaking alone, so Home hands them out too.
      const profile = addBadges(saved, {
        lessonsDone: progress.completed.length,
        lessonsTotal: course?.lessons.length,
        weekDays: weekDays(speaking, localDate(deps.now())),
      })
      if (profile.badges.length > saved.badges.length) await deps.store.saveProfile(profile)
      return { profile, progress, speaking }
    },
    [settings.target, course?.lessons.length],
  )

  const [applyUpdate, setApplyUpdate] = useState<(() => void) | null>(null)
  useEffect(() => deps.updates.subscribe((apply) => setApplyUpdate(() => apply)), [deps])

  const [install, setInstall] = useState<(() => void) | null>(null)
  useEffect(() => deps.install?.subscribe((run) => setInstall(() => run)), [deps])

  const mood = moodFor(data?.profile.lastStudy ?? null, today)
  const buddy = chosenMascot(settings.mascot, today)
  const line = useMemo(() => mascotLine(buddy, mood, base, deps.random), [buddy, mood, base])

  const order = course?.lessons.map((l) => l.id) ?? []
  const completed = data?.progress.completed ?? []
  const next = order.find((id) => !completed.includes(id))
  const speaking = speakingTotals(data?.speaking ?? {}, today)

  return (
    <>
      <header>
        <h1>Mozhi</h1>
        <LanguagePickers />
      </header>

      {applyUpdate && (
        <div class="card banner">
          {tr('update_ready')}
          <button onClick={applyUpdate}>{tr('update_now')}</button>
        </div>
      )}
      {!deps.store.persistent && <p class="card warn">{tr('not_saved')}</p>}

      <section class="hero">
        <TapBuddy mood={mood} badges={data?.profile.badges ?? []} />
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
          {data && !next && <p class="card">{tr('all_done')}</p>}
          <button class="big" onClick={() => go({ name: 'today' })}>
            <span aria-hidden="true">▶ </span>
            {tr('start_today')}
          </button>

          {data && <Goals log={data.speaking} profile={data.profile} done={completed.length} total={order.length} />}
          {data && <WeekChart log={data.speaking} today={today} />}

          {app.voice === false && (
            <div class="card warn">
              <strong>{tr('no_voice_title', { lang: tr(`lang_${settings.target}`) })}</strong>
              <p>{tr('no_voice_intro')}</p>
              <VoiceHelp />
            </div>
          )}
          {data && (completed.length > 0 || data.profile.points > 0) && backupIsOld(settings.lastBackupAt, deps.now()) && (
            <div class="card warn banner">
              <span>{tr('backup_reminder')}</span>
              <button onClick={() => go({ name: 'me' })}>{tr('save_backup')}</button>
            </div>
          )}

          {install && (
            <button class="plain" onClick={install}>
              <span aria-hidden="true">📲 </span>
              {tr('install_app')}
            </button>
          )}
          <Compare />
          {data && <Mission profile={data.profile} completed={completed} />}

          <h2>{tr('more_practice')}</h2>
          <div class="tiles">
            <button onClick={() => go({ name: 'travel' })}>
              <span aria-hidden="true">🎧 </span>
              {tr('travel')}
            </button>
            <button onClick={() => go({ name: 'stories' })}>
              <span aria-hidden="true">📖 </span>
              {tr('stories')}
            </button>
            <button onClick={() => go({ name: 'swap' })}>
              <span aria-hidden="true">🧩 </span>
              {tr('swap')}
            </button>
            <button onClick={() => go({ name: 'sayings' })}>
              <span aria-hidden="true">👅 </span>
              {tr('sayings')}
            </button>
            <button onClick={() => go({ name: 'photos' })}>
              <span aria-hidden="true">📷 </span>
              {tr('photos')}
            </button>
            <button onClick={() => go({ name: 'shadow' })}>
              <span aria-hidden="true">🗣️ </span>
              {tr('shadow')}
            </button>
            <button onClick={() => go({ name: 'loop' })}>
              <span aria-hidden="true">🔁 </span>
              {tr('loop')}
            </button>
            {course.cousins.length > 0 && (
              <button onClick={() => go({ name: 'cousins' })}>
                <span aria-hidden="true">👪 </span>
                {tr('cousins')}
              </button>
            )}
            {course.life && (
              <button onClick={() => go({ name: 'life' })}>
                <span aria-hidden="true">🪪 </span>
                {tr('my_life')}
              </button>
            )}
            {course.lessons.some((l) => l.steps.some((s) => s.type === 'roleplay')) && (
              <button onClick={() => go({ name: 'pass' })}>
                <span aria-hidden="true">🤝 </span>
                {tr('pass_phone')}
              </button>
            )}
            {course.script && (
              <button onClick={() => go({ name: 'letters' })}>
                <span aria-hidden="true">🔤 </span>
                {tr('letters')}
              </button>
            )}
            {course.dialogues.length > 0 && (
              <button onClick={() => go({ name: 'listening' })}>
                <span aria-hidden="true">👂 </span>
                {tr('listening')}
              </button>
            )}
            {course.phrases.length > 0 && (
              <button onClick={() => go({ name: 'phrases' })}>
                <span aria-hidden="true">🆘 </span>
                {tr('need_now')}
              </button>
            )}
            <button onClick={() => go({ name: 'words' })}>
              <span aria-hidden="true">✏️ </span>
              {tr('my_words')}
            </button>
            {course.culture.length > 0 && (
              <button onClick={() => go({ name: 'culture' })}>
                <span aria-hidden="true">🌍 </span>
                {tr('culture')}
              </button>
            )}
          </div>

          <h2>{tr('map_title')}</h2>
          <ol class="map">
            {course.lessons.map((lesson, i) => {
              const status = lessonState(lesson.id, order, completed)
              return [
                lesson.level !== course.lessons[i - 1]?.level && (
                  <li key={lesson.level} class="level">
                    <h3>{tr('level_heading', { level: lesson.level })}</h3>
                  </li>
                ),
                <li key={lesson.id} data-state={status}>
                  <button disabled={status === 'locked'} onClick={() => go({ name: 'lesson', id: lesson.id })}>
                    <span class="icon" aria-hidden="true">
                      {status === 'locked' ? '🔒' : STOPS[i % STOPS.length]}
                    </span>
                    <span class="title">{lesson.title}</span>
                    <span class="state">{tr(`stop_${status}`)}</span>
                  </button>
                </li>,
              ]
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

const backupIsOld = (last: string | null, now: Date) =>
  last === null || now.getTime() - Date.parse(last) > 7 * 86_400_000

/** The buddy cheers after study today and sulks a little after a skipped day. */
function moodFor(lastStudy: string | null, today: string): Mood {
  if (lastStudy === null) return 'happy'
  if (lastStudy === today) return 'cheer'
  const gap = (Date.parse(today) - Date.parse(lastStudy)) / 86_400_000
  return gap > 1 ? 'sulk' : 'happy'
}
