import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Act } from '../acts.ts'
import type { MascotId, Mood } from '../Mascot.tsx'
import type { Shape, Talk } from '../talk.ts'
import type { Stage } from './scene.ts'

interface Props {
  id: MascotId
  label: string
  mood: Mood
  badges: string[]
  shape: Shape | null
  act: Act | null
  moving: boolean
  /** Counts the taps; each new one sets off the power. */
  burst: number
  talk: Talk
  /** Only the head, big, for learning screens. */
  face?: boolean
  /** Drawn instead on a phone that cannot show 3D. */
  fallback: ComponentChildren
}

/** A friend in 3D. The 3D library is fetched once, after the first screen is up. */
export function Buddy3D(props: Props) {
  const { id, label, mood, badges, shape, act, burst, face = false, fallback } = props
  const canvas = useRef<HTMLCanvasElement>(null)
  const stage = useRef<Stage | null>(null)
  const latest = useRef(props)
  latest.current = props
  const tapped = useRef(burst)
  const [flat, setFlat] = useState(() => typeof WebGLRenderingContext === 'undefined')
  const earned = badges.join()

  useEffect(() => {
    if (flat) return
    let gone = false
    import('./scene.ts')
      .then(({ createStage }) => {
        if (gone || !canvas.current) return
        stage.current = createStage(canvas.current, { id, badges }, () => {
          const { talk, mood, act, moving, shape } = latest.current
          // A sleeping buddy wakes up to speak.
          return { lips: talk.lipsAt(), speaking: shape !== null, mood, act, moving }
        }, face ? 'head' : 'full')
        // A tap made while the picture was still loading is not lost.
        if (latest.current.burst > tapped.current) stage.current.power()
        tapped.current = latest.current.burst
      })
      .catch(() => !gone && setFlat(true))
    return () => {
      gone = true
      stage.current?.dispose()
      stage.current = null
    }
  }, [flat, id, earned, face])

  useEffect(() => {
    if (!stage.current || burst <= tapped.current) return
    tapped.current = burst
    stage.current.power()
  }, [burst])

  if (flat) return <>{fallback}</>
  return (
    <span
      class={`mascot mascot-3d mascot-${mood}${shape ? ' talking' : ''}${act ? ` act-${act}` : ''}`}
      data-mascot={id}
      data-act={act ?? undefined}
      data-shape={shape ?? undefined}
      data-power={act === 'power' ? id : undefined}
      role="img"
      aria-label={label}
    >
      <canvas ref={canvas} />
    </span>
  )
}
