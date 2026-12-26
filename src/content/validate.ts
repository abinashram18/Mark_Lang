import {
  bargainSchema,
  boardLinesSchema,
  boardSchema,
  cousinsSchema,
  lifeSchema,
  courseSchema,
  cultureSchema,
  examSchema,
  lessonSchema,
  lessonTextSchema,
  listeningSchema,
  phraseSchema,
  phraseTextSchema,
  sayingSchema,
  scriptSchema,
  storySharedSchema,
  storyTextSchema,
  swapSharedSchema,
  swapTextSchema,
} from './schema.ts'
import type { BaseLang, BaseLine, Course, LifePack, Lesson, LessonText, RoleNode, Script, SharedBargain, SharedBoard, SharedDialogue, Step, Guided, SayingPack, Story, StoryShared, SwapShared, SwapText, TargetLang } from './types.ts'

/** Path of a lesson file under content/, for example "hi/a0/l01.json". */
export function lessonPath(lessonId: string, base?: BaseLang): string {
  const [lang, level, number] = lessonId.split('-')
  return `${lang}/${level}/l${number}${base ? `.${base}` : ''}.json`
}

/** Returns one message per problem. An empty list means the content is good. */
export function validateContent(files: Record<string, unknown>): string[] {
  const errors: string[] = []

  function parse<T>(path: string, schema: { safeParse(v: unknown): { success: boolean; data?: unknown; error?: { issues: { path: PropertyKey[]; message: string }[] } } }): T | null {
    if (!(path in files)) {
      errors.push(`${path}: file is missing`)
      return null
    }
    const result = schema.safeParse(files[path])
    if (result.success) return result.data as T
    for (const issue of result.error!.issues) errors.push(`${path}: ${issue.path.join('.')}: ${issue.message}`)
    return null
  }

  for (const coursePath of Object.keys(files).filter((p) => p.endsWith('course.json'))) {
    const course = parse<Course>(coursePath, courseSchema)
    if (!course) continue

    const lessons = course.lessons
      .map((id) => ({ id, lesson: parse<Lesson>(lessonPath(id), lessonSchema) }))
      .flatMap(({ id, lesson }) => (lesson ? [{ id, lesson }] : []))

    const lines = new Map<string, Lesson['lines'][number]>()
    for (const { id, lesson } of lessons) {
      if (lesson.id !== id) errors.push(`${lessonPath(id)}: id is ${lesson.id}, expected ${id}`)
      for (const line of lesson.lines) {
        if (lines.has(line.id)) errors.push(`${lessonPath(id)}: repeated id ${line.id}`)
        if (!line.id.startsWith(`${id}-`)) errors.push(`${lessonPath(id)}: line id ${line.id} must start with ${id}-`)
        lines.set(line.id, line)
      }
      const stepIds = new Set<string>()
      for (const step of lesson.steps) {
        if (stepIds.has(step.id)) errors.push(`${lessonPath(id)}: repeated step id ${step.id}`)
        stepIds.add(step.id)
      }
    }

    const texts = new Map<string, LessonText>()
    for (const base of course.basesReady) {
      for (const { id, lesson } of lessons) {
        const path = lessonPath(id, base)
        const text = parse<LessonText>(path, lessonTextSchema)
        if (!text) continue
        texts.set(path, text)
        const byId = new Map(text.lines.map((l) => [l.id, l]))
        for (const line of lesson.lines) {
          checkExplanation(path, base, line.id, byId.get(line.id), errors)
        }
        for (const step of lesson.steps) {
          for (const key of noteKeys(step)) {
            if (!text.notes[key]) errors.push(`${path}: missing note "${key}"`)
          }
        }
      }
    }

    // A line is heard before it is ever tested, in this lesson or an earlier one.
    const heard = new Set<string>()
    for (const { id, lesson } of lessons) {
      const path = lessonPath(id)
      for (const step of lesson.steps) {
        if (step.type === 'listen') heard.add(step.line)
        if ((step.type === 'choice' || step.type === 'tiles' || step.type === 'type') && !heard.has(step.line)) {
          errors.push(`${path}: step ${step.id} is tested before it is heard: ${step.line}`)
        }
        if (step.type === 'drill') {
          for (const { cue, answer } of step.swaps) {
            if (cue === answer || answer === step.model) errors.push(`${path}: drill ${step.id} has nothing to change: ${answer}`)
          }
        }
      }
      for (const line of lesson.lines) {
        if (!lesson.steps.some((s) => s.type === 'listen' && s.line === line.id)) {
          errors.push(`${path}: line is never taught by a listen step: ${line.id}`)
        }
      }
      for (const step of lesson.steps) {
        for (const lineId of lineIds(step)) {
          const line = lines.get(lineId)
          if (!line) errors.push(`${path}: step ${step.id} uses unknown line ${lineId}`)
          else if (line.safety === 'offensive') errors.push(`${path}: step ${step.id} uses offensive line ${lineId}`)
        }
        if (step.type === 'roleplay') checkRolePlay(path, step.id, step.start, step.nodes, errors)
        if (step.type === 'choice') {
          for (const base of course.basesReady) {
            const text = texts.get(lessonPath(id, base))
            const meaning = (lineId: string) => text?.lines.find((l) => l.id === lineId)?.meaning
            for (const wrong of step.wrong) {
              if (meaning(wrong) && meaning(wrong) === meaning(step.line)) {
                errors.push(`${path}: step ${step.id} has two choices with the same meaning (${base}): ${wrong}`)
              }
            }
          }
        }
      }
    }

    const scriptPath = `${course.lang}/script.json`
    const script = scriptPath in files ? parse<Script>(scriptPath, scriptSchema) : null
    if (script) checkScript(scriptPath, script, course.basesReady, errors)

    const phrasePath = `${course.lang}/phrases.json`
    if (phrasePath in files) {
      const phrases = parse<{ lines: Lesson['lines'] }>(phrasePath, phraseSchema)?.lines ?? []
      for (const base of course.basesReady) {
        const path = `${course.lang}/phrases.${base}.json`
        const byId = new Map(parse<{ lines: BaseLine[] }>(path, phraseTextSchema)?.lines.map((l) => [l.id, l]))
        for (const line of phrases) checkExplanation(path, base, line.id, byId.get(line.id), errors)
      }
    }

    const boardPath = `${course.lang}/board.json`
    if (boardPath in files && 'shared/board.json' in files) {
      const own = parse<{ lines: Lesson['lines'] }>(boardPath, boardLinesSchema)?.lines ?? []
      for (const base of course.basesReady) {
        const path = `${course.lang}/board.${base}.json`
        const byId = new Map(parse<{ lines: BaseLine[] }>(path, phraseTextSchema)?.lines.map((l) => [l.id, l]))
        for (const line of own) checkExplanation(path, base, line.id, byId.get(line.id), errors)
      }
      const phrases = (files[phrasePath] as { lines?: { id: string }[] } | undefined)?.lines ?? []
      const known = new Set([...own, ...phrases].map((l) => l.id))
      const board = parse<SharedBoard>('shared/board.json', boardSchema)
      for (const ref of board ? [board.prompt, ...board.cards.flatMap((c) => [c.say, ...c.replies])] : []) {
        if (!known.has(`${course.lang}-${ref}`)) errors.push(`shared/board.json: unknown line ${course.lang}-${ref}`)
      }
    }

    const listeningPath = 'shared/listening.json'
    if (listeningPath in files) {
      const shared = parse<{ dialogues: SharedDialogue[] }>(listeningPath, listeningSchema)
      for (const dialogue of shared?.dialogues ?? []) {
        for (const ref of dialogue.turns) {
          const lineId = `${course.lang}-a0-${ref}`
          if (!lines.has(lineId)) errors.push(`${listeningPath}: ${dialogue.id} uses unknown line ${lineId}`)
        }
        if (dialogue.ask.some((turn) => turn >= dialogue.turns.length)) {
          errors.push(`${listeningPath}: ${dialogue.id} asks about a turn that is not there`)
        }
      }
    }

    const bargainPath = 'shared/bargain.json'
    if (bargainPath in files) {
      const game = parse<SharedBargain>(bargainPath, bargainSchema)
      for (const ref of (game?.rounds ?? []).flatMap((r) => [r.npc, r.right, ...r.wrong])) {
        const lineId = `${course.lang}-a0-${ref}`
        if (!lines.has(lineId)) errors.push(`${bargainPath}: unknown line ${lineId}`)
      }
    }
    const lifePath = `${course.lang}/life.json`
    if (lifePath in files) {
      const life = parse<LifePack>(lifePath, lifeSchema)
      if (life) checkLife(lifePath, life, course.basesReady, errors)
    }

    const swapPath = `${course.lang}/swap.json`
    if (swapPath in files) {
      const text = parse<SwapText>(swapPath, swapTextSchema)
      const shared = parse<SwapShared>('shared/swap.json', swapSharedSchema)
      if (text && shared) checkSwap(swapPath, shared, text, course.lang, course.basesReady, errors)
    }

    const storyPath = `${course.lang}/stories.json`
    if (storyPath in files) {
      const text = parse<{ lines: Record<string, Guided> }>(storyPath, storyTextSchema)
      const shared = parse<StoryShared>('shared/stories.json', storySharedSchema)
      if (text && shared) {
        for (const key of Object.keys(shared.lines)) {
          const line = text.lines[key]
          if (!line) errors.push(`${storyPath}: no line ${key}`)
          else checkGuide(storyPath, line, course.lang, course.basesReady, errors)
        }
      }
    }

    const sayingPath = `${course.lang}/sayings.json`
    if (sayingPath in files) {
      const pack = parse<SayingPack>(sayingPath, sayingSchema)
      for (const saying of [...(pack?.twisters ?? []), ...(pack?.proverbs ?? [])]) {
        checkGuide(sayingPath, saying, course.lang, course.basesReady, errors)
      }
    }

    for (const [name, schema] of [['exam', examSchema], ['culture', cultureSchema], ['cousins', cousinsSchema]] as const) {
      const path = `${course.lang}/${name}.json`
      if (path in files) parse(path, schema)
    }

    for (const pair of course.soundTwins) {
      for (const lineId of pair) if (!lines.has(lineId)) errors.push(`${coursePath}: sound pair uses unknown line ${lineId}`)
    }
  }

  if ('shared/stories.json' in files) {
    const shared = parse<StoryShared>('shared/stories.json', storySharedSchema)
    for (const story of shared?.stories ?? []) checkStory(story, shared!, errors)
  }

  return [...new Set(errors)]
}

/** A learner who reads Tamil or English must be able to sound the sentence out. */
function checkGuide(path: string, line: Guided, lang: TargetLang, bases: BaseLang[], errors: string[]) {
  if (bases.includes('ta') && lang !== 'ta' && !/\p{Script=Tamil}/u.test(line.pron ?? '')) {
    errors.push(`${path}: needs pronunciation in Tamil letters: ${line.native}`)
  }
  if (bases.includes('en') && lang !== 'en' && !line.say) errors.push(`${path}: needs pronunciation in English letters: ${line.native}`)
}

function checkSwap(path: string, shared: SwapShared, text: SwapText, lang: TargetLang, bases: BaseLang[], errors: string[]) {
  for (const { id } of shared.patterns) {
    const pattern = text.patterns[id]
    if (!pattern) {
      errors.push(`${path}: no pattern ${id}`)
      continue
    }
    const forms = [pattern.native, pattern.roman, pattern.pron, pattern.say].filter((f) => f !== undefined)
    if (forms.some((form) => !form.includes('{x}'))) errors.push(`${path}: pattern ${id} needs {x} in every form`)
    checkGuide(path, pattern, lang, bases, errors)
  }
  for (const { id } of shared.words) {
    const word = text.words[id]
    if (!word) errors.push(`${path}: no word ${id}`)
    else checkGuide(path, word, lang, bases, errors)
  }
}

function checkStory(story: Story, shared: StoryShared, errors: string[]) {
  const where = `shared/stories.json: story ${story.id}`
  const line = (key: string) => {
    if (!(key in shared.lines)) errors.push(`${where} uses unknown line ${key}`)
  }
  if (!(story.start in story.nodes)) errors.push(`${where} starts at unknown node ${story.start}`)
  for (const [id, node] of Object.entries(story.nodes)) {
    line(node.npc)
    if (!node.choices === !node.end) errors.push(`${where}: node ${id} needs either replies or an ending`)
    for (const choice of node.choices ?? []) {
      line(choice.line)
      if (!(choice.next in story.nodes)) errors.push(`${where} goes to unknown node ${choice.next}`)
    }
  }
}

function checkExplanation(path: string, base: BaseLang, lineId: string, explained: BaseLine | undefined, errors: string[]) {
  if (!explained) errors.push(`${path}: no explanation for ${lineId}`)
  else if (base === 'ta' && !/\p{Script=Tamil}/u.test(explained.pron)) {
    errors.push(`${path}: pronunciation has no Tamil letters: ${lineId}`)
  } else if (base === 'en' && [...explained.pron.matchAll(/\p{L}/gu)].some(([c]) => !/\p{Script=Latin}/u.test(c))) {
    errors.push(`${path}: pronunciation must use Latin letters: ${lineId}`)
  }
}

function checkLife(path: string, life: LifePack, bases: BaseLang[], errors: string[]) {
  for (const sentence of [life.name, life.town]) {
    if (!sentence.native.includes('{x}')) errors.push(`${path}: needs {x} for the learner's words: ${sentence.native}`)
  }
  if (!bases.includes('ta')) return
  for (const sentence of [life.name, life.town, ...life.jobs, ...life.likes]) {
    if (!/\p{Script=Tamil}/u.test(sentence.pron ?? '')) errors.push(`${path}: needs pronunciation in Tamil letters: ${sentence.native}`)
  }
}

/** A quiz needs sounds that can be told apart. */
function checkScript(path: string, script: Script, bases: BaseLang[], errors: string[]) {
  for (const group of script.groups) {
    for (const base of bases) {
      const seen = new Set<string>()
      for (const letter of group.letters) {
        const sound = letter[base]
        if (base === 'ta' && !/\p{Script=Tamil}/u.test(sound ?? '')) {
          errors.push(`${path}: group ${group.id}: ${letter.char} needs its sound in Tamil letters`)
        }
        if (!sound) continue
        if (seen.has(sound)) errors.push(`${path}: group ${group.id}: two letters sound the same (${base}): ${sound}`)
        seen.add(sound)
      }
    }
  }
}

function lineIds(step: Step): string[] {
  switch (step.type) {
    case 'listen':
    case 'tiles':
    case 'type':
      return [step.line]
    case 'choice':
      return [step.line, ...step.wrong]
    case 'drill':
      return [step.model, ...step.swaps.flatMap((s) => [s.cue, s.answer])]
    case 'roleplay':
      return step.nodes.flatMap((n) => [n.npc, ...n.replies.map((r) => r.line)])
    case 'talk':
      return step.models
  }
}

function noteKeys(step: Step): string[] {
  switch (step.type) {
    case 'type':
      return step.mistakes.map((m) => m.note)
    case 'roleplay':
      return [step.goal, ...step.nodes.flatMap((n) => n.replies.flatMap((r) => (r.note ? [r.note] : [])))]
    case 'talk':
      return [step.prompt, ...step.checklist]
    default:
      return []
  }
}

function checkRolePlay(path: string, stepId: string, start: string, nodes: RoleNode[], errors: string[]) {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  if (!byId.has(start)) errors.push(`${path}: step ${stepId} starts at unknown node ${start}`)
  for (const node of nodes) {
    for (const reply of node.replies) {
      if (reply.next !== null && !byId.has(reply.next)) errors.push(`${path}: step ${stepId} goes to unknown node ${reply.next}`)
    }
  }
  // A scene ends when a reply that is ok leads to null. Only ok replies move the scene forward.
  const seen = new Set<string>()
  const queue = [start]
  while (queue.length > 0) {
    const node = byId.get(queue.pop()!)
    if (!node || seen.has(node.id)) continue
    seen.add(node.id)
    for (const reply of node.replies.filter((r) => r.ok)) {
      if (reply.next === null) return
      queue.push(reply.next)
    }
  }
  errors.push(`${path}: role-play never ends: step ${stepId}`)
}
