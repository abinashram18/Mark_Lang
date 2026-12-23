import { useMemo, useState } from 'preact/hooks'
import { shuffle } from '../../core/shuffle.ts'
import { useApp } from '../context.ts'
import { Feedback } from './Feedback.tsx'
import { LineCard } from './LineCard.tsx'
import type { ExerciseProps } from './types.ts'

export function Choice({ step, lesson, onDone }: ExerciseProps<'choice'>) {
  const { tr, deps } = useApp()
  const line = lesson.line(step.line)
  const options = useMemo(() => shuffle([line, ...step.wrong.map(lesson.line)], deps.random), [step])
  const [picked, setPicked] = useState<string | null>(null)
  const correct = picked === line.id

  const finish = () =>
    onDone({
      lines: [{ lineId: line.id, correct, given: correct ? undefined : lesson.line(picked!).native }],
      speakingSeconds: 0,
    })

  return (
    <>
      <h2>{tr('what_means')}</h2>
      <LineCard line={line} hideMeaning={picked === null} />
      <div class="stack">
        {options.map((option) => (
          <button
            key={option.id}
            class={picked === option.id ? 'chosen' : undefined}
            disabled={picked !== null}
            onClick={() => setPicked((already) => already ?? option.id)}
          >
            {option.meaning}
          </button>
        ))}
      </div>
      {picked !== null && <Feedback ok={correct} onNext={finish} />}
    </>
  )
}
