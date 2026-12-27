import type { DefaultSchedulerCard } from 'ts-fsrs'
import { openDB } from 'idb'
import type { BaseLang, Level, TargetLang } from '../content/types.ts'

export interface Settings {
  base: BaseLang
  target: TargetLang
  sound: boolean
  motion: boolean
  voiceRate: number
  /** Milliseconds the lips are moved: positive is later than the built-in guess. */
  lipShift: number
  reminderTime: string
  diaryConsent: 'unasked' | 'yes' | 'no'
  lastBackupAt: string | null
  /** Minutes of speaking the learner aims for each day. */
  goalMinutes: 5 | 10 | 15
  bigText: boolean
  /** A mascot's name, or 'daily' for a different one each day. */
  mascot: string
  /** A theme's id from ui/themes.ts. */
  theme: string
  /** Which design the settings were saved with; older ones move to the new default look. */
  design?: number
  /** Filled in by a friend who records, so the file says who spoke. */
  checkerName: string
  checkerRegion: string
  /** Language to the chosen friend voice pack; none means the phone voice. */
  voicePick: Partial<Record<TargetLang, string>>
}

export const DEFAULT_SETTINGS: Settings = {
  base: 'ta',
  target: 'hi',
  sound: true,
  motion: true,
  voiceRate: 0.9,
  lipShift: 0,
  reminderTime: '19:00',
  diaryConsent: 'unasked',
  lastBackupAt: null,
  goalMinutes: 10,
  bigText: false,
  mascot: 'daily',
  theme: 'nova',
  design: 2,
  checkerName: '',
  checkerRegion: '',
  voicePick: {},
}

/** The screen left open, so the app opens there again. */
export interface Place {
  view: { name: string; id?: string }
  /** How far the screen was scrolled. */
  y: number
  /** Small things a screen wants back, such as what was typed. */
  kept: Record<string, unknown>
}

export interface Profile {
  streak: number
  lastStudy: string | null
  restPass: boolean
  points: number
  badges: string[]
  /** The day the learner last did the mission. */
  missionDay?: string
  /** Story endings the learner has reached, as "story/node". */
  endings?: string[]
  /** Fastest seconds for saying a tongue twister three times, by its text. */
  bestTimes?: Record<string, number>
}

export const DEFAULT_PROFILE: Profile = { streak: 0, lastStudy: null, restPass: false, points: 0, badges: [] }

export interface CourseProgress {
  lang: TargetLang
  completed: string[]
  testsPassed: Level[]
  /** `step` is where the learner is; `reached` is how far the steps have already been counted. */
  resume: { lessonId: string; step: number; reached?: number } | null
  /** Letter groups whose quiz was passed. */
  scripts?: string[]
  /** "I can do this" statements the learner has ticked, as "a1-2". */
  canDo?: string[]
}

export interface Mistake {
  lineId: string
  lang: TargetLang
  given: string
  /** Which note explains the mistake; the words come from the lesson in the current base language. */
  noteLesson?: string
  noteKey?: string
  count: number
  lastAt: Date
  disputed: boolean
}

export interface Recording {
  id: string
  lang: TargetLang
  promptId: string
  at: Date
  blob: Blob
}

/** A native speaker's marks on one line. */
export interface Check {
  id: string
  lang: TargetLang
  base: BaseLang
  sentence?: 'ok' | 'wrong'
  explanation?: 'ok' | 'wrong'
  note?: string
  /** How the checker would really say it. */
  casual?: string
  audio?: Blob
}

/** A friend's recordings and wording, loaded from their checker file. */
export interface VoicePack {
  id: string
  lang: TargetLang
  from: string
  region: string
  /** Line id to recording, base64. */
  clips: Record<string, { type: string; data: string }>
  /** Line id to everyday wording. */
  casual: Record<string, string>
}

/** A word or sentence the learner heard outside. */
export interface MyWord {
  id: string
  lang: TargetLang
  native: string
  meaning: string
  at: Date
}

/** A photo of one of the learner's things, named in the language they are learning. */
export interface Photo {
  id: string
  lang: TargetLang
  native: string
  roman: string
  pron?: string
  say?: string
  meaning: string
  /** A small picture, as a data URL. */
  image: string
  at: Date
}

export interface StoredCard {
  id: string
  lang: TargetLang
  card: DefaultSchedulerCard
}

export interface BackupData {
  settings: Settings
  profile: Profile
  courses: CourseProgress[]
  cards: StoredCard[]
  mistakes: Mistake[]
  speaking: Record<string, number>
  words: MyWord[]
}

export interface Store {
  persistent: boolean
  getSettings(): Promise<Settings>
  saveSettings(s: Settings): Promise<void>
  getPlace(): Promise<Place | undefined>
  savePlace(p: Place): Promise<void>
  getProfile(): Promise<Profile>
  saveProfile(p: Profile): Promise<void>
  getCourse(lang: TargetLang): Promise<CourseProgress>
  saveCourse(c: CourseProgress): Promise<void>
  getCards(lang: TargetLang): Promise<StoredCard[]>
  putCard(c: StoredCard): Promise<void>
  getMistakes(lang: TargetLang): Promise<Mistake[]>
  addMistake(m: Omit<Mistake, 'count'>): Promise<void>
  getSpeaking(): Promise<Record<string, number>>
  addSpeaking(date: string, seconds: number): Promise<void>
  getRecordings(lang: TargetLang): Promise<Recording[]>
  saveRecording(r: Recording): Promise<void>
  deleteRecording(id: string): Promise<void>
  getChecks(lang: TargetLang, base: BaseLang): Promise<Check[]>
  saveCheck(c: Check): Promise<void>
  getWords(lang: TargetLang): Promise<MyWord[]>
  saveWord(w: MyWord): Promise<void>
  deleteWord(id: string): Promise<void>
  getVoicePacks(lang: TargetLang): Promise<VoicePack[]>
  saveVoicePack(p: VoicePack): Promise<void>
  deleteVoicePack(id: string): Promise<void>
  getPhotos(lang: TargetLang): Promise<Photo[]>
  savePhoto(p: Photo): Promise<void>
  deletePhoto(id: string): Promise<void>
  dump(): Promise<BackupData>
  replace(data: BackupData): Promise<void>
}

const TABLES = ['settings', 'profile', 'courses', 'cards', 'mistakes', 'speaking', 'recordings', 'checks', 'words', 'voices', 'photos'] as const
type Table = (typeof TABLES)[number]
type Row = { table: Table; key: string; value: unknown }

/** The few things the store needs from a database. IndexedDB and memory both provide them. */
interface Backend {
  get<T>(table: Table, key: string): Promise<T | undefined>
  all<T>(table: Table): Promise<T[]>
  keys(table: Table): Promise<string[]>
  put(table: Table, key: string, value: unknown): Promise<void>
  delete(table: Table, key: string): Promise<void>
  /** Empties the given tables and writes the rows, all or nothing. */
  replace(tables: Table[], rows: Row[]): Promise<void>
}

async function idbBackend(name: string): Promise<Backend> {
  // Version 2 added the checker's marks, 3 the learner's own words, 4 friend voices and 5 photo labels. Older data stays as it is.
  const db = await openDB(name, 5, {
    upgrade(database) {
      for (const table of TABLES) {
        if (!database.objectStoreNames.contains(table)) database.createObjectStore(table)
      }
    },
  })
  return {
    get: (table, key) => db.get(table, key),
    all: (table) => db.getAll(table),
    keys: async (table) => (await db.getAllKeys(table)).map(String),
    async put(table, key, value) {
      await db.put(table, value, key)
    },
    async delete(table, key) {
      await db.delete(table, key)
    },
    async replace(tables, rows) {
      const tx = db.transaction(tables, 'readwrite')
      for (const table of tables) void tx.objectStore(table).clear()
      for (const row of rows) void tx.objectStore(row.table).put(row.value, row.key)
      await tx.done
    },
  }
}

function memoryBackend(): Backend {
  const data = Object.fromEntries(TABLES.map((t) => [t, new Map<string, unknown>()])) as Record<Table, Map<string, unknown>>
  return {
    get: async <T>(table: Table, key: string) => data[table].get(key) as T | undefined,
    all: async <T>(table: Table) => [...data[table].keys()].sort().map((k) => data[table].get(k) as T),
    keys: async (table) => [...data[table].keys()].sort(),
    async put(table, key, value) {
      data[table].set(key, value)
    },
    async delete(table, key) {
      data[table].delete(key)
    },
    async replace(tables, rows) {
      for (const table of tables) data[table].clear()
      for (const row of rows) data[row.table].set(row.key, row.value)
    },
  }
}

const mistakeKey = (m: { lang: string; lineId: string; given: string }) => `${m.lang}|${m.lineId}|${m.given}`
const cardKey = (c: StoredCard) => `${c.lang}|${c.id}`

function storeOn(backend: Backend, persistent: boolean): Store {
  const ofLang = async <T extends { lang: TargetLang }>(table: Table, lang: TargetLang) =>
    (await backend.all<T>(table)).filter((row) => row.lang === lang)

  async function getSpeaking() {
    const days = await backend.keys('speaking')
    const entries = await Promise.all(days.map(async (d) => [d, (await backend.get<number>('speaking', d))!] as const))
    return Object.fromEntries(entries)
  }

  const store: Store = {
    persistent,
    async getSettings() {
      const saved = await backend.get<Settings>('settings', 'me')
      // The look the app started with has been replaced. A look the learner picked stays.
      const old = saved && saved.design === undefined && (saved.theme ?? 'light') === 'light'
      return { ...DEFAULT_SETTINGS, ...saved, ...(old ? { theme: 'nova' } : {}) }
    },
    saveSettings: (s) => backend.put('settings', 'me', s),
    getPlace: () => backend.get<Place>('settings', 'place'),
    savePlace: (p) => backend.put('settings', 'place', p),
    getProfile: async () => ({ ...DEFAULT_PROFILE, ...(await backend.get<Profile>('profile', 'me')) }),
    saveProfile: (p) => backend.put('profile', 'me', p),
    getCourse: async (lang) =>
      (await backend.get<CourseProgress>('courses', lang)) ?? { lang, completed: [], testsPassed: [], resume: null },
    saveCourse: (c) => backend.put('courses', c.lang, c),
    getCards: (lang) => ofLang<StoredCard>('cards', lang),
    putCard: (c) => backend.put('cards', cardKey(c), c),
    getMistakes: (lang) => ofLang<Mistake>('mistakes', lang),
    async addMistake(m) {
      const old = await backend.get<Mistake>('mistakes', mistakeKey(m))
      await backend.put('mistakes', mistakeKey(m), {
        ...m,
        count: (old?.count ?? 0) + 1,
        disputed: m.disputed || (old?.disputed ?? false),
      })
    },
    getSpeaking,
    async addSpeaking(date, seconds) {
      await backend.put('speaking', date, ((await backend.get<number>('speaking', date)) ?? 0) + seconds)
    },
    getRecordings: (lang) => ofLang<Recording>('recordings', lang),
    saveRecording: (r) => backend.put('recordings', r.id, r),
    deleteRecording: (id) => backend.delete('recordings', id),
    getChecks: async (lang, base) => (await ofLang<Check>('checks', lang)).filter((c) => c.base === base),
    saveCheck: (c) => backend.put('checks', `${c.lang}|${c.base}|${c.id}`, c),
    getWords: async (lang) => (await ofLang<MyWord>('words', lang)).sort((a, b) => a.at.getTime() - b.at.getTime()),
    saveWord: (w) => backend.put('words', w.id, w),
    deleteWord: (id) => backend.delete('words', id),
    getVoicePacks: (lang) => ofLang<VoicePack>('voices', lang),
    saveVoicePack: (p) => backend.put('voices', p.id, p),
    deleteVoicePack: (id) => backend.delete('voices', id),
    getPhotos: async (lang) => (await ofLang<Photo>('photos', lang)).sort((a, b) => a.at.getTime() - b.at.getTime()),
    savePhoto: (p) => backend.put('photos', p.id, p),
    deletePhoto: (id) => backend.delete('photos', id),
    async dump() {
      return {
        settings: await store.getSettings(),
        profile: await store.getProfile(),
        courses: await backend.all<CourseProgress>('courses'),
        cards: await backend.all<StoredCard>('cards'),
        mistakes: await backend.all<Mistake>('mistakes'),
        speaking: await getSpeaking(),
        words: await backend.all<MyWord>('words'),
      }
    },
    replace(data) {
      const rows: Row[] = [
        { table: 'settings', key: 'me', value: data.settings },
        { table: 'profile', key: 'me', value: data.profile },
        ...data.courses.map((c): Row => ({ table: 'courses', key: c.lang, value: c })),
        ...data.cards.map((c): Row => ({ table: 'cards', key: cardKey(c), value: c })),
        ...data.mistakes.map((m): Row => ({ table: 'mistakes', key: mistakeKey(m), value: m })),
        ...data.words.map((w): Row => ({ table: 'words', key: w.id, value: w })),
        ...Object.entries(data.speaking).map(([d, s]): Row => ({ table: 'speaking', key: d, value: s })),
      ]
      return backend.replace(TABLES.filter((t) => t !== 'recordings' && t !== 'checks' && t !== 'voices' && t !== 'photos'), rows)
    },
  }
  return store
}

/** Opens the on-phone store. If the phone refuses, data lives in memory and `persistent` is false. */
export async function openStore(name = 'mozhi'): Promise<Store> {
  try {
    const backend = await idbBackend(name)
    // Ask the phone not to clear our data when space is low. Refusal is fine.
    void globalThis.navigator?.storage?.persist?.()
    return storeOn(backend, true)
  } catch {
    return storeOn(memoryBackend(), false)
  }
}
