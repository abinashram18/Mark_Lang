import { useState } from 'preact/hooks'
import type { PhraseGroup } from '../content/types.ts'
import { useApp } from './context.ts'
import { LineCard } from './exercises/LineCard.tsx'
import { Icon, type IconName } from './icons.tsx'

const GROUPS: [PhraseGroup, IconName][] = [
  ['help', 'help'],
  ['health', 'health'],
  ['travel', 'bus'],
  ['shop', 'cart'],
  ['casual', 'smile'],
]

/** Tap a situation and get the sentence in big letters. */
export function Phrases() {
  const { course, tr } = useApp()
  const [group, setGroup] = useState<PhraseGroup | null>(null)
  if (!course?.phrases.length) return <p class="card">{tr('coming_soon_lang')}</p>

  return (
    <>
      <h2>{tr('need_now')}</h2>
      <p class="small">{tr('emergency_number')}</p>
      <div class="tiles">
        {GROUPS.map(([name, icon]) => (
          <button key={name} aria-pressed={group === name} onClick={() => setGroup(name)}>
            <Icon name={icon} />
            {tr(`ph_${name}`)}
          </button>
        ))}
      </div>
      <div class="phrases">
        {course.phrases
          .filter((p) => p.group === group)
          .map((p) => (
            <LineCard key={p.id} line={p} />
          ))}
      </div>
    </>
  )
}
