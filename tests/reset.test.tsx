import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string) => fireEvent.click(await screen.findByRole('button', { name }))
const button = (name: string) => screen.queryByRole('button', { name })
const at = (n: number) => screen.findByText(ta('step_count', { n, total: 3 }))

const listens = (lesson: string) => [1, 2, 3].map((n) => ({ id: `s${n}`, type: 'listen', line: `${lesson}-0${n}` }))
const points = async (deps: Deps) => (await deps.store.getProfile()).points
const open = async () => fireEvent.click((await screen.findByText('ta lesson 1')).closest('button')!)

async function start() {
  const deps = await makeDeps({ courses: fixtureCourses(2, listens) })
  render(<App deps={deps} />)
  await open()
  return deps
}

describe('going back inside a lesson', () => {
  it('returns to the step before, and there is none before the first', async () => {
    await start()
    await at(1)
    expect(button(ta('prev_step'))).toBeNull()
    await press(ta('rate_good'))
    await at(2)
    await press(ta('prev_step'))
    await at(1)
    expect(screen.getAllByText('शब्द 1-1').length).toBeGreaterThan(0)
  })

  it('keeps the two buttons in the lesson header, so the exercise is not pushed down', async () => {
    await start()
    await press(ta('rate_good'))
    await at(2)
    expect(button(ta('prev_step'))!.closest('.lesson-top')).toBeTruthy()
    expect(button(ta('restart_lesson'))!.closest('.lesson-top')).toBeTruthy()
  })

  it('gives no second points or cards for a step done again, and carries on as before after it', async () => {
    const deps = await start()
    await press(ta('rate_good'))
    await at(2)
    await press(ta('rate_good'))
    await at(3)
    const before = await points(deps)
    await press(ta('prev_step'))
    await at(2)
    await press(ta('rate_again'))
    await at(3)
    expect(await points(deps)).toBe(before)
    expect(await deps.store.getCards('hi')).toHaveLength(2)
    await press(ta('rate_good'))
    expect(await screen.findByText(ta('lesson_done'))).toBeTruthy()
    expect(await points(deps)).toBeGreaterThan(before)
    expect((await deps.store.getCourse('hi')).completed).toEqual(['hi-a0-01'])
  })

  it('remembers the step you went back to after the app is closed', async () => {
    const deps = await start()
    await press(ta('rate_good'))
    await at(2)
    await press(ta('rate_good'))
    await at(3)
    await press(ta('prev_step'))
    await at(2)
    await waitFor(async () => expect((await deps.store.getCourse('hi')).resume?.step).toBe(1))
    cleanup()
    render(<App deps={deps} />)
    await open()
    await at(2)
    const before = await points(deps)
    await press(ta('rate_good'))
    await at(3)
    expect(await points(deps)).toBe(before)
  })

  it('can start the lesson again from the first step', async () => {
    const deps = await start()
    await press(ta('rate_good'))
    await at(2)
    await press(ta('rate_good'))
    await at(3)
    const before = await points(deps)
    await press(ta('restart_lesson'))
    await at(1)
    await press(ta('rate_good'))
    await at(2)
    expect(await points(deps)).toBe(before)
  })
})

describe('resetting the lessons', () => {
  async function finished() {
    const deps = await makeDeps({ courses: fixtureCourses(2, listens) })
    await deps.store.saveCourse({ lang: 'hi', completed: ['hi-a0-01'], testsPassed: ['A0'], resume: { lessonId: 'hi-a0-02', step: 2 } })
    await deps.store.saveCourse({ lang: 'ta', completed: ['ta-a0-01'], testsPassed: [], resume: null })
    await deps.store.saveProfile({ ...(await deps.store.getProfile()), points: 120 })
    render(<App deps={deps} />)
    await press(ta('tab_me'))
    return deps
  }

  it('asks first, and keeps everything when the answer is no', async () => {
    const deps = await finished()
    await press(ta('reset_lessons'))
    await press(ta('reset_no'))
    expect(button(ta('reset_yes'))).toBeNull()
    expect((await deps.store.getCourse('hi')).completed).toEqual(['hi-a0-01'])
  })

  it('puts this language back at the first lesson and keeps points and other languages', async () => {
    const deps = await finished()
    await press(ta('reset_lessons'))
    await press(ta('reset_yes'))
    expect(await screen.findByText(ta('reset_done'))).toBeTruthy()
    expect(await deps.store.getCourse('hi')).toMatchObject({ completed: [], testsPassed: [], resume: null })
    expect((await deps.store.getCourse('ta')).completed).toEqual(['ta-a0-01'])
    expect(await points(deps)).toBe(120)
    await press(ta('tab_home'))
    const second = (await screen.findByText('ta lesson 2')).closest('[data-state]')!
    await waitFor(() => expect(second.getAttribute('data-state')).toBe('locked'))
  })
})
