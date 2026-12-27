import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { shortcutFrom, SHORTCUTS } from '../src/ui/shortcuts.ts'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const steps = (id: string) => [1, 2, 3, 4].map((n) => ({ id: `s${n}`, type: 'listen', line: `${id}-0${n}` }))

async function app(overrides: Partial<Deps> = {}, before?: (deps: Deps) => Promise<void>) {
  const deps = await makeDeps({ courses: fixtureCourses(2, steps), ...overrides })
  await before?.(deps)
  const view = render(<App deps={deps} />)
  return { deps, view }
}
const home = () => screen.findByTestId('pick-base')
const profile = (part: { streak: number; lastStudy: string | null; restPass: boolean }) => async (deps: Deps) =>
  deps.store.saveProfile({ ...(await deps.store.getProfile()), ...part })

describe('this line is wrong', () => {
  it('sends the line to whoever the learner picks', async () => {
    const tell = vi.fn(async () => 'sent' as const)
    await app({ tell })
    await press(/ta lesson 1/)
    await press(ta('line_wrong'))
    expect(tell).toHaveBeenCalledTimes(1)
    const [text] = tell.mock.calls[0] as unknown as [string]
    for (const part of ['hi-a0-01-01', 'शब्द 1-1', 'ta meaning 1-1']) expect(text).toContain(part)
  })

  it('says so when the words were copied instead', async () => {
    await app({ tell: vi.fn(async () => 'copied' as const) })
    await press(/ta lesson 1/)
    await press(ta('line_wrong'))
    expect(await screen.findByText(ta('line_copied'))).toBeTruthy()
  })
})

describe('say it again, faster', () => {
  it('gives 90, 60 and then 45 seconds, and keeps all three to play back', async () => {
    const { deps } = await app()
    await home()
    await press(ta('faster'))
    for (const [round, seconds] of [[1, 90], [2, 60], [3, 45]] as const) {
      expect(await screen.findByText(ta('faster_round', { n: round, s: seconds }))).toBeTruthy()
      await press(ta('record'))
      await press(ta('stop'))
      // Real rounds are a minute apart; let each one be written down.
      await waitFor(async () => expect(await deps.store.getSpeaking()).toEqual({ '2026-01-10': 20 * round }))
      await press(ta(round === 3 ? 'faster_finish' : 'faster_next'))
    }
    for (const round of [1, 2, 3]) expect(await screen.findByRole('button', { name: ta('faster_play', { n: round, s: 20 }) })).toBeTruthy()
  })
})

describe('hear and type', () => {
  it('says a line, takes what is typed in Latin letters and counts the right ones', async () => {
    const say = vi.fn(async () => {})
    await app({ speaker: { available: async () => true, say } })
    await home()
    await press(ta('dictation'))
    expect(await screen.findByText(ta('step_count', { n: 1, total: 4 }))).toBeTruthy()
    await waitFor(() => expect(say).toHaveBeenCalled())
    const [line] = say.mock.calls[0] as unknown as [{ roman: string }]
    fireEvent.input(screen.getByRole('textbox'), { target: { value: line.roman } })
    await press(ta('check'))
    expect(await screen.findByText(ta('dictation_right'))).toBeTruthy()
    await press(ta('next'))
    for (let n = 2; n <= 4; n++) {
      await screen.findByText(ta('step_count', { n, total: 4 }))
      fireEvent.input(screen.getByRole('textbox'), { target: { value: 'nothing like it' } })
      await press(ta('check'))
      expect(await screen.findByText(ta('dictation_wrong'))).toBeTruthy()
      await press(ta('next'))
    }
    expect(await screen.findByText(ta('dictation_score', { n: 1, total: 4 }))).toBeTruthy()
  })
})

describe('I can do this', () => {
  const statements = [1, 2, 3, 4].map((n) => ta(`cando_a0_${n}` as 'cando_a0_1'))

  it('keeps the ticks and offers a picture when the whole level is ticked', async () => {
    const share = vi.fn()
    const picture = vi.fn(async () => new Blob(['png'], { type: 'image/png' }))
    const { deps, view } = await app({ share, picture })
    await home()
    await press(ta('cando'))
    for (const text of statements.slice(0, 3)) fireEvent.click(await screen.findByRole('checkbox', { name: text }))
    expect(screen.queryByRole('button', { name: ta('cando_share') })).toBeNull()
    await waitFor(async () => expect((await deps.store.getCourse('hi')).canDo).toEqual(['a0-1', 'a0-2', 'a0-3']))

    view.unmount()
    render(<App deps={deps} />)
    const last = await screen.findByRole('checkbox', { name: statements[3] })
    expect((screen.getByRole('checkbox', { name: statements[0] }) as HTMLInputElement).checked).toBe(true)
    fireEvent.click(last)
    await press(ta('cando_share'))
    await waitFor(() => expect(share).toHaveBeenCalled())
    expect(picture).toHaveBeenCalledWith(expect.objectContaining({ title: ta('cando_card', { lang: ta('lang_hi'), level: 'A0' }), lines: statements }))
  })

  it('keeps the ticks in a backup', async () => {
    const from = await makeDeps()
    await from.store.saveCourse({ lang: 'hi', completed: [], testsPassed: [], resume: null, canDo: ['a0-1'] })
    const to = await makeDeps()
    expect(await importBackup(to.store, await exportBackup(from.store, NOW))).toEqual({ ok: true })
    expect((await to.store.getCourse('hi')).canDo).toEqual(['a0-1'])
  })
})

describe('the rest day', () => {
  it('says how far away the next one is', async () => {
    await app({}, profile({ streak: 3, lastStudy: '2026-01-10', restPass: false }))
    expect(await screen.findByText(ta('rest_in', { n: 4 }))).toBeTruthy()
  })

  it('says when one is saved', async () => {
    await app({}, profile({ streak: 7, lastStudy: '2026-01-09', restPass: true }))
    expect(await screen.findByText(ta('rest_ready'))).toBeTruthy()
  })

  it('says when today depends on it', async () => {
    await app({}, profile({ streak: 7, lastStudy: '2026-01-08', restPass: true }))
    expect(await screen.findByText(ta('rest_cover'))).toBeTruthy()
  })
})

describe('icon shortcuts', () => {
  it('knows its own links and nothing else', () => {
    expect(SHORTCUTS.map((s) => shortcutFrom(s.url.slice(1))?.name)).toEqual(['search', 'board', 'today'])
    expect(shortcutFrom('?open=me')).toBeUndefined()
    expect(shortcutFrom('')).toBeUndefined()
  })

  it('opens the screen asked for, even when another was left open', async () => {
    const { deps, view } = await app()
    await home()
    await press(ta('exam_room'))
    await new Promise((done) => setTimeout(done, 30))
    view.unmount()
    render(<App deps={{ ...deps, start: shortcutFrom('?open=search') }} />)
    expect(await screen.findByRole('searchbox')).toBeTruthy()
  })
})
