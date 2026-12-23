import type { LoadedLesson, Step } from '../../content/types.ts'

export interface LineResult {
  lineId: string
  correct: boolean
  given?: string
  noteKey?: string
  disputed?: boolean
}

export interface ExerciseResult {
  lines: LineResult[]
  speakingSeconds: number
}

export interface ExerciseProps<T extends Step['type']> {
  step: Extract<Step, { type: T }>
  lesson: LoadedLesson
  onDone(result: ExerciseResult): void
}
