import { useState } from 'preact/hooks'
import { countableSeconds } from '../../core/progress.ts'
import { useApp } from '../context.ts'
import { AnswerBox } from './AnswerBox.tsx'
import { LineCard } from './LineCard.tsx'
import { Record } from './Record.tsx'
import type { ExerciseProps, LineResult } from './types.ts'

/** Change one part of a sentence: say it, then type it. */
export function Drill({ step, lesson, onDone }: ExerciseProps<'drill'>) {
  const { tr } = useApp()
  const [at, setAt] = useState(0)
  const [results, setResults] = useState<LineResult[]>([])
  const [seconds, setSeconds] = useState(0)
  const swap = step.swaps[at]
  const cue = lesson.line(swap.cue)

  function next(result: LineResult) {
    const all = [...results, result]
    if (at + 1 === step.swaps.length) return onDone({ lines: all, speakingSeconds: seconds })
    setResults(all)
    setAt(at + 1)
  }

  return (
    <>
      <h2>{tr('drill_title')}</h2>
      <p class="small">{tr('drill_model')}</p>
      <LineCard line={lesson.line(step.model)} />
      <div class="card warn">
        <p class="small">{tr('swap_with')}</p>
        <p class="native">{cue.native}</p>
        <p class="pron">{cue.pron}</p>
        <p class="meaning">{cue.meaning}</p>
      </div>
      <p>{tr('say_then_type')}</p>
      <Record key={`r${at}`} onTake={(take) => setSeconds((s) => s + countableSeconds(take.seconds))} />
      <AnswerBox key={`a${at}`} line={lesson.line(swap.answer)} notes={lesson.notes} onResult={next} />
    </>
  )
}
