import { useRef, useState } from 'preact/hooks'
import { localDate, minutes, speakingTotals, WEEK_GOAL, weekDays } from '../core/progress.ts'
import type { Profile } from '../store/store.ts'
import { useApp } from './context.ts'
import { Mascot } from './mascot/Mascot.tsx'

/** Today's speaking goal, the weekly challenge and the picture to share. */
export function Goals({ log, profile, done, total }: { log: Record<string, number>; profile: Profile; done: number; total: number }) {
  const { deps, settings, tr } = useApp()
  const today = localDate(deps.now())
  const { today: spoken, week } = speakingTotals(log, today)
  const goal = settings.goalMinutes * 60
  const days = weekDays(log, today)
  const bird = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)

  async function shareProgress() {
    setFailed(false)
    try {
      const blob = await deps.picture({
        buddy: new XMLSerializer().serializeToString(bird.current!.querySelector('svg')!),
        title: tr('card_title', { lang: tr(`lang_${settings.target}`) }),
        lines: [
          tr('streak', { n: profile.streak }),
          tr('points', { n: profile.points }),
          tr('card_week', { n: minutes(week) }),
          tr('card_lessons', { n: done, total }),
        ],
      })
      deps.share(`mozhi-progress-${today}.png`, blob)
    } catch {
      setFailed(true)
    }
  }

  return (
    <div class="card goals">
      <p>
        <span aria-hidden="true">🎯 </span>
        {tr('goal_progress', { n: minutes(spoken), goal: settings.goalMinutes })}
      </p>
      <progress value={Math.min(spoken, goal)} max={goal} aria-label={tr('daily_goal')} />
      {spoken >= goal && <p>{tr('goal_done')}</p>}
      <p>
        <span aria-hidden="true">🏆 </span>
        {tr('week_challenge', { n: days })}
      </p>
      {days >= WEEK_GOAL && <p>{tr('week_done')}</p>}
      <button class="plain" onClick={() => void shareProgress()}>
        <span aria-hidden="true">📤 </span>
        {tr('share_progress')}
      </button>
      {failed && <p role="status">{tr('share_failed')}</p>}
      <div ref={bird} hidden>
        <Mascot mood="cheer" badges={profile.badges} />
      </div>
    </div>
  )
}
