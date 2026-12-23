import type {
  BaseLang,
  BaseLine,
  Course,
  CultureNote,
  ExamPack,
  SharedBargain,
  Lesson,
  LessonText,
  Line,
  LoadedCourse,
  LoadedLesson,
  PhraseGroup,
  Script,
  SharedDialogue,
  TargetLang,
  TargetLine,
} from './types.ts'
import { lessonPath } from './validate.ts'

const modules = import.meta.glob('/content/**/*.json', { eager: true, import: 'default' })
const files: Record<string, unknown> = Object.fromEntries(
  Object.entries(modules).map(([path, data]) => [path.replace('/content/', ''), data]),
)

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

  return { course, lessons, line, bargain, exam, culture, phrases, dialogues, script: source[`${lang}/script.json`] as Script | undefined }
}

/** Returns null when the course has no lessons for this base language yet. */
export function loadCourse(lang: TargetLang, base: BaseLang): LoadedCourse | null {
  return buildCourse(files, lang, base)
}

export function courseOptions(base: BaseLang): { lang: TargetLang; ready: boolean }[] {
  return TARGETS.filter((lang) => lang !== base).map((lang) => ({
    lang,
    ready: (files[`${lang}/course.json`] as Course | undefined)?.basesReady.includes(base) ?? false,
  }))
}
