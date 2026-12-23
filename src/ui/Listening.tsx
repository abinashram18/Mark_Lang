import { useEffect, useRef, useState } from 'preact/hooks'
import type { Dialogue } from '../content/types.ts'
import { awardPoints } from '../core/progress.ts'
import { shuffle } from '../core/shuffle.ts'
import { useApp } from './context.ts'
import { LineCard } from './exercises/LineCard.tsx'

const SLOW = 0.6

/** Short conversations to understand by ear. The words stay hidden until the questions are answered. */
export function Listening() {
  const { base, course, tr } = useApp()
  const [open, setOpen] = useState<Dialogue | null>(null)

  if (!course?.dialogues.length) return <p class="card">{tr('coming_soon_lang')}</p>
  if (open) return <Player key={open.id} dialogue={open} onBack={() => setOpen(null)} />

  return (
    <>
      <h2>{tr('listening')}</h2>
      <p class="card">{tr('listening_intro')}</p>
      <div class="stack">
        {course.dialogues.map((dialogue, i) => (
          <button key={dialogue.id} onClick={() => setOpen(dialogue)}>
            <span aria-hidden="true">👂 </span>
            {i + 1}. {dialogue.title[base]}
          </button>
        ))}
      </div>
    </>
  )
}

function Player({ dialogue, onBack }: { dialogue: Dialogue; onBack(): void }) {
  const { deps, settings, course, base, tr } = useApp()
  const [questions] = useState(() => {
    const all = [...new Set(course!.lessons.flatMap((l) => l.lineIds.map((id) => l.line(id).meaning)))]
    return dialogue.ask.map((turn) => {
      const right = dialogue.turns[turn].meaning
      const wrong = shuffle(all.filter((m) => m !== right), deps.random).slice(0, 3)
      return { turn, right, options: shuffle([right, ...wrong], deps.random) }
    })
  })
  const [answers, setAnswers] = useState<string[]>([])
  const playing = useRef(0)
  useEffect(() => () => void (playing.current = -1), [])

  async function play(rate: number) {
    const run = playing.current + 1
    playing.current = run
    for (const line of dialogue.turns) {
      // A second press or leaving the screen ends the first playing.
      if (playing.current !== run) return
      await deps.speaker.say(line, course!.course.ttsTag, rate)
    }
  }

  const finished = answers.length === questions.length
  const right = answers.filter((answer, i) => answer === questions[i].right).length

  async function answer(option: string) {
    setAnswers([...answers, option])
    if (option !== questions[answers.length].right) return
    await deps.store.saveProfile(awardPoints(await deps.store.getProfile(), 'correct'))
  }

  return (
    <>
      <h2>{dialogue.title[base]}</h2>
      <div class="row">
        <button onClick={() => void play(settings.voiceRate)}>
          <span aria-hidden="true">🔊 </span>
          {tr('listen_normal')}
        </button>
        <button onClick={() => void play(SLOW)}>
          <span aria-hidden="true">🐢 </span>
          {tr('listen_slow')}
        </button>
      </div>
      {!finished ? (
        <>
          <p class="card">{tr('listen_question', { n: questions[answers.length].turn + 1 })}</p>
          <div class="stack">
            {questions[answers.length].options.map((option) => (
              <button key={option} onClick={() => void answer(option)}>
                {option}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p role="status">{tr('test_score', { n: right, total: questions.length })}</p>
          {questions.map((q, i) => (
            <p key={i} class="small">
              {q.turn + 1}. {q.right} {answers[i] === q.right ? '✓' : '✗'}
            </p>
          ))}
          {dialogue.turns.map((line, i) => (
            <LineCard key={i} line={line} />
          ))}
        </>
      )}
      <button class="plain" onClick={onBack}>
        {tr('listening_all')}
      </button>
    </>
  )
}
