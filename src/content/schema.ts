import { z } from 'zod'

const status = z.enum(['ai_draft', 'verified'])
const text = z.string().min(1)
const lang = z.enum(['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'])
const base = z.enum(['ta', 'en'])

const targetLine = z.strictObject({
  id: text,
  native: text,
  roman: text,
  register: z.enum(['formal', 'neutral', 'casual', 'slang']),
  status,
  accept: z.array(text).optional(),
  safety: z.enum(['safe', 'friends_only', 'offensive']).optional(),
  audio: text.optional(),
})

const roleNode = z.strictObject({
  id: text,
  npc: text,
  replies: z.array(z.strictObject({ line: text, next: text.nullable(), ok: z.boolean(), note: text.optional() })).min(1),
})

const step = z.discriminatedUnion('type', [
  z.strictObject({ id: text, type: z.literal('listen'), line: text }),
  z.strictObject({ id: text, type: z.literal('choice'), line: text, wrong: z.array(text).min(1) }),
  z.strictObject({ id: text, type: z.literal('tiles'), line: text, extra: z.array(text) }),
  z.strictObject({
    id: text,
    type: z.literal('type'),
    line: text,
    mistakes: z.array(z.strictObject({ answer: text, note: text })),
  }),
  z.strictObject({
    id: text,
    type: z.literal('drill'),
    model: text,
    swaps: z.array(z.strictObject({ cue: text, answer: text })).min(1),
  }),
  z.strictObject({ id: text, type: z.literal('roleplay'), goal: text, start: text, nodes: z.array(roleNode).min(1) }),
  z.strictObject({
    id: text,
    type: z.literal('talk'),
    prompt: text,
    seconds: z.number().int().positive(),
    checklist: z.array(text),
    models: z.array(text).min(1),
  }),
])

export const lessonSchema = z.strictObject({
  id: text,
  lang,
  level: z.enum(['A0', 'A1', 'A2', 'B1', 'B2', 'C1']),
  unit: z.number().int().positive(),
  lines: z.array(targetLine).min(1),
  steps: z.array(step).min(1),
})

export const lessonTextSchema = z.strictObject({
  id: text,
  title: text,
  story: text,
  ending: text.optional(),
  tip: text.optional(),
  notes: z.record(z.string(), text),
  lines: z.array(z.strictObject({ id: text, pron: text, meaning: text, status })),
})

const words = z.strictObject({ ta: text, en: text })

export const scriptSchema = z.strictObject({
  groups: z
    .array(
      z.strictObject({
        id: text,
        title: words,
        letters: z.array(z.strictObject({ char: text, en: text, ta: text.optional(), say: text.optional() })).min(4),
      }),
    )
    .min(1),
})

export const listeningSchema = z.strictObject({
  dialogues: z.array(
    z.strictObject({
      id: text,
      title: words,
      turns: z.array(z.string().regex(/^\d\d-\d\d$/)).min(2),
      ask: z.array(z.number().int().nonnegative()).min(1),
    }),
  ),
})

export const phraseSchema = z.strictObject({
  lines: z.array(targetLine.extend({ group: z.enum(['help', 'health', 'travel', 'shop', 'casual']) })),
})

export const phraseTextSchema = z.strictObject({ lines: lessonTextSchema.shape.lines })

const ref = z.string().regex(/^\d\d-\d\d$/)

export const boardLinesSchema = z.strictObject({ lines: z.array(targetLine).min(1) })

const boardRef = z.string().regex(/^(bd-[a-z0-9]+|ph-\d\d)$/)

export const boardSchema = z.strictObject({
  prompt: boardRef,
  cards: z
    .array(
      z.strictObject({
        group: z.enum(['help', 'health', 'travel', 'shop']),
        say: boardRef,
        replies: z.array(boardRef).min(2),
        number: z.enum(['money', 'platform']).optional(),
      }),
    )
    .min(1),
})

export const bargainSchema = z.strictObject({
  start: z.number().int().positive(),
  rounds: z.array(z.strictObject({ npc: ref, right: ref, wrong: z.array(ref).min(1), fare: z.number().int().positive() })).min(1),
})

export const examSchema = z.strictObject({
  name: text,
  parts: z.array(
    z.strictObject({
      id: text,
      title: words,
      how: words,
      prepSeconds: z.number().int().nonnegative(),
      talkSeconds: z.number().int().positive(),
      prompts: z.array(z.strictObject({ q: text, gloss: words })).min(1),
      model: text,
      checklist: z.array(words).min(1),
    }),
  ),
})

export const cultureSchema = z.strictObject({ notes: z.array(z.strictObject({ title: words, body: words })) })

export const cousinsSchema = z.strictObject({
  words: z.array(z.strictObject({ native: text, roman: text, pron: text, tamil: text, tamilRoman: text, en: text })).min(1),
})

const lifeSentence = z.strictObject({
  native: text,
  roman: text,
  pron: text.optional(),
  ta: text,
  en: text,
  note: words.optional(),
})

export const lifeSchema = z.strictObject({
  name: lifeSentence,
  town: lifeSentence,
  jobs: z.array(lifeSentence).min(1),
  likes: z.array(lifeSentence).min(1),
})

const guided = { native: text, roman: text, pron: text.optional(), say: text.optional() }
const meaning = { ta: text, en: text }

export const swapSharedSchema = z.strictObject({
  patterns: z.array(z.strictObject({ id: text, ...meaning })).min(1),
  words: z.array(z.strictObject({ id: text, group: text, ...meaning })).min(2),
})

export const swapTextSchema = z.strictObject({
  patterns: z.record(text, z.strictObject(guided)),
  words: z.record(text, z.strictObject({ ...guided, label: z.strictObject(guided).optional() })),
})

export const storySharedSchema = z.strictObject({
  lines: z.record(text, z.strictObject(meaning)),
  stories: z.array(
    z.strictObject({
      id: text,
      icon: text,
      title: z.strictObject(meaning),
      intro: z.strictObject(meaning),
      start: text,
      nodes: z.record(
        text,
        z.strictObject({
          npc: text,
          choices: z.array(z.strictObject({ line: text, next: text })).min(1).optional(),
          end: z.strictObject(meaning).optional(),
        }),
      ),
    }),
  ),
})

export const storyTextSchema = z.strictObject({ lines: z.record(text, z.strictObject(guided)) })

const saying = z.strictObject({ ...guided, ...meaning })
export const sayingSchema = z.strictObject({ twisters: z.array(saying).min(1), proverbs: z.array(saying).min(1) })

export const courseSchema = z.strictObject({
  lang,
  ttsTag: text,
  basesReady: z.array(base),
  lessons: z.array(text),
  soundTwins: z.array(z.tuple([text, text])),
})
