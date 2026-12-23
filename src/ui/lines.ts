import type { Line, LoadedCourse } from '../content/types.ts'

/** A saved card or mistake can point at a line that a newer version removed. */
export function findLine(course: LoadedCourse, id: string): Line | null {
  try {
    return course.line(id)
  } catch {
    return null
  }
}
