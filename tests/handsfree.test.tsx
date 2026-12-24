import { act, fireEvent, render, screen } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)

/** Lets the given time go by, with the screen kept up to date. */
const pass = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms)
  })

/** A voice that takes `ms` to say anything. */
const slowVoice = (ms: number) => vi.fn(() => new Promise<void>((resolve) => setTimeout(resolve, ms)))
const said = (say: ReturnType<typeof slowVoice>) => say.mock.calls.map((c) => (c as unknown as [{ native: string }])[0].native)

async function open(key: 'shadow' | 'loop', say: ReturnType<typeof slowVoice>, prepare?: (deps: Deps) => Promise<void>) {
  const deps = await makeDeps({ courses: fixtureCourses(3), speaker: { available: async () => true, say } })
  await prepare?.(deps)
  render(<App deps={deps} />)
  fireEvent.click(await screen.findByRole('button', { name: ta(key) }))
  await screen.findByText(ta(`${key}_help`))
  say.mockClear()
  return deps
}

afterEach(() => {
  vi.useRealTimers()
})

describe('shadowing', () => {
  it('leaves a gap exactly as long as the line, then moves on', async () => {
    const say = slowVoice(2500)
    await open('shadow', say)
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: ta('shadow_start') }))
    await pass(0)
    expect(said(say)).toEqual(['शब्द 1-1'])
    expect(screen.getByText(ta('shadow_listen'))).toBeTruthy()
    await pass(2500)
    expect(screen.getByText(ta('shadow_you'))).toBeTruthy()
    await pass(2400)
    expect(say).toHaveBeenCalledTimes(1)
    await pass(100)
    expect(said(say)).toEqual(['शब्द 1-1', 'शब्द 1-2'])
    fireEvent.click(screen.getByRole('button', { name: ta('stop') }))
    await pass(20_000)
    expect(say).toHaveBeenCalledTimes(2)
  })

  it('still leaves time to speak when a line is very short', async () => {
    const say = slowVoice(100)
    await open('shadow', say)
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: ta('shadow_start') }))
    await pass(1100)
    expect(say).toHaveBeenCalledTimes(1)
    await pass(300)
    expect(say).toHaveBeenCalledTimes(2)
  })
})

describe('the repeat loop', () => {
  const weak = async (deps: Deps) => {
    await deps.store.addMistake({ lineId: 'hi-a0-02-03', lang: 'hi', given: 'x', lastAt: NOW, disputed: false })
    const course = await deps.store.getCourse('hi')
    await deps.store.saveCourse({ ...course, completed: ['hi-a0-01'] })
  }

  it('starts with the lines the learner got wrong, then the ones already learnt', async () => {
    const say = slowVoice(1000)
    await open('loop', say, weak)
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: ta('loop_start') }))
    await pass(20_000)
    expect(said(say).slice(0, 6)).toEqual(['ta meaning 2-3', 'शब्द 2-3', 'शब्द 2-3', 'ta meaning 1-1', 'शब्द 1-1', 'शब्द 1-1'])
  })

  it('stops by itself after the chosen time', async () => {
    const say = slowVoice(1000)
    await open('loop', say, weak)
    fireEvent.change(screen.getByLabelText(ta('loop_for')), { target: { value: '5' } })
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: ta('loop_start') }))
    await pass(5 * 60_000 + 20_000)
    const count = say.mock.calls.length
    await pass(60_000)
    expect(say).toHaveBeenCalledTimes(count)
    expect(screen.getByRole('button', { name: ta('loop_start') })).toBeTruthy()
  })

  it('can go dark to save the battery, and wake again', async () => {
    const say = slowVoice(1000)
    await open('loop', say, weak)
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: ta('loop_start') }))
    await pass(0)
    fireEvent.click(screen.getByRole('button', { name: ta('dark_screen') }))
    const dark = screen.getByRole('button', { name: ta('wake_screen') })
    expect(dark.className).toContain('dark')
    fireEvent.click(dark)
    expect(screen.queryByRole('button', { name: ta('wake_screen') })).toBeNull()
  })
})
