import { describe, expect, it } from 'vitest'
import { courseOptions, loadCourse, mergeLine } from '../src/content/load.ts'
import { validateContent } from '../src/content/validate.ts'
import { checkAnswer } from '../src/core/answer.ts'
import { wordTiles } from '../src/core/tiles.ts'
import { t } from '../src/i18n/index.ts'

/** A small valid content set. Each test breaks one thing in a copy of it. */
function fixture(): Record<string, any> {
  const line = (n: number, native: string) => ({
    id: `hi-a0-01-0${n}`, native, roman: `roman ${n}`, register: 'neutral', status: 'ai_draft',
  })
  const text = (pron: (n: number) => string) => ({
    id: 'hi-a0-01', title: 't', story: 's', notes: { goal: 'g' },
    lines: [1, 2].map((n) => ({ id: `hi-a0-01-0${n}`, pron: pron(n), meaning: `m${n}`, status: 'ai_draft' })),
  })
  return {
    'hi/course.json': { lang: 'hi', ttsTag: 'hi-IN', basesReady: ['ta', 'en'], lessons: ['hi-a0-01'], soundTwins: [] },
    'hi/a0/l01.json': {
      id: 'hi-a0-01', lang: 'hi', level: 'A0', unit: 1,
      lines: [line(1, 'नमस्ते'), line(2, 'हाँ')],
      steps: [
        { id: 'l1', type: 'listen', line: 'hi-a0-01-01' },
        { id: 'l2', type: 'listen', line: 'hi-a0-01-02' },
        { id: 's1', type: 'choice', line: 'hi-a0-01-01', wrong: ['hi-a0-01-02'] },
        {
          id: 's2', type: 'roleplay', goal: 'goal', start: 'n1',
          nodes: [{ id: 'n1', npc: 'hi-a0-01-01', replies: [{ line: 'hi-a0-01-02', next: null, ok: true }] }],
        },
      ],
    },
    'hi/a0/l01.ta.json': text(() => 'நமஸ்தே'),
    'hi/a0/l01.en.json': text(() => 'na-mas-te'),
  }
}

const drill = (model: number, cue: number, answer: number) => ({
  id: 'd1', type: 'drill', model: `hi-a0-01-0${model}`,
  swaps: [{ cue: `hi-a0-01-0${cue}`, answer: `hi-a0-01-0${answer}` }],
})

function errorsAfter(change: (f: Record<string, any>) => void): string[] {
  const f = fixture()
  change(f)
  return validateContent(f)
}

describe('loading', () => {
  it('loads Hindi lessons with explanations in the base language', () => {
    expect(loadCourse('hi', 'ta')!.lessons[0].id).toBe('hi-a0-01')
    expect(loadCourse('hi', 'en')!.lessons[0].title).not.toBe(loadCourse('hi', 'ta')!.lessons[0].title)
  })

  it('returns null for a course that is not ready', () => {
    expect(loadCourse('ta', 'ta')).toBeNull()
  })

  it('offers every target except the base language', () => {
    expect(courseOptions('ta').map((o) => o.lang)).toEqual(['hi', 'en', 'ml', 'te', 'kn', 'de', 'fr'])
    expect(courseOptions('en').map((o) => o.lang)).toEqual(['hi', 'ta', 'ml', 'te', 'kn', 'de', 'fr'])
    expect(courseOptions('ta').filter((o) => o.ready).map((o) => o.lang)).toEqual(['hi', 'en', 'ml', 'te', 'kn', 'de', 'fr'])
    expect(courseOptions('en').filter((o) => o.ready).map((o) => o.lang)).toEqual(['hi', 'ta', 'ml', 'te', 'kn', 'de', 'fr'])
  })

  it('marks a line verified only when both parts are verified', () => {
    const target = { id: 'x', native: 'n', roman: 'r', register: 'neutral' as const, status: 'verified' as const }
    const base = { id: 'x', pron: 'p', meaning: 'm', status: 'ai_draft' as const }
    expect(mergeLine(target, base).verified).toBe(false)
    expect(mergeLine(target, { ...base, status: 'verified' }).verified).toBe(true)
  })
})

describe('content checker', () => {
  it('accepts valid content', () => {
    expect(validateContent(fixture())).toEqual([])
  })

  const cases: [string, (f: Record<string, any>) => void, RegExp][] = [
    ['a missing field', (f) => delete f['hi/a0/l01.json'].lines[0].roman, /l01\.json.*roman/],
    ['a repeated id', (f) => (f['hi/a0/l01.json'].lines[1].id = 'hi-a0-01-01'), /repeated.*hi-a0-01-01/],
    ['a line with no explanation', (f) => f['hi/a0/l01.ta.json'].lines.pop(), /l01\.ta\.json.*hi-a0-01-02/],
    ['a step with an unknown line', (f) => (f['hi/a0/l01.json'].steps[2].line = 'hi-a0-01-09'), /unknown line.*hi-a0-01-09/],
    ['an unknown next node', (f) => (f['hi/a0/l01.json'].steps[3].nodes[0].replies[0].next = 'n9'), /unknown node.*n9/],
    ['a role-play that never ends', (f) => (f['hi/a0/l01.json'].steps[3].nodes[0].replies[0].next = 'n1'), /never ends.*s2/],
    ['a Tamil pronunciation without Tamil letters', (f) => (f['hi/a0/l01.ta.json'].lines[0].pron = 'namaste'), /l01\.ta\.json.*Tamil.*hi-a0-01-01/],
    ['an English pronunciation with other letters', (f) => (f['hi/a0/l01.en.json'].lines[0].pron = 'நம'), /l01\.en\.json.*Latin.*hi-a0-01-01/],
    ['an offensive line in a step', (f) => (f['hi/a0/l01.json'].lines[1].safety = 'offensive'), /offensive.*hi-a0-01-02/],
    ['a missing note', (f) => (f['hi/a0/l01.en.json'].notes = {}), /l01\.en\.json.*note.*goal/],
    ['a sound pair with an unknown line', (f) => (f['hi/course.json'].soundTwins = [['hi-a0-01-01', 'zz']]), /unknown line.*zz/],
    ['a drill whose cue is already the answer', (f) => f['hi/a0/l01.json'].steps.push(drill(1, 2, 2)), /drill.*nothing to change/],
    ['a drill whose answer is the model', (f) => f['hi/a0/l01.json'].steps.push(drill(1, 2, 1)), /drill.*nothing to change/],
    ['a line that is never taught', (f) => f['hi/a0/l01.json'].steps.splice(1, 1), /never taught.*hi-a0-01-02/],
    ['a line tested before it is heard', (f) => f['hi/a0/l01.json'].steps.reverse(), /tested before.*hi-a0-01-01/],
    ['two choices with the same meaning', (f) => (f['hi/a0/l01.en.json'].lines[1].meaning = 'm1'), /same meaning.*hi-a0-01-02/],
  ]

  it.each(cases)('reports %s', (_name, change, expected) => {
    expect(errorsAfter(change).join('\n')).toMatch(expected)
  })
})

/** How a learner is likely to type Hindi in Roman letters. */
const typed = (roman: string) =>
  roman
    .normalize('NFD')
    .replace(/([aiu])\u0304?\u0303/g, '$1\u0304n')
    .replace(/a\u0304/g, 'aa')
    .replace(/i\u0304/g, 'ee')
    .replace(/u\u0304/g, 'oo')
    .replace(/\p{M}/gu, '')

describe('Hindi A0 lessons', () => {
  const course = loadCourse('hi', 'en')!
  const count = (lesson: (typeof course.lessons)[number], type: string) => lesson.steps.filter((s) => s.type === type).length

  it('has at least the 5 lessons of unit 1', () => {
    expect(course.lessons.length).toBeGreaterThanOrEqual(5)
  })

  it('gives every lesson 8-12 lines and the full exercise mix', () => {
    for (const lesson of course.lessons) {
      expect(lesson.lineIds.length, lesson.id).toBeGreaterThanOrEqual(8)
      expect(lesson.lineIds.length, lesson.id).toBeLessThanOrEqual(12)
      // Swapping a word is a beginner's exercise; from B1 a lesson ends in free speaking instead.
      for (const type of ['listen', 'choice', 'tiles', 'type', lesson.level.startsWith('A') ? 'drill' : 'talk']) {
        expect(count(lesson, type), `${lesson.id} ${type}`).toBeGreaterThanOrEqual(1)
      }
    }
  })

  it('ends unit 1 with a scene, a self-introduction and a cliff-hanger', () => {
    const five = course.lessons[4]
    expect(count(five, 'roleplay')).toBe(1)
    const talk = five.steps.find((s) => s.type === 'talk')
    expect(talk).toMatchObject({ seconds: 30 })
    expect(five.ending).toBeTruthy()
    expect(loadCourse('hi', 'ta')!.lessons[4].ending).toBeTruthy()
  })

  it('accepts the usual Roman spellings for every line the learner types', () => {
    for (const lesson of course.lessons) {
      const ids = lesson.steps.flatMap((s) =>
        s.type === 'type' ? [s.line] : s.type === 'drill' ? s.swaps.map((w) => w.answer) : [],
      )
      for (const id of ids) {
        const line = lesson.line(id)
        expect(checkAnswer(typed(line.roman), line).kind, `${id} ${typed(line.roman)}`).toBe('correct')
      }
    }
  })

  it('has 10 lessons and 6 sound pairs that resolve', () => {
    expect(course.lessons.filter((l) => l.level === 'A0')).toHaveLength(10)
    const twins = course.course.soundTwins.map((pair) => pair.map((id) => course.line(id).native))
    expect(twins).toEqual([
      ['काली', 'खाली'],
      ['कम', 'गम'],
      ['दाल', 'डाल'],
      ['पल', 'फल'],
      ['बात', 'भात'],
      ['कम', 'काम'],
    ])
  })

  it('ends unit 2 with a scene, a minute of talking and a cliff-hanger', () => {
    const ten = course.lessons[9]
    expect(count(ten, 'roleplay')).toBe(1)
    expect(ten.steps.find((s) => s.type === 'talk')).toMatchObject({ seconds: 60 })
    expect(ten.ending).toBeTruthy()
    expect(loadCourse('hi', 'ta')!.lessons[9].ending).toBeTruthy()
  })
})

/** Found by the review of the whole branch. */
describe('Hindi lessons read by a learner', () => {
  const course = loadCourse('hi', 'en')!
  const tamil = loadCourse('hi', 'ta')!
  const mistakes = (id: string) =>
    course.lessons.flatMap((l) => l.steps).flatMap((s) => (s.type === 'type' && s.line === id ? s.mistakes : []))

  // Written by hand: how people really type, not spellings derived from our own roman.
  it.each([
    ['10-06', 'hum dost hain'],
    ['02-08', 'main delhi se hu'],
    ['02-08', 'mai delhi se hu'],
    ['02-08', 'main dilli se hu'],
    ['02-08', 'मैं दिल्ली से हूं'],
    ['02-10', 'main madurai se hu'],
    ['07-07', 'woh meri bahan hai'],
    ['07-07', 'voh meri behan hai'],
    ['07-07', 'wo meri behan hai'],
    ['01-07', 'phir se bolie'],
    ['01-07', 'फिर से बोलिये'],
    ['09-01', 'muje ye chahiye'],
    ['05-09', 'यहां रोकिए'],
    ['05-04', 'बाजार चलिए'],
    ['07-01', 'yeh meri maa hain'],
    ['07-01', 'यह मेरी माँ हैं'],
    ['07-01', 'yeh meri maa hai'],
    ['07-01', 'यह मेरी माँ है'],
    ['02-01', 'आपका क्या नाम है'],
    ['07-08', 'आप काम क्या करते हैं'],
    ['10-02', 'मुझे थोड़ी-थोड़ी हिंदी आती है'],
    ['10-02', 'मुझे थोड़ी थोड़ी हिन्दी आती है'],
    ['08-06', 'kal milte hai'],
    ['10-06', 'ham dost hai'],
    ['10-06', 'hum dost hai'],
  ])('accepts %s typed as "%s"', (n, answer) => {
    const id = `hi-a0-${n}`
    expect(checkAnswer(answer, course.line(id), mistakes(id)).kind).toBe('correct')
  })

  it('still catches a real mistake', () => {
    expect(checkAnswer('phir se bolo', course.line('hi-a0-01-07'), mistakes('hi-a0-01-07')).kind).toBe('mistake')
    expect(checkAnswer('yeh mera maa hain', course.line('hi-a0-07-01'), mistakes('hi-a0-07-01')).kind).toBe('mistake')
  })

  const scenes = course.lessons.flatMap((l) =>
    l.steps.flatMap((s) => (s.type === 'roleplay' ? [{ lesson: l.id, nodes: s.nodes }] : [])),
  )

  it('never refuses a rescue line in a scene', () => {
    const rescue = ['hi-a0-01-07', 'hi-a0-01-08', 'hi-a0-01-09']
    const refused = scenes.flatMap(({ lesson, nodes }) =>
      nodes.flatMap((n) => n.replies.filter((r) => !r.ok && rescue.includes(r.line)).map((r) => `${lesson} ${r.line}`)),
    )
    expect(refused).toEqual([])
  })

  it('never has the other person repeat what the learner just said', () => {
    const echoes = scenes.flatMap(({ lesson, nodes }) =>
      nodes.flatMap((n) =>
        n.replies.filter((r) => r.ok && nodes.find((m) => m.id === r.next)?.npc === r.line).map((r) => `${lesson} ${r.line}`),
      ),
    )
    expect(echoes).toEqual([])
  })

  it('gives a model answer that does the whole last task', () => {
    const talk = course.lessons[9].steps.find((s) => s.type === 'talk')!
    expect(talk.type === 'talk' && talk.models).toEqual(expect.arrayContaining(['hi-a0-01-01', 'hi-a0-05-12']))
  })

  it('has the auto driver say a driver\'s line', () => {
    const scene = course.lessons[4].steps.find((s) => s.type === 'roleplay')!
    const npc = scene.type === 'roleplay' && scene.nodes.find((n) => n.id === 'n4')!.npc
    expect(course.line(npc as string).native).toBe('पहुँच गए!')
  })

  it('buys something that matches "kālī vālī"', () => {
    expect(course.lessons[8].story).toContain('sari')
    expect(tamil.lessons[8].story).toContain('புடவை')
  })

  it('calls Vimla an aunt, not an uncle', () => {
    expect(tamil.lessons[6].story).not.toContain('மாமா')
  })

  it('marks the sounds of मुझे and दो correctly', () => {
    const all = course.lessons.flatMap((l) => l.lineIds)
    for (const id of all.filter((i) => course.line(i).native.startsWith('मुझे'))) {
      expect(tamil.line(id).pron, id).toMatch(/^முஜே⁴/)
    }
    for (const id of all.filter((i) => /^दो( |$)/.test(course.line(i).native))) {
      expect(course.line(id).pron, id).toMatch(/^doh\b/)
    }
  })

  it('does not promise that someone will check a disputed answer', () => {
    expect(t('en', 'saved_for_check')).not.toMatch(/native speaker/i)
    expect(t('ta', 'saved_for_check')).toContain('என் தவறுகள்')
  })
})

describe.each([
  ['en', 'ta', 'en-IN', /^[\p{Script=Latin}\P{L}]+$/u],
  ['ta', 'en', 'ta-IN', /\p{Script=Tamil}/u],
  ['ml', 'ta', 'ml-IN', /\p{Script=Malayalam}/u],
  ['ml', 'en', 'ml-IN', /\p{Script=Malayalam}/u],
  ['te', 'ta', 'te-IN', /\p{Script=Telugu}/u],
  ['te', 'en', 'te-IN', /\p{Script=Telugu}/u],
  ['kn', 'ta', 'kn-IN', /\p{Script=Kannada}/u],
  ['kn', 'en', 'kn-IN', /\p{Script=Kannada}/u],
  ['de', 'ta', 'de-DE', /^[\p{Script=Latin}\P{L}]+$/u],
  ['de', 'en', 'de-DE', /^[\p{Script=Latin}\P{L}]+$/u],
  ['fr', 'ta', 'fr-FR', /^[\p{Script=Latin}\P{L}]+$/u],
  ['fr', 'en', 'fr-FR', /^[\p{Script=Latin}\P{L}]+$/u],
] as const)('the %s course explained in %s', (lang, base, tag, script) => {
  const load = () => loadCourse(lang, base)!

  it('has 10 lessons in the right language, each with 8-12 lines and the full mix', () => {
    const course = load()
    expect(course.course.ttsTag).toBe(tag)
    expect(course.lessons.filter((l) => l.level === 'A0')).toHaveLength(10)
    for (const lesson of course.lessons) {
      expect(lesson.lineIds.length, lesson.id).toBeGreaterThanOrEqual(8)
      expect(lesson.lineIds.length, lesson.id).toBeLessThanOrEqual(12)
      for (const id of lesson.lineIds) expect(lesson.line(id).native, id).toMatch(script)
      // Swapping a word is a beginner's exercise; from B1 a lesson ends in free speaking instead.
      for (const type of ['listen', 'choice', 'tiles', 'type', lesson.level.startsWith('A') ? 'drill' : 'talk']) {
        expect(lesson.steps.some((s) => s.type === type), `${lesson.id} ${type}`).toBe(true)
      }
    }
    for (const at of [4, 9]) {
      expect(course.lessons[at].steps.some((s) => s.type === 'talk')).toBe(true)
      expect(course.lessons[at].ending).toBeTruthy()
    }
  })

  it('never asks for a one-word sentence to be built from tiles', () => {
    for (const lesson of load().lessons) {
      for (const step of lesson.steps) {
        if (step.type === 'tiles') expect(lesson.line(step.line).native.split(' ').length, step.line).toBeGreaterThan(1)
      }
    }
  })

  it('accepts the Roman spelling it shows, for every line the learner types', () => {
    for (const lesson of load().lessons) {
      const ids = lesson.steps.flatMap((s) =>
        s.type === 'type' ? [s.line] : s.type === 'drill' ? s.swaps.map((w) => w.answer) : [],
      )
      for (const id of ids) {
        const line = lesson.line(id)
        expect(checkAnswer(typed(line.roman), line).kind, `${id} ${typed(line.roman)}`).toBe('correct')
      }
    }
  })

  it('has 4 sound pairs that are two different words', () => {
    const course = load()
    expect(course.course.soundTwins).toHaveLength(4)
    for (const [a, b] of course.course.soundTwins) expect(course.line(a).native).not.toBe(course.line(b).native)
  })

  it('never refuses a rescue line and never echoes the learner in a scene', () => {
    const rescue = ['07', '08', '09'].map((n) => `${lang}-a0-01-${n}`)
    for (const lesson of load().lessons) {
      for (const step of lesson.steps) {
        if (step.type !== 'roleplay') continue
        for (const node of step.nodes) {
          for (const reply of node.replies) {
            if (rescue.includes(reply.line)) expect(reply.ok, `${lesson.id} ${node.id}`).toBe(true)
            if (reply.ok) expect(step.nodes.find((n) => n.id === reply.next)?.npc, lesson.id).not.toBe(reply.line)
          }
        }
      }
    }
  })
})

describe('typing in the new languages', () => {
  const line = (native: string, roman: string, accept: string[] = []) => ({
    id: 'x', native, roman, register: 'neutral', pron: 'p', meaning: 'm', verified: false, accept,
  })

  it('treats "dont" and "don\'t" as the same English', () => {
    expect(checkAnswer('I dont understand', line("I don't understand", "I don't understand")).kind).toBe('correct')
    expect(checkAnswer('I don’t understand', line("I don't understand", "I don't understand")).kind).toBe('correct')
  })

  it('still tells "ship" from "sheep"', () => {
    expect(checkAnswer('sheep', line('ship', 'ship')).kind).toBe('unknown')
  })

  it('accepts the older way Malayalam keyboards write a final consonant', () => {
    const now = 'ഞാൻ' // one letter for the final n
    const before = 'ഞാന\u0d4d\u200d' // three code points from older keyboards
    expect(checkAnswer(before, line(now, 'njan')).kind).toBe('correct')
  })

  it('does not apply Hindi spelling rules to other scripts', () => {
    expect(checkAnswer('yeh', line('ஏ', 'ye')).kind).toBe('unknown')
  })

  it('accepts German and French typed on a keyboard without their special letters', () => {
    const de = loadCourse('de', 'en')!
    const fr = loadCourse('fr', 'en')!
    for (const lesson of [...de.lessons, ...fr.lessons]) {
      for (const id of lesson.lineIds) {
        const line = lesson.line(id)
        if (!/[äöüßœ]/i.test(line.native)) continue
        const plain = line.native.replace(/ä/gi, 'ae').replace(/ö/gi, 'oe').replace(/ü/gi, 'ue').replace(/ß/g, 'ss').replace(/œ/g, 'oe')
        expect(checkAnswer(plain, line).kind, plain).toBe('correct')
      }
    }
  })

  it('keeps German and French stories, meanings and titles in their own country', () => {
    for (const lang of ['de', 'fr'] as const) {
      for (const base of ['ta', 'en'] as const) {
        const course = loadCourse(lang, base)!
        const text = [
          ...course.lessons.flatMap((l) => [l.title, l.story, l.ending ?? '', ...Object.values(l.notes)]),
          ...course.lessons.flatMap((l) => l.lineIds.map((id) => l.line(id).meaning)),
          ...course.dialogues.map((d) => d.title[base]),
        ]
        expect(text.filter((t) => /rupee|\bauto\b|\bsari\b|an taxi|India\b|Delhi came|Mumbai|Gappu|Sharma|Gupta|Meera|ரூபாய்|புடவை|இந்தியா|மும்பை|கப்பு|ஷர்மா|குப்தா|மீரா|ஆட்டோ/i.test(t)), `${lang} ${base}`).toEqual([])
      }
    }
  })

  it('accepts the usual Tamil and Malayalam Roman spellings', () => {
    const ta = loadCourse('ta', 'en')!
    const ml = loadCourse('ml', 'en')!
    for (const [course, id, typedText] of [
      [ta, 'ta-a0-01-01', 'vanakam'],
      [ta, 'ta-a0-01-04', 'nanri'],
      [ta, 'ta-a0-01-02', 'eppadi irukinga'],
      [ml, 'ml-a0-01-04', 'nanni'],
      [ml, 'ml-a0-01-02', 'sukhamano'],
    ] as const) {
      expect(checkAnswer(typedText, course.line(id)).kind, typedText).toBe('correct')
    }
  })
})

describe('menu text for any language', () => {
  it.each(['ta', 'en'] as const)('names the language being learned (%s)', (base) => {
    for (const key of ['type_this', 'voice_help_title'] as const) {
      expect(t(base, key, { lang: 'XYZ' })).toContain('XYZ')
    }
  })
})

describe('word tiles', () => {
  it.each(['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'] as const)('are all words in %s, never a punctuation mark on its own', (lang) => {
    const course = loadCourse(lang, lang === 'ta' ? 'en' : 'ta')!
    for (const lesson of course.lessons) {
      for (const step of lesson.steps) {
        if (step.type !== 'tiles') continue
        for (const tile of [...wordTiles(lesson.line(step.line).native), ...step.extra]) {
          expect(tile, `${step.line}: ${tile}`).toMatch(/[\p{L}\p{N}]/u)
        }
      }
    }
  })
})
