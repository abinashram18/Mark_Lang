import type { ComponentChildren } from 'preact'
import { useEffect, useRef, useState } from 'preact/hooks'
import type { Shape, Talk } from '../talk.ts'
import type { NovaScene } from './scene.ts'

interface Props {
  label: string
  shape: Shape | null
  moving: boolean
  /** Counts the taps; each new one sets off the power. */
  burst: number
  power: boolean
  talk: Talk
  /** Drawn instead on a phone that cannot show 3D. */
  fallback: ComponentChildren
}

/** The 3D buddy. The 3D library is only fetched when this buddy is chosen. */
export function Nova({ label, shape, moving, burst, power, talk, fallback }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const scene = useRef<NovaScene | null>(null)
  const [flat, setFlat] = useState(() => typeof WebGLRenderingContext === 'undefined')

  useEffect(() => {
    if (flat) return
    let gone = false
    import('./scene.ts').then(
      ({ createNova }) => {
        if (gone || !canvas.current) return
        try {
          scene.current = createNova(canvas.current, () => ({
            lips: talk.lipsAt(),
            speaking: talk.get() !== null,
          }))
          scene.current.setMoving(moving)
        } catch {
          setFlat(true)
        }
      },
      () => !gone && setFlat(true),
    )
    return () => {
      gone = true
      scene.current?.dispose()
      scene.current = null
    }
  }, [flat, talk])

  useEffect(() => scene.current?.setMoving(moving), [moving])
  useEffect(() => {
    if (burst) scene.current?.power()
  }, [burst])

  return (
    <span class="mascot mascot-3d" data-mascot="nova" data-shape={shape ?? undefined} data-power={power ? 'nova' : undefined} role="img" aria-label={label}>
      {flat ? fallback : <canvas ref={canvas} />}
    </span>
  )
}
