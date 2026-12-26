import { useEffect, useRef, useState } from 'preact/hooks'
import { compareRhythm, type Rhythm, type Shape } from '../core/rhythm.ts'
import { useApp } from './context.ts'
import { Icon } from './icons.tsx'

/** The loudness of one recording. Both pictures share the time scale, so a slower one is wider. */
function Curve({ shape, label, longest }: { shape: Shape; label: string; longest: number }) {
  const n = shape.loudness.length
  const points = shape.loudness.map((v, i) => `${i},${30 - v * 28}`).join(' ')
  return (
    <figure class="rhythm">
      <figcaption class="small">{label}</figcaption>
      <svg role="img" aria-label={label} viewBox={`0 0 ${n} 30`} preserveAspectRatio="none" style={{ width: `${(shape.seconds / longest) * 100}%` }}>
        <polygon points={`0,30 ${points} ${n - 1},30`} />
      </svg>
    </figure>
  )
}

/** Compares how the learner said a line with a friend's (or a native speaker's) recording of it. */
export function RhythmCheck({ reference, name, take }: { reference: string; name: string; take: Blob }) {
  const { deps, tr } = useApp()
  const [outcome, setOutcome] = useState<Rhythm | 'failed' | null>(null)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => void (alive.current = false)
  }, [])

  async function check() {
    let found: Rhythm | 'failed'
    try {
      found = compareRhythm(await deps.decode!(reference), await deps.decode!(take))
    } catch {
      found = 'failed'
    }
    if (alive.current) setOutcome(found)
  }

  const result = outcome === 'failed' || outcome?.result === 'no_reference' ? 'failed' : outcome?.result
  const heard = outcome && outcome !== 'failed' && result !== 'silent' && result !== 'failed' ? outcome : null
  const label = (who: string, s: Shape) => tr('rhythm_seconds', { name: who, n: s.seconds.toFixed(1) })

  return (
    <div>
      <button onClick={() => void check()}>
        <Icon name="music" />
        {tr('rhythm_check')}
      </button>
      {result && (
        <div class="card" role="status">
          <p>{tr(`rhythm_${result}`)}</p>
          {heard && (
            <>
              <Curve shape={heard.friend} label={label(name, heard.friend)} longest={Math.max(heard.friend.seconds, heard.mine.seconds)} />
              <Curve shape={heard.mine} label={label(tr('rhythm_you'), heard.mine)} longest={Math.max(heard.friend.seconds, heard.mine.seconds)} />
              <p class="small">{tr('rhythm_only')}</p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
