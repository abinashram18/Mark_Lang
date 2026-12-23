import type { Line, LoadedCourse } from '../content/types.ts'
import type { MyWord } from '../store/store.ts'

/** A learner's own word, shaped like a course line so review can show it. */
const ownLine = (word: MyWord): Line => ({
  id: word.id,
  native: word.native,
  roman: word.native,
  register: 'neutral',
  pron: '',
  meaning: word.meaning,
  verified: false,
  accept: [],
  own: true,
})

/** A saved card or mistake can point at a line that a newer version removed. */
export function findLine(course: LoadedCourse, id: string, words: MyWord[] = []): Line | null {
  const word = words.find((w) => w.id === id)
  if (word) return ownLine(word)
  try {
    return course.line(id)
  } catch {
    return null
  }
}
