import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(__dirname, '..', 'content')
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : [join(dir, f.name)]))

/** Every Tamil meaning shown to a learner: `meaning` in the .ta.json files, and `ta` elsewhere. */
function meanings(): { file: string; text: string }[] {
  const out: { file: string; text: string }[] = []
  for (const file of files(root)) {
    const walk = (value: unknown, key = ''): void => {
      if (Array.isArray(value)) value.forEach((v) => walk(v, key))
      else if (value && typeof value === 'object') Object.entries(value).forEach(([k, v]) => walk(v, k))
      else if (typeof value === 'string' && /[\u0b80-\u0bff]/.test(value)) {
        if ((key === 'meaning' && file.endsWith('.ta.json')) || (key === 'ta' && !file.includes(join('content', 'ta'))))
          out.push({ file: file.slice(root.length + 1), text: value })
      }
    }
    walk(JSON.parse(readFileSync(file, 'utf8')))
  }
  return out
}

/** Endings used in books and speeches, not by people talking. */
// "நினைக்கிறேன்" is said as written, so only the endings people really shorten are listed.
const BOOKISH = /நீங்கள்|உங்கள்|எங்கள்|நாங்கள்|ுங்கள்|ீர்கள்|ுகிறேன்|ய்கிறேன்|இருக்கிறேன்|கிறார்|கிறீர்|கிறது|வில்லை|வேண்டும்|வேண்டாம்|நன்றாக|ஆமாம்/

describe('Tamil meanings', () => {
  it('are written the way people talk', () => {
    const bookish = meanings().filter((m) => BOOKISH.test(m.text))
    expect(bookish.slice(0, 5)).toEqual([])
    expect(bookish.length).toBe(0)
  })

  it('give the everyday form for "I am fine"', () => {
    const lesson = JSON.parse(readFileSync(join(root, 'en', 'a0', 'l01.ta.json'), 'utf8'))
    expect(lesson.lines.find((l: { id: string }) => l.id === 'en-a0-01-03').meaning).toBe('நான் நல்லா இருக்கேன்')
  })

  it('still differ from each other where the learner must choose between them', () => {
    for (const file of files(root).filter((f) => /l\d\d\.json$/.test(f))) {
      const lesson = JSON.parse(readFileSync(file, 'utf8'))
      let base: { lines: { id: string; meaning: string }[] }
      try {
        base = JSON.parse(readFileSync(file.replace(/\.json$/, '.ta.json'), 'utf8'))
      } catch {
        continue
      }
      const meaning = new Map(base.lines.map((l) => [l.id, l.meaning]))
      for (const step of lesson.steps) {
        if (step.type !== 'choice') continue
        const shown = [step.line, ...step.wrong].map((id) => meaning.get(id))
        expect(new Set(shown).size, `${file} ${step.id}`).toBe(shown.length)
      }
    }
  })
})
