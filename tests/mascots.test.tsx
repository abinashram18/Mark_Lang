import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { MascotArt, MASCOTS, mascotOfDay } from '../src/ui/mascot/Mascot.tsx'
import { MASCOT_HELLO, MOOD_LINES } from '../src/ui/mascot/lines.ts'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

describe('mascots', () => {
  it('brings a different friend each day, and all of them in turn', () => {
    const week = Array.from({ length: 7 }, (_, i) => mascotOfDay(`2026-01-${10 + i}`))
    expect(new Set(week).size).toBe(7)
    expect(week).not.toContain('parrot')
    expect(mascotOfDay('2026-01-17')).toBe(week[0])
  })

  it.each(MASCOTS)('%s wears what the learner earned', (id) => {
    const badges = ['streak-7', 'a0-passed', 'week-5', 'points-500', 'streak-30']
    const { container } = render(<MascotArt id={id} mood="happy" badges={badges} label="x" />)
    const worn = [...container.querySelectorAll('[data-outfit]')].map((e) => e.getAttribute('data-outfit'))
    expect(worn).toEqual(['sunglasses', 'grad-hat', 'headphones', 'scarf', 'medal'])
    expect(container.querySelector('[data-mascot]')!.getAttribute('data-mascot')).toBe(id)
  })

  it('has something to say for every friend, and only the parrot talks about parrots', () => {
    for (const base of ['ta', 'en'] as const) {
      for (const id of MASCOTS) expect(MASCOT_HELLO[id][base].length).toBeGreaterThan(5)
      expect(Object.values(MOOD_LINES[base]).flat().join(' ')).not.toMatch(/parrot|Kili|கிளி/i)
    }
  })

  it('shows today’s friend on Home, and lets the learner keep one', async () => {
    const deps = await makeDeps({ courses: fixtureCourses(2) })
    render(<App deps={deps} />)
    const today = mascotOfDay(`2026-01-10`)
    expect(NOW.getDate()).toBe(10)
    expect(await screen.findByRole('img', { name: ta(`mascot_${today}`) })).toBeTruthy()

    await press(ta('tab_me'))
    fireEvent.change(await screen.findByLabelText(ta('buddy')), { target: { value: 'parrot' } })
    await waitFor(async () => expect((await deps.store.getSettings()).mascot).toBe('parrot'))
    await press(ta('tab_home'))
    expect(await screen.findByRole('img', { name: ta('mascot_parrot') })).toBeTruthy()
  })
})
