import { useState } from 'preact/hooks'
import { spoken } from '../content/load.ts'
import type { LifeSentence } from '../content/types.ts'
import { countableSeconds, localDate } from '../core/progress.ts'
import { useApp } from './context.ts'
import { Record } from './exercises/Record.tsx'
import { Icon } from './icons.tsx'

/** The learner's own introduction, built from their name, town, work and liking. */
export function MyLife() {
  const { deps, base, settings, course, tr, say } = useApp()
  const [name, setName] = useState('')
  const [town, setTown] = useState('')
  const [job, setJob] = useState('')
  const [like, setLike] = useState('')
  const [saved, setSaved] = useState(false)
  const life = course?.life
  if (!life) return <p class="card">{tr('coming_soon_lang')}</p>

  const fill = (s: LifeSentence, word: string) => {
    const put = (text: string) => text.replace('{x}', word)
    return { ...s, native: put(s.native), roman: put(s.roman), pron: put(s.pron ?? ''), ta: put(s.ta), en: put(s.en) }
  }
  const sentences = [
    name.trim() && fill(life.name, name.trim()),
    town.trim() && fill(life.town, town.trim()),
    job && life.jobs[Number(job)],
    like && life.likes[Number(like)],
  ].filter((s): s is LifeSentence => !!s)

  async function save() {
    const now = deps.now()
    for (const [i, s] of sentences.entries()) {
      const id = `own-${settings.target}-${now.getTime()}-${i}`
      await deps.store.saveWord({ id, lang: settings.target, native: s.native, meaning: s[base], at: new Date(now.getTime() + i) })
      await deps.store.putCard(deps.srs.add(id, settings.target, now))
    }
    setSaved(true)
  }

  const typed = (label: string, value: string, set: (v: string) => void) => (
    <label>
      {label}
      <input
        type="text"
        value={value}
        onInput={(e) => {
          set(e.currentTarget.value)
          setSaved(false)
        }}
      />
    </label>
  )
  const chosen = (label: string, value: string, set: (v: string) => void, options: LifeSentence[]) => (
    <label>
      {label}
      <select
        value={value}
        onChange={(e) => {
          set(e.currentTarget.value)
          setSaved(false)
        }}
      >
        <option value="">{tr('life_pick')}</option>
        {options.map((o, i) => (
          <option key={o.native} value={String(i)}>
            {o[base]}
          </option>
        ))}
      </select>
    </label>
  )

  return (
    <>
      <h2>{tr('my_life')}</h2>
      <div class="card">
        {typed(tr('life_name'), name, setName)}
        {typed(tr('life_town'), town, setTown)}
        {chosen(tr('life_job'), job, setJob, life.jobs)}
        {chosen(tr('life_like'), like, setLike, life.likes)}
      </div>
      {sentences.map((s) => (
        <div class="card" key={s.native}>
          <p class="native">{s.native}</p>
          <p class="pron">{base === 'ta' ? s.pron : s.roman}</p>
          <p class="meaning">{s[base]}</p>
          {s.note && <p class="small">{s.note[base]}</p>}
          <button onClick={() => void say(spoken(s.native, s.roman))}>
            <Icon name="speaker" />
            {tr('play')}
          </button>
        </div>
      ))}
      {sentences.length > 0 && (
        <>
          <p>{tr('life_say_all')}</p>
          <Record
            key={sentences.map((s) => s.native).join()}
            onTake={(take) => {
              const seconds = countableSeconds(take.seconds)
              if (seconds > 0) void deps.store.addSpeaking(localDate(deps.now()), seconds)
            }}
          />
          <button class="big" disabled={saved} onClick={() => void save()}>
            {tr('life_save')}
          </button>
          {saved && <p role="status">{tr('life_saved')}</p>}
        </>
      )}
    </>
  )
}
