import { useEffect } from 'preact/hooks'
import { playSfx } from '../../audio/sfx.ts'
import { useApp } from '../context.ts'
import { Kili } from '../kili/Kili.tsx'

export function GameOver({ points, onDone }: { points: number; onDone(): void }) {
  const { tr, settings } = useApp()
  useEffect(() => playSfx('done', settings.sound), [])
  return (
    <div class="card good">
      <Kili mood="cheer" badges={[]} />
      <p>{tr('game_over')}</p>
      <p>{tr('points_earned', { n: points })}</p>
      <button class="big" onClick={onDone}>
        {tr('done')}
      </button>
    </div>
  )
}
