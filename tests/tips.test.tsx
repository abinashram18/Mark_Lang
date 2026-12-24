import { fireEvent, render, screen } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { courseOptions, loadCourse } from '../src/content/load.ts'
import type { BaseLang } from '../src/content/types.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps } from './helpers.ts'

describe('grammar tips', () => {
  it.each(['ta', 'en'] as BaseLang[])('gives every lesson a tip, explained in %s', (base) => {
    const missing = courseOptions(base).flatMap(({ lang, ready }) =>
      ready ? loadCourse(lang, base)!.lessons.filter((l) => !l.tip || l.tip.length < 15).map((l) => l.id) : [],
    )
    expect(missing).toEqual([])
  })

  it('shows the tip inside the lesson', async () => {
    render(<App deps={await makeDeps({ courses: fixtureCourses(2) })} />)
    fireEvent.click(await screen.findByRole('button', { name: /ta lesson 1/ }))
    expect(await screen.findByText(t('ta', 'grammar_tip'))).toBeTruthy()
    expect(screen.getByText('ta tip 1')).toBeTruthy()
  })
})
