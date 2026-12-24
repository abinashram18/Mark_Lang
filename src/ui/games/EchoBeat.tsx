import { useEffect, useRef, useState } from 'preact/hooks'
import type { Line } from '../../content/types.ts'
import { echoSeconds } from '../../core/games.ts'
import { countableSeconds, localDate } from '../../core/progress.ts'
import { useApp } from '../context.ts'
import { LineCard } from '../exercises/LineCard.tsx'
import { Record } from '../exercises/Record.tsx'
import { GameOver } from './GameOver.tsx'
import { useScore } from './useScore.ts'

const ROUNDS = 5

/** Hear a line, repeat it before the time ends, then compare. */
export function EchoBeat({ lines, onDone }: { lines: Line[]; onDone(): void }) {
  const { deps, tr, say } = useApp()
  const [round, setRound] = useState(0)
  const [noMic, setNoMic] = useState(false)
  const { points, score } = useScore()
  const busy = useRef(false)
  const line = lines[round % lines.length]

  useEffect(() => {
    if (round < ROUNDS) void say(line)
  }, [round])

  async function rate(correct: boolean) {
    if (busy.current) return
    busy.current = true
    await score(correct, round + 1 === ROUNDS)
    setRound(round + 1)
    busy.current = false
  }

  if (round >= ROUNDS) return <GameOver points={points} onDone={onDone} />

  return (
    <>
      <h2>{tr('echo_title')}</h2>
      <p class="small">{tr('step_count', { n: round + 1, total: ROUNDS })}</p>
      <p>{tr('echo_help')}</p>
      <LineCard key={round} line={line} />
      <Record
        key={`r${round}`}
        line={line}
        max={echoSeconds(line.native)}
        onFail={() => setNoMic(true)}
        onTake={async (take) => {
          const seconds = countableSeconds(take.seconds)
          if (seconds > 0) await deps.store.addSpeaking(localDate(deps.now()), seconds)
        }}
      />
      {noMic ? (
        <button class="big" onClick={() => void rate(true)}>
          {tr('said_it')}
        </button>
      ) : (
        <div class="row">
          <button onClick={() => void rate(true)}>{tr('rate_good')}</button>
          <button onClick={() => void rate(false)}>{tr('rate_again')}</button>
        </div>
      )}
    </>
  )
}
