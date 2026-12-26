import { useEffect, useState } from 'preact/hooks'
import type { Bargain as Game } from '../../content/types.ts'
import { awardPoints } from '../../core/progress.ts'
import { shuffle } from '../../core/shuffle.ts'
import { useApp } from '../context.ts'
import { Icon } from '../icons.tsx'

const PENALTY = 10

/** Pick the right thing to say, say it aloud, and watch the fare fall. */
export function Bargain({ game, onDone }: { game: Game; onDone(): void }) {
  const { deps, settings, tr, say } = useApp()
  const [at, setAt] = useState(0)
  const [fare, setFare] = useState(game.start)
  const [extra, setExtra] = useState(0)
  const [picked, setPicked] = useState<string | null>(null)
  const [options] = useState(() => game.rounds.map((r) => shuffle([r.right, ...r.wrong], deps.random)))
  const round = game.rounds[at]
  const money = (amount: number) => `${settings.target === 'de' || settings.target === 'fr' ? '€' : '₹'}${amount}`

  useEffect(() => {
    if (round) void say(round.npc)
  }, [at])

  if (!round) {
    const paid = fare + extra
    return (
      <div class="card good">
        <p>{tr(extra === 0 ? 'bargain_won' : 'bargain_paid', { fare: money(paid) })}</p>
        <button class="big" onClick={onDone}>
          {tr('done')}
        </button>
      </div>
    )
  }

  const right = picked === round.right.id

  async function pick(id: string) {
    setPicked(id)
    const line = options[at].find((o) => o.id === id)!
    void say(line)
    if (id !== round.right.id) return
    await deps.store.saveProfile(awardPoints(await deps.store.getProfile(), 'correct'))
  }

  function next() {
    if (right) setFare(round.fare)
    else setExtra(extra + PENALTY)
    setPicked(null)
    setAt(at + 1)
  }

  return (
    <>
      <h2>{tr('bargain_title')}</h2>
      <p class="stats">{tr('bargain_fare', { fare: money(fare + extra) })}</p>
      <div class="card">
        <p class="small">{tr('bargain_driver')}</p>
        <p class="native" lang={settings.target}>
          {round.npc.native}
        </p>
        <p class="meaning">{round.npc.meaning}</p>
        <button onClick={() => void say(round.npc)}>
          <Icon name="speaker" />
          {tr('play')}
        </button>
      </div>
      <p>
        {tr('bargain_you')} <strong>{round.right.meaning}</strong>
      </p>
      <div class="stack">
        {options[at].map((option) => (
          <button key={option.id} disabled={picked !== null} aria-pressed={picked === option.id} onClick={() => void pick(option.id)}>
            <span lang={settings.target}>{option.native}</span> <span class="small">{option.pron}</span>
          </button>
        ))}
      </div>
      {picked && (
        <>
          <p role="status">{tr(right ? 'bargain_right' : 'bargain_wrong')}</p>
          <button class="big" onClick={next}>
            {tr('next')}
          </button>
        </>
      )}
    </>
  )
}
