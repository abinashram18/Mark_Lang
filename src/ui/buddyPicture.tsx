import { useRef } from 'preact/hooks'
import { useApp } from './context.ts'
import { chosenMascot, MascotArt } from './mascot/Mascot.tsx'
import { localDate } from '../core/progress.ts'

/**
 * The buddy for a picture the learner shares: the 3D friend where the phone can draw it,
 * else the flat drawing. Put `drawing` somewhere on the screen; it stays hidden.
 */
export function useBuddyPicture(badges: string[]) {
  const { deps, settings, tr } = useApp()
  const bird = useRef<HTMLDivElement>(null)
  const buddy = chosenMascot(settings.mascot, localDate(deps.now()))

  async function take(): Promise<string | HTMLCanvasElement> {
    if (typeof WebGLRenderingContext !== 'undefined') {
      try {
        const { snapshot } = await import('./mascot/three/scene.ts')
        return snapshot({ id: buddy, badges })
      } catch {
        // No graphics chip: the drawing below is used.
      }
    }
    return new XMLSerializer().serializeToString(bird.current!.querySelector('svg')!)
  }

  const drawing = (
    <div ref={bird} hidden>
      <MascotArt id={buddy} mood="cheer" badges={badges} label={tr(`mascot_${buddy}`)} />
    </div>
  )
  return { drawing, take }
}
