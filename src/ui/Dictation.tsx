import { useEffect, useState } from 'preact/hooks'
import type { Line, LoadedCourse } from '../content/types.ts'
import { checkAnswer, normalise } from '../core/answer.ts'
import { shuffle } from '../core/shuffle.ts'
import { useApp, useLoad } from './context.ts'
import { LineCard } from './exercises/LineCard.tsx'
import { Icon } from './icons.tsx'
import { VoiceHelp } from './parts.tsx'
import { openLessons } from './player.ts'

const HOW_MANY = 8

function pick(course: LoadedCourse, completed: string[], random: () => number): Line[] {
  const ids = openLessons(course, completed).flatMap((l) => l.lineIds)
  return shuffle(ids, random).slice(0, HOW_MANY).map(course.line)
}

/** Hear a line from a lesson you have reached, and type it. */
export function Dictation() {
  const { deps, settings, course, voice, tr, say } = useApp()
  const [lines, setLines] = useState<Line[] | null>(null)
  const [at, setAt] = useState(0)
  const [right, setRight] = useState(0)
  const [text, setText] = useState('')
  const [verdict, setVerdict] = useState<boolean | null>(null)
  const progress = useLoad(() => deps.store.getCourse(settings.target), [settings.target])

  useEffect(() => {
    if (course && progress && !lines) setLines(pick(course, progress.completed, deps.random))
  }, [course, progress])
  const line = lines?.[at]
  useEffect(() => {
    if (line) void say(line)
  }, [line?.id, at])

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  if (!lines) return <p>{tr('loading')}</p>

  function check(event: Event) {
    event.preventDefault()
    if (verdict !== null || !normalise(text) || !line) return
    const ok = checkAnswer(text, line).kind === 'correct'
    setVerdict(ok)
    if (ok) setRight(right + 1)
  }

  function next() {
    setAt(at + 1)
    setText('')
    setVerdict(null)
  }

  function again() {
    setLines(pick(course!, progress!.completed, deps.random))
    setAt(0)
    setRight(0)
    setText('')
    setVerdict(null)
  }

  return (
    <>
      <h2>{tr('dictation')}</h2>
      {!line ? (
        <>
          <p class="card">{tr('dictation_score', { n: right, total: lines.length })}</p>
          <button class="big" onClick={again}>
            {tr('dictation_again')}
          </button>
        </>
      ) : (
        <>
          <p class="small">{tr('step_count', { n: at + 1, total: lines.length })}</p>
          <p class="card">{tr('dictation_help')}</p>
          {voice === false && !line.audio && (
            <div class="card warn">
              <VoiceHelp />
            </div>
          )}
          <button class="hear big" onClick={() => void say(line)}>
            <Icon name="speaker" />
            {tr('play')}
          </button>
          <form onSubmit={check}>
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
            {verdict === null && (
              <button type="submit" class="big" disabled={!normalise(text)}>
                {tr('check')}
              </button>
            )}
          </form>
          {verdict !== null && (
            <>
              <p role="status">
                <strong>{tr(verdict ? 'dictation_right' : 'dictation_wrong')}</strong>
              </p>
              <LineCard line={line} />
              <button class="big" onClick={next}>
                {tr('next')}
              </button>
            </>
          )}
        </>
      )}
    </>
  )
}
