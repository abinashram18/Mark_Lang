import { useEffect, useMemo, useRef, useState } from 'preact/hooks'
import { playSfx } from '../../audio/sfx.ts'
import { makeTwinRounds } from '../../core/games.ts'
import { useApp } from '../context.ts'
import { LineCard } from '../exercises/LineCard.tsx'
import { GameOver } from './GameOver.tsx'
import { useScore } from './useScore.ts'
import { Icon } from '../icons.tsx'

const ROUNDS = 8

/** Hear one of two close sounds, pick it, then say both. */
export function SoundTwins({ pairs, onDone }: { pairs: [string, string][]; onDone(): void }) {
  const { deps, course, settings, tr, say } = useApp()
  const rounds = useMemo(() => makeTwinRounds(pairs, ROUNDS, deps.random), [])
  const [at, setAt] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const { points, score } = useScore()
  const busy = useRef(false)
  const round = rounds[at]

  useEffect(() => {
    if (round) void say(course!.line(round.answer))
  }, [at])

  if (!round) return <GameOver points={points} onDone={onDone} />

  async function next() {
    if (busy.current) return
    busy.current = true
    await score(picked === round.answer, at + 1 === ROUNDS)
    setPicked(null)
    setAt(at + 1)
    busy.current = false
  }

  return (
    <>
      <h2>{tr('twins_title')}</h2>
      <p class="small">{tr('step_count', { n: at + 1, total: ROUNDS })}</p>
      <p>{tr('twins_help')}</p>
      <button class="plain" onClick={() => void say(course!.line(round.answer))}>
        <Icon name="speaker" />
        {tr('play_again')}
      </button>
      <div class="row">
        {round.pair.map((id) => {
          const line = course!.line(id)
          return (
            <button
              key={`${at}-${id}`}
              disabled={picked !== null}
              class={picked === id ? 'chosen' : undefined}
              onClick={() => {
                setPicked(id)
                playSfx(id === round.answer ? 'ok' : 'soft', settings.sound)
              }}
            >
              <span class="choice-native">{line.native}</span> <span class="small">{line.pron}</span>
            </button>
          )
        })}
      </div>
      {picked !== null && (
        <div class={`card ${picked === round.answer ? 'good' : 'bad'}`} role="status">
          <strong>{tr(picked === round.answer ? 'correct' : 'not_quite')}</strong>
          <p>
            {course!.line(round.answer).native} · {course!.line(round.answer).meaning}
          </p>
          <p>{tr('say_both')}</p>
          {round.pair.map((id) => (
            <LineCard key={id} line={course!.line(id)} />
          ))}
          <button class="big" onClick={() => void next()}>
            {tr('said_both')}
          </button>
        </div>
      )}
    </>
  )
}
