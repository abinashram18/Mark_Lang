import { fireEvent, render, screen } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { buildCourse, loadCourse } from '../src/content/load.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureFiles, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

/** Two A0 lessons and one A1 lesson. */
function threeLessons() {
  const files = fixtureFiles(2)
  for (const suffix of ['', '.ta', '.en']) {
    const first = JSON.stringify(files[`hi/a0/l01${suffix}.json`]).replaceAll('hi-a0-01', 'hi-a1-01').replace('"A0"', '"A1"')
    files[`hi/a1/l01${suffix}.json`] = JSON.parse(first.replaceAll('meaning 1-', 'meaning A1-'))
  }
  ;(files['hi/course.json'] as { lessons: string[] }).lessons.push('hi-a1-01')
  return files
}

describe('levels', () => {
  it('opens the A0 test when A0 is finished, and asks only A0 lines', async () => {
    const files = threeLessons()
    const deps = await makeDeps({ courses: (lang, base) => (lang === 'hi' ? buildCourse(files, 'hi', base) : null) })
    await deps.store.saveCourse({ lang: 'hi', completed: ['hi-a0-01', 'hi-a0-02'], testsPassed: [], resume: null })
    render(<App deps={deps} />)
    expect(await screen.findByRole('heading', { name: ta('level_heading', { level: 'A1' }) })).toBeTruthy()
    await press(ta('exam_room'))
    await press(ta('level_test'))
    await screen.findByText(ta('step_count', { n: 1, total: 8 }))
    expect(screen.queryByRole('button', { name: /meaning A1-/ })).toBeNull()
  })

  it.each(['hi', 'en', 'ta', 'ml'] as const)('has five A1 lessons for %s', (lang) => {
    const course = loadCourse(lang, lang === 'ta' ? 'en' : 'ta')!
    const lessons = course.lessons.filter((l) => l.level === 'A1')
    expect(lessons).toHaveLength(5)
    for (const lesson of lessons) {
      expect(lesson.lineIds).toHaveLength(12)
      expect(lesson.steps.some((s) => s.type === 'roleplay'), lesson.id).toBe(true)
    }
  })
})
