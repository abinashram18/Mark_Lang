import { spoken } from '../content/load.ts'
import { useApp } from './context.ts'
import { Icon } from './icons.tsx'

/** Words that sound like Tamil words the learner already knows. */
export function Cousins() {
  const { base, course, tr, say } = useApp()
  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  return (
    <>
      <h2>{tr('cousins')}</h2>
      <p class="card">{tr('cousins_help')}</p>
      {course.cousins.map((word) => (
        <div class="card cousin" key={word.native}>
          <p class="native" lang={course.course.lang}>
            {word.native}
          </p>
          <p class="pron">{base === 'ta' ? word.pron : word.roman}</p>
          <p>
            <span class="small">{tr('tamil_cousin')}</span> <strong lang="ta">{word.tamil}</strong>{' '}
            {base === 'en' && <span class="small">{word.tamilRoman}</span>}
          </p>
          {base === 'en' && <p class="meaning">{word.en}</p>}
          <button onClick={() => void say(spoken(word.native, word.roman))}>
            <Icon name="speaker" />
            {tr('play')}
          </button>
        </div>
      ))}
    </>
  )
}
