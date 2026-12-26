import { useState } from 'preact/hooks'
import { awardPoints, localDate, ofTheDay } from '../core/progress.ts'
import type { Profile } from '../store/store.ts'
import { useApp } from './context.ts'
import { Icon } from './icons.tsx'

/** One thing to say to a real person today. */
export function Mission({ profile, completed }: { profile: Profile; completed: string[] }) {
  const { deps, course, tr, say } = useApp()
  const today = localDate(deps.now())
  const [justDone, setJustDone] = useState(false)
  if (!course) return null
  // Lines the learner has met; before the first lesson is done, the first lesson's lines.
  const met = course.lessons.filter((l) => completed.includes(l.id))
  const ids = (met.length ? met : course.lessons.slice(0, 1)).flatMap((l) => l.lineIds)
  const line = course.line(ofTheDay(ids, today))
  const done = justDone || profile.missionDay === today

  async function finish() {
    const now = await deps.store.getProfile()
    if (now.missionDay !== today) await deps.store.saveProfile({ ...awardPoints(now, 'mission'), missionDay: today })
    setJustDone(true)
  }

  return (
    <div class="card mission">
      <strong>{tr('mission_title')}</strong>
      <p class="small">{tr('mission_say')}</p>
      <p class="native">{line.native}</p>
      <p class="pron">{line.pron}</p>
      <p class="meaning">{line.meaning}</p>
      <div class="row">
        <button onClick={() => void say(line)}>
          <Icon name="speaker" />
          {tr('play')}
        </button>
        {!done && <button onClick={() => void finish()}>{tr('mission_done_button')}</button>}
      </div>
      {done && <p role="status">{tr('mission_done')}</p>}
    </div>
  )
}
