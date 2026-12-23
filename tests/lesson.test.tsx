import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { dueCards } from '../src/core/srs.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const id = (lesson: string, n: number) => `${lesson}-0${n}`
const listens = (count: number) => (lesson: string) =>
  Array.from({ length: count }, (_, i) => ({ id: `s${i + 1}`, type: 'listen', line: id(lesson, i + 1) }))
const only = (step: Record<string, unknown>) => (lesson: string) => [
  { id: 's1', ...step, line: id(lesson, 1) },
  { id: 's2', type: 'listen', line: id(lesson, 2) },
]

const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)

async function openLesson(steps: (lesson: string) => unknown[], overrides: Partial<Deps> = {}, lesson = 'ta lesson 1') {
  const deps = await makeDeps({ courses: fixtureCourses(2, steps), ...overrides })
  render(<App deps={deps} />)
  fireEvent.click((await screen.findByText(lesson)).closest('button')!)
  return deps
}

const points = async (deps: Deps) => (await deps.store.getProfile()).points

describe('lesson player', () => {
  it('marks the lesson done, unlocks the next and counts the day', async () => {
    const deps = await openLesson(listens(1))
    await press(ta('rate_good'))
    expect(await screen.findByText(ta('lesson_done'))).toBeTruthy()

    const progress = await deps.store.getCourse('hi')
    expect(progress.completed).toEqual(['hi-a0-01'])
    expect(progress.resume).toBeNull()
    const profile = await deps.store.getProfile()
    expect(profile).toMatchObject({ points: 60, streak: 1, badges: ['first-stamp'] })

    await press(ta('back_home'))
    const stop = (await screen.findByText('ta lesson 2')).closest('[data-state]')!
    await waitFor(() => expect(stop.getAttribute('data-state')).toBe('current'))
  })

  it('shows the ending of the story when the lesson has one', async () => {
    const courses = fixtureCourses(1)
    await openLesson(listens(1), {
      courses: (lang, base) => {
        const course = courses(lang, base)
        if (course) course.lessons[0].ending = 'a knock at the door…'
        return course
      },
    })
    await press(ta('rate_good'))
    expect(await screen.findByText('a knock at the door…')).toBeTruthy()
  })

  it('resumes at the same step after closing, with no extra points or cards', async () => {
    const deps = await openLesson(listens(3))
    await press(ta('rate_good'))
    await screen.findByText(ta('step_count', { n: 2, total: 3 }))
    await press(ta('rate_good'))
    await screen.findByText(ta('step_count', { n: 3, total: 3 }))
    cleanup()

    render(<App deps={deps} />)
    fireEvent.click((await screen.findByText('ta lesson 1')).closest('button')!)
    expect(await screen.findByText(ta('step_count', { n: 3, total: 3 }))).toBeTruthy()
    expect(await points(deps)).toBe(20)
    expect(await deps.store.getCards('hi')).toHaveLength(2)
  })

  it('counts a double tap once', async () => {
    const deps = await openLesson(only({ type: 'choice', wrong: ['hi-a0-01-02'] }))
    const answer = await screen.findByRole('button', { name: 'ta meaning 1-1' })
    fireEvent.click(answer)
    fireEvent.click(answer)
    const next = await screen.findByRole('button', { name: ta('next') })
    fireEvent.click(next)
    fireEvent.click(next)
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))
    expect(await points(deps)).toBe(10)
    expect(await deps.store.getCards('hi')).toHaveLength(1)
  })

  it('records a wrong choice and brings the line back the next day', async () => {
    const deps = await openLesson(only({ type: 'choice', wrong: ['hi-a0-01-02'] }))
    await press('ta meaning 1-2')
    expect(await screen.findByText(ta('not_quite'))).toBeTruthy()
    await press(ta('next'))
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))

    const cards = await deps.store.getCards('hi')
    expect(dueCards(cards, new Date(NOW.getTime() + 86_400_000))).toHaveLength(1)
    expect(await deps.store.getMistakes('hi')).toMatchObject([{ lineId: 'hi-a0-01-01', given: 'शब्द 1-2', count: 1 }])
  })

  it('shows the model answer for an unknown typed answer and can note a disagreement', async () => {
    const deps = await openLesson(only({ type: 'type', mistakes: [] }))
    const check = await screen.findByRole('button', { name: ta('check') })
    expect((check as HTMLButtonElement).disabled).toBe(true)
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'something else' } })
    fireEvent.click(check)
    expect(await screen.findByText(ta('right_answer'))).toBeTruthy()
    expect(screen.getByText('शब्द 1-1')).toBeTruthy()
    await press(ta('think_mine_right'))
    await press(ta('next'))
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))
    expect(await deps.store.getMistakes('hi')).toMatchObject([{ given: 'something else', disputed: true }])
  })

  it('shows the note for an expected mistake, and remembers which note it was', async () => {
    const deps = await openLesson(only({ type: 'type', mistakes: [{ answer: 'wrd 1 1', note: 'hint' }] }))
    fireEvent.input(await screen.findByRole('textbox'), { target: { value: 'wrd 1 1' } })
    await press(ta('check'))
    expect(await screen.findByText('ta hint')).toBeTruthy()
    await press(ta('next'))
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))
    expect(await deps.store.getMistakes('hi')).toMatchObject([{ noteLesson: 'hi-a0-01', noteKey: 'hint' }])
  })

  it('lets the learner disagree with word tiles too', async () => {
    const deps = await openLesson(only({ type: 'tiles', extra: [] }))
    await press('1-1')
    await press('शब्द')
    await press(ta('check'))
    await press(ta('think_mine_right'))
    await press(ta('next'))
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))
    expect(await deps.store.getMistakes('hi')).toMatchObject([{ given: '1-1 शब्द', disputed: true }])
  })

  it('keeps the place in the current lesson while an old one is replayed', async () => {
    const deps = await makeDeps({ courses: fixtureCourses(2, listens(2)) })
    const resume = { lessonId: 'hi-a0-02', step: 1 }
    await deps.store.saveCourse({ lang: 'hi', completed: ['hi-a0-01'], testsPassed: [], resume })
    render(<App deps={deps} />)
    fireEvent.click((await screen.findByText('ta lesson 1')).closest('button')!)
    await press(ta('rate_good'))
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))
    expect((await deps.store.getCourse('hi')).resume).toEqual(resume)
  })

  it('accepts tiles in the right order', async () => {
    const deps = await openLesson(only({ type: 'tiles', extra: ['और'] }))
    await press('शब्द')
    await press('1-1')
    await press(ta('check'))
    expect(await screen.findByText(ta('correct'))).toBeTruthy()
    await press(ta('next'))
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))
    expect(await points(deps)).toBe(10)
    expect(await deps.store.getMistakes('hi')).toEqual([])
  })

  it('counts speaking time when the learner records', async () => {
    const deps = await openLesson(listens(2))
    await press(ta('record'))
    await press(ta('stop'))
    await press(ta('rate_good'))
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))
    expect(await deps.store.getSpeaking()).toEqual({ '2026-01-10': 20 })
  })

  it('can be finished without a voice or a microphone, and says so', async () => {
    const deps = await openLesson(listens(1), {
      speaker: { available: async () => false, say: async () => {} },
      recorder: { start: async () => 'denied', stop: async () => ({ blob: new Blob(), seconds: 0 }) },
    })
    expect(await screen.findByText(ta('no_voice_notice'))).toBeTruthy()
    await press(ta('record'))
    expect(await screen.findByText(ta('mic_denied'))).toBeTruthy()
    await press(ta('said_it'))
    expect(await screen.findByText(ta('lesson_done'))).toBeTruthy()
    expect(await deps.store.getSpeaking()).toEqual({})
  })
})

describe('LineCard', () => {
  const withPron = (pron: string): Deps['courses'] => (lang, base) => {
    const course = fixtureCourses(1, listens(1))(lang, base)
    if (course) {
      const line = course.line
      const marked = (id: string) => ({ ...line(id), pron })
      course.line = marked
      course.lessons[0].line = marked
    }
    return course
  }

  it('explains the small numbers in the Tamil pronunciation', async () => {
    await openLesson(listens(1), { courses: withPron('போ³லியே') })
    expect(await screen.findByText(ta('pron_key'))).toBeTruthy()
  })

  it('does not print an English line twice', async () => {
    const same: Deps['courses'] = (lang, base) => {
      const course = fixtureCourses(1, listens(1))(lang, base)
      if (course) {
        const line = course.line
        const english = (id: string) => ({ ...line(id), native: 'Good morning', roman: 'Good morning' })
        course.line = english
        course.lessons[0].line = english
      }
      return course
    }
    await openLesson(listens(1), { courses: same })
    expect(await screen.findAllByText('Good morning')).toHaveLength(1)
  })

  it('has nothing to explain when there are no marks', async () => {
    await openLesson(listens(1), { courses: withPron('நமஸ்தே') })
    await screen.findByText('நமஸ்தே')
    expect(screen.queryByText(ta('pron_key'))).toBeNull()
  })

  it('shows "Not verified" for a draft line', async () => {
    await openLesson(listens(1))
    expect(await screen.findByText(ta('not_verified'))).toBeTruthy()
  })

})
