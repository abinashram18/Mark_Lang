import { useEffect, useState } from 'preact/hooks'
import { dailyPlan, localDate, speakingTotals } from '../core/progress.ts'
import { dueCards } from '../core/srs.ts'
import { useApp, useKept, useLoad } from './context.ts'
import { Mascot } from './mascot/Mascot.tsx'
import { LessonPlayer } from './LessonPlayer.tsx'
import { findLine } from './lines.ts'
import { Play } from './Play.tsx'
import { Review } from './Review.tsx'

type Stage = 'review' | 'lesson' | 'game' | 'recap'
interface Plan {
  review: string[]
  lesson: string | null
  game: 'echo' | 'twins'
  startPoints: number
}

/** One sitting: review what is due, learn the next lesson, play, and look back. */
export function Today({ onExit }: { onExit(): void }) {
  const { deps, settings, course, tr } = useApp()
  const [plan, setPlan] = useState<Plan | null>(null)
  const [stage, setStage] = useState<Stage>('review')
  const [left, keep] = useKept<{ date: string; lang: string; plan: Plan; stage: Stage } | null>('today', null)

  useEffect(() => {
    if (plan) keep({ date: localDate(deps.now()), lang: settings.target, plan, stage })
  }, [plan, stage])

  useEffect(() => {
    void (async () => {
      if (!course) return
      const { store } = deps
      // Closed in the middle of today's sitting: carry on from there.
      if (left && left.date === localDate(deps.now()) && left.lang === settings.target) {
        const done = (await store.getCourse(settings.target)).completed
        setPlan(left.plan)
        setStage(left.stage === 'lesson' && done.includes(left.plan.lesson!) ? 'game' : left.stage)
        return
      }
      const words = await store.getWords(settings.target)
      const cards = (await store.getCards(settings.target)).filter((c) => findLine(course, c.id, words))
      const progress = await store.getCourse(settings.target)
      const made = dailyPlan({
        due: dueCards(cards, deps.now()),
        order: course.lessons.map((l) => l.id),
        completed: progress.completed,
        today: localDate(deps.now()),
      })
      setPlan({ ...made, startPoints: (await store.getProfile()).points })
      setStage(made.review.length > 0 ? 'review' : made.lesson ? 'lesson' : 'game')
    })()
  }, [])

  if (!plan) return <p>{tr('loading')}</p>
  const afterReview: Stage = plan.lesson ? 'lesson' : 'game'

  if (stage === 'review') return <Review lineIds={plan.review} onDone={() => setStage(afterReview)} />
  if (stage === 'lesson') return <LessonPlayer lessonId={plan.lesson!} inFlow onExit={() => setStage('game')} />
  if (stage === 'game') {
    return (
      <>
        <h2>{tr('game_title')}</h2>
        <Play game={plan.game} onDone={() => setStage('recap')} />
        <button class="plain" onClick={() => setStage('recap')}>
          {tr('skip_game')}
        </button>
      </>
    )
  }
  return <Recap startPoints={plan.startPoints} onExit={onExit} />
}

function Recap({ startPoints, onExit }: { startPoints: number; onExit(): void }) {
  const { deps, tr } = useApp()
  const data = useLoad(
    async () => ({ profile: await deps.store.getProfile(), speaking: await deps.store.getSpeaking() }),
    [],
  )
  if (!data) return null
  const seconds = speakingTotals(data.speaking, localDate(deps.now())).today
  return (
    <div class="card good">
      <Mascot mood="sleep" badges={data.profile.badges} />
      <h2>{tr('recap_title')}</h2>
      <p>{tr('points_earned', { n: data.profile.points - startPoints })}</p>
      <p>{tr('speaking_today', { n: String(Math.round(seconds / 6) / 10) })}</p>
      <p>{tr('streak', { n: data.profile.streak })}</p>
      <button class="big" onClick={onExit}>
        {tr('back_home')}
      </button>
    </div>
  )
}
