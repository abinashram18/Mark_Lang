import type { Searchable } from '../core/search.ts'
export type TargetLang = 'hi' | 'en' | 'ta' | 'ml' | 'te' | 'kn' | 'de' | 'fr'
export type BaseLang = 'ta' | 'en'
export type Level = 'A0' | 'A1' | 'A2' | 'B1' | 'B2' | 'C1'
export type Register = 'formal' | 'neutral' | 'casual' | 'slang'
export type Status = 'ai_draft' | 'verified'

export interface TargetLine {
  id: string
  native: string
  roman: string
  register: Register
  status: Status
  accept?: string[]
  safety?: 'safe' | 'friends_only' | 'offensive'
  audio?: string
}

export interface BaseLine {
  id: string
  pron: string
  meaning: string
  status: Status
}

export interface RoleNode {
  id: string
  npc: string
  replies: { line: string; next: string | null; ok: boolean; note?: string }[]
}

export type Step =
  | { id: string; type: 'listen'; line: string }
  | { id: string; type: 'choice'; line: string; wrong: string[] }
  | { id: string; type: 'tiles'; line: string; extra: string[] }
  | { id: string; type: 'type'; line: string; mistakes: { answer: string; note: string }[] }
  | { id: string; type: 'drill'; model: string; swaps: { cue: string; answer: string }[] }
  | { id: string; type: 'roleplay'; goal: string; start: string; nodes: RoleNode[] }
  | { id: string; type: 'talk'; prompt: string; seconds: number; checklist: string[]; models: string[] }

export type StepType = Step['type']

export interface Lesson {
  id: string
  lang: TargetLang
  level: Level
  unit: number
  lines: TargetLine[]
  steps: Step[]
}

export interface LessonText {
  id: string
  title: string
  story: string
  /** Shown when the lesson is done: the cliff-hanger at the end of a unit. */
  ending?: string
  /** A short grammar note about the lesson. */
  tip?: string
  notes: Record<string, string>
  lines: BaseLine[]
}

export interface Course {
  lang: TargetLang
  ttsTag: string
  basesReady: BaseLang[]
  lessons: string[]
  soundTwins: [string, string][]
}

export interface Letter {
  char: string
  /** The sound, written for English readers. */
  en: string
  /** The sound in Tamil letters. */
  ta?: string
  /** What the voice says, when the letter alone is not enough. */
  say?: string
}

/** Text written once for each base language. */
export type Words = Record<BaseLang, string>

export interface ScriptGroup {
  id: string
  title: Words
  letters: Letter[]
}

export interface Script {
  groups: ScriptGroup[]
}

/** A conversation made of course lines. `turns` are "lesson-line" numbers, for example "01-02". */
export interface SharedDialogue {
  id: string
  title: Words
  turns: string[]
  /** Which turns are asked about, counted from 0. */
  ask: number[]
}

export interface Dialogue extends Omit<SharedDialogue, 'turns'> {
  turns: Line[]
}

export type PhraseGroup = 'help' | 'health' | 'travel' | 'shop' | 'casual'

export interface Phrase extends Line {
  group: PhraseGroup
}

export type BoardGroup = 'help' | 'health' | 'travel' | 'shop'

/** The other person may also type a number: a price, or a platform. */
export type BoardNumber = 'money' | 'platform'

/** What the learner can show, and the answers the other person can tap. Ids are short: "bd-yes", "ph-05". */
export interface SharedBoard {
  prompt: string
  cards: { group: BoardGroup; say: string; replies: string[]; number?: BoardNumber }[]
}

export interface BoardCard {
  group: BoardGroup
  say: Line
  replies: Line[]
  number?: BoardNumber
}

export interface Board {
  /** Asks the other person to tap an answer. */
  prompt: Line
  cards: BoardCard[]
}

export interface SharedBargain {
  start: number
  rounds: { npc: string; right: string; wrong: string[]; fare: number }[]
}

export interface Bargain {
  start: number
  rounds: { npc: Line; right: Line; wrong: Line[]; fare: number }[]
}

export interface ExamPart {
  id: string
  title: Words
  how: Words
  prepSeconds: number
  talkSeconds: number
  prompts: { q: string; gloss: Words }[]
  model: string
  checklist: Words[]
}

export interface ExamPack {
  name: string
  parts: ExamPart[]
}

export interface CultureNote {
  title: Words
  body: Words
}

/** A target word that sounds like a Tamil word the learner knows. */
export interface CousinWord {
  native: string
  roman: string
  pron: string
  tamil: string
  tamilRoman: string
  en: string
}

/** One sentence about the learner. `{x}` is where their own word goes. */
export interface LifeSentence {
  native: string
  roman: string
  pron?: string
  ta: string
  en: string
  note?: Words
}

export interface LifePack {
  name: LifeSentence
  town: LifeSentence
  jobs: LifeSentence[]
  likes: LifeSentence[]
}

/** A target-language sentence with what helps a learner read it out. */
export interface Guided {
  native: string
  roman: string
  /** In Tamil letters. */
  pron?: string
  /** In English sounds. */
  say?: string
}

export type Meaning = { ta: string; en: string }

export interface SwapShared {
  patterns: ({ id: string } & Meaning)[]
  words: ({ id: string; group: string } & Meaning)[]
}

/** `label` is the word standing alone, where the patterns need a different form. */
export type SwapWord = Guided & { label?: Guided }

export interface SwapText {
  patterns: Record<string, Guided>
  words: Record<string, SwapWord>
}

/** Sentence patterns, and the words that drop into their `{x}`. */
export interface SwapPack {
  patterns: ({ id: string } & Meaning & Guided)[]
  words: ({ id: string; group: string } & Meaning & SwapWord)[]
}

export interface StoryNode {
  /** The line the other person says. */
  npc: string
  choices?: { line: string; next: string }[]
  /** Present on the last node of a path. */
  end?: Meaning
}

export interface Story {
  id: string
  icon: string
  title: Meaning
  intro: Meaning
  start: string
  nodes: Record<string, StoryNode>
}

export interface StoryShared {
  lines: Record<string, Meaning>
  stories: Story[]
}

export interface StoryPack {
  lines: Record<string, Meaning & Guided>
  stories: Story[]
}

export type Saying = Meaning & Guided

export interface SayingPack {
  twisters: Saying[]
  proverbs: Saying[]
}

/** A target line joined with its explanation in the base language. */
export interface Line {
  id: string
  native: string
  roman: string
  register: string
  pron: string
  meaning: string
  verified: boolean
  accept: string[]
  audio?: string
  safety?: string
  /** The learner's own word, which nobody checks. */
  own?: boolean
}

export interface LoadedLesson {
  id: string
  unit: number
  level: Level
  title: string
  story: string
  ending?: string
  tip?: string
  steps: Step[]
  notes: Record<string, string>
  lineIds: string[]
  line(id: string): Line
}

export interface LoadedCourse {
  course: Course
  lessons: LoadedLesson[]
  line(id: string): Line
  script?: Script
  dialogues: Dialogue[]
  phrases: Phrase[]
  board?: Board
  /** Every sentence that can be looked up. */
  findable: Searchable[]
  bargain?: Bargain
  exam?: ExamPack
  culture: CultureNote[]
  cousins: CousinWord[]
  life?: LifePack
  swap?: SwapPack
  stories?: StoryPack
  sayings?: SayingPack
}
