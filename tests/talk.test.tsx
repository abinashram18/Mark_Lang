import { act, fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ensureCourse, loadCourse } from '../src/content/load.ts'
import { validateContent } from '../src/content/validate.ts'
import { t } from '../src/i18n/index.ts'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const said = (deps: Deps) => vi.mocked(deps.speaker.say).mock.calls.map((c) => c[0].native)

const real = import.meta.glob<unknown>('/content/**/*.json', { eager: true, import: 'default' })
const content = () =>
  structuredClone(Object.fromEntries(Object.entries(real).map(([path, data]) => [path.replace('/content/', ''), data]))) as Record<string, any>

afterEach(() => {
  vi.useRealTimers()
})

async function open(key: 'stories' | 'swap' | 'sayings') {
  await ensureCourse('hi')
  const deps = await makeDeps()
  render(<App deps={deps} />)
  await press(ta(key))
  await screen.findByText(ta(`${key}_help`))
  vi.mocked(deps.speaker.say).mockClear()
  return deps
}

describe('talk content', () => {
  it('is there for all eight languages', async () => {
    for (const lang of ['hi', 'en', 'ta', 'ml', 'te', 'kn', 'de', 'fr'] as const) {
      await ensureCourse(lang)
      const course = loadCourse(lang, lang === 'ta' ? 'en' : 'ta')!
      expect(course.swap!.patterns).toHaveLength(4)
      expect(course.swap!.words.length).toBeGreaterThanOrEqual(30)
      expect(course.stories!.stories.map((s) => s.id)).toEqual(['tea', 'auto'])
      expect(course.sayings!.twisters.length).toBeGreaterThanOrEqual(2)
      expect(course.sayings!.proverbs.length).toBeGreaterThanOrEqual(3)
    }
  })

  it('reports a missing word, a broken pattern, a missing story line and a dead end', () => {
    const files = content()
    delete files['hi/swap.json'].words.water
    files['de/swap.json'].patterns.want.native = 'Ich möchte.'
    delete files['fr/stories.json'].lines.hello
    files['shared/stories.json'].stories[0].nodes.hello.choices[0].next = 'nowhere'
    const errors = validateContent(files).join('\n')
    expect(errors).toContain('hi/swap.json: no word water')
    expect(errors).toContain('de/swap.json: pattern want needs {x}')
    expect(errors).toContain('fr/stories.json: no line hello')
    expect(errors).toContain('story tea goes to unknown node nowhere')
  })

  it('reports a pronunciation guide in the wrong letters', () => {
    const files = content()
    files['hi/sayings.json'].twisters[0].pron = 'kacha'
    expect(validateContent(files).join('\n')).toContain('hi/sayings.json: needs pronunciation in Tamil letters')
  })
})

describe('branching stories', () => {
  it('follows the learner’s replies to an ending, and remembers it', async () => {
    const deps = await open('stories')
    await press(/டீக்கடை/)
    expect(await screen.findByText('नमस्ते! क्या चाहिए?')).toBeTruthy()
    expect(said(deps)).toEqual(['नमस्ते! क्या चाहिए?'])
    await press(/एक चाय दीजिए/)
    expect(await screen.findByText('चीनी डालूँ?')).toBeTruthy()
    await press(/बिना चीनी/)
    await press(/हाँ, एक दीजिए/)
    await press(/हाँ, मैं यहाँ नया हूँ/)
    expect(await screen.findByText('புது நண்பர் கிடைத்தார்!')).toBeTruthy()
    await waitFor(async () => expect((await deps.store.getProfile()).endings).toEqual(['tea/friend']))
    expect(screen.getByText(ta('endings_found', { found: 1, all: 4 }))).toBeTruthy()

    await press(ta('story_again'))
    expect(await screen.findByText('नमस्ते! क्या चाहिए?')).toBeTruthy()
    expect(screen.queryByText('புது நண்பர் கிடைத்தார்!')).toBeNull()
  })

  it('takes a different path for a different reply', async () => {
    await open('stories')
    await press(/ஆட்டோ பயணம்/)
    await press(/अस्पताल चलिए/)
    expect(await screen.findByText('कोई बीमार है? तेज़ चलूँ?')).toBeTruthy()
    await press(/हाँ, जल्दी कीजिए/)
    expect(await screen.findByText('कसकर पकड़िए!')).toBeTruthy()
  })
})

describe('a story never talks over itself', () => {
  /** Like the phone’s voice: a new line cuts off the one being said. */
  function phoneVoice() {
    const heard: string[] = []
    let cut = () => {}
    const say = vi.fn((line: { native: string }) => {
      cut()
      heard.push(line.native)
      return new Promise<void>((resolve) => (cut = resolve))
    })
    const finish = () => act(async () => cut())
    return { heard, finish, speaker: { available: async () => true, say } }
  }

  async function atTeaShop() {
    await ensureCourse('hi')
    const voice = phoneVoice()
    const deps = await makeDeps({ speaker: voice.speaker })
    render(<App deps={deps} />)
    await press(ta('stories'))
    await press(/டீக்கடை/)
    voice.heard.length = 0
    return voice
  }

  it('drops the older lines when the learner taps ahead', async () => {
    const voice = await atTeaShop()
    await press(/एक चाय दीजिए/)
    await press(/बिना चीनी/)
    for (let i = 0; i < 4; i++) await voice.finish()
    expect(voice.heard).toEqual(['एक चाय दीजिए।', 'बिना चीनी, कृपया।', 'बिस्कुट भी लेंगे?'])
  })

  it('goes quiet when the learner leaves', async () => {
    const voice = await atTeaShop()
    await press(/एक चाय दीजिए/)
    await press(ta('other_stories'))
    for (let i = 0; i < 3; i++) await voice.finish()
    expect(voice.heard).toEqual(['एक चाय दीजिए।'])
    await press(/டீக்கடை/)
    await press(/एक कॉफ़ी दीजिए/)
    voice.heard.length = 0
    await press(ta('tab_home'))
    for (let i = 0; i < 3; i++) await voice.finish()
    expect(voice.heard).toEqual([])
  })
})

describe('swap-a-word drill', () => {
  it('asks first, then shows the sentence, then changes the word', async () => {
    const deps = await open('swap')
    fireEvent.change(screen.getByLabelText(ta('pattern')), { target: { value: 'want' } })
    const cue = () => screen.getByTestId('cue').textContent!
    const first = cue()
    expect(first).toMatch(/^எனக்கு .+ வேண்டும்$/)
    expect(screen.queryByTestId('answer')).toBeNull()

    await press(ta('show_answer'))
    const answer = screen.getByTestId('answer').textContent!
    expect(answer).toMatch(/^मुझे .+ चाहिए।$/)
    expect(said(deps)).toEqual([answer])

    await press(ta('next_word'))
    expect(cue()).not.toBe(first)
    expect(screen.queryByTestId('answer')).toBeNull()
  })

  it('counts the sentences that can be made', async () => {
    await open('swap')
    const words = loadCourse('hi', 'ta')!.swap!.words.length
    expect(screen.getByText(ta('swap_count', { n: words * 4 }))).toBeTruthy()
  })
})

describe('tongue twisters and proverbs', () => {
  it('shows both, with their meanings, and says them', async () => {
    const deps = await open('sayings')
    expect(screen.getByText('कच्चा पापड़, पक्का पापड़।')).toBeTruthy()
    expect(screen.getByText('மனம் இருந்தால் வழி உண்டு.')).toBeTruthy()
    fireEvent.click(screen.getAllByRole('button', { name: ta('play') })[0])
    await waitFor(() => expect(said(deps)).toEqual(['कच्चा पापड़, पक्का पापड़।']))
  })

  it('times saying it three times and keeps the best time', async () => {
    const deps = await open('sayings')
    let clock = new Date(2026, 0, 10, 10, 0).getTime()
    deps.now = () => new Date(clock)
    const say3 = async (seconds: number) => {
      fireEvent.click(screen.getAllByRole('button', { name: ta('say_three') })[0])
      clock += seconds * 1000
      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: ta('done_saying') }))
      })
    }
    await say3(6.4)
    expect(await screen.findByText(ta('best_time', { n: '6.4' }))).toBeTruthy()
    await say3(9)
    expect(screen.getByText(ta('best_time', { n: '6.4' }))).toBeTruthy()
    expect(Object.values((await deps.store.getProfile()).bestTimes!)).toEqual([6.4])
  })

  it('does not count an accidental double tap as a best time', async () => {
    const deps = await open('sayings')
    fireEvent.click(screen.getAllByRole('button', { name: ta('say_three') })[0])
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: ta('done_saying') }))
      // Long enough for a save, had there been one.
      await new Promise((resolve) => setTimeout(resolve, 50))
    })
    expect(screen.queryByText(ta('best_time', { n: '0.0' }))).toBeNull()
    expect((await deps.store.getProfile()).bestTimes).toBeUndefined()
  })
})

describe('scores and endings', () => {
  it('survive a backup and a restore', async () => {
    const { store } = await makeDeps()
    const profile = await store.getProfile()
    await store.saveProfile({ ...profile, endings: ['tea/friend'], bestTimes: { 'कच्चा पापड़': 6.4 } })
    const file = await exportBackup(store, NOW)
    const other = (await makeDeps()).store
    expect(await importBackup(other, file)).toEqual({ ok: true })
    expect(await other.getProfile()).toMatchObject({ endings: ['tea/friend'], bestTimes: { 'कच्चा पापड़': 6.4 } })
  })
})
