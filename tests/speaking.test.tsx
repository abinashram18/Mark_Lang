import { fireEvent, render, screen, waitFor, within } from '@testing-library/preact'
import { describe, expect, it } from 'vitest'
import { t } from '../src/i18n/index.ts'
import { DEFAULT_SETTINGS } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const line = (lesson: string, n: number) => `${lesson}-0${n}`

const drill = (l: string) => [{ id: 's1', type: 'drill', model: line(l, 1), swaps: [{ cue: line(l, 2), answer: line(l, 3) }] }]
const scene = (l: string) => [
  {
    id: 's1', type: 'roleplay', goal: 'goal', start: 'n1',
    nodes: [
      {
        id: 'n1', npc: line(l, 1), replies: [
          { line: line(l, 2), next: 'n2', ok: true },
          { line: line(l, 3), next: null, ok: false, note: 'hint' },
        ],
      },
      { id: 'n2', npc: line(l, 4), replies: [{ line: line(l, 3), next: null, ok: true }] },
    ],
  },
]
const talk = (id: string) => (l: string) => ({ id, type: 'talk', prompt: 'talk', seconds: 30, checklist: ['check'], models: [line(l, 1)] })
const oneTalk = (l: string) => [talk('s1')(l)]
const twoTalks = (l: string) => [talk('s1')(l), talk('s2')(l)]

const denied: Partial<Deps> = {
  recorder: { start: async () => 'denied', stop: async () => ({ blob: new Blob(), seconds: 0 }) },
}

async function open(steps: (lesson: string) => unknown[], overrides: Partial<Deps> = {}) {
  const deps = await makeDeps({ courses: fixtureCourses(1, steps), ...overrides })
  render(<App deps={deps} />)
  fireEvent.click((await screen.findByText('ta lesson 1')).closest('button')!)
  return deps
}

const takeAndStop = async () => {
  await press(ta('record'))
  await press(ta('stop'))
}

describe('drill', () => {
  it('shows the cue and checks the swapped sentence', async () => {
    const deps = await open(drill)
    expect(await screen.findByText('ta meaning 1-2')).toBeTruthy()
    fireEvent.input(screen.getByRole('textbox'), { target: { value: 'word 1 3' } })
    await press(ta('check'))
    expect(await screen.findByText(ta('correct'))).toBeTruthy()
    await press(ta('next'))
    await screen.findByText(ta('lesson_done'))
    expect((await deps.store.getCards('hi')).map((c) => c.id)).toEqual(['hi-a0-01-03'])
  })
})

describe('role-play', () => {
  it('follows the chosen reply and ends at the last one', async () => {
    const deps = await open(scene)
    expect(await screen.findByText('ta goal')).toBeTruthy()
    await press(/शब्द 1-2/)
    expect(await screen.findByText('शब्द 1-4')).toBeTruthy()
    await press(/शब्द 1-3/)
    expect(await screen.findByText(ta('scene_done'))).toBeTruthy()
    await press(ta('next'))
    await screen.findByText(ta('lesson_done'))
    expect(await deps.store.getMistakes('hi')).toEqual([])
  })

  it('explains a reply that does not fit and lets the learner choose again', async () => {
    const deps = await open(scene)
    await press(/शब्द 1-3/)
    expect(await screen.findByText('ta hint')).toBeTruthy()
    expect(screen.queryByText(ta('scene_done'))).toBeNull()
    await press(/शब्द 1-2/)
    await press(/शब्द 1-3/)
    await press(ta('next'))
    await screen.findByText(ta('lesson_done'))
    expect(await deps.store.getMistakes('hi')).toMatchObject([{ lineId: 'hi-a0-01-01', given: 'शब्द 1-3' }])
  })
})

describe('talk', () => {
  it('finishes with "I said it" when the microphone is refused', async () => {
    const deps = await open(oneTalk, denied)
    await press(ta('record'))
    expect(await screen.findByText(ta('mic_denied'))).toBeTruthy()
    await press(ta('said_it'))
    expect(await screen.findByText('ta check')).toBeTruthy()
    await press(ta('done'))
    await screen.findByText(ta('lesson_done'))
    expect(await deps.store.getSpeaking()).toEqual({})
    expect(await deps.store.getRecordings('hi')).toEqual([])
  })

  it('adds a 20 second take to speaking time', async () => {
    const deps = await open(oneTalk)
    await takeAndStop()
    await press(ta('done'))
    await screen.findByText(ta('lesson_done'))
    expect(await deps.store.getSpeaking()).toEqual({ '2026-01-10': 20 })
  })

  it('asks once before keeping a recording, and "no" keeps nothing', async () => {
    const deps = await open(twoTalks)
    await takeAndStop()
    await press(ta('keep_no'))
    await press(ta('done'))
    await screen.findByText(ta('step_count', { n: 2, total: 2 }))
    await takeAndStop()
    expect(screen.queryByText(ta('keep_question'))).toBeNull()
    await press(ta('done'))
    await screen.findByText(ta('lesson_done'))
    expect(await deps.store.getRecordings('hi')).toEqual([])
  })

  it('keeps one recording after "yes"', async () => {
    const deps = await open(oneTalk)
    await takeAndStop()
    await press(ta('keep_yes'))
    await press(ta('done'))
    await screen.findByText(ta('lesson_done'))
    expect(await deps.store.getRecordings('hi')).toMatchObject([{ promptId: 'hi-a0-01:s1' }])
  })
})

describe('30 days later', () => {
  async function home() {
    const deps = await makeDeps({ courses: fixtureCourses(1, oneTalk) })
    await deps.store.saveSettings({ ...DEFAULT_SETTINGS, diaryConsent: 'yes' })
    const at = new Date(NOW.getTime() - 31 * 86_400_000)
    await deps.store.saveRecording({ id: 'old', lang: 'hi', promptId: 'hi-a0-01:s1', at, blob: new Blob(['a']) })
    render(<App deps={deps} />)
    await screen.findByText(ta('compare_title', { n: 31 }))
    return deps
  }

  it('offers to record the same talk again and plays both', async () => {
    const deps = await home()
    expect(screen.getByText('ta talk prompt')).toBeTruthy()
    await takeAndStop()
    await waitFor(async () => expect(await deps.store.getRecordings('hi')).toHaveLength(2))
    const list = screen.getByTestId('recordings')
    await waitFor(() => expect(within(list).getAllByRole('button', { name: ta('play_mine') })).toHaveLength(2))
  })

  it('deletes a recording after a second tap', async () => {
    const deps = await home()
    await press(ta('delete'))
    expect(await deps.store.getRecordings('hi')).toHaveLength(1)
    await press(ta('delete_sure'))
    await waitFor(async () => expect(await deps.store.getRecordings('hi')).toEqual([]))
  })
})

describe('a reply that works but deserves a comment', () => {
  const joke = (next: 'n2' | null) => (l: string) => [
    {
      id: 's1', type: 'roleplay', goal: 'goal', start: 'n1',
      nodes: [
        { id: 'n1', npc: line(l, 1), replies: [{ line: line(l, 2), next, ok: true, note: 'hint' }] },
        { id: 'n2', npc: line(l, 4), replies: [{ line: line(l, 3), next: null, ok: true }] },
      ],
    },
  ]

  it.each([['with the next turn', 'n2' as const], ['at the end of the scene', null]])('shows the comment %s', async (_, next) => {
    await open(joke(next))
    await press(/शब्द 1-2/)
    expect(await screen.findByText('ta hint')).toBeTruthy()
    expect(screen.queryByText(ta('try_again'))).toBeNull()
  })
})
