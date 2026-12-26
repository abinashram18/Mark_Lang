import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { LEVELS, settle } from '../src/ui/scenes/quality.ts'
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

describe('a smooth scene', () => {
  it('stays sharp and draws every frame while the phone keeps up', () => {
    expect(LEVELS[0].wait).toBe(0)
    expect(LEVELS[0].scale).toBeGreaterThan(1)
    expect(settle(0, 17)).toBe(0)
  })

  it('steps down, one step at a time, on a phone that falls behind', () => {
    expect(settle(0, 40)).toBe(1)
    expect(settle(1, 40)).toBe(2)
    expect(settle(LEVELS.length - 1, 80)).toBe(LEVELS.length - 1)
    expect(LEVELS.at(-1)!.scale).toBeLessThan(1)
  })

  it('smooths the colour steps in every scene', () => {
    for (const source of Object.values(SCENES)) {
      expect(source).toContain('finish(color)')
      expect(source).not.toMatch(/gl_FragColor = vec4\(color, 1\.0\);\n}\n$/)
    }
  })
})
