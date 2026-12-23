import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { buildCourse, courseOptions, loadCourse } from '../src/content/load.ts'
import { validateContent } from '../src/content/validate.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureFiles, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

const listening = {
  dialogues: [{ id: 'd1', title: { ta: 'வாசலில்', en: 'At the door' }, turns: ['01-01', '01-02'], ask: [1] }],
}
const files = () => ({ ...fixtureFiles(1), 'shared/listening.json': structuredClone(listening) })
const errors = (source: Record<string, unknown>) => validateContent(source).filter((e) => e.startsWith('shared/'))

async function setup() {
  const source = files()
  const deps = await makeDeps({ courses: (lang, base) => (lang === 'hi' ? buildCourse(source, 'hi', base) : null) })
  render(<App deps={deps} />)
  await press(ta('listening'))
  await press(/வாசலில்/)
  return deps
}

describe('Listening Lab', () => {
  it('plays every turn in order, normally or slowly, with the words hidden', async () => {
    const deps = await setup()
    const said = () => vi.mocked(deps.speaker.say).mock.calls.map(([line, , rate]) => [line.native, rate])

    await press(ta('listen_normal'))
    await waitFor(() => expect(said()).toEqual([['शब्द 1-1', 0.9], ['शब्द 1-2', 0.9]]))
    await press(ta('listen_slow'))
    await waitFor(() => expect(said().slice(2)).toEqual([['शब्द 1-1', 0.6], ['शब्द 1-2', 0.6]]))
    expect(screen.queryByText('शब्द 1-2')).toBeNull()
  })

  it('shows the words after the answer and scores it', async () => {
    await setup()
    expect(await screen.findByText(ta('listen_question', { n: 2 }))).toBeTruthy()
    await press('ta meaning 1-2')
    expect(await screen.findByText('शब्द 1-2')).toBeTruthy()
    expect(screen.getByText(ta('test_score', { n: 1, total: 1 }))).toBeTruthy()
  })
})

describe('listening file', () => {
  it('may only use lines that every course has', () => {
    expect(errors(files())).toEqual([])
    const bad = files()
    ;(bad['shared/listening.json'] as typeof listening).dialogues[0].turns.push('01-09')
    expect(errors(bad)).toEqual(['shared/listening.json: d1 uses unknown line hi-a0-01-09'])
  })

  it('gives every course the same dialogues', () => {
    for (const base of ['ta', 'en'] as const) {
      for (const { lang, ready } of courseOptions(base)) {
        if (ready) expect(loadCourse(lang, base)!.dialogues.length, `${lang} ${base}`).toBeGreaterThanOrEqual(10)
      }
    }
  })
})
