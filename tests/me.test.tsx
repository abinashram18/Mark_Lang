import { Blob as NodeBlob } from 'node:buffer'
import { fireEvent, render, screen, waitFor } from '@testing-library/preact'
import { describe, expect, it, vi } from 'vitest'
import { buildLevelTest, passed } from '../src/core/levelTest.ts'
import { buildReminderIcs } from '../src/core/reminder.ts'
import { t } from '../src/i18n/index.ts'
import { DEFAULT_SETTINGS } from '../src/store/store.ts'
import { App } from '../src/ui/App.tsx'
import type { Deps } from '../src/ui/deps.ts'
import { fixtureCourses, makeDeps, NOW } from './helpers.ts'

const ta = (key: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t('ta', key, vars)
const press = async (name: string | RegExp) => fireEvent.click(await screen.findByRole('button', { name }))
const find = (name: string) => screen.findByRole('button', { name })
const days = (n: number) => new Date(NOW.getTime() - n * 86_400_000)

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

describe('level test', () => {
  it('needs 80 percent', () => {
    expect(passed(16, 20)).toBe(true)
    expect(passed(15, 20)).toBe(false)
    expect(passed(0, 0)).toBe(false)
  })

  it('has 20 questions with 4 different options from many lessons', () => {
    const lessons = fixtureCourses(10)('hi', 'ta')!.lessons
    const questions = buildLevelTest(lessons, seeded(5))
    expect(questions).toHaveLength(20)
    expect(new Set(questions.map((q) => q.lineId)).size).toBe(20)
    for (const q of questions) {
      expect(new Set(q.options).size).toBe(4)
      expect(q.options).toContain(q.lineId)
    }
    expect(new Set(questions.map((q) => q.lineId.slice(0, 8))).size).toBeGreaterThanOrEqual(8)
  })
})

describe('reminder', () => {
  it('is a daily calendar event with an alarm in local time', () => {
    const ics = buildReminderIcs('19:00', 'Mozhi, time to talk; 20 min', new Date(2026, 0, 1, 8, 0))
    for (const part of ['BEGIN:VCALENDAR', 'DTSTART:20260101T190000\r\n', 'RRULE:FREQ=DAILY', 'BEGIN:VALARM']) {
      expect(ics).toContain(part)
    }
    expect(ics).toContain('SUMMARY:Mozhi\\, time to talk\\; 20 min')
    expect(ics.replaceAll('\r\n', '')).not.toContain('\n')
  })
})

async function app(overrides: Partial<Deps> = {}, lessons = 1, before?: (deps: Deps) => Promise<void>) {
  const download = vi.fn()
  const share = vi.fn()
  const deps = await makeDeps({ courses: fixtureCourses(lessons), download, share, ...overrides })
  await before?.(deps)
  render(<App deps={deps} />)
  await screen.findByTestId('pick-base')
  return { deps, download, share }
}

const done = (ids: string[]) => (deps: Deps) =>
  deps.store.saveCourse({ lang: 'hi', completed: ids, testsPassed: [], resume: null })

describe('exam room', () => {
  it('locks the level test until every lesson is done', async () => {
    await app({}, 2, done(['hi-a0-01']))
    await press(ta('exam_room'))
    expect(((await find(ta('level_test'))) as HTMLButtonElement).disabled).toBe(true)
  })

  it('gives the A0 badge for a passed test', async () => {
    const lessons = 10
    const ids = Array.from({ length: lessons }, (_, i) => `hi-a0-${String(i + 1).padStart(2, '0')}`)
    const { deps } = await app({}, lessons, done(ids))
    await press(ta('exam_room'))
    await press(ta('level_test'))
    for (let i = 0; i < 20; i++) {
      await screen.findByText(ta('step_count', { n: i + 1, total: 20 }))
      const native = document.querySelector('.native')!.textContent!.trim()
      await press(`ta meaning ${native.split(' ')[1]}`)
    }
    expect(await screen.findByText(ta('test_passed'))).toBeTruthy()
    await waitFor(async () => expect((await deps.store.getProfile()).badges).toContain('a0-passed'))
    expect((await deps.store.getCourse('hi')).testsPassed).toEqual(['A0'])
  })

  it('shows the AI test as coming later and does nothing on a tap', async () => {
    const fetch = vi.fn()
    vi.stubGlobal('fetch', fetch)
    const { deps } = await app()
    await press(ta('exam_room'))
    const button = (await find(ta('ai_test'))) as HTMLButtonElement
    expect(button.disabled).toBe(true)
    expect(ta('ai_test')).toContain('பின்னர் வரும்')
    fireEvent.click(button)
    expect(fetch).not.toHaveBeenCalled()
    expect(deps.recorder.start).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })
})

describe('me', () => {
  it('saves sound and animation turned off', async () => {
    const { deps } = await app()
    await press(ta('tab_me'))
    fireEvent.click(screen.getByLabelText(ta('sound')))
    fireEvent.click(screen.getByLabelText(ta('motion')))
    await waitFor(async () => expect(await deps.store.getSettings()).toMatchObject({ sound: false, motion: false }))
    expect(document.documentElement.dataset.motion).toBe('off')
  })

  it('downloads a calendar reminder', async () => {
    const { download } = await app()
    await press(ta('tab_me'))
    fireEvent.input(screen.getByLabelText(ta('reminder_time')), { target: { value: '07:30' } })
    await press(ta('add_to_calendar'))
    await waitFor(() => expect(download).toHaveBeenCalled())
    const [name, blob] = download.mock.calls[0]
    expect(name).toBe('mozhi-reminder.ics')
    expect(await readText(blob)).toContain('DTSTART:20260110T073000')
  })

  it('saves a backup and remembers when', async () => {
    const { deps, download } = await app()
    await press(ta('tab_me'))
    await press(ta('save_backup'))
    await waitFor(() => expect(download).toHaveBeenCalled())
    expect(download.mock.calls[0][0]).toBe('mozhi-backup-2026-01-10.json')
    expect((await deps.store.getSettings()).lastBackupAt).toBe(NOW.toISOString())
  })

  it('says why a bad backup file cannot be used', async () => {
    await app()
    await press(ta('tab_me'))
    const input = screen.getByLabelText(ta('restore_backup'))
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['{'], 'x.json')] })
    fireEvent.change(input)
    expect(await screen.findByText(ta('restore_corrupt'))).toBeTruthy()
  })

  it('restores a good backup and shows its language', async () => {
    const { deps } = await app()
    await press(ta('tab_me'))
    const file = JSON.stringify({
      app: 'mozhi', version: 1, exportedAt: NOW.toISOString(),
      data: {
        settings: { ...DEFAULT_SETTINGS, base: 'en' },
        profile: { streak: 1, lastStudy: null, restPass: false, points: 5, badges: [] },
        courses: [], cards: [], mistakes: [], speaking: {},
      },
    })
    const input = screen.getByLabelText(ta('restore_backup'))
    Object.defineProperty(input, 'files', { configurable: true, value: [new File([file], 'x.json')] })
    fireEvent.change(input)
    expect(await screen.findByText(t('en', 'restored'))).toBeTruthy()
    expect((await deps.store.getProfile()).points).toBe(5)
  })

  it('shares a saved recording', async () => {
    const { share } = await app({}, 1, (deps) =>
      deps.store.saveRecording({
        // Node's Blob survives the test database; the browser's own does in real phones.
        id: 'r1', lang: 'hi', promptId: 'hi-a0-01:s1', at: days(1), blob: new NodeBlob(['a'], { type: 'audio/webm' }) as Blob,
      }),
    )
    await press(ta('tab_me'))
    await press(ta('share'))
    expect(share).toHaveBeenCalled()
    expect(share.mock.calls[0][0]).toMatch(/^mozhi-hi-a0-01-s1-\d{4}-\d{2}-\d{2}\.webm$/)
  })
})

describe('backup reminder on home', () => {
  const home = (lastBackupAt: string | null, points = 60) =>
    app({}, 1, async (deps) => {
      await deps.store.saveSettings({ ...DEFAULT_SETTINGS, lastBackupAt })
      await deps.store.saveProfile({ streak: 1, lastStudy: '2026-01-10', restPass: false, points, badges: [] })
    })
  const shown = () => screen.queryByText(ta('backup_reminder'))

  it('appears with progress and no backup', async () => {
    await home(null)
    expect(await screen.findByText(ta('backup_reminder'))).toBeTruthy()
  })
  it('appears when the backup is over 7 days old', async () => {
    await home(days(8).toISOString())
    expect(await screen.findByText(ta('backup_reminder'))).toBeTruthy()
  })
  it('stays away after a recent backup or without progress', async () => {
    await home(days(2).toISOString())
    await screen.findByText(ta('points', { n: 60 }), { exact: false })
    expect(shown()).toBeNull()
  })
  it('stays away before there is anything to lose', async () => {
    await home(null, 0)
    await screen.findByText(ta('points', { n: 0 }), { exact: false })
    expect(shown()).toBeNull()
  })
})

function readText(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.readAsText(blob)
  })
}
