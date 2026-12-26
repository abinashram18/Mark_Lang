import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const steps = (id: string) => [1, 2, 3].map((n) => ({ id: `s${n}`, type: 'listen', line: `${id}-0${n}` }))

/** Opens the app, does something, closes it, and opens it again. */
async function reopen(before: () => Promise<void>, count = 2) {
  const deps = await makeDeps({ courses: fixtureCourses(count, steps) })
  const first = render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  await before()
  // Give the last change time to be written down.
  await new Promise((done) => setTimeout(done, 30))
  first.unmount()
  render(<App deps={deps} />)
  return deps
}
const next = () => press(ta('rate_good'))
const onStep = (n: number) => screen.findByText(ta('step_count', { n, total: 3 }))
const onHome = () => screen.findByTestId('pick-base')

describe('closing the app and coming back', () => {
  it('opens the screen that was open', async () => {
    await reopen(async () => {
      await press(ta('search_title'))
    })
    expect(await screen.findByRole('searchbox')).toBeTruthy()
  })

  it('keeps what was typed in the search box', async () => {
    await reopen(async () => {
      await press(ta('search_title'))
      fireEvent.input(await screen.findByRole('searchbox'), { target: { value: 'meaning 1' } })
    })
    expect(((await screen.findByRole('searchbox')) as HTMLInputElement).value).toBe('meaning 1')
  })

  it('returns to the same step of a lesson', async () => {
    await reopen(async () => {
      await press(/ta lesson 1/)
      await onStep(1)
      await next()
      await onStep(2)
    })
    expect(await onStep(2)).toBeTruthy()
  })

  it('returns to the same step of a finished lesson being done again', async () => {
    const deps = await makeDeps({ courses: fixtureCourses(2, steps) })
    await deps.store.saveCourse({ lang: 'hi', completed: ['hi-a0-01'], testsPassed: [], resume: null })
    const first = render(<App deps={deps} />)
    await press(/ta lesson 1/)
    await next()
    await onStep(2)
    await new Promise((done) => setTimeout(done, 30))
    first.unmount()
    render(<App deps={deps} />)
    expect(await onStep(2)).toBeTruthy()
  })

  it('opens Home after a lesson was finished', async () => {
    await reopen(async () => {
      await press(/ta lesson 1/)
      for (const n of [1, 2, 3]) {
        await onStep(n)
        await next()
      }
      await screen.findByText(ta('lesson_done'))
    })
    expect(await onHome()).toBeTruthy()
  })

  it('stays at the game after the lesson of the day, not at the next lesson', async () => {
    await reopen(async () => {
      await press(new RegExp(ta('start_today')))
      for (const n of [1, 2, 3]) {
        await onStep(n)
        await next()
      }
      await press(ta('continue'))
      await screen.findByRole('heading', { name: ta('game_title') })
    })
    expect(await screen.findByRole('heading', { name: ta('game_title') })).toBeTruthy()
  })

  it('opens Home when that is where the learner went', async () => {
    await reopen(async () => {
      await press(ta('search_title'))
      await press(ta('tab_home'))
    })
    expect(await onHome()).toBeTruthy()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('starts a screen fresh when it is opened again from Home', async () => {
    const deps = await makeDeps({ courses: fixtureCourses(2, steps) })
    render(<App deps={deps} />)
    await press(ta('search_title'))
    fireEvent.input(await screen.findByRole('searchbox'), { target: { value: 'meaning' } })
    await press(ta('tab_home'))
    await press(ta('search_title'))
    await waitFor(() => expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe(''))
  })
})
