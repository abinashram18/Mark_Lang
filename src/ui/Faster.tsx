import { useEffect, useRef, useState } from 'preact/hooks'
import type { Take } from '../audio/recorder.ts'
import { countableSeconds, localDate } from '../core/progress.ts'
import type { StringKey } from '../i18n/index.ts'
import { useApp, useKept } from './context.ts'
import { Record } from './exercises/Record.tsx'
import { Icon } from './icons.tsx'

/** Less time each round, so the same ideas come out with fewer stops. */
const ROUNDS = [90, 60, 45]
const TOPICS = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `faster_topic_${n}` as StringKey)

export function Faster() {
  const { deps, tr } = useApp()
  const [topic, setTopic] = useKept<StringKey>('topic', TOPICS[0])
  const [takes, setTakes] = useState<Take[]>([])
  const [round, setRound] = useState(0)
  const urls = useRef<string[]>([])
  useEffect(() => () => urls.current.forEach((url) => URL.revokeObjectURL?.(url)), [])

  const recorded = takes.length > round

  function keep(take: Take) {
    // A second try in the same round replaces the first.
    setTakes((all) => [...all.slice(0, round), take])
    const seconds = countableSeconds(take.seconds)
    if (seconds > 0) void deps.store.addSpeaking(localDate(deps.now()), seconds)
  }

  function play(take: Take) {
    const url = URL.createObjectURL(take.blob)
    urls.current.push(url)
    void new Audio(url).play()?.catch(() => {})
  }

  return (
    <>
      <h2>{tr('faster')}</h2>
      <p class="card">{tr('faster_help')}</p>
      <label>
        {tr('faster_pick')}
        <select value={topic} disabled={takes.length > 0} onChange={(e) => setTopic(e.currentTarget.value as StringKey)}>
          {TOPICS.map((key) => (
            <option key={key} value={key}>
              {tr(key)}
            </option>
          ))}
        </select>
      </label>
      <p class="card warn">{tr(topic)}</p>
      {round < ROUNDS.length ? (
        <>
          <p>{tr('faster_round', { n: round + 1, s: ROUNDS[round] })}</p>
          <Record key={round} max={ROUNDS[round]} onTake={keep} />
          {recorded && (
            <button class="big" onClick={() => setRound(round + 1)}>
              {tr(round === ROUNDS.length - 1 ? 'faster_finish' : 'faster_next')}
            </button>
          )}
        </>
      ) : (
        <>
          <p>{tr('faster_done')}</p>
          <div class="takes">
            {takes.map((take, i) => (
              <button key={i} onClick={() => play(take)}>
                <Icon name="play" />
                {tr('faster_play', { n: i + 1, s: countableSeconds(take.seconds) })}
              </button>
            ))}
          </div>
          <button
            class="plain"
            onClick={() => {
              setTakes([])
              setRound(0)
            }}
          >
            {tr('faster_again')}
          </button>
        </>
      )}
    </>
  )
}
