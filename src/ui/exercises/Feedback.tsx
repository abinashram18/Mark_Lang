import type { ComponentChildren } from 'preact'
import { useEffect } from 'preact/hooks'
import { playSfx } from '../../audio/sfx.ts'
import { useApp } from '../context.ts'
import { Mascot } from '../mascot/Mascot.tsx'

export function Feedback({ ok, children, onNext }: { ok: boolean; children?: ComponentChildren; onNext(): void }) {
  const { tr, settings } = useApp()
  useEffect(() => playSfx(ok ? 'ok' : 'soft', settings.sound), [])
  return (
    <div class={`card ${ok ? 'good' : 'bad'}`} role="status">
      <div class="hero">
        <Mascot mood={ok ? 'cheer' : 'think'} badges={[]} />
        <strong>{tr(ok ? 'correct' : 'not_quite')}</strong>
      </div>
      {children}
      <button type="button" class="big" onClick={onNext}>
        {tr('next')}
      </button>
    </div>
  )
}
