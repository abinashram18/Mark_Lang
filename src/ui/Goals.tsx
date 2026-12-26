import { useRef, useState } from 'preact/hooks'
import { localDate, minutes, speakingTotals, WEEK_GOAL, weekDays } from '../core/progress.ts'
import type { Profile } from '../store/store.ts'
import { useApp } from './context.ts'
import { MascotArt, chosenMascot } from './mascot/Mascot.tsx'
import { Icon } from './icons.tsx'
import { Art } from './art.tsx'

/** Today's speaking goal, the weekly challenge and the picture to share. */
export function Goals({ log, profile, done, total }: { log: Record<string, number>; profile: Profile; done: number; total: number }) {
  const { deps, settings, tr } = useApp()
  const today = localDate(deps.now())
  const { today: spoken, week } = speakingTotals(log, today)
  const goal = settings.goalMinutes * 60
  const days = weekDays(log, today)
  const bird = useRef<HTMLDivElement>(null)
  const [failed, setFailed] = useState(false)
  const buddy = chosenMascot(settings.mascot, today)

  /** The 3D friend where the phone can draw it, else the flat drawing. */
  async function buddyPicture(): Promise<string | HTMLCanvasElement> {
    if (typeof WebGLRenderingContext !== 'undefined') {
      try {
        const { snapshot } = await import('./mascot/three/scene.ts')
        return snapshot({ id: buddy, badges: profile.badges })
      } catch {
        // No graphics chip: the drawing below is used.
      }
    }
    return new XMLSerializer().serializeToString(bird.current!.querySelector('svg')!)
  }

  async function shareProgress() {
    setFailed(false)
    try {
      const blob = await deps.picture({
        buddy: await buddyPicture(),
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
        <Art name="target" />
        {tr('goal_progress', { n: minutes(spoken), goal: settings.goalMinutes })}
      </p>
      <progress value={Math.min(spoken, goal)} max={goal} aria-label={tr('daily_goal')} />
      {spoken >= goal && <p>{tr('goal_done')}</p>}
      <p>
        <Art name="trophy" />
        {tr('week_challenge', { n: days })}
      </p>
      {days >= WEEK_GOAL && <p>{tr('week_done')}</p>}
      <button class="plain" onClick={() => void shareProgress()}>
        <Icon name="share" />
        {tr('share_progress')}
      </button>
      {failed && <p role="status">{tr('share_failed')}</p>}
      <div ref={bird} hidden>
        <MascotArt id={buddy} mood="cheer" badges={profile.badges} label={tr(`mascot_${buddy}`)} />
      </div>
    </div>
  )
}
