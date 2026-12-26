import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureCourses, makeDeps } from './helpers.ts'

const framings: string[] = []

// jsdom cannot draw 3D, so only the drawing itself is stood in for.
vi.mock('../src/ui/mascot/three/scene.ts', () => ({
  snapshot: () => document.createElement('canvas'),
  createStage(_canvas: unknown, _who: unknown, _listen: unknown, framing = 'full') {
    framings.push(framing)
    return { power() {}, dispose() {} }
  },
}))

const ta = (key: Parameters<typeof t>[1]) => t('ta', key)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

beforeEach(() => {
  framings.length = 0
  vi.stubGlobal('WebGLRenderingContext', class {})
})
afterEach(() => vi.unstubAllGlobals())

async function home(courses = fixtureCourses(2)) {
  const deps = await makeDeps({ courses })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return deps
}

describe('a learning screen', () => {
  it('puts a big head in the middle, above the lesson', async () => {
    await home()
    await press(/ta lesson 1/)
    await screen.findByText('शब्द 1-1')
    const main = document.querySelector('main')!
    expect(main.classList.contains('learning')).toBe(true)
    const face = main.querySelector('.companion.face')!
    const sheet = main.querySelector('.sheet')!
    expect(face.compareDocumentPosition(sheet) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(sheet.textContent).toContain('शब्द 1-1')
    await waitFor(() => expect(framings).toContain('head'))
  })

  it('leaves the small whole buddy in the corner on other screens', async () => {
    await home()
    await press(ta('tab_play'))
    await waitFor(() => expect(framings.at(-1)).toBe('full'))
    expect(document.querySelector('.companion')!.classList.contains('face')).toBe(false)
    expect(document.querySelector('main')!.classList.contains('learning')).toBe(false)
  })
})

describe('a clearer home screen', () => {
  it('folds away a level that is still locked', async () => {
    const courses = fixtureCourses(2)
    await home((lang, base) => {
      const course = courses(lang, base)
      return course && { ...course, lessons: course.lessons.map((l, i) => (i ? { ...l, level: 'A1' as const } : l)) }
    })
    await screen.findByText(/ta lesson 2/)
    const open = (level: string) => (document.querySelector(`details.level[data-level="${level}"]`) as HTMLDetailsElement).open
    expect(open('A0')).toBe(true)
    expect(open('A1')).toBe(false)
  })

  it('sorts the practice buttons into named groups, after the lesson path', async () => {
    await home()
    for (const key of ['group_speak', 'group_listen', 'group_words'] as const) {
      expect(await screen.findByRole('heading', { name: ta(key) })).toBeTruthy()
    }
    const path = document.querySelector('.map')!
    const groups = document.querySelector('.tiles')!
    expect(path.compareDocumentPosition(groups) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
