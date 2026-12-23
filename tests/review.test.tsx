import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const yesterday = new Date(NOW.getTime() - 86_400_000)

/** Lesson 1 is done and its first line is due for review. */
async function setup({ due = true } = {}) {
  const deps = await makeDeps({ courses: fixtureCourses(2) })
  await deps.store.saveCourse({ lang: 'hi', completed: ['hi-a0-01'], testsPassed: [], resume: null })
  if (due) await deps.store.putCard(deps.srs.add('hi-a0-01-01', 'hi', yesterday))
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return deps
}

describe('Start today', () => {
  it('runs review, lesson, game and recap in order', async () => {
    const deps = await setup()
    await press(ta('start_today'))

    // The tab bar uses the same word in Tamil, so look for the heading.
    expect(await screen.findByRole('heading', { name: ta('review_title') })).toBeTruthy()
    await press(ta('show_line'))
    await press(ta('knew_it'))

    expect(await screen.findByRole('heading', { name: 'ta lesson 2' })).toBeTruthy()
    await press(ta('rate_good'))
    await press(ta('continue'))

    expect(await screen.findByText(ta('game_title'))).toBeTruthy()
    await press(ta('skip_game'))

    expect(await screen.findByText(ta('recap_title'))).toBeTruthy()
    // 10 for the review, 10 for the line and 50 for the lesson.
    expect(screen.getByText(ta('points_earned', { n: 70 }))).toBeTruthy()
    expect(screen.getByText(ta('streak', { n: 1 }))).toBeTruthy()
    expect(screen.getByText(ta('speaking_today', { n: '0' }))).toBeTruthy()
    expect((await deps.store.getCourse('hi')).completed).toEqual(['hi-a0-01', 'hi-a0-02'])
  })

  it('starts at the lesson when nothing is due', async () => {
    await setup({ due: false })
    await press(ta('start_today'))
    expect(await screen.findByRole('heading', { name: 'ta lesson 2' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: ta('review_title') })).toBeNull()
  })
})

describe('review', () => {
  it('shows the meaning first, then the line, and moves the due date', async () => {
    const deps = await setup()
    await press(ta('tab_review'))
    expect(await screen.findByText('ta meaning 1-1')).toBeTruthy()
    expect(screen.queryByText('शब्द 1-1')).toBeNull()
    await press(ta('show_line'))
    expect(screen.getByText('शब्द 1-1')).toBeTruthy()
    await press(ta('knew_it'))
    expect(await screen.findByText(ta('nothing_due'))).toBeTruthy()
    await waitFor(async () =>
      expect((await deps.store.getCards('hi'))[0].card.dueAt.getTime()).toBeGreaterThan(NOW.getTime()),
    )
    expect((await deps.store.getProfile()).streak).toBe(1)
  })

  it('brings "not yet" back later and ignores a line that no longer exists', async () => {
    const deps = await setup()
    await deps.store.putCard(deps.srs.add('hi-a0-09-09', 'hi', yesterday))
    await press(ta('tab_review'))
    await press(ta('show_line'))
    await press(ta('not_yet'))
    expect(await screen.findByText(ta('nothing_due'))).toBeTruthy()
  })
})

describe('journal', () => {
  it('lists mistakes with the note and count', async () => {
    const deps = await setup({ due: false })
    const note = { noteLesson: 'hi-a0-01', noteKey: 'hint' }
    const mistake = { lineId: 'hi-a0-01-02', lang: 'hi' as const, given: 'wrng', ...note, lastAt: NOW, disputed: false }
    await deps.store.addMistake(mistake)
    await deps.store.addMistake(mistake)
    await press(ta('tab_review'))
    await press(ta('journal'))
    expect(await screen.findByText('शब्द 1-2')).toBeTruthy()
    expect(screen.getByText(ta('you_said', { given: 'wrng' }))).toBeTruthy()
    expect(screen.getByText('ta hint')).toBeTruthy()
    expect(screen.getByText('×2')).toBeTruthy()

    // The note follows the base language, like every other explanation.
    await press(ta('tab_home'))
    fireEvent.change(await screen.findByTestId('pick-base'), { target: { value: 'en' } })
    await press(t('en', 'tab_review'))
    await press(t('en', 'journal'))
    expect(await screen.findByText('en hint')).toBeTruthy()
  })
})
