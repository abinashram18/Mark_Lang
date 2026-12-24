import { courseOptions } from '../content/load.ts'
import type { BaseLang, TargetLang } from '../content/types.ts'
import { useApp } from './context.ts'

export function LanguagePickers() {
  const { base, settings, tr, update } = useApp()
  return (
    <div class="pickers">
      <label>
        {tr('i_speak')}
        <select data-testid="pick-base" value={base} onChange={(e) => update({ base: e.currentTarget.value as BaseLang })}>
          <option value="ta">தமிழ்</option>
          <option value="en">English</option>
        </select>
      </label>
      <label>
        {tr('learning')}
        <select
          data-testid="pick-target"
          value={settings.target}
          onChange={(e) => update({ target: e.currentTarget.value as TargetLang })}
        >
          {courseOptions(base).map(({ lang, ready }) => (
            <option key={lang} value={lang}>
              {tr(`lang_${lang}`)}
              {ready ? '' : ` (${tr('coming_soon')})`}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}

/** How to add a missing voice. Menu names differ a little between phones. */
export function VoiceHelp() {
  const { tr } = useApp()
  return (
    <>
      <p>{tr('voice_help_android')}</p>
      <p>{tr('voice_help_windows')}</p>
    </>
  )
}

/** Picks which lesson's lines to practise. */
export function LessonSelect({ lessons, value, onChange }: { lessons: { id: string; title: string }[]; value: string; onChange(id: string): void }) {
  const { tr } = useApp()
  return (
    <label>
      {tr('which_lesson')}
      <select value={value} onChange={(e) => onChange(e.currentTarget.value)}>
        {lessons.map((l) => (
          <option key={l.id} value={l.id}>
            {l.title}
          </option>
        ))}
      </select>
    </label>
  )
}
