import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { MascotArt, MASCOTS, mascotOfDay } from '../src/ui/mascot/Mascot.tsx'
import { ACTS } from '../src/ui/mascot/acts.ts'
import { mouthShapes } from '../src/ui/mascot/talk.ts'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

/** A voice that keeps speaking until the test ends it. */
function heldVoice() {
  const ends: (() => void)[] = []
  const say = vi.fn(() => new Promise<void>((resolve) => ends.push(resolve)))
  return { say, ends }
}

async function setup() {
  const voice = heldVoice()
  const deps = await makeDeps({ courses: fixtureCourses(2), speaker: { available: async () => true, say: voice.say } })
  const view = render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return { deps, ...voice, ...view }
}

const companion = () => document.querySelector('.companion')
const shape = () => companion()!.querySelector('[data-shape]')?.getAttribute('data-shape') ?? null

async function playFirstLine() {
  await press(/ta lesson 1/)
  await screen.findByText('शब्द 1-1')
  await press(ta('play'))
}

describe('the buddy on every screen', () => {
  it('stays with the learner when they leave Home', async () => {
    await setup()
    const today = mascotOfDay('2026-01-10')
    expect(companion()).toBeNull() // Home already shows the big one.
    for (const tab of ['tab_play', 'tab_review', 'tab_me'] as const) {
      await press(ta(tab))
      expect(companion()!.querySelector('[data-mascot]')!.getAttribute('data-mascot')).toBe(today)
    }
  })

  it('speaks the line: talking while the voice plays, quiet after', async () => {
    const { ends } = await setup()
    await playFirstLine()
    await waitFor(() => expect(companion()!.hasAttribute('data-talking')).toBe(true))
    expect(companion()!.querySelector('.say-bubble')!.getAttribute('data-text')).toBe('शब्द 1-1')
    expect(shape()).not.toBeNull()
    // The lesson also plays its first line by itself, so end everything that was started.
    ends.forEach((end) => end())
    await waitFor(() => expect(companion()!.hasAttribute('data-talking')).toBe(false))
    expect(companion()!.querySelector('.say-bubble')).toBeNull()
    expect(shape()).toBeNull()
  })

  it('moves its mouth while it speaks', async () => {
    await setup()
    await playFirstLine()
    const seen = new Set<string>()
    await waitFor(
      () => {
        const now = shape()
        if (now) seen.add(now)
        expect(seen.size).toBeGreaterThan(1)
      },
      { interval: 20, timeout: 3000 },
    )
  })

  it('keeps talking when an earlier line ends after a newer one started', async () => {
    const { ends } = await setup()
    await playFirstLine()
    await press(ta('play'))
    await waitFor(() => expect(ends.length).toBeGreaterThan(1))
    ends.slice(0, -1).forEach((end) => end())
    await new Promise((r) => setTimeout(r, 30))
    expect(companion()!.hasAttribute('data-talking')).toBe(true)
    ends.at(-1)!()
    await waitFor(() => expect(companion()!.hasAttribute('data-talking')).toBe(false))
  })

  it('keeps the mouth still when the learner turned movement off', async () => {
    const { deps } = await setup()
    await press(ta('tab_me'))
    fireEvent.click(await screen.findByLabelText(ta('motion')))
    await waitFor(async () => expect((await deps.store.getSettings()).motion).toBe(false))
    await press(ta('tab_home'))
    await playFirstLine()
    await waitFor(() => expect(companion()!.hasAttribute('data-talking')).toBe(true))
    const first = shape()
    await new Promise((r) => setTimeout(r, 400))
    expect(shape()).toBe(first)
  })
})

describe('mouthShapes', () => {
  it('opens for vowels and closes for m, b and p', () => {
    expect(mouthShapes('mama')).toEqual(['closed', 'wide', 'closed', 'wide'])
    expect(mouthShapes('bo pi')).toEqual(['closed', 'round', 'closed', 'closed', 'half'])
  })
  it('still moves for writing it cannot read', () => {
    expect(new Set(mouthShapes('வணக்கம்')).size).toBeGreaterThan(1)
  })
})

const act = () => companion()!.querySelector('[data-mascot]')!.getAttribute('data-act')

describe('a buddy that is never idle', () => {
  it.each(MASCOTS)('%s has its own special power', (id) => {
    const power = (what: 'power' | 'jump') =>
      render(<MascotArt id={id} mood="happy" badges={[]} label="x" act={what} />).container.querySelector('[data-power]')
    expect(power('power')!.getAttribute('data-power')).toBe(id)
    expect(power('jump')).toBeNull()
  })

  it('is always doing something, and changes what it does', async () => {
    await setup()
    await press(ta('tab_play'))
    const first = act()
    expect(ACTS).toContain(first)
    await waitFor(() => expect(act()).not.toBe(first), { timeout: 4000, interval: 100 })
    expect(ACTS).toContain(act())
  }, 8000)

  it('stops its activity to speak, and stays still when movement is off', async () => {
    const { deps } = await setup()
    await playFirstLine()
    await waitFor(() => expect(companion()!.hasAttribute('data-talking')).toBe(true))
    expect(act()).toBeNull()

    await press(ta('tab_me'))
    fireEvent.click(await screen.findByLabelText(ta('motion')))
    await waitFor(async () => expect((await deps.store.getSettings()).motion).toBe(false))
    await waitFor(() => expect(act()).toBeNull())
  })
})
