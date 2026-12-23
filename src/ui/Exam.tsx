import { useState } from 'preact/hooks'
import { useApp, useLoad } from './context.ts'
import { LevelTest } from './LevelTest.tsx'

export function Exam() {
  const { deps, settings, course, tr } = useApp()
  const [testing, setTesting] = useState(false)
  const progress = useLoad(() => deps.store.getCourse(settings.target), [settings.target, testing])
  const unlocked =
    !!course && !!progress && course.lessons.every((l) => l.level !== 'A0' || progress.completed.includes(l.id))

  if (testing) return <LevelTest onDone={() => setTesting(false)} />

  return (
    <>
      <h2>{tr('exam_room')}</h2>
      <div class="card">
        <button class="big" disabled={!unlocked} onClick={() => setTesting(true)}>
          {tr('level_test')}
        </button>
        <p>{tr(unlocked ? 'level_test_intro' : 'level_test_locked')}</p>
      </div>
      {/* Deliberately does nothing: there is no AI in this version. */}
      <div class="card">
        <button class="big" disabled>
          {tr('ai_test')}
        </button>
        <p class="small">{tr('ai_test_note')}</p>
      </div>
      <p class="card">{tr('exam_packs')}</p>
    </>
  )
}
