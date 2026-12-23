import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { echoSeconds, makeTwinRounds } from '../src/core/games.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { fixtureCourses, fixtureFiles, makeDeps } from './helpers.ts'
import { buildCourse } from '../src/content/load.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

describe('game logic', () => {
  const pairs: [string, string][] = ['a', 'b', 'c', 'd', 'e', 'f'].map((x) => [`${x}1`, `${x}2`])

  it('always asks for one of the two in the pair', () => {
    for (const round of makeTwinRounds(pairs, 40, seeded(7))) expect(round.pair).toContain(round.answer)
  })
  it('uses every pair before repeating one', () => {
    const rounds = makeTwinRounds(pairs, 8, seeded(3))
    expect(rounds).toHaveLength(8)
    expect(new Set(rounds.slice(0, 6).map((r) => r.pair[0])).size).toBe(6)
  })
  it('makes no rounds without pairs', () => {
    expect(makeTwinRounds([], 8, seeded(1))).toEqual([])
  })
  it('gives 3 to 10 seconds to repeat a line', () => {
    expect(echoSeconds('जी')).toBe(3)
    expect(echoSeconds('x'.repeat(30))).toBe(7)
    expect(echoSeconds('x'.repeat(120))).toBe(10)
  })
})

async function playTab(overrides: Partial<Deps> = {}) {
  const deps = await makeDeps({ courses: fixtureCourses(1), ...overrides })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  await press(ta('tab_play'))
  return deps
}

/** A course with one pair of near sounds. */
const twins: Deps['courses'] = (lang, base) => {
  const files = fixtureFiles(1)
  ;(files['hi/course.json'] as { soundTwins: string[][] }).soundTwins = [['hi-a0-01-01', 'hi-a0-01-02']]
  return lang === 'hi' ? buildCourse(files, 'hi', base) : null
}

async function playEcho(microphone = true) {
  await press(ta('echo_title'))
  for (let round = 0; round < 5; round++) {
    await screen.findByText(ta('step_count', { n: round + 1, total: 5 }))
    await press(ta('record'))
    if (microphone) await press(ta('stop'))
    await press(microphone ? ta('rate_good') : ta('said_it'))
  }
  await screen.findByText(ta('game_over'))
}

describe('Echo Beat', () => {
  it('plays lesson 1 lines when nothing is learned yet and counts speaking time', async () => {
    const deps = await playTab()
    await playEcho()
    await waitFor(async () => expect(await deps.store.getSpeaking()).toEqual({ '2026-01-10': 100 }))
    expect((await deps.store.getProfile()).points).toBe(50)
    expect((await deps.store.getProfile()).streak).toBe(1)
  })

  it('can be finished without a microphone', async () => {
    const deps = await playTab({
      recorder: { start: async () => 'unsupported', stop: async () => ({ blob: new Blob(), seconds: 0 }) },
    })
    await playEcho(false)
    expect(await deps.store.getSpeaking()).toEqual({})
  })
})

describe('Sound Twins', () => {
  it('is off, with a reason, when the phone has no voice', async () => {
    await playTab({ courses: twins, speaker: { available: async () => false, say: async () => {} } })
    expect(await screen.findByText(ta('twins_need_voice'))).toBeTruthy()
    expect((screen.getByRole('button', { name: ta('twins_title') }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('plays 8 rounds: hear one, pick, then say both', async () => {
    const deps = await playTab({ courses: twins })
    await waitFor(() => expect((screen.getByRole('button', { name: ta('twins_title') }) as HTMLButtonElement).disabled).toBe(false))
    await press(ta('twins_title'))
    for (let round = 0; round < 8; round++) {
      await screen.findByText(ta('step_count', { n: round + 1, total: 8 }))
      await press(/^शब्द 1-1/)
      await press(ta('said_both'))
    }
    await screen.findByText(ta('game_over'))
    expect(deps.speaker.say).toHaveBeenCalled()
  })
})
