import { describe, expect, it } from 'vitest'
import { checkAnswer } from '../src/core/answer.ts'
import type { Line } from '../src/content/types.ts'

function line(part: Partial<Line>): Line {
  return { id: 'x', native: 'x', roman: 'x', register: 'neutral', pron: 'p', meaning: 'm', verified: false, accept: [], ...part }
}

const name = line({ native: 'आपका नाम क्या है?', roman: 'āpkā nām kyā hai?', accept: ['aapka naam kya hai'] })

describe('checkAnswer', () => {
  it('ignores extra spaces and punctuation', () => {
    expect(checkAnswer('  आपका   नाम क्या है ', name).kind).toBe('correct')
    expect(checkAnswer('आपका नाम क्या है।', name).kind).toBe('correct')
  })

  it('accepts Roman letters without long marks or capitals', () => {
    expect(checkAnswer('Apka nam kya hai', name).kind).toBe('correct')
  })

  it('accepts a form from the accept list', () => {
    expect(checkAnswer('aapka naam kya hai!', name).kind).toBe('correct')
    const living = line({ roman: 'maĩ chennai mẽ rahtā hū̃', accept: ['main chennai mein rahti hoon'] })
    expect(checkAnswer('main chennai mein rahti hoon', living).kind).toBe('correct')
  })

  it('never strips Hindi vowel signs', () => {
    expect(checkAnswer('आपका नम क्या है', name).kind).toBe('unknown')
  })

  it('treats an empty answer as unknown', () => {
    expect(checkAnswer('', name).kind).toBe('unknown')
    expect(checkAnswer(' ?! ', name).kind).toBe('unknown')
  })

  it('accepts mixed long and short spellings for a Hindi line', () => {
    const plain = line({ native: 'आपका नाम क्या है?', roman: 'āpkā nām kyā hai?' })
    expect(checkAnswer('aapka naam kya hai', plain).kind).toBe('correct')
    expect(checkAnswer('dheere boliye', line({ native: 'धीरे बोलिए', roman: 'dhīre boliye' })).kind).toBe('correct')
  })

  it('keeps vowel spellings apart for a language written in Latin letters', () => {
    expect(checkAnswer('ship', line({ native: 'sheep', roman: 'sheep' })).kind).toBe('unknown')
  })

  it('recognises a listed mistake and gives its note', () => {
    const food = line({ native: 'खाना', roman: 'khānā' })
    expect(checkAnswer('kana', food, [{ answer: 'kana', note: 'aspirate' }])).toEqual({ kind: 'mistake', note: 'aspirate' })
  })
})
