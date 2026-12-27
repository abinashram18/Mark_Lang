import 'fake-indexeddb/auto'
import { vi } from 'vitest'
import { buildCourse, loadCourse } from '../src/content/load.ts'
import { createSrs } from '../src/core/srs.ts'
import { openStore } from '../src/store/store.ts'
import type { Deps } from '../src/ui/deps.ts'

/** A fixed "now" for screen tests: 10 January 2026, 10:00 local time. */
export const NOW = new Date(2026, 0, 10, 10, 0)

let stores = 0

export async function makeDeps(overrides: Partial<Deps> = {}): Promise<Deps> {
  return {
    store: await openStore(`ui-${++stores}-${Math.random()}`),
    srs: await createSrs(),
    speaker: { available: vi.fn(async () => true), say: vi.fn(async () => {}) },
    recorder: {
      start: vi.fn(async () => 'recording' as const),
      stop: vi.fn(async () => ({ blob: new Blob(['abc']), seconds: 20 })),
    },
    now: () => NOW,
    random: () => 0.42,
    courses: loadCourse,
    updates: { subscribe: () => () => {} },
    download: vi.fn(),
    share: vi.fn(),
    tell: vi.fn(async () => 'sent' as const),
    picture: vi.fn(async () => new Blob(['png'], { type: 'image/png' })),
    shrink: vi.fn(async () => 'data:image/jpeg;base64,abc'),
    ...overrides,
  }
}

const two = (n: number) => String(n).padStart(2, '0')

/**
 * Content files for a small fixture course. Every lesson has four lines, numbered 01-04,
 * with native "शब्द L-n", roman "word L n" and meaning "<base> meaning L-n".
 */
export function fixtureFiles(count: number, steps?: (lessonId: string) => unknown[]): Record<string, unknown> {
  const files: Record<string, unknown> = {}
  const ids = Array.from({ length: count }, (_, i) => `hi-a0-${two(i + 1)}`)
  files['hi/course.json'] = { lang: 'hi', ttsTag: 'hi-IN', basesReady: ['ta', 'en'], lessons: ids, soundTwins: [] }
  ids.forEach((id, i) => {
    const l = i + 1
    const lineIds = [1, 2, 3, 4].map((n) => `${id}-0${n}`)
    files[`hi/a0/l${two(l)}.json`] = {
      id,
      lang: 'hi',
      level: 'A0',
      unit: 1,
      lines: lineIds.map((lineId, j) => ({
        id: lineId, native: `शब्द ${l}-${j + 1}`, roman: `word ${l} ${j + 1}`, register: 'neutral', status: 'ai_draft',
      })),
      steps: steps?.(id) ?? [{ id: 's1', type: 'listen', line: lineIds[0] }],
    }
    for (const base of ['ta', 'en']) {
      files[`hi/a0/l${two(l)}.${base}.json`] = {
        id,
        title: `${base} lesson ${l}`,
        story: `${base} story ${l}`,
        tip: `${base} tip ${l}`,
        notes: { goal: `${base} goal`, hint: `${base} hint`, talk: `${base} talk prompt`, check: `${base} check` },
        lines: lineIds.map((lineId, j) => ({
          id: lineId, pron: base === 'ta' ? `வார்த்தை ${l}-${j + 1}` : `vaard ${l}-${j + 1}`,
          meaning: `${base} meaning ${l}-${j + 1}`, status: 'ai_draft',
        })),
      }
    }
  })
  return files
}

export function fixtureCourses(count: number, steps?: (lessonId: string) => unknown[]): Deps['courses'] {
  const files = fixtureFiles(count, steps)
  return (lang, base) => (lang === 'hi' ? buildCourse(files, 'hi', base) : null)
}
