import { useEffect, useState } from 'preact/hooks'
import { addBadges, lessonState, localDate, minutes, speakingTotals, weekDays } from '../core/progress.ts'
import type { View } from './App.tsx'
import { Compare } from './Compare.tsx'
import { Goals } from './Goals.tsx'
import { Mission } from './Mission.tsx'
import { useApp, useLoad } from './context.ts'
import { TapBuddy, type Mood } from './mascot/Mascot.tsx'
import { LanguagePickers, VoiceHelp } from './parts.tsx'
import { WeekChart } from './WeekChart.tsx'
import { Icon } from './icons.tsx'
import { Art, lessonArt } from './art.tsx'
import { Mark } from './Mark.tsx'
import { VoiceWave } from './VoiceWave.tsx'
import type { Profile } from '../store/store.ts'
import type { StringKey } from '../i18n/index.ts'
import type { TargetLang } from '../content/types.ts'

/** The first letter of each language, which stands behind the buddy. */
const FIRST_LETTER: Record<TargetLang, string> = { hi: 'अ', en: 'A', ta: 'அ', ml: 'അ', te: 'అ', kn: 'ಅ', de: 'Ä', fr: 'É' }

export function Home({ go }: { go(view: View): void }) {
  const app = useApp()
  const { deps, settings, course, tr } = app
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

  const order = course?.lessons.map((l) => l.id) ?? []
  const completed = data?.progress.completed ?? []
  const next = order.find((id) => !completed.includes(id))
  const nextAt = next ? order.indexOf(next) : -1
  const levels = [...new Set(course?.lessons.map((l) => l.level))]
  const speaking = speakingTotals(data?.speaking ?? {}, today)

  return (
    <>
      <header class="top">
        <div class="brand">
          <Mark />
          <h1>Mozhi</h1>
          <div class="chips">
            <span>
              <Art name="fire" />
              {tr('streak', { n: data?.profile.streak ?? 0 })}
            </span>
            <span>
              <Art name="star" />
              {tr('points', { n: data?.profile.points ?? 0 })}
            </span>
          </div>
        </div>
        <LanguagePickers />
      </header>

      {applyUpdate && (
        <div class="card banner">
          {tr('update_ready')}
          <button onClick={applyUpdate}>{tr('update_now')}</button>
        </div>
      )}
      {!deps.store.persistent && <p class="card warn">{tr('not_saved')}</p>}

      <section class="today">
        <div class="stage">
          <span class="letter" aria-hidden="true" data-letter={FIRST_LETTER[settings.target]} />
          <TapBuddy mood={mood} badges={data?.profile.badges ?? []} />
        </div>
        {course && (
          <>
            <p class="today-title">
              {nextAt >= 0 ? tr('lesson_n', { n: nextAt + 1, title: course.lessons[nextAt].title }) : data ? tr('all_done') : ''}
            </p>
            <VoiceWave lessons={order} completed={completed} label={tr('map_title')} />
            {data && <p class="rest">{restLine(data.profile, today, tr)}</p>}
            <button class="big" onClick={() => go({ name: 'today' })}>
              <Icon name="play" />
              {tr('start_today')}
            </button>
          </>
        )}
      </section>

      {!course ? (
        <p class="card">{tr('coming_soon_lang')}</p>
      ) : (
        <>
          <div class="quick">
            <button onClick={() => go({ name: 'search' })}>
              <Art name="search" />
              {tr('search_title')}
            </button>
            {course.board && (
              <button onClick={() => go({ name: 'board' })}>
                <Art name="reply" />
                {tr('board_title')}
              </button>
            )}
            {course.phrases.length > 0 && (
              <button onClick={() => go({ name: 'phrases' })}>
                <Art name="sos" />
                {tr('need_now')}
              </button>
            )}
          </div>
          {app.voice === false && (
            <div class="card warn">
              <strong>{tr('no_voice_title', { lang: tr(`lang_${settings.target}`) })}</strong>
              <p>{tr('no_voice_intro')}</p>
              <VoiceHelp />
            </div>
          )}
          <h2>{tr('map_title')}</h2>
          {levels.map((level) => {
            const lessons = course.lessons.filter((l) => l.level === level)
            // A level with nothing to open yet stays folded, so the path ahead is not a long grey list.
            const locked = lessons.every((l) => lessonState(l.id, order, completed) === 'locked')
            return (
              <details key={level} class="level" data-level={level} open={!locked}>
                <summary>
                  <h3>{tr('level_heading', { level })}</h3>
                </summary>
                <ol class="map">
                  {lessons.map((lesson) => {
                    const status = lessonState(lesson.id, order, completed)
                    return (
                      <li key={lesson.id} data-state={status}>
                        <button disabled={status === 'locked'} onClick={() => go({ name: 'lesson', id: lesson.id })}>
                          <span class="stop" aria-hidden="true">
                            <Art name={lessonArt(lesson.id)} />
                            <span class="mark">
                              {status === 'locked' ? <Icon name="lock" /> : status === 'done' ? <Icon name="check" /> : order.indexOf(lesson.id) + 1}
                            </span>
                          </span>
                          <span class="title">{lesson.title}</span>
                          <span class="state">{tr(`stop_${status}`)}</span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              </details>
            )
          })}

          <button class="plain" onClick={() => go({ name: 'exam' })}>
            <Art name="gradcap" />
            {tr('exam_room')}
          </button>

          <h2>{tr('more_practice')}</h2>
          <h3 class="group">{tr('group_speak')}</h3>
          <div class="tiles">
            <button onClick={() => go({ name: 'faster' })}>
              <Art name="timer" />
              {tr('faster')}
            </button>
            <button onClick={() => go({ name: 'shadow' })}>
              <Art name="mic" />
              {tr('shadow')}
            </button>
            <button onClick={() => go({ name: 'swap' })}>
              <Art name="swap" />
              {tr('swap')}
            </button>
            <button onClick={() => go({ name: 'stories' })}>
              <Art name="theater" />
              {tr('stories')}
            </button>
            <button onClick={() => go({ name: 'sayings' })}>
              <Art name="tongue" />
              {tr('sayings')}
            </button>
            <button onClick={() => go({ name: 'travel' })}>
              <Art name="bus" />
              {tr('travel')}
            </button>
            {course.lessons.some((l) => l.steps.some((s) => s.type === 'roleplay')) && (
              <button onClick={() => go({ name: 'pass' })}>
                <Art name="mobile" />
                {tr('pass_phone')}
              </button>
            )}
            {course.life && (
              <button onClick={() => go({ name: 'life' })}>
                <Art name="idcard" />
                {tr('my_life')}
              </button>
            )}
          </div>
          <h3 class="group">{tr('group_listen')}</h3>
          <div class="tiles">
            <button onClick={() => go({ name: 'dictation' })}>
              <Art name="keyboard" />
              {tr('dictation')}
            </button>
            <button onClick={() => go({ name: 'loop' })}>
              <Art name="headphones" />
              {tr('loop')}
            </button>
            {course.dialogues.length > 0 && (
              <button onClick={() => go({ name: 'listening' })}>
                <Art name="ear" />
                {tr('listening')}
              </button>
            )}
            {course.script && (
              <button onClick={() => go({ name: 'letters' })}>
                <span class="art glyph-art" aria-hidden="true" data-letter={FIRST_LETTER[settings.target]} />
                {tr('letters')}
              </button>
            )}
            {course.cousins.length > 0 && (
              <button onClick={() => go({ name: 'cousins' })}>
                <Art name="link" />
                {tr('cousins')}
              </button>
            )}
          </div>
          <h3 class="group">{tr('group_words')}</h3>
          <div class="tiles">
            <button onClick={() => go({ name: 'words' })}>
              <Art name="memo" />
              {tr('my_words')}
            </button>
            <button onClick={() => go({ name: 'photos' })}>
              <Art name="camera" />
              {tr('photos')}
            </button>
            {course.culture.length > 0 && (
              <button onClick={() => go({ name: 'culture' })}>
                <Art name="globe" />
                {tr('culture')}
              </button>
            )}
          </div>

          <h2>{tr('your_progress')}</h2>
          <p class="small">{tr('speaking', { today: minutes(speaking.today), week: minutes(speaking.week) })}</p>

          {data && <Goals log={data.speaking} profile={data.profile} done={completed.length} total={order.length} />}
          {data && <WeekChart log={data.speaking} today={today} />}
          <button class="plain" onClick={() => go({ name: 'cando' })}>
            <Art name="target" />
            {tr('cando')}
          </button>

          {data && (completed.length > 0 || data.profile.points > 0) && backupIsOld(settings.lastBackupAt, deps.now()) && (
            <div class="card warn banner">
              <span>{tr('backup_reminder')}</span>
              <button onClick={() => go({ name: 'me' })}>{tr('save_backup')}</button>
            </div>
          )}

          {install && (
            <button class="plain" onClick={install}>
              <Icon name="install" />
              {tr('install_app')}
            </button>
          )}
          <Compare />
          {data && <Mission profile={data.profile} completed={completed} />}
        </>
      )}
    </>
  )
}

const backupIsOld = (last: string | null, now: Date) =>
  last === null || now.getTime() - Date.parse(last) > 7 * 86_400_000

/** Where the learner stands with the rest day: one missed day costs nothing when it is saved. */
function restLine(profile: Profile, today: string, tr: (key: StringKey, vars?: Record<string, number>) => string): string {
  if (!profile.restPass) return tr('rest_in', { n: 7 - (profile.streak % 7) })
  const gap = profile.lastStudy ? (Date.parse(today) - Date.parse(profile.lastStudy)) / 86_400_000 : 0
  return tr(gap === 2 ? 'rest_cover' : 'rest_ready')
}

/** The buddy cheers after study today and sulks a little after a skipped day. */
function moodFor(lastStudy: string | null, today: string): Mood {
  if (lastStudy === null) return 'happy'
  if (lastStudy === today) return 'cheer'
  const gap = (Date.parse(today) - Date.parse(lastStudy)) / 86_400_000
  return gap > 1 ? 'sulk' : 'happy'
}
