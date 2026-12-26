import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { buildCourse } from '../src/content/load.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, fixtureFiles, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const seen = (text: string) => screen.queryAllByText(text).length > 0

const line = (lesson: string, n: number) => `${lesson}-0${n}`
const scene = (lesson: string) => [
  {
    id: 's1',
    type: 'roleplay',
    goal: 'goal',
    start: 'n1',
    nodes: [
      { id: 'n1', npc: line(lesson, 1), replies: [{ line: line(lesson, 2), next: 'n2', ok: true }] },
      { id: 'n2', npc: line(lesson, 3), replies: [{ line: line(lesson, 4), next: null, ok: true }] },
    ],
  },
]

describe('the meaning is always there to read', () => {
  it('in a role-play: for the other person, for each reply and for what was already said', async () => {
    const deps = await makeDeps({ courses: fixtureCourses(1, scene) })
    render(<App deps={deps} />)
    fireEvent.click((await screen.findByText('ta lesson 1')).closest('button')!)
    await screen.findByText('शब्द 1-1')
    expect(seen('ta meaning 1-1')).toBe(true)
    expect(screen.getByRole('button', { name: /शब्द 1-2/ }).textContent).toContain('ta meaning 1-2')

    fireEvent.click(screen.getByRole('button', { name: /शब्द 1-2/ }))
    await screen.findByText('शब्द 1-3')
    expect(seen('ta meaning 1-1')).toBe(true)
    expect(seen('ta meaning 1-2')).toBe(true)
    expect(seen('ta meaning 1-3')).toBe(true)
  })

  it('for the driver in the bargain game', async () => {
    const source = {
      ...fixtureFiles(1),
      'shared/bargain.json': { start: 100, rounds: [{ npc: '01-01', right: '01-02', wrong: ['01-03'], fare: 60 }] },
    }
    const deps = await makeDeps({ courses: (lang, base) => (lang === 'hi' ? buildCourse(source, 'hi', base) : null) })
    render(<App deps={deps} />)
    await screen.findByTestId('pick-base')
    await press(ta('tab_play'))
    await press(ta('bargain_title'))
    await screen.findByText('शब्द 1-1')
    expect(seen('ta meaning 1-1')).toBe(true)
  })

  it('under the words the buddy is saying', async () => {
    const speaker = { available: async () => true, say: vi.fn(() => new Promise<void>(() => {})) }
    const deps = await makeDeps({ courses: fixtureCourses(1), speaker })
    render(<App deps={deps} />)
    fireEvent.click((await screen.findByText('ta lesson 1')).closest('button')!)
    await screen.findByText('शब्द 1-1')
    await press(ta('play'))
    await waitFor(() =>
      expect(document.querySelector('.say-bubble')!.getAttribute('data-meaning')).toBe('ta meaning 1-1'),
    )
  })
})
