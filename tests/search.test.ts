import { describe, expect, it } from 'vitest'
import { searchLines, type Searchable } from '../src/core/search.ts'

const entry = (id: string, native: string, roman: string, meaning: string, also?: string): Searchable => ({
  line: { id, native, roman, register: 'neutral', pron: '', meaning, verified: false, accept: [] },
  also,
})

const all = [
  entry('a', 'मुझे पानी चाहिए', 'mujhe paani chaahie', 'எனக்குத் தண்ணி வேணும்', 'I want water.'),
  entry('b', 'पानी', 'paani', 'தண்ணி', 'water'),
  entry('c', 'बस स्टॉप कहाँ है?', 'bas stop kahaan hai?', 'பஸ் ஸ்டாப் எங்கே?', 'Where is the bus stop?'),
  entry('d', 'नहीं', 'nahin', 'இல்ல', 'No'),
  entry('e', 'अभी', 'abhi', 'இப்போ', 'Now'),
  entry('f', 'पानी', 'paani', 'தண்ணீர்', 'water'),
]
const found = (query: string) => searchLines(query, all).map((line) => line.id)

describe('finding a sentence', () => {
  it('looks in both languages the learner may type in', () => {
    expect(found('water')).toEqual(['b', 'a'])
    expect(found('தண்ணி')).toEqual(['b', 'a'])
  })

  it('wants every word, in any order, and ignores capitals and marks', () => {
    expect(found('stop BUS?')).toEqual(['c'])
    expect(found('where water')).toEqual([])
  })

  it('finds a word while it is still being typed', () => {
    expect(found('wat')).toEqual(['b', 'a'])
    expect(found('பஸ் ஸ்டா')).toEqual(['c'])
  })

  it('also finds by the new language, in its letters or in English letters', () => {
    expect(found('बस')).toEqual(['c'])
    expect(found('mujhe')).toEqual(['a'])
  })

  it('puts the exact word first', () => {
    expect(found('no')[0]).toBe('d')
  })

  it('shows the same sentence only once', () => {
    expect(found('paani')).toEqual(['b', 'a'])
  })

  it('says nothing for one letter or an empty box', () => {
    expect(found('')).toEqual([])
    expect(found('w')).toEqual([])
    expect(found('  ?  ')).toEqual([])
  })

  it('stops at a screenful', () => {
    const many = Array.from({ length: 50 }, (_, i) => entry(`n${i}`, `पानी ${i}`, `paani ${i}`, `water ${i}`))
    expect(searchLines('water', many)).toHaveLength(30)
  })
})
