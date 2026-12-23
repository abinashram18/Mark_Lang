import 'fake-indexeddb/auto'
import { describe, expect, it, vi } from 'vitest'
import { exportBackup, importBackup } from '../src/store/backup.ts'
import { DEFAULT_SETTINGS, openStore, type Store, type StoredCard } from '../src/store/store.ts'

let n = 0
const freshName = () => `test-${++n}`
const now = new Date('2026-01-01T12:00:00Z')

const card: StoredCard = {
  id: 'hi-a0-01-01',
  lang: 'hi',
  card: {
    stability: 1, stabilityFast: 1, difficulty: 5, state: 2, scheduleStatus: 'review',
    dueAt: new Date('2026-01-03T00:00:00Z'), lastReviewAt: now, cardId: 'hi-a0-01-01',
    reps: 1, lapses: 0, scheduledDays: 1.5, learningStep: 0,
  },
}

async function fill(store: Store) {
  await store.saveSettings({ ...DEFAULT_SETTINGS, base: 'en', sound: false })
  await store.saveProfile({ streak: 3, lastStudy: '2026-01-01', restPass: true, points: 70, badges: ['first-stamp'] })
  await store.saveCourse({ lang: 'hi', completed: ['hi-a0-01'], testsPassed: [], resume: { lessonId: 'hi-a0-02', step: 4 } })
  await store.putCard(card)
  await store.addMistake({ lineId: 'hi-a0-01-07', lang: 'hi', given: 'phir se bolo', lastAt: now, disputed: false })
  await store.addSpeaking('2026-01-01', 12)
}

describe('store', () => {
  it('gives defaults when empty', async () => {
    const store = await openStore(freshName())
    expect(store.persistent).toBe(true)
    expect(await store.getSettings()).toEqual(DEFAULT_SETTINGS)
    expect(await store.getProfile()).toEqual({ streak: 0, lastStudy: null, restPass: false, points: 0, badges: [] })
    expect(await store.getCourse('hi')).toEqual({ lang: 'hi', completed: [], testsPassed: [], resume: null })
    expect(await store.getCards('hi')).toEqual([])
  })

  it('keeps data after reopening', async () => {
    const name = freshName()
    await fill(await openStore(name))
    const again = await openStore(name)
    expect((await again.getSettings()).base).toBe('en')
    expect((await again.getCourse('hi')).resume).toEqual({ lessonId: 'hi-a0-02', step: 4 })
    expect((await again.getCards('hi'))[0].card.dueAt).toEqual(card.card.dueAt)
    expect(await again.getSpeaking()).toEqual({ '2026-01-01': 12 })
  })

  it('keeps each language separate', async () => {
    const store = await openStore(freshName())
    await fill(store)
    expect(await store.getCards('de')).toEqual([])
    expect(await store.getMistakes('de')).toEqual([])
    expect((await store.getCourse('de')).completed).toEqual([])
  })

  it('counts a repeated mistake once with a higher count', async () => {
    const store = await openStore(freshName())
    const mistake = { lineId: 'a', lang: 'hi' as const, given: 'x', lastAt: now, disputed: false }
    await store.addMistake(mistake)
    await store.addMistake({ ...mistake, disputed: true })
    await store.addMistake({ ...mistake, given: 'y' })
    const all = await store.getMistakes('hi')
    expect(all.map((m) => [m.given, m.count, m.disputed])).toEqual([['x', 2, true], ['y', 1, false]])
  })

  it('adds speaking seconds for the same day', async () => {
    const store = await openStore(freshName())
    await store.addSpeaking('2026-01-01', 5)
    await store.addSpeaking('2026-01-01', 7)
    expect(await store.getSpeaking()).toEqual({ '2026-01-01': 12 })
  })

  it('saves and deletes recordings', async () => {
    const store = await openStore(freshName())
    await store.saveRecording({ id: 'r1', lang: 'hi', promptId: 'p', at: now, blob: new Blob(['a']) })
    expect((await store.getRecordings('hi')).map((r) => r.id)).toEqual(['r1'])
    await store.deleteRecording('r1')
    expect(await store.getRecordings('hi')).toEqual([])
  })

  it('works in memory when the phone storage fails', async () => {
    const spy = vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new Error('blocked')
    })
    const store = await openStore(freshName())
    spy.mockRestore()
    expect(store.persistent).toBe(false)
    await fill(store)
    expect((await store.getCards('hi')).length).toBe(1)
    expect((await store.getProfile()).points).toBe(70)
  })
})

describe('backup', () => {
  it('restores everything, with dates as dates', async () => {
    const from = await openStore(freshName())
    await fill(from)
    const json = await exportBackup(from, now)
    expect(JSON.parse(json)).toMatchObject({ app: 'mozhi', version: 1, exportedAt: now.toISOString() })

    const to = await openStore(freshName())
    await to.saveRecording({ id: 'keep', lang: 'hi', promptId: 'p', at: now, blob: new Blob(['a']) })
    expect(await importBackup(to, json)).toEqual({ ok: true })
    const restored = (await to.getCards('hi'))[0]
    expect(restored.card.dueAt).toBeInstanceOf(Date)
    expect(restored.card.dueAt.getTime()).toBe(card.card.dueAt.getTime())
    expect((await to.getMistakes('hi'))[0].lastAt).toBeInstanceOf(Date)
    expect((await to.getSettings()).base).toBe('en')
    expect(await to.getSpeaking()).toEqual({ '2026-01-01': 12 })
    expect((await to.getRecordings('hi')).map((r) => r.id)).toEqual(['keep'])
  })

  it('rejects bad files and changes nothing', async () => {
    const store = await openStore(freshName())
    await fill(store)
    const good = JSON.parse(await exportBackup(store, now))
    const badDate = structuredClone(good)
    badDate.data.cards[0].card.dueAt = 'not a date'
    badDate.data.profile.points = 999

    const cases: [string, string][] = [
      ['{', 'corrupt'],
      ['{"app":"x"}', 'not_mozhi'],
      [JSON.stringify({ ...good, version: 2 }), 'version'],
      [JSON.stringify(badDate), 'corrupt'],
    ]
    for (const [json, reason] of cases) {
      expect(await importBackup(store, json)).toEqual({ ok: false, reason })
      expect((await store.getProfile()).points).toBe(70)
    }
  })
})
