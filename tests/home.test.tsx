import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { openStore } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import { MascotArt } from '../src/ui/mascot/Mascot.tsx'
import { MOOD_LINES } from '../src/ui/mascot/lines.ts'
import { fixtureCourses, makeDeps } from './helpers.ts'

const iSpeak = () => screen.getByTestId('pick-base') as HTMLSelectElement
const learning = () => screen.getByTestId('pick-target') as HTMLSelectElement
const stopState = (title: string) => screen.getByText(title).closest('[data-state]')?.getAttribute('data-state')

async function home(overrides: Parameters<typeof makeDeps>[0] = {}) {
  const deps = await makeDeps({ courses: fixtureCourses(3), ...overrides })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return deps
}

describe('home', () => {
  it('shows both language pickers, Tamil and Hindi first', async () => {
    await home()
    expect(iSpeak().value).toBe('ta')
    expect(learning().value).toBe('hi')
    expect([...iSpeak().options].map((o) => o.value)).toEqual(['ta', 'en'])
  })

  it('changes menu text with the base language and keeps completed lessons', async () => {
    const deps = await makeDeps({ courses: fixtureCourses(3) })
    await deps.store.saveCourse({ lang: 'hi', completed: ['hi-a0-01'], testsPassed: [], resume: null })
    render(<App deps={deps} />)
    expect(await screen.findByText(t('ta', 'start_today'))).toBeTruthy()
    await waitFor(() => expect(stopState('ta lesson 1')).toBe('done'))

    fireEvent.change(iSpeak(), { target: { value: 'en' } })
    expect(await screen.findByText(t('en', 'start_today'))).toBeTruthy()
    await waitFor(() => expect(stopState('en lesson 1')).toBe('done'))
    expect((await deps.store.getSettings()).base).toBe('en')
  })

  it('shows "coming soon" for a course that is not ready', async () => {
    await home()
    fireEvent.change(learning(), { target: { value: 'de' } })
    expect(await screen.findByText(t('ta', 'coming_soon_lang'))).toBeTruthy()
    expect(screen.queryByText(t('ta', 'start_today'))).toBeNull()
  })

  it('moves the target back to Hindi when it equals the new base', async () => {
    const deps = await home()
    fireEvent.change(iSpeak(), { target: { value: 'en' } })
    await waitFor(() => expect([...learning().options].map((o) => o.value)).toContain('ta'))
    fireEvent.change(learning(), { target: { value: 'ta' } })
    await waitFor(() => expect(learning().value).toBe('ta'))
    fireEvent.change(iSpeak(), { target: { value: 'ta' } })
    await waitFor(() => expect(learning().value).toBe('hi'))
    expect((await deps.store.getSettings()).target).toBe('hi')
  })

  it('marks map stops as done, current and locked', async () => {
    const deps = await makeDeps({ courses: fixtureCourses(3) })
    await deps.store.saveCourse({ lang: 'hi', completed: ['hi-a0-01'], testsPassed: [], resume: null })
    render(<App deps={deps} />)
    await screen.findByText('ta lesson 3')
    await waitFor(() => expect(stopState('ta lesson 1')).toBe('done'))
    expect(stopState('ta lesson 2')).toBe('current')
    expect(stopState('ta lesson 3')).toBe('locked')
    expect((screen.getByText('ta lesson 3').closest('button') as HTMLButtonElement).disabled).toBe(true)
  })

  it('warns when progress cannot be saved', async () => {
    const spy = vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked')
    })
    const store = await openStore('blocked')
    spy.mockRestore()
    await home({ store })
    expect(screen.getByText(t('ta', 'not_saved'))).toBeTruthy()
  })

  it('explains how to install a missing Hindi voice', async () => {
    await home({ speaker: { available: async () => false, say: async () => {} } })
    expect(await screen.findByText(t('ta', 'no_voice_title', { lang: t('ta', 'lang_hi') }))).toBeTruthy()
    expect(screen.getByText(t('ta', 'voice_help_android'))).toBeTruthy()
  })

  it('offers an update when a new version is ready', async () => {
    const apply = vi.fn()
    await home({ updates: { subscribe: (show) => (show(apply), () => {}) } })
    fireEvent.click(await screen.findByText(t('ta', 'update_now')))
    expect(apply).toHaveBeenCalled()
  })
})

describe('the buddy', () => {
  it('has at least 3 lines for every mood in both languages', () => {
    for (const mood of ['happy', 'cheer', 'think', 'sulk', 'sleep'] as const) {
      expect(MOOD_LINES.ta[mood].length).toBeGreaterThanOrEqual(3)
      expect(MOOD_LINES.en[mood].length).toBeGreaterThanOrEqual(3)
    }
  })

  it('wears the outfit of each earned badge', () => {
    const worn = (badges: string[]) => {
      const { container, unmount } = render(<MascotArt id="parrot" mood="happy" badges={badges} label="Kili" />)
      const outfits = [...container.querySelectorAll('[data-outfit]')].map((e) => e.getAttribute('data-outfit'))
      unmount()
      return outfits.sort()
    }
    expect(worn([])).toEqual([])
    expect(worn(['first-stamp'])).toEqual(['cap'])
    expect(worn(['first-stamp', 'streak-7'])).toEqual(['cap', 'sunglasses'])
    // The graduation hat takes the cap's place.
    expect(worn(['first-stamp', 'streak-7', 'a0-passed'])).toEqual(['grad-hat', 'sunglasses'])
  })
})
