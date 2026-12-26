import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { SCENES } from '../src/ui/scenes/shaders.ts'
import { THEMES } from '../src/ui/themes.ts'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1]) => t('ta', key)

describe('a living scene behind every look', () => {
  it('has its own picture for each theme', () => {
    expect(Object.keys(SCENES).sort()).toEqual(THEMES.map((theme) => theme.id).sort())
    expect(new Set(Object.values(SCENES)).size).toBe(THEMES.length)
    for (const source of Object.values(SCENES)) expect(source).toContain('void main')
  })

  it('shows the scene of the chosen look', async () => {
    render(<App deps={await makeDeps({ courses: fixtureCourses(1) })} />)
    await screen.findByTestId('pick-base')
    const scene = () => document.querySelector('canvas.backdrop')?.getAttribute('data-scene')
    expect(scene()).toBe('light')
    fireEvent.click(screen.getByRole('button', { name: ta('tab_me') }))
    fireEvent.click(await screen.findByRole('button', { name: ta('theme_ocean') }))
    await waitFor(() => expect(scene()).toBe('ocean'))
  })
})
