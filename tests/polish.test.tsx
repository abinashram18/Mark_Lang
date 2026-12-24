import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { lastDays } from '../src/core/progress.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { DEFAULT_SETTINGS } from '../src/store/store.ts'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

afterEach(() => vi.restoreAllMocks())

async function start(overrides: Partial<Deps> = {}) {
  const deps = await makeDeps({ courses: fixtureCourses(2), ...overrides })
  render(<App deps={deps} />)
  return deps
}

describe('compare my voice', () => {
  it('plays the right line first and my recording only after it has finished', async () => {
    let finish = () => {}
    const say = vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue()
    URL.createObjectURL = () => 'blob:mine'
    await start({ speaker: { available: async () => true, say } })
    await press(/ta lesson 1/)
    await press(ta('record'))
    await press(ta('stop'))
    say.mockClear()

    await press(ta('compare_voice'))
    expect(say).toHaveBeenCalledTimes(1)
    expect((say.mock.calls[0] as unknown as [{ native: string }])[0].native).toBe('शब्द 1-1')
    expect(play).not.toHaveBeenCalled()
    finish()
    await waitFor(() => expect(play).toHaveBeenCalledTimes(1))
  })
})

describe('loading one language at a time', () => {
  it('waits for the language before showing its lessons', async () => {
    let arrive = () => {}
    const prepare = vi.fn(() => new Promise<void>((resolve) => (arrive = resolve)))
    await start({ prepare })
    expect(await screen.findByText(ta('loading'))).toBeTruthy()
    expect(screen.queryByText('ta lesson 1')).toBeNull()
    await waitFor(() => expect(prepare).toHaveBeenCalledWith('hi'))
    arrive()
    expect(await screen.findByText('ta lesson 1')).toBeTruthy()
  })

  it('keeps the restore message when the backup is for another language', async () => {
    const prepare = vi.fn(async () => {})
    await start({ prepare })
    await press(ta('tab_me'))
    const file = JSON.stringify({
      app: 'mozhi', version: 1, exportedAt: NOW.toISOString(),
      data: {
        settings: { ...DEFAULT_SETTINGS, target: 'ml' },
        profile: { streak: 1, lastStudy: null, restPass: false, points: 5, badges: [] },
        courses: [], cards: [], mistakes: [], speaking: {},
      },
    })
    const input = screen.getByLabelText(ta('restore_backup'))
    Object.defineProperty(input, 'files', { configurable: true, value: [new File([file], 'x.json')] })
    fireEvent.change(input)

    await waitFor(() => expect(prepare).toHaveBeenCalledWith('ml'))
    expect(await screen.findByText(ta('restored'))).toBeTruthy()
  })

  it('offers another try when the language does not arrive', async () => {
    let fail = true
    await start({ prepare: async () => (fail ? Promise.reject(new Error('offline')) : undefined) })
    expect(await screen.findByText(ta('load_failed'))).toBeTruthy()
    fail = false
    await press(ta('retry'))
    expect(await screen.findByText('ta lesson 1')).toBeTruthy()
  })
})

describe('speaking in the last week', () => {
  it('gives every one of the seven days, oldest first, with zero for quiet days', () => {
    const days = lastDays({ '2026-01-10': 90, '2026-01-05': 30, '2025-12-01': 500 }, '2026-01-10')
    expect(days.map((d) => d.date)).toEqual(['2026-01-04', '2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-10'])
    expect(days.map((d) => d.seconds)).toEqual([0, 30, 0, 0, 0, 0, 90])
  })

  it('draws a bar for each day and shows a day when it is tapped', async () => {
    const deps = await makeDeps({ courses: fixtureCourses(2), now: () => NOW })
    await deps.store.addSpeaking('2026-01-08', 120)
    await deps.store.addSpeaking('2026-01-10', 60)
    render(<App deps={deps} />)
    const bars = await screen.findAllByRole('button', { name: /(\d[\d.]*) (min|நிமிடம்)/ })
    expect(bars).toHaveLength(7)
    expect(bars[4].querySelector<HTMLElement>('.bar')!.style.height).toBe('100%')
    expect(bars[6].querySelector<HTMLElement>('.bar')!.style.height).toBe('50%')
    fireEvent.click(bars[4])
    expect(screen.getByRole('status').textContent).toContain('2')
  })
})
