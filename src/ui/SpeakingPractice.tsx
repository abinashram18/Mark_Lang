import { useEffect, useState } from 'preact/hooks'
import type { ExamPack, ExamPart } from '../content/types.ts'
import { countableSeconds, localDate } from '../core/progress.ts'
import { useApp } from './context.ts'
import { Record } from './exercises/Record.tsx'
import { Icon } from './icons.tsx'

/** Original practice tasks in the shape of a speaking exam. Nothing is scored. */
export function SpeakingPractice({ pack, onBack }: { pack: ExamPack; onBack(): void }) {
  const { base, tr } = useApp()
  const [open, setOpen] = useState<ExamPart | null>(null)
  if (open) return <Part key={open.id} part={open} onBack={() => setOpen(null)} />

  return (
    <>
      <h2>{tr('speaking_practice', { name: pack.name })}</h2>
      <p class="card warn">{tr('practice_only')}</p>
      <div class="stack">
        {pack.parts.map((part) => (
          <button key={part.id} onClick={() => setOpen(part)}>
            {part.title[base]}
          </button>
        ))}
      </div>
      <button class="plain" onClick={onBack}>
        {tr('back')}
      </button>
    </>
  )
}

function Part({ part, onBack }: { part: ExamPart; onBack(): void }) {
  const { deps, base, settings, tr, say } = useApp()
  const [preparing, setPreparing] = useState<number | null>(null)
  const [model, setModel] = useState(false)

  useEffect(() => {
    if (!preparing) return
    const tick = setTimeout(() => setPreparing(preparing - 1), 1000)
    return () => clearTimeout(tick)
  }, [preparing])

  const hear = (text: string) =>
    void say({ id: text, native: text, roman: text, register: 'neutral', pron: '', meaning: '', verified: false, accept: [] })

  return (
    <>
      <h2>{part.title[base]}</h2>
      <p>{part.how[base]}</p>
      {part.prompts.map((prompt) => (
        <div class="card" key={prompt.q}>
          <p class="native" lang={settings.target}>
            {prompt.q}
          </p>
          <p class="meaning">{prompt.gloss[base]}</p>
          <button onClick={() => hear(prompt.q)}>
            <Icon name="speaker" />
            {tr('hear_question')}
          </button>
        </div>
      ))}
      {part.prepSeconds > 0 &&
        (preparing === null ? (
          <button onClick={() => setPreparing(part.prepSeconds)}>{tr('prep_start', { n: part.prepSeconds })}</button>
        ) : (
          <p class="badge">{preparing > 0 ? tr('seconds_left', { n: preparing }) : tr('prep_over')}</p>
        ))}
      <Record
        max={part.talkSeconds}
        onTake={(take) => void deps.store.addSpeaking(localDate(deps.now()), countableSeconds(take.seconds))}
      />
      <fieldset class="card">
        <legend>{tr('self_check')}</legend>
        {part.checklist.map((item) => (
          <label class="checkline" key={item.en}>
            <input type="checkbox" />
            <span>{item[base]}</span>
          </label>
        ))}
      </fieldset>
      {model ? (
        <div class="card">
          <p class="native" lang={settings.target}>
            {part.model}
          </p>
          <button onClick={() => hear(part.model)}>
            <Icon name="speaker" />
            {tr('play')}
          </button>
        </div>
      ) : (
        <button class="plain" onClick={() => setModel(true)}>
          {tr('show_model')}
        </button>
      )}
      <button class="plain" onClick={onBack}>
        {tr('all_parts')}
      </button>
    </>
  )
}
