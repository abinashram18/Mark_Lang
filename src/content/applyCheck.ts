import { z } from 'zod'

/** One line as a native speaker marked it. */
const item = z.strictObject({
  id: z.string(),
  sentence: z.enum(['ok', 'wrong']).optional(),
  explanation: z.enum(['ok', 'wrong']).optional(),
  note: z.string().optional(),
  casual: z.string().optional(),
  audio: z.strictObject({ type: z.string(), data: z.string().regex(/^[A-Za-z0-9+/]+=*$/) }).optional(),
})

export const checkFile = z.strictObject({
  app: z.literal('mozhi-check'),
  version: z.literal(1),
  lang: z.enum(['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr']),
  base: z.enum(['ta', 'en']),
  voiceConsent: z.boolean(),
  from: z.string().optional(),
  region: z.string().optional(),
  items: z.array(item),
})

export interface CheckResult {
  /** Content files that were edited in place. */
  changed: string[]
  /** Recordings to write under public/. */
  audio: { path: string; data: string }[]
  problems: string[]
}

type Row = { id: string; status: string; audio?: string }

const EXTENSIONS: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' }

/** Writes a checker's marks into the content files. Nothing outside `files` is touched. */
export function applyCheck(files: Record<string, unknown>, json: string): CheckResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(json)
  } catch {
    parsed = null
  }
  const file = checkFile.safeParse(parsed)
  if (!file.success) throw new Error('This is not a Mozhi checker file.')
  const { lang, base, voiceConsent, items, from, region } = file.data
  const who = `${from || 'Friend'}${region ? ` (${region})` : ''}`

  // Ids are looked up in the content, so an id can never name a file of its own.
  const find = (wanted: (path: string) => boolean) => {
    const rows = new Map<string, { path: string; row: Row }>()
    for (const [path, content] of Object.entries(files)) {
      if (!path.startsWith(`${lang}/`) || !wanted(path)) continue
      for (const row of (content as { lines?: Row[] }).lines ?? []) rows.set(row.id, { path, row })
    }
    return rows
  }
  const targets = find((path) => !/\.(ta|en)\.json$/.test(path))
  const explanations = find((path) => path.endsWith(`.${base}.json`))

  const changed = new Set<string>()
  const result: CheckResult = { changed: [], audio: [], problems: [] }
  const set = (found: { path: string; row: Row }, key: 'status' | 'audio', value: string) => {
    if (found.row[key] === value) return
    found.row[key] = value
    changed.add(found.path)
  }

  for (const entry of items) {
    const line = targets.get(entry.id)
    const explanation = explanations.get(entry.id)
    if (!line || !explanation) {
      result.problems.push(`${entry.id}: there is no such line`)
      continue
    }
    const note = entry.note ? `. Note: ${entry.note}` : ''
    for (const [mark, found, name] of [
      [entry.sentence, line, 'sentence'],
      [entry.explanation, explanation, 'explanation'],
    ] as const) {
      if (!mark) continue
      set(found, 'status', mark === 'ok' ? 'verified' : 'ai_draft')
      if (mark === 'wrong') result.problems.push(`${entry.id}: ${name} is wrong${note}`)
    }
    if (note && entry.sentence !== 'wrong' && entry.explanation !== 'wrong') result.problems.push(`${entry.id}${note}`)
    if (entry.casual) result.problems.push(`${entry.id}: ${who} says: ${entry.casual}`)
    const extension = EXTENSIONS[entry.audio?.type.split(';')[0] ?? '']
    if (entry.audio && voiceConsent && extension) {
      const path = `audio/${lang}/${entry.id}.${extension}`
      set(line, 'audio', path)
      result.audio.push({ path, data: entry.audio.data })
    }
  }
  result.changed = [...changed]
  return result
}
