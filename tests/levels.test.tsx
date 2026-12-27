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

  it.each(['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'] as const)('has lessons from A0 up to C1 for %s', (lang) => {
    for (const base of ['ta', 'en'] as const) {
      if (base === lang) continue
      const course = loadCourse(lang, base)
      if (!course) continue
      expect(course.lessons.map((l) => l.level)).toEqual(['A0', 'A1', 'A2', 'B1', 'B2', 'C1'].flatMap((level) => Array(10).fill(level)))
      for (const lesson of course.lessons.filter((l) => l.level !== 'A0')) {
        // The advanced levels have fewer, longer sentences than the starter ones.
        expect(lesson.lineIds, lesson.id).toHaveLength(lesson.level.startsWith('A') ? 12 : 10)
        expect(lesson.steps.some((s) => s.type === 'roleplay'), lesson.id).toBe(true)
      }
      // At A1 and A2 every block of five ends with free speaking; from B1 every lesson does.
      const talks = course.lessons.filter((l) => l.level !== 'A0' && l.steps.some((s) => s.type === 'talk'))
      const advanced = ['b1', 'b2', 'c1'].flatMap((level) => Array.from({ length: 10 }, (_, i) => `${level}-${String(i + 1).padStart(2, '0')}`))
      expect(talks.map((l) => l.id)).toEqual(['a1-05', 'a1-10', 'a2-05', 'a2-10', ...advanced].map((id) => `${lang}-${id}`))
      // No two lessons of one course share a title.
      expect(new Set(course.lessons.map((l) => l.title)).size).toBe(60)
    }
  })
})
