import type { Line } from '../../content/types.ts'
import { useApp } from '../context.ts'

export function LineCard({ line, hideMeaning }: { line: Line; hideMeaning?: boolean }) {
  const { tr, say, settings } = useApp()
  return (
    <div class="card">
      <p class="native" lang={settings.target}>
        {line.native}
      </p>
      <p class="pron">{line.pron}</p>
      {/[²³⁴≈]/.test(line.pron) && (
        <details class="small">
          <summary aria-label={tr('pron_help')}>?</summary>
          <p>{tr('pron_key')}</p>
        </details>
      )}
      {line.roman !== line.native && <p class="roman">{line.roman}</p>}
      {!hideMeaning && <p class="meaning">{line.meaning}</p>}
      <div class="row">
        <button onClick={() => void say(line)}>
          <span aria-hidden="true">🔊 </span>
          {tr('play')}
        </button>
      </div>
      {!line.verified && <span class="badge">{tr('not_verified')}</span>}
    </div>
  )
}
