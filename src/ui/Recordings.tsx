import { useState } from 'preact/hooks'
import type { Recording } from '../store/store.ts'
import { useApp } from './context.ts'
import { Icon } from './icons.tsx'

export function playBlob(blob: Blob) {
  try {
    void new Audio(URL.createObjectURL(blob)).play()?.catch(() => {})
  } catch {
    // Nothing to play on this phone.
  }
}

/** Saved recordings, each with play and a two-tap delete. */
export function Recordings({
  items,
  onDelete,
  onShare,
}: {
  items: Recording[]
  onDelete(id: string): void
  onShare?(recording: Recording): void
}) {
  const { tr } = useApp()
  const [asking, setAsking] = useState<string | null>(null)
  return (
    <ul class="recordings" data-testid="recordings">
      {[...items]
        .sort((a, b) => a.at.getTime() - b.at.getTime())
        .map((r) => (
          <li key={r.id} class="row">
            <span class="small">{r.at.toLocaleDateString()}</span>
            <button onClick={() => playBlob(r.blob)}>
              <Icon name="play" />
              {tr('play_mine')}
            </button>
            {onShare && <button onClick={() => onShare(r)}>{tr('share')}</button>}
            {asking === r.id ? (
              <button onClick={() => onDelete(r.id)}>{tr('delete_sure')}</button>
            ) : (
              <button onClick={() => setAsking(r.id)}>{tr('delete')}</button>
            )}
          </li>
        ))}
    </ul>
  )
}
