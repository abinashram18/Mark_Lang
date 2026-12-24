import { useState } from 'preact/hooks'
import { spoken } from '../content/load.ts'
import { useApp } from './context.ts'
import { PlayButton, useGuide, useMeaning } from './guided.tsx'

const put = (pattern: string | undefined, word: string | undefined) => pattern?.replace('{x}', word ?? '')

/** One sentence shape, and one word after another dropped into it. */
export function Swap() {
  const { deps, course, tr, say } = useApp()
  const [patternId, setPatternId] = useState('give')
  const [at, setAt] = useState(() => Math.floor(deps.random() * (course?.swap?.words.length ?? 1)))
  const [shown, setShown] = useState(false)
  const guide = useGuide()
  const meaning = useMeaning()
  const pack = course?.swap

  if (!course || !pack) return <p class="card">{tr('coming_soon_lang')}</p>
  const pattern = pack.patterns.find((p) => p.id === patternId) ?? pack.patterns[0]
  const word = pack.words[at % pack.words.length]
  const sentence = {
    native: put(pattern.native, word.native)!,
    roman: put(pattern.roman, word.roman)!,
    pron: put(pattern.pron, word.pron),
    say: put(pattern.say, word.say),
  }

  function next() {
    // Any word but the one on screen.
    const step = 1 + Math.floor(deps.random() * (pack!.words.length - 1))
    setAt((at + step) % pack!.words.length)
    setShown(false)
  }

  return (
    <>
      <h2>{tr('swap')}</h2>
      <p class="card">{tr('swap_help')}</p>
      <p class="small">{tr('swap_count', { n: pack.words.length * pack.patterns.length })}</p>
      <label>
        {tr('pattern')}
        <select
          value={pattern.id}
          onChange={(e) => {
            setPatternId(e.currentTarget.value)
            setShown(false)
          }}
        >
          {pack.patterns.map((p) => (
            <option key={p.id} value={p.id}>
              {put(meaning(p), '…')}
            </option>
          ))}
        </select>
      </label>
      <div class="card">
        <p class="cue" data-testid="cue">
          {put(meaning(pattern), meaning(word))}
        </p>
        {shown && (
          <>
            <p class="native" lang={course.course.lang} data-testid="answer">
              {sentence.native}
            </p>
            <p class="pron">{guide(sentence)}</p>
            <PlayButton line={sentence} />
          </>
        )}
      </div>
      {!shown && (
        <button
          class="big"
          onClick={() => {
            setShown(true)
            void say(spoken(sentence.native, sentence.roman))
          }}
        >
          {tr('show_answer')}
        </button>
      )}
      <button onClick={next}>{tr('next_word')}</button>
    </>
  )
}
