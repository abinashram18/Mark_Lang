import { useState } from 'preact/hooks'
import type { Take } from '../../audio/recorder.ts'
import { countableSeconds } from '../../core/progress.ts'
import { useApp } from '../context.ts'
import { LineCard } from './LineCard.tsx'
import { Record } from './Record.tsx'
import type { ExerciseProps } from './types.ts'

/** Speak on a topic, then compare with a good answer and check yourself. */
export function Talk({ step, lesson, onDone }: ExerciseProps<'talk'>) {
  const { tr, deps, settings, update } = useApp()
  const [take, setTake] = useState<Take | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [noMic, setNoMic] = useState(false)
  const [skipped, setSkipped] = useState(false)
  const spoke = take !== null || skipped

  async function done() {
    // Only the latest take is kept, and only when the learner agreed.
    if (take && settings.diaryConsent === 'yes') {
      const at = deps.now()
      await deps.store.saveRecording({
        id: `${lesson.id}:${step.id}:${at.getTime()}`,
        lang: settings.target,
        promptId: `${lesson.id}:${step.id}`,
        at,
        blob: take.blob,
      })
    }
    onDone({ lines: [], speakingSeconds: seconds })
  }

  return (
    <>
      <h2>{tr('talk_title')}</h2>
      <p class="card warn">{lesson.notes[step.prompt]}</p>
      <p class="small">{tr('talk_limit', { n: step.seconds })}</p>
      <Record
        max={step.seconds}
        onTake={(t) => {
          setTake(t)
          setSeconds((s) => s + countableSeconds(t.seconds))
        }}
        onFail={() => setNoMic(true)}
      />
      {noMic && !spoke && (
        <button class="big" onClick={() => setSkipped(true)}>
          {tr('said_it')}
        </button>
      )}
      {spoke && (
        <>
          {take && settings.diaryConsent === 'unasked' && (
            <div class="card warn">
              <p>{tr('keep_question')}</p>
              <div class="row">
                <button onClick={() => void update({ diaryConsent: 'yes' })}>{tr('keep_yes')}</button>
                <button onClick={() => void update({ diaryConsent: 'no' })}>{tr('keep_no')}</button>
              </div>
            </div>
          )}
          <h2>{tr('model_title')}</h2>
          {step.models.map((id) => (
            <LineCard key={id} line={lesson.line(id)} />
          ))}
          <h2>{tr('check_title')}</h2>
          {step.checklist.map((key) => (
            <label key={key} class="checkline">
              <input type="checkbox" />
              <span>{lesson.notes[key]}</span>
            </label>
          ))}
          <button class="big" onClick={() => void done()}>
            {tr('done')}
          </button>
        </>
      )}
    </>
  )
}
