import { useEffect, useState } from 'preact/hooks'
import { countableSeconds } from '../../core/progress.ts'
import { useApp } from '../context.ts'
import { LineCard } from './LineCard.tsx'
import { Record } from './Record.tsx'
import type { ExerciseProps } from './types.ts'

/** Hear a line, say it, compare, and judge yourself. */
export function Listen({ step, lesson, onDone }: ExerciseProps<'listen'>) {
  const { tr, say } = useApp()
  const line = lesson.line(step.line)
  const [seconds, setSeconds] = useState(0)
  const [noMic, setNoMic] = useState(false)

  useEffect(() => void say(line), [])

  const rate = (correct: boolean) => onDone({ lines: [{ lineId: line.id, correct }], speakingSeconds: seconds })

  return (
    <>
      <h2>{tr('listen_title')}</h2>
      <LineCard line={line} />
      <Record line={line} onTake={(take) => setSeconds((s) => s + countableSeconds(take.seconds))} onFail={() => setNoMic(true)} />
      {noMic ? (
        <button class="big" onClick={() => rate(true)}>
          {tr('said_it')}
        </button>
      ) : (
        <div class="row">
          <button class="rate-good" onClick={() => rate(true)}>
            {tr('rate_good')}
          </button>
          <button class="rate-again" onClick={() => rate(false)}>
            {tr('rate_again')}
          </button>
        </div>
      )}
    </>
  )
}
