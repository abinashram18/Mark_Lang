import { useState } from 'preact/hooks'
import voices from '../audio/voices.json'
import { useApp, useLoad } from './context.ts'

/** One button that downloads every sound file of the language, for days without a network. */
export function VoiceKeep() {
  const { deps, course, tr } = useApp()
  const tag = course?.course.ttsTag
  const bytes = useLoad(async () => (tag && deps.voice && (await deps.voice.has(tag)) ? deps.voice.size(tag) : 0), [tag])
  const [done, setDone] = useState<{ at: number; total: number } | null>(null)
  const [missed, setMissed] = useState<number | null>(null)

  if (!tag || !deps.voice || !bytes) return null
  const made = (voices as Record<string, { credit: string }>)[tag.split('-')[0]]

  async function keep() {
    setMissed(null)
    setDone({ at: 0, total: 0 })
    const failed = await deps.voice!.keep(tag!, (at, total) => setDone({ at, total }))
    setDone(null)
    setMissed(failed)
  }

  return (
    <div class="card">
      <button disabled={done !== null} onClick={() => void keep()}>
        {tr('voice_keep', { mb: Math.max(1, Math.round(bytes / 1_000_000)) })}
      </button>
      <p class="small" role="status">
        {done ? tr('voice_keeping', { n: done.at, total: done.total }) : missed === null ? '' : missed ? tr('voice_missed', { n: missed }) : tr('voice_kept')}
      </p>
      {made && <p class="small">{tr('voice_credit', { name: made.credit })}</p>}
    </div>
  )
}
