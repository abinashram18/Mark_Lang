import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { validateContent } from '../src/content/validate.ts'
import { fixtureFiles } from './helpers.ts'

const read = (path: string) => JSON.parse(readFileSync(`content/${path}`, 'utf8'))
const BASES: Record<string, string[]> = { hi: ['ta', 'en'], en: ['ta'], ta: ['en'], ml: ['ta', 'en'], te: ['ta', 'en'], kn: ['ta', 'en'], de: ['ta', 'en'], fr: ['ta', 'en'] }

describe('the show and reply board', () => {
  const shared = read('shared/board.json') as { prompt: string; cards: { group: string; say: string; replies: string[] }[] }

  it('covers help, a doctor, travel and paying', () => {
    expect([...new Set(shared.cards.map((c) => c.group))].sort()).toEqual(['health', 'help', 'shop', 'travel'])
    expect(shared.cards.length).toBeGreaterThanOrEqual(20)
    for (const card of shared.cards) expect(card.replies.length).toBeGreaterThanOrEqual(2)
  })

  it.each(Object.keys(BASES))('has every %s sentence, with its meaning', (lang) => {
    const lines = [...read(`${lang}/board.json`).lines, ...read(`${lang}/phrases.json`).lines] as { id: string; native: string }[]
    const ids = new Set(lines.map((l) => l.id))
    for (const ref of [shared.prompt, ...shared.cards.flatMap((c) => [c.say, ...c.replies])]) expect(ids, ref).toContain(`${lang}-${ref}`)
    for (const base of BASES[lang]) {
      const meanings = new Map((read(`${lang}/board.${base}.json`).lines as { id: string; meaning: string; pron: string }[]).map((l) => [l.id, l]))
      for (const line of read(`${lang}/board.json`).lines as { id: string }[]) {
        expect(meanings.get(line.id)?.meaning, `${line.id} ${base}`).toBeTruthy()
        expect(meanings.get(line.id)?.pron, `${line.id} ${base}`).toBeTruthy()
      }
    }
    // Two replies on one screen must not look the same.
    for (const card of shared.cards) {
      const shown = card.replies.map((r) => lines.find((l) => l.id === `${lang}-${r}`)!.native)
      expect(new Set(shown).size, card.say).toBe(shown.length)
    }
  })

  it('is checked with the rest of the content', () => {
    const files = {
      ...fixtureFiles(1),
      'shared/board.json': { prompt: 'bd-tap', cards: [{ group: 'shop', say: 'bd-gone', replies: ['bd-tap', 'bd-tap'] }] },
      'hi/board.json': { lines: [{ id: 'hi-bd-tap', native: 'चुनिए', roman: 'chunie', register: 'neutral', status: 'ai_draft' }] },
    }
    const errors = validateContent(files)
    expect(errors.some((e) => e.includes('hi-bd-gone'))).toBe(true)
    expect(errors.some((e) => e.startsWith('hi/board.ta.json'))).toBe(true)
  })
})
