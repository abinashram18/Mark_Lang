import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { DEFAULT_SETTINGS, openStore } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)

async function home(completed: string[] = []) {
  const deps = await makeDeps({ courses: fixtureCourses(5) })
  await deps.store.saveCourse({ lang: 'hi', completed, testsPassed: [], resume: null })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return deps
}

describe('the home screen', () => {
  it('draws the course as a voice wave: one bar a lesson, lit as they are finished', async () => {
    await home(['hi-a0-01', 'hi-a0-02'])
    await waitFor(() => expect(document.querySelectorAll('.wave i[data-state="done"]')).toHaveLength(2))
    expect(document.querySelectorAll('.wave i')).toHaveLength(5)
    expect(document.querySelectorAll('.wave i[data-state="current"]')).toHaveLength(1)
    expect(screen.getByRole('progressbar', { name: ta('map_title') }).getAttribute('aria-valuenow')).toBe('2')
  })

  it('shows the streak and points at the top', async () => {
    await home()
    await waitFor(() => expect(document.querySelector('header .chips')!.textContent).toContain(ta('streak', { n: 0 })))
    expect(document.querySelector('header .chips')!.textContent).toContain(ta('points', { n: 0 }))
  })

  it('uses one set of line icons, with no cartoon pictures', async () => {
    await home()
    await waitFor(() => expect(document.querySelector('.quick svg.art')).toBeTruthy())
    expect(document.querySelector('main img')).toBeNull()
  })

  it('keeps the three things needed on the spot together', async () => {
    const deps = await makeDeps()
    render(<App deps={{ ...deps, prepare: undefined }} />)
    await screen.findByTestId('pick-base')
    fireEvent.click(await screen.findByRole('button', { name: ta('search_title') }))
    expect(await screen.findByRole('searchbox')).toBeTruthy()
  })
})

describe('the new look', () => {
  it('is what a new learner sees', () => {
    expect(DEFAULT_SETTINGS.theme).toBe('nova')
  })

  it('replaces the old daylight default once, and leaves a later choice alone', async () => {
    const store = await openStore('old-look')
    const { design: _, ...old } = DEFAULT_SETTINGS
    await store.saveSettings({ ...old, theme: 'light' } as typeof DEFAULT_SETTINGS)
    expect((await store.getSettings()).theme).toBe('nova')
    await store.saveSettings({ ...(await store.getSettings()), theme: 'light' })
    expect((await store.getSettings()).theme).toBe('light')

    // A backup keeps that choice too.
    const other = await openStore('old-look-copy')
    await importBackup(other, await exportBackup(store, NOW))
    expect((await other.getSettings()).theme).toBe('light')
  })

  it('keeps a look the learner had chosen', async () => {
    const store = await openStore('old-ocean')
    const { design: _, ...old } = DEFAULT_SETTINGS
    await store.saveSettings({ ...old, theme: 'ocean' } as typeof DEFAULT_SETTINGS)
    expect((await store.getSettings()).theme).toBe('ocean')
  })
})

describe('the app icon', () => {
  const config = readFileSync('vite.config.ts', 'utf8')
  const page = readFileSync('index.html', 'utf8')
  const used = [...`${config}\n${page}`.matchAll(/icons\/[\w-]+\.(?:png|svg)/g)].map((m) => m[0])

  it('is the new mark, under new names so phones fetch it again', () => {
    expect(new Set(used).size).toBeGreaterThanOrEqual(4)
    for (const name of used) {
      expect(name).toMatch(/icons\/mozhi-/)
      expect(existsSync(`public/${name}`), name).toBe(true)
    }
    for (const old of ['icon-192.png', 'icon-512.png', 'icon-maskable-512.png']) expect(existsSync(`public/icons/${old}`), old).toBe(false)
  })
})
