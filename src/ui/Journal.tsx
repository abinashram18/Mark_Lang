import { useApp, useLoad } from './context.ts'
import { findLine } from './lines.ts'
import { Icon } from './icons.tsx'

export function Journal() {
  const { deps, settings, course, tr, say } = useApp()
  const mistakes = useLoad(() => deps.store.getMistakes(settings.target), [settings.target])
  if (!mistakes) return <p>{tr('loading')}</p>
  const shown = [...mistakes]
    .sort((a, b) => b.lastAt.getTime() - a.lastAt.getTime())
    .flatMap((m) => {
      const line = course && findLine(course, m.lineId)
      const note = m.noteKey && course?.lessons.find((l) => l.id === m.noteLesson)?.notes[m.noteKey]
      return line ? [{ m, line, note }] : []
    })

  return (
    <>
      <h2>{tr('journal')}</h2>
      {shown.length === 0 && <p class="card">{tr('no_mistakes')}</p>}
      {shown.map(({ m, line, note }) => (
        <div key={`${m.lineId}|${m.given}`} class="card">
          <p class="native">{line.native}</p>
          <p class="pron">{line.pron}</p>
          <p class="meaning">{line.meaning}</p>
          <p>{tr('you_said', { given: m.given })}</p>
          {note && <p>{note}</p>}
          {m.disputed && <p class="small">{tr('disputed')}</p>}
          <div class="row">
            <span class="badge">×{m.count}</span>
            <button onClick={() => void say(line)}>
              <Icon name="speaker" />
              {tr('play')}
            </button>
          </div>
        </div>
      ))}
    </>
  )
}
