import { useState } from 'preact/hooks'
import type { Line } from '../../content/types.ts'
import { checkAnswer, normalise, type Verdict } from '../../core/answer.ts'
import { useApp } from '../context.ts'
import { Feedback } from './Feedback.tsx'
import { LineCard } from './LineCard.tsx'
import type { LineResult } from './types.ts'

/** A typed answer: check it, show a good answer, and let the learner disagree. */
export function AnswerBox({
  line,
  mistakes,
  notes,
  onResult,
}: {
  line: Line
  mistakes?: { answer: string; note: string }[]
  notes: Record<string, string>
  onResult(result: LineResult): void
}) {
  const { tr } = useApp()
  const [text, setText] = useState('')
  const [verdict, setVerdict] = useState<Verdict | null>(null)
  const [disputed, setDisputed] = useState(false)
  const note = verdict?.kind === 'mistake' ? notes[verdict.note] : undefined

  const submit = (event: Event) => {
    event.preventDefault()
    if (!verdict && normalise(text)) setVerdict(checkAnswer(text, line, mistakes))
  }

  return (
    <form onSubmit={submit}>
      <input
        type="text"
        aria-label={tr('type_here')}
        placeholder={tr('type_here')}
        autocomplete="off"
        autocapitalize="off"
        spellcheck={false}
        value={text}
        readOnly={verdict !== null}
        onInput={(e) => setText(e.currentTarget.value)}
      />
      {!verdict ? (
        <button type="submit" class="big" disabled={!normalise(text)}>
          {tr('check')}
        </button>
      ) : (
        <Feedback
          ok={verdict.kind === 'correct'}
          onNext={() =>
            onResult({
              lineId: line.id,
              correct: verdict.kind === 'correct',
              given: verdict.kind === 'correct' ? undefined : text.trim(),
              note,
              disputed: disputed || undefined,
            })
          }
        >
          {note && <p>{note}</p>}
          {verdict.kind === 'unknown' && <p>{tr('right_answer')}</p>}
          <LineCard line={line} />
          {verdict.kind === 'unknown' &&
            (disputed ? (
              <p>{tr('saved_for_check')}</p>
            ) : (
              <button type="button" class="plain" onClick={() => setDisputed(true)}>
                {tr('think_mine_right')}
              </button>
            ))}
        </Feedback>
      )}
    </form>
  )
}
