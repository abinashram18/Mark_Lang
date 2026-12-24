import type { VoicePack } from '../store/store.ts'
import { checkFile } from './applyCheck.ts'

/** Turns a friend's checker file into voices for this phone; null when it has none to use. */
export function readVoicePack(json: string): VoicePack | null {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    return null
  }
  const file = checkFile.safeParse(parsed)
  // Without the friend's permission their voice is not used.
  if (!file.success || !file.data.voiceConsent) return null
  const { lang, items } = file.data
  const from = file.data.from?.trim() || 'Friend'
  const region = file.data.region?.trim() ?? ''
  const clips: VoicePack['clips'] = {}
  const casual: VoicePack['casual'] = {}
  for (const item of items) {
    if (item.audio?.type.startsWith('audio/')) clips[item.id] = item.audio
    if (item.casual) casual[item.id] = item.casual
  }
  if (Object.keys(clips).length === 0 && Object.keys(casual).length === 0) return null
  return { id: `${lang}|${from}|${region}`, lang, from, region, clips, casual }
}
