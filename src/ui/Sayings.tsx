import { useState } from 'preact/hooks'
import type { Saying } from '../content/types.ts'
import { useApp, useLoad } from './context.ts'
import { PlayButton, useGuide, useMeaning } from './guided.tsx'
import { Icon } from './icons.tsx'

/** Tongue twisters against the clock, and proverbs to sound like a local. */
export function Sayings() {
  const { deps, course, tr } = useApp()
  const profile = useLoad(() => deps.store.getProfile(), [])
  const [best, setBest] = useState<Record<string, number>>({})
  const [timing, setTiming] = useState<{ native: string; from: number } | null>(null)
  const guide = useGuide()
  const meaning = useMeaning()
  const pack = course?.sayings

  if (!course || !pack) return <p class="card">{tr('coming_soon_lang')}</p>
  const times = { ...profile?.bestTimes, ...best }

  async function done() {
    const { native, from } = timing!
    const seconds = Math.round((deps.now().getTime() - from) / 100) / 10
    setTiming(null)
    // Nobody says a twister three times in two seconds: that was a double tap.
    if (seconds < 2) return
    const now = await deps.store.getProfile()
    const had = now.bestTimes?.[native]
    if (had !== undefined && had <= seconds) return
    setBest((b) => ({ ...b, [native]: seconds }))
    await deps.store.saveProfile({ ...now, bestTimes: { ...now.bestTimes, [native]: seconds } })
  }

  const card = (saying: Saying, timed: boolean) => (
    <div class="card" key={saying.native}>
      <p class="native" lang={course.course.lang}>
        {saying.native}
      </p>
      <p class="pron">{guide(saying)}</p>
      <p class="meaning">{meaning(saying)}</p>
      <PlayButton line={saying} />
      {timed && timing?.native === saying.native ? (
        <>
          <p role="status">{tr('timing')}</p>
          <button class="big" onClick={() => void done()}>
            {tr('done_saying')}
          </button>
        </>
      ) : (
        timed && (
          <button onClick={() => setTiming({ native: saying.native, from: deps.now().getTime() })}>
            <Icon name="slow" />
            {tr('say_three')}
          </button>
        )
      )}
      {timed && times[saying.native] !== undefined && <p class="small">{tr('best_time', { n: times[saying.native].toFixed(1) })}</p>}
    </div>
  )

  return (
    <>
      <h2>{tr('sayings')}</h2>
      <p class="card">{tr('sayings_help')}</p>
      <h3>{tr('twisters')}</h3>
      {pack.twisters.map((s) => card(s, true))}
      <h3>{tr('proverbs')}</h3>
      {pack.proverbs.map((s) => card(s, false))}
    </>
  )
}
