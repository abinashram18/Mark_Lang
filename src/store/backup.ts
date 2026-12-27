import { z } from 'zod'
import type { BackupData, Store } from './store.ts'

const lang = z.enum(['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'])
const level = z.enum(['A0', 'A1', 'A2', 'B1', 'B2', 'C1'])
const date = z.iso.datetime().transform((text) => new Date(text))

const card = z.looseObject({
  dueAt: date,
  lastReviewAt: date.nullable(),
  stability: z.number(),
  difficulty: z.number(),
  state: z.number(),
  cardId: z.string(),
})

const data = z.object({
  settings: z.object({
    base: z.enum(['ta', 'en']),
    target: lang,
    sound: z.boolean(),
    motion: z.boolean(),
    voiceRate: z.number(),
    lipShift: z.number().default(0),
    reminderTime: z.string(),
    diaryConsent: z.enum(['unasked', 'yes', 'no']),
    lastBackupAt: z.string().nullable(),
    goalMinutes: z.literal([5, 10, 15]).default(10),
    bigText: z.boolean().default(false),
    mascot: z.string().default('daily'),
    theme: z.string().default('light'),
    design: z.number().optional(),
    checkerName: z.string().default(''),
    checkerRegion: z.string().default(''),
    voicePick: z.record(z.string(), z.string()).default({}),
  }),
  profile: z.object({
    streak: z.number().int().nonnegative(),
    lastStudy: z.string().nullable(),
    restPass: z.boolean(),
    points: z.number().int().nonnegative(),
    badges: z.array(z.string()),
    missionDay: z.string().optional(),
    endings: z.array(z.string()).optional(),
    bestTimes: z.record(z.string(), z.number()).optional(),
  }),
  courses: z.array(
    z.object({
      lang,
      completed: z.array(z.string()),
      testsPassed: z.array(level),
      scripts: z.array(z.string()).optional(),
      canDo: z.array(z.string()).optional(),
      resume: z.object({ lessonId: z.string(), step: z.number().int().nonnegative(), reached: z.number().int().nonnegative().optional() }).nullable(),
    }),
  ),
  cards: z.array(z.object({ id: z.string(), lang, card })),
  mistakes: z.array(
    z.object({
      lineId: z.string(),
      lang,
      given: z.string(),
      noteLesson: z.string().optional(),
      noteKey: z.string().optional(),
      count: z.number().int().positive(),
      lastAt: date,
      disputed: z.boolean(),
    }),
  ),
  speaking: z.record(z.string(), z.number().nonnegative()),
  words: z.array(z.object({ id: z.string(), lang, native: z.string(), meaning: z.string(), at: date })).default([]),
})

export async function exportBackup(store: Store, now: Date): Promise<string> {
  return JSON.stringify({ app: 'mozhi', version: 1, exportedAt: now.toISOString(), data: await store.dump() })
}

export type ImportResult = { ok: true } | { ok: false; reason: 'not_mozhi' | 'version' | 'corrupt' }

/** Checks the whole file first; the store changes only if every part is good. */
export async function importBackup(store: Store, json: string): Promise<ImportResult> {
  let file: unknown
  try {
    file = JSON.parse(json)
  } catch {
    return { ok: false, reason: 'corrupt' }
  }
  const header = z.object({ app: z.literal('mozhi'), version: z.unknown(), data: z.unknown() }).safeParse(file)
  if (!header.success) return { ok: false, reason: 'not_mozhi' }
  if (header.data.version !== 1) return { ok: false, reason: 'version' }
  const checked = data.safeParse(header.data.data)
  if (!checked.success) return { ok: false, reason: 'corrupt' }
  await store.replace(checked.data as unknown as BackupData)
  return { ok: true }
}
