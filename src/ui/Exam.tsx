import { useState } from 'preact/hooks'
import { useApp, useLoad } from './context.ts'
import { LevelTest } from './LevelTest.tsx'
import { SpeakingPractice } from './SpeakingPractice.tsx'

export function Exam() {
  const { deps, settings, course, tr } = useApp()
  const [testing, setTesting] = useState(false)
  const [practising, setPractising] = useState(false)
  const progress = useLoad(() => deps.store.getCourse(settings.target), [settings.target, testing])
  const unlocked =
    !!course && !!progress && course.lessons.every((l) => l.level !== 'A0' || progress.completed.includes(l.id))

  if (testing) return <LevelTest onDone={() => setTesting(false)} />
  if (practising && course?.exam) return <SpeakingPractice pack={course.exam} onBack={() => setPractising(false)} />

  return (
    <>
      <h2>{tr('exam_room')}</h2>
      <div class="card">
        <button class="big" disabled={!unlocked} onClick={() => setTesting(true)}>
          {tr('level_test')}
        </button>
        <p>{tr(unlocked ? 'level_test_intro' : 'level_test_locked')}</p>
      </div>
      {course?.exam && (
        <div class="card">
          <button class="big" onClick={() => setPractising(true)}>
            {tr('speaking_practice', { name: course.exam.name })}
          </button>
          <p class="small">{tr('practice_only')}</p>
        </div>
      )}
      {/* Deliberately does nothing: there is no AI in this version. */}
      <div class="card">
        <button class="big" disabled>
          {tr('ai_test')}
        </button>
        <p class="small">{tr('ai_test_note')}</p>
      </div>
      {!course?.exam && <p class="card">{tr('exam_packs')}</p>}
    </>
  )
}
