import { act, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadCourse } from '../src/content/load.ts'
import type { TargetLang } from '../src/content/types.ts'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { DEFAULT_SETTINGS, openStore } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const scene = (id: string) => [
  { id: 's1', type: 'listen', line: `${id}-01` },
  {
    id: 's2', type: 'roleplay', goal: 'goal', start: 'n1',
    nodes: [
      { id: 'n1', npc: `${id}-01`, replies: [{ line: `${id}-03`, next: null, ok: false }, { line: `${id}-02`, next: 'n2', ok: true }] },
      { id: 'n2', npc: `${id}-03`, replies: [{ line: `${id}-04`, next: null, ok: true }] },
    ],
  },
]

async function open(tile?: Parameters<typeof t>[1], overrides: Parameters<typeof makeDeps>[0] = {}, target: TargetLang = 'hi') {
  const deps = await makeDeps({ courses: fixtureCourses(2, scene), ...overrides })
  await deps.store.saveSettings({ ...DEFAULT_SETTINGS, target })
  render(<App deps={deps} />)
  await screen.findByText(t('ta', 'start_today'))
  if (tile) fireEvent.click(screen.getByRole('button', { name: t('ta', tile) }))
  return deps
}

/** Lets the given time go by, with the screen kept up to date. */
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

afterEach(() => {
  vi.useRealTimers()
})

describe('travel mode', () => {
  it('says the meaning, waits, then says the line twice, and stops when asked', async () => {
    const say = vi.fn(async () => {})
    const release = vi.fn(async () => {})
    const request = vi.fn(async () => ({ release }))
    Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
    await open('travel', { speaker: { available: async () => true, say } })
    await screen.findByText(t('ta', 'travel_help'))
    say.mockClear()
    const heard = () => say.mock.calls.map((c) => [(c as unknown as [{ native: string }])[0].native, (c as unknown as [unknown, string])[1]])

    vi.useFakeTimers()
    fireEvent.click(screen.getByText(t('ta', 'travel_start')))
    await pass(0)
    expect(heard()).toEqual([['ta meaning 1-1', 'ta-IN']])
    expect(request).toHaveBeenCalledWith('screen')
    await pass(3000)
    expect(heard().slice(1)).toEqual([['शब्द 1-1', 'hi-IN']])
    await pass(4000)
    expect(heard().slice(2)).toEqual([['शब्द 1-1', 'hi-IN'], ['ta meaning 1-2', 'ta-IN']])

    fireEvent.click(screen.getByText(t('ta', 'stop')))
    await pass(20000)
    expect(say).toHaveBeenCalledTimes(4)
    expect(release).toHaveBeenCalled()
  })
})

describe("today's mission", () => {
  it('gives one line to say outside and pays points once', async () => {
    const deps = await open()
    expect(await screen.findByText(t('ta', 'mission_title'))).toBeTruthy()
    fireEvent.click(screen.getByText(t('ta', 'mission_done_button')))
    expect(await screen.findByText(t('ta', 'mission_done'))).toBeTruthy()
    expect(screen.queryByText(t('ta', 'mission_done_button'))).toBeNull()
    expect(await deps.store.getProfile()).toMatchObject({ points: 20, missionDay: '2026-01-10' })

    const copy = await openStore(`mission-${Math.random()}`)
    expect(await importBackup(copy, await exportBackup(deps.store, NOW))).toEqual({ ok: true })
    expect((await copy.getProfile()).missionDay).toBe('2026-01-10')
  })
})

describe('pass the phone', () => {
  it('lets a friend read one side of the scene', async () => {
    await open('pass_phone')
    expect(await screen.findByText(t('ta', 'pass_friend'))).toBeTruthy()
    expect(screen.getByText('शब्द 1-1')).toBeTruthy()
    fireEvent.click(screen.getByText(t('ta', 'pass_to_me')))
    expect(screen.getByText('ta meaning 1-2')).toBeTruthy()
    expect(screen.queryByText('शब्द 1-2')).toBeNull()
    fireEvent.click(screen.getByText(t('ta', 'show_answer')))
    expect(screen.getByText('शब्द 1-2')).toBeTruthy()
    fireEvent.click(screen.getByText(t('ta', 'pass_to_friend')))
    expect(screen.getByText('शब्द 1-3')).toBeTruthy()
    fireEvent.click(screen.getByText(t('ta', 'pass_to_me')))
    fireEvent.click(screen.getByText(t('ta', 'show_answer')))
    fireEvent.click(screen.getByText(t('ta', 'pass_finish')))
    expect(screen.getByText(t('ta', 'scene_done'))).toBeTruthy()
  })
})

describe('words you already know', () => {
  it.each(['ml', 'kn', 'te'] as const)('has Tamil cousin words for %s', (lang) => {
    const words = loadCourse(lang, 'ta')!.cousins
    expect(words.length).toBeGreaterThanOrEqual(25)
    expect(words.filter((w) => !/\p{Script=Tamil}/u.test(w.pron) || !/\p{Script=Tamil}/u.test(w.tamil))).toEqual([])
  })

  it('shows the word next to its Tamil cousin', async () => {
    await open('cousins', { courses: loadCourse }, 'ml')
    expect(await screen.findByText('വീട്')).toBeTruthy()
    expect(screen.getByText('வீடு', { selector: 'strong' })).toBeTruthy()
  })

  it('is not offered for a language without them', async () => {
    await open(undefined, { courses: loadCourse })
    expect(screen.queryByRole('button', { name: t('ta', 'cousins') })).toBeNull()
  })
})

describe('my life', () => {
  it.each(['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'] as const)('has sentences for %s', (lang) => {
    const life = loadCourse(lang, lang === 'ta' ? 'en' : 'ta')!.life!
    expect([life.name.native.includes('{x}'), life.town.native.includes('{x}')]).toEqual([true, true])
    expect(life.jobs.length).toBeGreaterThanOrEqual(5)
    expect(life.likes.length).toBeGreaterThanOrEqual(5)
  })

  it('builds the learner’s own introduction and saves it to their words', async () => {
    const deps = await open('my_life', { courses: loadCourse })
    fireEvent.input(await screen.findByLabelText(t('ta', 'life_name')), { target: { value: 'Anu' } })
    fireEvent.input(screen.getByLabelText(t('ta', 'life_town')), { target: { value: 'Chennai' } })
    fireEvent.change(screen.getByLabelText(t('ta', 'life_job')), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText(t('ta', 'life_like')), { target: { value: '0' } })
    expect(screen.getByText('मेरा नाम Anu है')).toBeTruthy()
    expect(screen.getByText('मेरा शहर Chennai है')).toBeTruthy()
    fireEvent.click(screen.getByText(t('ta', 'life_save')))
    expect(await screen.findByText(t('ta', 'life_saved'))).toBeTruthy()
    await waitFor(async () => expect(await deps.store.getWords('hi')).toHaveLength(4))
    expect((await deps.store.getCards('hi')).length).toBe(4)
  })
})
