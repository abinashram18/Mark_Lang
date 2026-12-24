import { useState } from 'preact/hooks'
import { readVoicePack } from '../content/voicePack.ts'
import { useApp, useLoad } from './context.ts'
import { readText } from './files.ts'

/** Friend voices: load a file, choose whose voice to hear, or remove one. */
export function Voices() {
  const { deps, settings, tr, update } = useApp()
  const [message, setMessage] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const packs = useLoad(() => deps.store.getVoicePacks(settings.target), [settings.target, version])
  const chosen = packs?.find((p) => p.id === settings.voicePick[settings.target])

  async function load(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) return
    const pack = readVoicePack(await readText(file))
    input.value = ''
    if (!pack) return setMessage(tr('voices_bad'))
    await deps.store.saveVoicePack(pack)
    // The new voice is used at once, also when the file is for another language.
    await update({ voicePick: { ...settings.voicePick, [pack.lang]: pack.id } })
    setVersion((v) => v + 1)
    setMessage(tr('voices_loaded', { name: pack.from, n: Object.keys(pack.clips).length }))
  }

  const name = (from: string, region: string) => (region ? `${from} (${region})` : from)

  return (
    <>
      <h2>{tr('voices_title')}</h2>
      <div class="card">
        <p class="small">{tr('voices_help')}</p>
        {packs && packs.length > 0 && (
          <label>
            {tr('voices_pick', { lang: tr(`lang_${settings.target}`) })}
            <select
              value={chosen?.id ?? ''}
              onChange={(e) => void update({ voicePick: { ...settings.voicePick, [settings.target]: e.currentTarget.value } })}
            >
              <option value="">{tr('voices_phone')}</option>
              {packs.map((p) => (
                <option key={p.id} value={p.id}>
                  {name(p.from, p.region)}
                </option>
              ))}
            </select>
          </label>
        )}
        {packs?.map((p) => (
          <div class="row" key={p.id}>
            <span>{name(p.from, p.region)}</span>
            <button
              aria-label={`${tr('delete')}: ${p.from}`}
              onClick={() => void deps.store.deleteVoicePack(p.id).then(() => setVersion((v) => v + 1))}
            >
              {tr('delete')}
            </button>
          </div>
        ))}
        <label>
          {tr('voices_load')}
          <input type="file" accept=".json,.txt,application/json,text/plain" onChange={(e) => void load(e.currentTarget)} />
        </label>
        {message && <p role="status">{message}</p>}
      </div>
    </>
  )
}
