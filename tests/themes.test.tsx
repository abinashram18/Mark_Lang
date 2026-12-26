import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { App } from '../src/ui/App.tsx'
import { THEMES } from '../src/ui/themes.ts'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1]) => t('ta', key)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

const css = readFileSync('src/ui/themes.css', 'utf8')

/** The colour variables of one theme; anything it does not set comes from the daylight theme. */
function colours(id: string): Record<string, string> {
  const block = (selector: string) => {
    const start = css.indexOf(`${selector} {`)
    expect(start, selector).toBeGreaterThanOrEqual(0)
    const body = css.slice(start, css.indexOf('}', start))
    return Object.fromEntries([...body.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1], m[2]]))
  }
  return { ...block(':root'), ...(id === 'light' ? {} : block(`html[data-theme='${id}']`)) }
}

function contrast(a: string, b: string): number {
  const light = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl
  }
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

/** Every place words are written: [text, the colour behind it]. */
const PAIRS = [
  ['ink', 'bg'], ['ink', 'card'], ['ink', 'chosen-bg'], ['ink', 'warn-bg'], ['ink', 'good-bg'], ['ink', 'bad-bg'],
  ['ink', 'badge-bg'], ['on-accent', 'accent'], ['accent-text', 'bg'], ['accent-text', 'card'],
  ['on-topic', 'topic'], ['on-topic', 'topic-end'],
]

describe('themes', () => {
  it.each(THEMES)('$id is easy to read', ({ id }) => {
    const c = colours(id)
    for (const [text, back] of PAIRS) {
      expect(c[text], text).toBeTruthy()
      expect(contrast(c[text], c[back]), `${text} on ${back}`).toBeGreaterThanOrEqual(4.5)
    }
  })

  it.each(['.today', '.lesson-top', '.map .stop', '.game'])('colours %s from the theme', (selector) => {
    const layout = readFileSync('src/ui/theme.css', 'utf8')
    const rule = layout.split('\n').find((line) => line.startsWith(`${selector} {`))
    expect(rule, selector).toContain('var(--topic')
    expect(rule, selector).not.toContain('--hue')
  })

  it('gives every theme its own lesson colour', () => {
    expect(new Set(THEMES.map(({ id }) => colours(id).topic)).size).toBe(THEMES.length)
  })

  it('changes on the Me tab, stays chosen and goes into the backup', async () => {
    const meta = document.createElement('meta')
    meta.name = 'theme-color'
    document.head.append(meta)
    const deps = await makeDeps({ courses: fixtureCourses(2) })
    const first = render(<App deps={deps} />)
    await press(ta('tab_me'))
    expect((await screen.findByRole('button', { name: ta('theme_nova') })).getAttribute('aria-pressed')).toBe('true')
    await press(ta('theme_ocean'))
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('ocean'))
    expect(meta.content).toBe(colours('ocean').bg)
    expect((await deps.store.getSettings()).theme).toBe('ocean')

    first.unmount()
    delete document.documentElement.dataset.theme
    render(<App deps={deps} />)
    await waitFor(() => expect(document.documentElement.dataset.theme).toBe('ocean'))

    const other = await makeDeps()
    expect(await importBackup(other.store, await exportBackup(deps.store, NOW))).toEqual({ ok: true })
    expect((await other.store.getSettings()).theme).toBe('ocean')
    meta.remove()
  })

  it('offers a theme for each thing the learner asked for', () => {
    expect(THEMES.map((theme) => theme.id)).toEqual(['nova', 'light', 'dark', 'sunlight', 'ocean', 'lightning', 'armour', 'cricket'])
  })
})
