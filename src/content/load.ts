import type {
  BaseLang,
  BaseLine,
  Board,
  SharedBoard,
  Course,
  CousinWord,
  LifePack,
  CultureNote,
  ExamPack,
  SharedBargain,
  Lesson,
  LessonText,
  Line,
  LoadedCourse,
  LoadedLesson,
  PhraseGroup,
  SayingPack,
  Script,
  SharedDialogue,
  StoryPack,
  StoryShared,
  SwapPack,
  SwapShared,
  SwapText,
  Guided,
  TargetLang,
  TargetLine,
} from './types.ts'
import type { Searchable } from '../core/search.ts'
import { lessonPath } from './validate.ts'

/** Content files by their path inside content/. The list of courses and the shared files are always here. */
const files: Record<string, unknown> = {}
const keep = (modules: Record<string, unknown>) => {
  for (const [path, data] of Object.entries(modules)) files[path.replace('/content/', '')] = data
}
keep(import.meta.glob(['/content/*/course.json', '/content/shared/*.json'], { eager: true, import: 'default' }))

/** One download per language, so the phone only reads the language being learned. */
const PACKS: Record<TargetLang, () => Promise<{ default: Record<string, unknown> }>> = {
  hi: () => import('./packs/hi.ts'),
  en: () => import('./packs/en.ts'),
  ta: () => import('./packs/ta.ts'),
  ml: () => import('./packs/ml.ts'),
  te: () => import('./packs/te.ts'),
  kn: () => import('./packs/kn.ts'),
  de: () => import('./packs/de.ts'),
  fr: () => import('./packs/fr.ts'),
}
const ready = new Set<TargetLang>()

/** Must finish before loadCourse can give that language. */
export async function ensureCourse(lang: TargetLang): Promise<void> {
  if (ready.has(lang)) return
  keep((await PACKS[lang]()).default)
  ready.add(lang)
}

const TARGETS: TargetLang[] = ['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr']

export function mergeLine(target: TargetLine, base: BaseLine): Line {
  return {
    id: target.id,
    native: target.native,
    roman: target.roman,
    register: target.register,
    pron: base.pron,
    meaning: base.meaning,
    verified: target.status === 'verified' && base.status === 'verified',
    accept: target.accept ?? [],
    audio: target.audio,
    safety: target.safety,
  }
}

/** A sentence that is not a course line, so it can still be spoken and shown. */
export function spoken(native: string, roman = native, audio?: string): Line {
  return { id: `say-${native}`, native, roman, register: 'neutral', pron: '', meaning: '', verified: false, accept: [], audio }
}

/** Builds a course from content files. The files must already pass validateContent. */
export function buildCourse(source: Record<string, unknown>, lang: TargetLang, base: BaseLang): LoadedCourse | null {
  const course = source[`${lang}/course.json`] as Course | undefined
  if (!course || !course.basesReady.includes(base)) return null

  const lines = new Map<string, Line>()
  const line = (id: string): Line => {
    const found = lines.get(id)
    if (!found) throw new Error(`unknown line ${id}`)
    return found
  }

  const lessons: LoadedLesson[] = course.lessons.map((id) => {
    const lesson = source[lessonPath(id)] as Lesson
    const text = source[lessonPath(id, base)] as LessonText
    const explained = new Map(text.lines.map((l) => [l.id, l]))
    for (const target of lesson.lines) lines.set(target.id, mergeLine(target, explained.get(target.id)!))
    return {
      id: lesson.id,
      unit: lesson.unit,
      level: lesson.level,
      title: text.title,
      story: text.story,
      ending: text.ending,
      tip: text.tip,
      steps: lesson.steps,
      notes: text.notes,
      lineIds: lesson.lines.map((l) => l.id),
      line,
    }
  })

  const shared = source['shared/listening.json'] as { dialogues: SharedDialogue[] } | undefined
  const dialogues = (shared?.dialogues ?? []).map((d) => ({ ...d, turns: d.turns.map((ref) => line(`${lang}-a0-${ref}`)) }))
  const extra = source[`${lang}/phrases.json`] as { lines: (TargetLine & { group: PhraseGroup })[] } | undefined
  const extraText = source[`${lang}/phrases.${base}.json`] as { lines: BaseLine[] } | undefined
  const phrases = (extra?.lines ?? []).map((target) => ({
    ...mergeLine(target, extraText!.lines.find((l) => l.id === target.id)!),
    group: target.group,
  }))

  const ref = (short: string) => line(`${lang}-a0-${short}`)
  const fares = source['shared/bargain.json'] as SharedBargain | undefined
  const bargain = fares && {
    start: fares.start,
    rounds: fares.rounds.map((r) => ({ npc: ref(r.npc), right: ref(r.right), wrong: r.wrong.map(ref), fare: r.fare })),
  }
  const exam = source[`${lang}/exam.json`] as ExamPack | undefined
  const culture = (source[`${lang}/culture.json`] as { notes: CultureNote[] } | undefined)?.notes ?? []

  const cousins = (source[`${lang}/cousins.json`] as { words: CousinWord[] } | undefined)?.words ?? []
  const life = source[`${lang}/life.json`] as LifePack | undefined

  const swapText = source[`${lang}/swap.json`] as SwapText | undefined
  const swapShared = source['shared/swap.json'] as SwapShared | undefined
  const swap: SwapPack | undefined = swapText &&
    swapShared && {
      patterns: swapShared.patterns.map((p) => ({ ...p, ...swapText.patterns[p.id] })),
      words: swapShared.words.map((w) => ({ ...w, ...swapText.words[w.id] })),
    }
  const storyText = source[`${lang}/stories.json`] as { lines: Record<string, Guided> } | undefined
  const storyShared = source['shared/stories.json'] as StoryShared | undefined
  const stories: StoryPack | undefined = storyText &&
    storyShared && {
      stories: storyShared.stories,
      lines: Object.fromEntries(Object.entries(storyShared.lines).map(([key, m]) => [key, { ...m, ...storyText.lines[key] }])),
    }
  const sayings = source[`${lang}/sayings.json`] as SayingPack | undefined

  const own = source[`${lang}/board.json`] as { lines: TargetLine[] } | undefined
  const ownText = source[`${lang}/board.${base}.json`] as { lines: BaseLine[] } | undefined
  const onBoard = (own?.lines ?? []).map((target) => mergeLine(target, ownText!.lines.find((l) => l.id === target.id)!))
  const sharedBoard = source['shared/board.json'] as SharedBoard | undefined
  const byShort = new Map([...phrases, ...onBoard].map((l) => [l.id.slice(lang.length + 1), l]))
  const card = (short: string) => byShort.get(short)!
  const board: Board | undefined = own &&
    sharedBoard && {
      prompt: card(sharedBoard.prompt),
      cards: sharedBoard.cards.map((c) => ({ ...c, say: card(c.say), replies: c.replies.map(card) })),
    }

  // The learner may type in either of the two languages they might know.
  const other: BaseLang = base === 'ta' ? 'en' : 'ta'
  const otherFiles = [...course.lessons.map((id) => lessonPath(id, other)), `${lang}/phrases.${other}.json`, `${lang}/board.${other}.json`]
  const also = new Map(otherFiles.flatMap((path) => (source[path] as { lines?: BaseLine[] } | undefined)?.lines ?? []).map((l) => [l.id, l.meaning]))
  const findable: Searchable[] = [...lines.values(), ...phrases, ...onBoard].map((l) => ({ line: l, also: also.get(l.id) }))
  for (const [key, told] of Object.entries(stories?.lines ?? {})) {
    const id = `${lang}-story-${key}`
    const pron = (base === 'ta' ? told.pron : told.say) ?? ''
    findable.push({ line: { ...spoken(told.native, told.roman), id, pron, meaning: told[base] }, also: told[other] })
  }

  return { board, findable, swap, stories, sayings, course, lessons, line, bargain, exam, culture, cousins, life, phrases, dialogues, script: source[`${lang}/script.json`] as Script | undefined }
}

/** Returns null when the language is not loaded or has no lessons for this base language yet. */
export function loadCourse(lang: TargetLang, base: BaseLang): LoadedCourse | null {
  if (!ready.has(lang)) return null
  return buildCourse(files, lang, base)
}

export function courseOptions(base: BaseLang): { lang: TargetLang; ready: boolean }[] {
  return TARGETS.filter((lang) => lang !== base).map((lang) => ({
    lang,
    ready: (files[`${lang}/course.json`] as Course | undefined)?.basesReady.includes(base) ?? false,
  }))
}
