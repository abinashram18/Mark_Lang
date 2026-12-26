import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import type { Watcher } from '../src/audio/speaker.ts'
import type { Line } from '../src/content/types.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1]) => t('ta', key)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

async function setup() {
  let watcher: Watcher
  let spoken: Line | null = null
  const ends: (() => void)[] = []
  const say = vi.fn((line: Line) => ((spoken = line), new Promise<void>((resolve) => ends.push(resolve))))
  const deps = await makeDeps({
    courses: fixtureCourses(2),
    speaker: { available: async () => true, say, watch: (w) => ((watcher = w), () => {}) },
  })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return { deps, say, start: () => watcher.start(spoken!), end: () => ends.forEach((end) => end()) }
}

describe('following the voice', () => {
  it('lights up the word being said', async () => {
    const { start, end } = await setup()
    await press(/ta lesson 1/)
    await press(ta('play'))
    start()
    await waitFor(() => expect(document.querySelector('.native .word-now')?.textContent).toBeTruthy())
    expect(document.querySelector('.native')!.textContent).toBe('शब्द 1-1')
    end()
    await waitFor(() => expect(document.querySelector('.word-now')).toBeNull())
  })

  it('lets the learner move the lips earlier or later, and try it', async () => {
    const { deps, say } = await setup()
    await press(ta('tab_me'))
    fireEvent.input(await screen.findByLabelText(new RegExp(ta('lip_timing'))), { target: { value: '120' } })
    await waitFor(async () => expect((await deps.store.getSettings()).lipShift).toBe(120))
    say.mockClear()
    await press(ta('lip_try'))
    await waitFor(() => expect(say).toHaveBeenCalled())
  })
})
