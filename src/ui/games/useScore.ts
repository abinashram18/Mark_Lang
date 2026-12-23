import { useState } from 'preact/hooks'
import { addBadges, awardPoints, localDate, recordStudy } from '../../core/progress.ts'
import { useApp } from '../context.ts'

/** Points during a game, and a study day when it ends. */
export function useScore() {
  const { deps, settings } = useApp()
  const [points, setPoints] = useState(0)

  async function score(correct: boolean, last: boolean) {
    const { store } = deps
    const before = await store.getProfile()
    let profile = awardPoints(before, correct ? 'correct' : 'attempt')
    if (last) {
      const { completed } = await store.getCourse(settings.target)
      profile = addBadges(recordStudy(profile, localDate(deps.now())), { lessonsDone: completed.length })
    }
    await store.saveProfile(profile)
    setPoints((n) => n + profile.points - before.points)
  }

  return { points, score }
}
