import { spoken } from '../content/load.ts'
import type { Guided, Meaning } from '../content/types.ts'
import { useApp } from './context.ts'

/** The guide the learner can read: Tamil letters, or English sounds. */
export function useGuide() {
  const { base } = useApp()
  return (line: Guided) => (base === 'ta' ? line.pron : line.say)
}

/** The meaning in the learner's own language. */
export function useMeaning() {
  const { base } = useApp()
  return (words: Meaning) => words[base]
}

export function PlayButton({ line }: { line: Guided }) {
  const { tr, say } = useApp()
  return (
    <button onClick={() => void say(spoken(line.native, line.roman))}>
      <span aria-hidden="true">🔊 </span>
      {tr('play')}
    </button>
  )
}
