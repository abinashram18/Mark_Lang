import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { addBadges, weekDays } from '../src/core/progress.ts'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { DEFAULT_PROFILE, DEFAULT_SETTINGS, openStore } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import { MascotArt } from '../src/ui/mascot/Mascot.tsx'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

// NOW is Saturday 10 January 2026. Its week runs from Monday the 5th to Sunday the 11th.
const WEEK = { '2026-01-04': 60, '2026-01-05': 30, '2026-01-07': 0, '2026-01-08': 90, '2026-01-10': 300 }

async function open(setup: (deps: Awaited<ReturnType<typeof makeDeps>>) => Promise<void> = async () => {}, overrides = {}) {
  const deps = await makeDeps({ courses: fixtureCourses(3), ...overrides })
  await setup(deps)
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return deps
}

describe('weekly challenge', () => {
  it('counts the days spoken from Monday to Sunday', () => {
    expect(weekDays(WEEK, '2026-01-10')).toBe(3)
    expect(weekDays(WEEK, '2026-01-04')).toBe(1)
    expect(weekDays({}, '2026-01-10')).toBe(0)
  })

  it('shows how far this week has come', async () => {
    await open(async (deps) => {
      for (const [date, seconds] of Object.entries(WEEK)) await deps.store.addSpeaking(date, seconds)
    })
    expect(await screen.findByText(t('ta', 'week_challenge', { n: 3 }))).toBeTruthy()
  })
})

describe('daily goal', () => {
  it('shows today against a goal of ten minutes', async () => {
    await open((deps) => deps.store.addSpeaking('2026-01-10', 90))
    expect(await screen.findByText(t('ta', 'goal_progress', { n: '1.5', goal: 10 }))).toBeTruthy()
    const bar = screen.getByRole('progressbar', { name: t('ta', 'daily_goal') }) as HTMLProgressElement
    expect([bar.value, bar.max]).toEqual([90, 600])
  })

  it('says well done when the goal is reached', async () => {
    await open(async (deps) => {
      await deps.store.saveSettings({ ...DEFAULT_SETTINGS, goalMinutes: 5 })
      await deps.store.addSpeaking('2026-01-10', 300)
    })
    expect(await screen.findByText(t('ta', 'goal_done'))).toBeTruthy()
  })

  it('lets the learner pick 5, 10 or 15 minutes', async () => {
    const deps = await open()
    fireEvent.click(screen.getByText(t('ta', 'tab_me')))
    const pick = (await screen.findByLabelText(t('ta', 'daily_goal'))) as HTMLSelectElement
    expect([...pick.options].map((o) => o.value)).toEqual(['5', '10', '15'])
    fireEvent.change(pick, { target: { value: '15' } })
    await waitFor(async () => expect((await deps.store.getSettings()).goalMinutes).toBe(15))
  })

  it('keeps the goal in a backup, and reads a backup made before goals', async () => {
    const from = await openStore(`goal-a-${Math.random()}`)
    await from.saveSettings({ ...DEFAULT_SETTINGS, goalMinutes: 15 })
    const json = await exportBackup(from, NOW)
    const to = await openStore(`goal-b-${Math.random()}`)
    expect(await importBackup(to, json)).toEqual({ ok: true })
    expect((await to.getSettings()).goalMinutes).toBe(15)

    const old = JSON.parse(json)
    delete old.data.settings.goalMinutes
    expect(await importBackup(to, JSON.stringify(old))).toEqual({ ok: true })
    expect((await to.getSettings()).goalMinutes).toBe(10)
  })
})

describe('rewards for the buddy', () => {
  const profile = { ...DEFAULT_PROFILE }

  it('earns a new outfit for points, a long streak, a full week and every lesson', () => {
    const got = addBadges({ ...profile, points: 500, streak: 30 }, { lessonsDone: 3, lessonsTotal: 3, weekDays: 5 })
    expect(got.badges).toEqual(['first-stamp', 'streak-7', 'points-500', 'streak-30', 'week-5', 'all-lessons'])
    const none = addBadges({ ...profile, points: 499, streak: 6 }, { lessonsDone: 2, lessonsTotal: 3, weekDays: 4 })
    expect(none.badges).toEqual(['first-stamp'])
  })

  it('shows the new outfits', () => {
    const worn = (badges: string[]) => {
      const { container, unmount } = render(<MascotArt id="parrot" mood="happy" badges={badges} label="Kili" />)
      const outfits = [...container.querySelectorAll('[data-outfit]')].map((e) => e.getAttribute('data-outfit'))
      unmount()
      return outfits.sort()
    }
    expect(worn(['points-500', 'streak-30', 'week-5'])).toEqual(['headphones', 'medal', 'scarf'])
    // The crown takes the place of the cap and the graduation hat.
    expect(worn(['first-stamp', 'a0-passed', 'all-lessons'])).toEqual(['crown'])
  })

  it('gives the weekly reward as soon as the home screen sees five days', async () => {
    const deps = await open(async (d) => {
      for (const day of ['05', '06', '07', '08', '09']) await d.store.addSpeaking(`2026-01-${day}`, 20)
    })
    await waitFor(async () => expect((await deps.store.getProfile()).badges).toContain('week-5'))
  })
})

describe('progress picture', () => {
  it('draws the week and shares it', async () => {
    const picture = vi.fn(async () => new Blob(['png'], { type: 'image/png' }))
    const deps = await open((d) => d.store.addSpeaking('2026-01-10', 120), { picture })
    fireEvent.click(await screen.findByText(t('ta', 'share_progress')))
    await waitFor(() => expect(deps.share).toHaveBeenCalledWith('mozhi-progress-2026-01-10.png', expect.any(Blob)))
    const [facts] = picture.mock.calls[0] as unknown as [{ buddy: string; title: string; lines: string[] }]
    expect(facts.buddy).toContain('http://www.w3.org/2000/svg')
    expect(facts.title).toBe(t('ta', 'card_title', { lang: t('ta', 'lang_hi') }))
    expect(facts.lines).toContain(t('ta', 'card_week', { n: '2' }))
    expect(facts.lines).toContain(t('ta', 'card_lessons', { n: 0, total: 3 }))
  })
})
