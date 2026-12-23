import { describe, expect, it } from 'vitest'
import { courseOptions, loadCourse, mergeLine } from '../src/content/load.ts'
import { validateContent } from '../src/content/validate.ts'
import { checkAnswer } from '../src/core/answer.ts'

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
    expect(loadCourse('de', 'ta')).toBeNull()
  })

  it('offers every target except the base language', () => {
    expect(courseOptions('ta').map((o) => o.lang)).toEqual(['hi', 'en', 'ml', 'te', 'kn', 'de', 'fr'])
    expect(courseOptions('en').map((o) => o.lang)).toEqual(['hi', 'ta', 'ml', 'te', 'kn', 'de', 'fr'])
    expect(courseOptions('ta').filter((o) => o.ready).map((o) => o.lang)).toEqual(['hi'])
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
    ['a step with an unknown line', (f) => (f['hi/a0/l01.json'].steps[0].line = 'hi-a0-01-09'), /unknown line.*hi-a0-01-09/],
    ['an unknown next node', (f) => (f['hi/a0/l01.json'].steps[1].nodes[0].replies[0].next = 'n9'), /unknown node.*n9/],
    ['a role-play that never ends', (f) => (f['hi/a0/l01.json'].steps[1].nodes[0].replies[0].next = 'n1'), /never ends.*s2/],
    ['a Tamil pronunciation without Tamil letters', (f) => (f['hi/a0/l01.ta.json'].lines[0].pron = 'namaste'), /l01\.ta\.json.*Tamil.*hi-a0-01-01/],
    ['an English pronunciation with other letters', (f) => (f['hi/a0/l01.en.json'].lines[0].pron = 'நம'), /l01\.en\.json.*Latin.*hi-a0-01-01/],
    ['an offensive line in a step', (f) => (f['hi/a0/l01.json'].lines[1].safety = 'offensive'), /offensive.*hi-a0-01-02/],
    ['a missing note', (f) => (f['hi/a0/l01.en.json'].notes = {}), /l01\.en\.json.*note.*goal/],
    ['a sound pair with an unknown line', (f) => (f['hi/course.json'].soundTwins = [['hi-a0-01-01', 'zz']]), /unknown line.*zz/],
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
      for (const type of ['listen', 'choice', 'tiles', 'type', 'drill']) {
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
    expect(course.lessons).toHaveLength(10)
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
