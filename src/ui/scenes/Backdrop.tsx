import { useEffect, useRef } from 'preact/hooks'
import { reducedMotion } from '../mascot/talk.ts'
import { THEMES } from '../themes.ts'
import { startScene, type Painter } from './paint.ts'

/** The living picture behind the whole app. Without a graphics chip the plain colour stays. */
export function Backdrop({ theme, moving }: { theme: string; moving: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const painter = useRef<Painter | null>(null)
  const id = THEMES.find((t) => t.id === theme)?.id ?? THEMES[0].id

  useEffect(() => {
    painter.current = startScene(canvas.current!)
    return () => {
      painter.current?.stop()
      painter.current = null
    }
  }, [])

  useEffect(() => painter.current?.show(id, moving && !reducedMotion()), [id, moving])

  // A new look fades in instead of jumping.
  useEffect(() => {
    if (moving && !reducedMotion()) canvas.current?.animate?.([{ opacity: 0.1 }, { opacity: 1 }], { duration: 700, easing: 'ease-out' })
  }, [id])

  return <canvas ref={canvas} class="backdrop" data-scene={id} aria-hidden="true" />
}
