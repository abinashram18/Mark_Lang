import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { buildCourse } from '../src/content/load.ts'
import { t } from '../src/i18n/index.ts'
import { App } from '../src/ui/App.tsx'
import { fixtureFiles, makeDeps } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1]) => t('ta', key)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))

const target = (id: string, native: string) => ({ id, native, roman: id, register: 'neutral', status: 'ai_draft' })
const base = (id: string, meaning: string) => ({ id, pron: '', meaning, status: 'ai_draft' })

const LINES = [['hi-bd-tap', 'जवाब चुनिए', 'tap'], ['hi-bd-price', 'यह कितने का है?', 'price'], ['hi-bd-yes', 'हाँ', 'yes'], ['hi-bd-no', 'नहीं', 'no']]

const files: Record<string, unknown> = {
  ...fixtureFiles(2),
  'shared/board.json': { prompt: 'bd-tap', cards: [{ group: 'shop', say: 'bd-price', replies: ['bd-yes', 'bd-no'], number: 'money' }] },
  'hi/board.json': { lines: LINES.map(([id, native]) => target(id, native)) },
  'hi/board.ta.json': { lines: LINES.map(([id, , word]) => base(id, `ta ${word}`)) },
  'hi/board.en.json': { lines: LINES.map(([id, , word]) => base(id, `en ${word}`)) },
}

async function start() {
  const deps = await makeDeps({ courses: (lang, from) => (lang === 'hi' ? buildCourse(files, 'hi', from) : null) })
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return deps
}
const spoken = (deps: Awaited<ReturnType<typeof start>>) => (deps.speaker.say as unknown as { mock: { calls: [{ native: string }][] } }).mock.calls.map(([line]) => line.native)
const type = async (text: string) => fireEvent.input(await screen.findByRole('searchbox'), { target: { value: text } })

describe('How do I say…?', () => {
  it('finds a sentence typed in either language and says it', async () => {
    const deps = await start()
    await press(ta('search_title'))
    await type('en meaning 1-2')
    expect(await screen.findByText('ta meaning 1-2')).toBeTruthy()
    const first = document.querySelector('.phrases .line')!
    expect(first.querySelector('.native')!.textContent).toBe('शब्द 1-2')
    fireEvent.click(first.querySelector('.hear')!)
    expect(spoken(deps)).toEqual(['शब्द 1-2'])
  })

  it('finds what the other person might need too, and says when there is nothing', async () => {
    await start()
    await press(ta('search_title'))
    await type('price')
    expect(await screen.findByText('यह कितने का है?')).toBeTruthy()
    await type('zzzz')
    expect(await screen.findByText(ta('search_none'))).toBeTruthy()
    expect(screen.queryByText('यह कितने का है?')).toBeNull()
  })
})

describe('show and reply', () => {
  it('says the question, lets the other person answer in their language, and tells the learner what it meant', async () => {
    const deps = await start()
    await press(ta('board_title'))
    await press(ta('ph_shop'))
    await press(/ta price/)
    expect(spoken(deps)).toContain('यह कितने का है?')
    expect(document.querySelector('.show-big')!.textContent).toBe('यह कितने का है?')

    // What the other person sees is all in their own language.
    const theirs = document.querySelector('.show-them')!
    expect(theirs.textContent).toContain('जवाब चुनिए')
    expect(theirs.textContent).not.toMatch(/ta (yes|no|price)/)

    await press('हाँ')
    expect(await screen.findByText('ta yes')).toBeTruthy()

    await press(ta('board_back'))
    expect(document.querySelector('.show-big')!.textContent).toBe('यह कितने का है?')
    await press(ta('board_other'))
    expect(await screen.findByRole('button', { name: ta('ph_shop') })).toBeTruthy()
  })

  it('lets the other person type a price that is not one of the replies', async () => {
    await start()
    await press(ta('board_title'))
    await press(ta('ph_shop'))
    await press(/ta price/)
    fireEvent.input(await screen.findByRole('spinbutton'), { target: { value: '35' } })
    await press('✓')
    expect(await screen.findByText('₹ 35')).toBeTruthy()
  })

  it('keeps the screen clear of the buddy', async () => {
    await start()
    await press(ta('board_title'))
    await waitFor(() => expect(document.querySelector('.show-and-reply')).toBeTruthy())
    expect(document.querySelector('.companion')).toBeNull()
  })
})
