import { render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { ART, lessonArt, lessonHue } from '../src/ui/art.tsx'
import { fixtureCourses, makeDeps } from './helpers.ts'

const ids = (lang: string) =>
  ['a0', 'a1', 'a2'].flatMap((level) => Array.from({ length: 10 }, (_, i) => `${lang}-${level}-${String(i + 1).padStart(2, '0')}`))

describe('a picture for every lesson', () => {
  it.each(['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'])('draws all 30 %s lessons, no two alike', (lang) => {
    const pictures = ids(lang).map(lessonArt)
    for (const name of pictures) expect(ART[name], name).toBeTruthy()
    expect(new Set(pictures).size).toBe(30)
  })

  it('shows an auto in India and a taxi in Europe', () => {
    expect(lessonArt('hi-a0-05')).toBe('auto')
    expect(lessonArt('de-a0-05')).toBe('taxi')
    expect(lessonArt('fr-a0-05')).toBe('taxi')
  })

  it('still draws a lesson it does not know', () => {
    expect(ART[lessonArt('hi-b1-07')]).toBeTruthy()
    expect(Number.isFinite(lessonHue('hi-b1-07'))).toBe(true)
  })
})

describe('the home screen', () => {
  async function home() {
    const deps = await makeDeps({ courses: fixtureCourses(3) })
    render(<App deps={deps} />)
    await screen.findByTestId('pick-base')
    return deps
  }

  it('puts today’s lesson up front, with its picture', async () => {
    await home()
    await waitFor(() => expect(document.querySelector('.today')?.textContent).toContain('ta lesson 1'))
    expect(document.querySelector('.today img')!.getAttribute('src')).toBeTruthy()
    expect(document.querySelector('.today button.big')!.textContent).toContain(t('ta', 'start_today'))
  })

  it('stands the buddy before the first letter of the language', async () => {
    await home()
    expect(document.querySelector('.stage .letter')!.getAttribute('data-letter')).toBe('अ')
  })

  it('gives every stop on the path its picture', async () => {
    await home()
    await screen.findByText('ta lesson 3')
    expect(document.querySelectorAll('.map li[data-state] img')).toHaveLength(3)
  })
})
