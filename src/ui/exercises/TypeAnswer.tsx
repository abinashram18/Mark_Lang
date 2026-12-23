import { useApp } from '../context.ts'
import { AnswerBox } from './AnswerBox.tsx'
import type { ExerciseProps } from './types.ts'

export function TypeAnswer({ step, lesson, onDone }: ExerciseProps<'type'>) {
  const { tr, settings } = useApp()
  const line = lesson.line(step.line)
  return (
    <>
      <h2>{tr(settings.target === 'en' ? 'type_this_en' : 'type_this', { lang: tr(`lang_${settings.target}`) })}</h2>
      <p class="card">{line.meaning}</p>
      <AnswerBox
        line={line}
        mistakes={step.mistakes}
        notes={lesson.notes}
        onResult={(result) => onDone({ lines: [result], speakingSeconds: 0 })}
      />
    </>
  )
}
