import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { buildCourse, courseOptions, loadCourse } from '../src/content/load.ts'
import { validateContent } from '../src/content/validate.ts'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { openStore } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureFiles, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

const phrase = (n: string, group: string, safety?: string) => ({
  id: `hi-ph-${n}`, group, native: `मदद ${n}`, roman: `madad ${n}`, register: 'casual', status: 'ai_draft', ...(safety && { safety }),
})
const explained = (n: string) => ({ id: `hi-ph-${n}`, pron: `மத³த் ${n}`, meaning: `உதவி ${n}`, status: 'ai_draft' })
const files = () => ({
  ...fixtureFiles(1),
  'hi/phrases.json': { lines: [phrase('01', 'help'), phrase('02', 'casual', 'friends_only')] },
  'hi/phrases.ta.json': { lines: [explained('01'), explained('02')] },
  'hi/phrases.en.json': { lines: [{ ...explained('01'), pron: 'ma-dad' }, { ...explained('02'), pron: 'yaar' }] },
})

async function setup() {
  const source = files()
  const deps = await makeDeps({ courses: (lang, base) => (lang === 'hi' ? buildCourse(source, 'hi', base) : null) })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return deps
}

describe('I need it now', () => {
  it('shows the phrases of a situation with a play button', async () => {
    const deps = await setup()
    await press(ta('need_now'))
    await press(ta('ph_help'))
    expect(await screen.findByText('मदद 01')).toBeTruthy()
    expect(screen.queryByText('मदद 02')).toBeNull()
    expect(screen.queryByText(ta('friends_only'))).toBeNull()
    await press(ta('play'))
    expect(deps.speaker.say).toHaveBeenCalledWith(expect.objectContaining({ native: 'मदद 01' }), 'hi-IN', 0.9)

    await press(ta('ph_casual'))
    expect(await screen.findByText(ta('friends_only'))).toBeTruthy()
  })

  it('is checked like lessons are', () => {
    const own = (source: Record<string, unknown>) => validateContent(source).filter((e) => e.includes('phrases'))
    expect(own(files())).toEqual([])
    const bad = files()
    bad['hi/phrases.ta.json'].lines.pop()
    bad['hi/phrases.en.json'].lines[0].pron = 'மதத்'
    expect(own(bad)).toEqual([
      'hi/phrases.ta.json: no explanation for hi-ph-02',
      'hi/phrases.en.json: pronunciation must use Latin letters: hi-ph-01',
    ])
  })

  it('has every situation in every course', () => {
    for (const base of ['ta', 'en'] as const) {
      for (const { lang, ready } of courseOptions(base)) {
        if (!ready) continue
        const phrases = loadCourse(lang, base)!.phrases
        expect(phrases.length, lang).toBeGreaterThanOrEqual(24)
        expect(new Set(phrases.map((p) => p.group)), lang).toEqual(new Set(['help', 'health', 'travel', 'shop', 'casual']))
      }
    }
  })
})

describe('My words', () => {
  async function add(deps: Awaited<ReturnType<typeof setup>>) {
    await press(ta('my_words'))
    fireEvent.input(await screen.findByLabelText(ta('word_new', { lang: ta('lang_hi') })), { target: { value: 'जुगाड़' } })
    fireEvent.input(screen.getByLabelText(ta('word_meaning')), { target: { value: 'சமாளிப்பு' } })
    await press(ta('word_add'))
    await waitFor(async () => expect(await deps.store.getWords('hi')).toHaveLength(1))
  }

  it('saves a word heard outside and brings it into review, marked as your own', async () => {
    const deps = await setup()
    await add(deps)
    expect(await screen.findByText('जुगाड़')).toBeTruthy()

    await press(ta('tab_review'))
    expect(await screen.findByText('சமாளிப்பு')).toBeTruthy()
    await press(ta('show_line'))
    expect(await screen.findByText('जुगाड़')).toBeTruthy()
    expect(screen.getByText(ta('own_word'))).toBeTruthy()
    expect(screen.queryByText(ta('not_verified'))).toBeNull()
  })

  it('can delete a word, which leaves review too', async () => {
    const deps = await setup()
    await add(deps)
    await press(`${ta('delete')}: जुगाड़`)
    await waitFor(async () => expect(await deps.store.getWords('hi')).toEqual([]))
    await press(ta('tab_review'))
    expect(await screen.findByText(ta('nothing_due'))).toBeTruthy()
  })

  it('is kept in the backup, and old backups without words still restore', async () => {
    const deps = await setup()
    await add(deps)
    const json = await exportBackup(deps.store, deps.now())
    const other = await openStore('words-copy')
    expect((await importBackup(other, json)).ok).toBe(true)
    expect((await other.getWords('hi'))[0]).toMatchObject({ native: 'जुगाड़', meaning: 'சமாளிப்பு' })

    const old = JSON.parse(json)
    delete old.data.words
    expect((await importBackup(other, JSON.stringify(old))).ok).toBe(true)
  })
})
