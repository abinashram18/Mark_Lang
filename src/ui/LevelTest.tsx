import { useMemo, useRef, useState } from 'preact/hooks'
import { buildLevelTest, passed } from '../core/levelTest.ts'
import { addBadges, localDate, recordStudy } from '../core/progress.ts'
import { useApp } from './context.ts'
import { LineCard } from './exercises/LineCard.tsx'
import { Mascot } from './mascot/Mascot.tsx'

/** No hints until the end, like a real test. */
export function LevelTest({ onDone }: { onDone(): void }) {
  const { deps, settings, course, tr } = useApp()
  const questions = useMemo(() => buildLevelTest(course!.lessons.filter((l) => l.level === 'A0'), deps.random), [])
  const [at, setAt] = useState(0)
  const [right, setRight] = useState(0)
  const answered = useRef(-1)
  const question = questions[at]

  async function finish(score: number) {
    if (!passed(score, questions.length)) return
    const { store } = deps
    const progress = await store.getCourse(settings.target)
    if (!progress.testsPassed.includes('A0')) {
      await store.saveCourse({ ...progress, testsPassed: [...progress.testsPassed, 'A0'] })
    }
    const profile = recordStudy(await store.getProfile(), localDate(deps.now()))
    await store.saveProfile(addBadges(profile, { lessonsDone: progress.completed.length, levelPassed: 'A0' }))
  }

  function answer(lineId: string) {
    if (answered.current >= at) return
    answered.current = at
    const score = right + (lineId === question.lineId ? 1 : 0)
    setRight(score)
    setAt(at + 1)
    if (at + 1 === questions.length) void finish(score)
  }

  if (!question) {
    const ok = passed(right, questions.length)
    return (
      <div class={`card ${ok ? 'good' : 'warn'}`}>
        <Mascot mood={ok ? 'cheer' : 'think'} badges={ok ? ['a0-passed'] : []} />
        <h2>{tr(ok ? 'test_passed' : 'test_failed')}</h2>
        <p>{tr('test_score', { n: right, total: questions.length })}</p>
        <button class="big" onClick={onDone}>
          {tr('done')}
        </button>
      </div>
    )
  }

  return (
    <>
      <h2>{tr('level_test')}</h2>
      <p class="small">{tr('step_count', { n: at + 1, total: questions.length })}</p>
      <LineCard key={question.lineId} line={course!.line(question.lineId)} hideMeaning />
      <div class="stack">
        {question.options.map((id) => (
          <button key={`${at}-${id}`} onClick={() => answer(id)}>
            {course!.line(id).meaning}
          </button>
        ))}
      </div>
    </>
  )
}
