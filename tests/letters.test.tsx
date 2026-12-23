import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { buildCourse, loadCourse } from '../src/content/load.ts'
import { validateContent } from '../src/content/validate.ts'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureFiles, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

const letter = (char: string, en: string, tamil: string) => ({ char, en, ta: tamil })
const script = {
  groups: [
    {
      id: 'g1',
      title: { ta: 'உயிர்கள்', en: 'Vowels' },
      letters: [letter('अ', 'a', 'அ'), letter('आ', 'aa', 'ஆ'), letter('इ', 'i', 'இ'), letter('ई', 'ee', 'ஈ')],
    },
  ],
}
const files = () => ({ ...fixtureFiles(1), 'hi/script.json': structuredClone(script) })
const scriptErrors = (source: Record<string, unknown>) => validateContent(source).filter((e) => e.startsWith('hi/script'))

async function setup() {
  const source = files()
  const deps = await makeDeps({ courses: (lang, base) => (lang === 'hi' ? buildCourse(source, 'hi', base) : null) })
  render(<App deps={deps} />)
  await press(ta('letters'))
  await press(/உயிர்கள்/)
  return deps
}

/** Answers the quiz; `right` decides whether each answer is the correct one. */
async function quiz(right: boolean) {
  await press(ta('letters_quiz'))
  for (let n = 1; n <= 4; n++) {
    await screen.findByText(ta('step_count', { n, total: 4 }))
    const shown = document.querySelector('.glyph')!.textContent!
    const found = script.groups[0].letters.find((l) => l.char === shown)!
    const pick = right ? found : script.groups[0].letters.find((l) => l.char !== shown)!
    await press(pick.ta!)
    await press(ta('next'))
  }
}

describe('script trainer', () => {
  it('shows each letter with its sound and speaks it', async () => {
    const deps = await setup()
    await press(/अ/)
    expect(deps.speaker.say).toHaveBeenCalledWith(expect.objectContaining({ native: 'अ' }), 'hi-IN', 0.9)
    expect(screen.getByRole('img', { name: ta('letters_trace', { letter: 'अ' }) })).toBeTruthy()
  })

  it('stamps a group when the quiz is passed, and keeps the stamp through a backup', async () => {
    const deps = await setup()
    await quiz(true)
    expect(await screen.findByText(ta('test_score', { n: 4, total: 4 }))).toBeTruthy()
    await waitFor(async () => expect((await deps.store.getCourse('hi')).scripts).toEqual(['g1']))

    const json = await exportBackup(deps.store, deps.now())
    await deps.store.saveCourse({ lang: 'hi', completed: [], testsPassed: [], resume: null })
    expect((await importBackup(deps.store, json)).ok).toBe(true)
    expect((await deps.store.getCourse('hi')).scripts).toEqual(['g1'])
  })

  it('gives no stamp for a failed quiz', async () => {
    const deps = await setup()
    await quiz(false)
    expect(await screen.findByText(ta('test_score', { n: 0, total: 4 }))).toBeTruthy()
    expect((await deps.store.getCourse('hi')).scripts).toBeUndefined()
  })
})

describe('script files', () => {
  it('are checked for Tamil sounds and for two letters that sound the same', () => {
    expect(scriptErrors(files())).toEqual([])
    const bad = files()
    const letters = (bad['hi/script.json'] as typeof script).groups[0].letters as { ta?: string; en: string }[]
    delete letters[0].ta
    letters[2].en = 'ee'
    expect(scriptErrors(bad)).toEqual([
      'hi/script.json: group g1: अ needs its sound in Tamil letters',
      'hi/script.json: group g1: two letters sound the same (en): ee',
    ])
  })

  it.each([
    ['hi', 'ta', /\p{Script=Devanagari}/u],
    ['ml', 'en', /\p{Script=Malayalam}/u],
    ['ta', 'en', /\p{Script=Tamil}/u],
    ['te', 'ta', /\p{Script=Telugu}/u],
    ['kn', 'en', /\p{Script=Kannada}/u],
  ] as const)('gives %s learners the whole alphabet', (lang, base, pattern) => {
    const groups = loadCourse(lang, base)!.script!.groups
    const letters = groups.flatMap((g) => g.letters)
    expect(letters.length).toBeGreaterThanOrEqual(30)
    for (const l of letters) expect(l.char, l.char).toMatch(pattern)
  })

  it.each(['de', 'fr'] as const)('gives %s learners the special sounds, each with a word to hear', (lang) => {
    for (const base of ['ta', 'en'] as const) {
      const groups = loadCourse(lang, base)!.script!.groups
      expect(groups.length).toBeGreaterThanOrEqual(3)
      for (const letter of groups.flatMap((g) => g.letters)) {
        expect(letter.say?.toLowerCase(), letter.char).toContain(letter.char)
      }
    }
  })
})
