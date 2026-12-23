import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { buildCourse, courseOptions, loadCourse } from '../src/content/load.ts'
import { validateContent } from '../src/content/validate.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureFiles, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const both = (text: string) => ({ ta: `ta ${text}`, en: `en ${text}` })

const bargain = {
  start: 100,
  rounds: [
    { npc: '01-01', right: '01-02', wrong: ['01-03'], fare: 60 },
    { npc: '01-01', right: '01-04', wrong: ['01-03'], fare: 20 },
  ],
}
const exam = {
  name: 'Practice exam',
  parts: [
    {
      id: 'p1', title: both('cue card'), how: both('how'), prepSeconds: 60, talkSeconds: 120,
      prompts: [{ q: 'Describe a place', gloss: both('place') }],
      model: 'I like the park.', checklist: [both('linking words')],
    },
  ],
}
const culture = { notes: [{ title: both('greeting'), body: both('fold your hands') }] }
const files = () => ({
  ...fixtureFiles(1),
  'shared/bargain.json': structuredClone(bargain),
  'hi/exam.json': structuredClone(exam),
  'hi/culture.json': structuredClone(culture),
})

async function setup() {
  const source = files()
  const deps = await makeDeps({ courses: (lang, base) => (lang === 'hi' ? buildCourse(source, 'hi', base) : null) })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return deps
}

describe('Auto Bargain', () => {
  const start = async () => {
    await setup()
    await press(ta('tab_play'))
    await press(ta('bargain_title'))
  }

  it('brings the fare down when the right line is picked', async () => {
    await start()
    expect(await screen.findByText(ta('bargain_fare', { fare: '₹100' }))).toBeTruthy()
    await press(/शब्द 1-2/)
    await press(ta('next'))
    expect(await screen.findByText(ta('bargain_fare', { fare: '₹60' }))).toBeTruthy()
    await press(/शब्द 1-4/)
    await press(ta('next'))
    expect(await screen.findByText(ta('bargain_won', { fare: '₹20' }))).toBeTruthy()
  })

  it('raises the fare for a wrong line', async () => {
    await start()
    await press(/शब्द 1-3/)
    expect(await screen.findByText(ta('bargain_wrong'))).toBeTruthy()
    await press(ta('next'))
    expect(await screen.findByText(ta('bargain_fare', { fare: '₹110' }))).toBeTruthy()
  })

  it('may only use lines that exist, and every course has it', () => {
    const bad = files()
    bad['shared/bargain.json'].rounds[0].right = '09-09'
    expect(validateContent(bad).filter((e) => e.startsWith('shared/'))).toEqual(['shared/bargain.json: unknown line hi-a0-09-09'])
    for (const base of ['ta', 'en'] as const) {
      for (const { lang, ready } of courseOptions(base)) {
        if (ready) expect(loadCourse(lang, base)!.bargain!.rounds.length, lang).toBe(6)
      }
    }
  })
})

describe('speaking exam practice', () => {
  it('records an answer, shows a model answer and counts the speaking time', async () => {
    const deps = await setup()
    await press(ta('exam_room'))
    await press(ta('speaking_practice', { name: 'Practice exam' }))
    await press(/ta cue card/)
    expect(await screen.findByText('Describe a place')).toBeTruthy()
    expect(screen.getByRole('button', { name: ta('prep_start', { n: 60 }) })).toBeTruthy()
    expect(screen.queryByText('I like the park.')).toBeNull()
    await press(ta('record'))
    await press(ta('stop'))
    await waitFor(async () => expect(Object.values(await deps.store.getSpeaking())).toEqual([20]))
    await press(ta('show_model'))
    expect(await screen.findByText('I like the park.')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('ta linking words'))
    await press(ta('play'))
    expect(vi.mocked(deps.speaker.say).mock.calls.at(-1)![0].native).toBe('I like the park.')
  })

  it('exists for German learners, in the three parts of the A1 exam', () => {
    const pack = loadCourse('de', 'ta')!.exam!
    expect(pack.name).toContain('Goethe')
    expect(pack.parts).toHaveLength(6)
    for (const part of pack.parts) expect(part.model.length, part.id).toBeGreaterThan(20)
  })

  it('exists for English learners', () => {
    const pack = loadCourse('en', 'ta')!.exam!
    expect(pack.name).toContain('IELTS')
    expect(pack.parts.length).toBeGreaterThanOrEqual(6)
  })
})

describe('culture notes', () => {
  it('are shown in the base language', async () => {
    await setup()
    await press(ta('culture'))
    expect(await screen.findByText('ta fold your hands')).toBeTruthy()
  })

  it('come with every course', () => {
    for (const base of ['ta', 'en'] as const) {
      for (const { lang, ready } of courseOptions(base)) {
        if (ready) expect(loadCourse(lang, base)!.culture.length, lang).toBeGreaterThanOrEqual(4)
      }
    }
  })
})
