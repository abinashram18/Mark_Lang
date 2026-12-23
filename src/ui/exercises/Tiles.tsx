import { useMemo, useState } from 'preact/hooks'
import { checkAnswer } from '../../core/answer.ts'
import { shuffle } from '../../core/shuffle.ts'
import { useApp } from '../context.ts'
import { Dispute } from './Dispute.tsx'
import { Feedback } from './Feedback.tsx'
import { LineCard } from './LineCard.tsx'
import type { ExerciseProps } from './types.ts'

const words = (sentence: string) => sentence.replace(/[।॥?!.,]/g, ' ').split(/\s+/).filter(Boolean)

export function Tiles({ step, lesson, onDone }: ExerciseProps<'tiles'>) {
  const { tr, deps } = useApp()
  const line = lesson.line(step.line)
  const tiles = useMemo(() => shuffle([...words(line.native), ...step.extra], deps.random), [step])
  // Tiles are tracked by position, because a word can appear twice.
  const [chosen, setChosen] = useState<number[]>([])
  const [checked, setChecked] = useState(false)
  const [disputed, setDisputed] = useState(false)
  const answer = chosen.map((i) => tiles[i]).join(' ')
  const correct = checkAnswer(answer, line).kind === 'correct'

  return (
    <>
      <h2>{tr('build_sentence')}</h2>
      <p class="card">{line.meaning}</p>
      <div class="row card" aria-label={tr('build_sentence')}>
        {chosen.map((i) => (
          <button key={i} disabled={checked} onClick={() => setChosen(chosen.filter((j) => j !== i))}>
            {tiles[i]}
          </button>
        ))}
      </div>
      <div class="row">
        {tiles.map((word, i) =>
          chosen.includes(i) ? null : (
            <button key={i} disabled={checked} onClick={() => setChosen([...chosen, i])}>
              {word}
            </button>
          ),
        )}
      </div>
      {!checked ? (
        <button class="big" disabled={chosen.length === 0} onClick={() => setChecked(true)}>
          {tr('check')}
        </button>
      ) : (
        <Feedback
          ok={correct}
          onNext={() =>
            onDone({
              lines: [{ lineId: line.id, correct, given: correct ? undefined : answer, disputed: disputed || undefined }],
              speakingSeconds: 0,
            })
          }
        >
          <LineCard line={line} />
          {!correct && <Dispute disputed={disputed} onDispute={() => setDisputed(true)} />}
        </Feedback>
      )}
    </>
  )
}
