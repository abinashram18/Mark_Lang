import { useState } from 'preact/hooks'
import { localDate } from '../core/progress.ts'
import { buildReminderIcs } from '../core/reminder.ts'
import type { StringKey } from '../i18n/index.ts'
import { exportBackup, importBackup } from '../store/backup.ts'
import type { Recording } from '../store/store.ts'
import type { View } from './App.tsx'
import { useApp, useLoad } from './context.ts'
import { readText } from './files.ts'
import { helloLine, Mascot, MASCOTS } from './mascot/Mascot.tsx'
import { LanguagePickers, VoiceHelp } from './parts.tsx'
import { Recordings } from './Recordings.tsx'
import { THEMES } from './themes.ts'
import { Voices } from './Voices.tsx'
import { VoiceKeep } from './VoiceKeep.tsx'
import { Icon } from './icons.tsx'

const extension = (type: string) => (type.includes('mp4') ? 'm4a' : 'webm')

export function Me({ go }: { go(view: View): void }) {
  const app = useApp()
  const { deps, settings, tr, update } = app
  const [message, setMessage] = useState<StringKey | null>(null)
  const [version, setVersion] = useState(0)
  const [reset, setReset] = useState<'ask' | 'done' | null>(null)
  const recordings = useLoad(() => deps.store.getRecordings(settings.target), [settings.target, version])

  function addToCalendar() {
    const ics = buildReminderIcs(settings.reminderTime, tr('reminder_event'), deps.now())
    deps.download('mozhi-reminder.ics', new Blob([ics], { type: 'text/calendar' }))
  }

  async function saveBackup() {
    const now = deps.now()
    await update({ lastBackupAt: now.toISOString() })
    const json = await exportBackup(deps.store, now)
    deps.download(`mozhi-backup-${localDate(now)}.json`, new Blob([json], { type: 'application/json' }))
  }

  async function sendBackup() {
    const before = settings.lastBackupAt
    const now = deps.now()
    await update({ lastBackupAt: now.toISOString() })
    // Phones refuse to share a .json file, so it goes as text.
    const json = await exportBackup(deps.store, now)
    const sent = await deps.share(`mozhi-backup-${localDate(now)}.txt`, new Blob([json], { type: 'text/plain' }))
    if (sent === false) await update({ lastBackupAt: before })
  }

  /** Back to the first lesson of this language. Points, streak, words and review cards stay. */
  async function resetLessons() {
    const progress = await deps.store.getCourse(settings.target)
    await deps.store.saveCourse({ ...progress, completed: [], testsPassed: [], resume: null })
    setReset('done')
  }

  async function restore(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) return
    const result = await importBackup(deps.store, await readText(file))
    input.value = ''
    if (!result.ok) return setMessage(`restore_${result.reason}`)
    setMessage('restored')
    setVersion((v) => v + 1)
    await app.reload()
  }

  const share = (r: Recording) =>
    deps.share(`mozhi-${r.promptId.replace(/[^\w-]+/g, '-')}-${localDate(r.at)}.${extension(r.blob.type)}`, r.blob)

  return (
    <>
      <h2>{tr('look')}</h2>
      <div class="card">
        <div class="themes" role="group" aria-label={tr('look')}>
          {THEMES.map(({ id, swatch }) => (
            <button key={id} aria-pressed={settings.theme === id} onClick={() => void update({ theme: id })}>
              <span class="swatch" aria-hidden="true" style={{ background: `linear-gradient(135deg, ${swatch[0]} 50%, ${swatch[1]} 50%)` }} />
              {tr(`theme_${id}`)}
            </button>
          ))}
        </div>
        <div class="hero">
          <Mascot mood="happy" badges={[]} />
          <label>
            {tr('buddy')}
            <select value={settings.mascot} onChange={(e) => void update({ mascot: e.currentTarget.value })}>
              <option value="daily">{tr('buddy_daily')}</option>
              {MASCOTS.map((id) => (
                <option key={id} value={id}>
                  {tr(`mascot_${id}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <h2>{tr('settings')}</h2>
      <div class="card">
        <LanguagePickers />
        <label class="checkline">
          <input type="checkbox" checked={settings.sound} onChange={(e) => update({ sound: e.currentTarget.checked })} />
          <span>{tr('sound')}</span>
        </label>
        <label class="checkline">
          <input type="checkbox" checked={settings.motion} onChange={(e) => update({ motion: e.currentTarget.checked })} />
          <span>{tr('motion')}</span>
        </label>
        <label class="checkline">
          <input type="checkbox" checked={settings.bigText} onChange={(e) => update({ bigText: e.currentTarget.checked })} />
          <span>{tr('big_text')}</span>
        </label>
        <label>
          {tr('daily_goal')}
          <select value={settings.goalMinutes} onChange={(e) => update({ goalMinutes: Number(e.currentTarget.value) as 5 | 10 | 15 })}>
            {[5, 10, 15].map((n) => (
              <option key={n} value={n}>
                {tr('minutes_a_day', { n })}
              </option>
            ))}
          </select>
        </label>
        <label>
          {tr('voice_speed')}: {settings.voiceRate.toFixed(1)}
          <input
            type="range"
            min="0.6"
            max="1.2"
            step="0.1"
            value={settings.voiceRate}
            onInput={(e) => update({ voiceRate: Number(e.currentTarget.value) })}
          />
        </label>
        <label>
          {tr('lip_timing')}: {settings.lipShift > 0 ? '+' : ''}
          {settings.lipShift} ms
          <input type="range" min="-300" max="300" step="20" value={settings.lipShift} onInput={(e) => update({ lipShift: Number(e.currentTarget.value) })} />
        </label>
        <p class="small">{tr('lip_help')}</p>
        <button class="plain" onClick={() => void app.say(helloLine(settings.target))}>
          <Icon name="speaker" />
          {tr('lip_try')}
        </button>
      </div>

      <h2>{tr('lessons_title')}</h2>
      <div class="card">
        <p class="small">{tr('reset_help', { lang: tr(`lang_${settings.target}`) })}</p>
        {reset === 'ask' ? (
          <>
            <p role="alert">
              <strong>{tr('reset_confirm', { lang: tr(`lang_${settings.target}`) })}</strong>
            </p>
            <button class="big" onClick={() => void resetLessons()}>
              {tr('reset_yes')}
            </button>
            <button class="plain" onClick={() => setReset(null)}>
              {tr('reset_no')}
            </button>
          </>
        ) : (
          <button class="plain" onClick={() => setReset('ask')}>
            <Icon name="review" />
            {tr('reset_lessons')}
          </button>
        )}
        {reset === 'done' && <p role="status">{tr('reset_done')}</p>}
      </div>

      <h2>{tr('reminder')}</h2>
      <div class="card">
        <label>
          {tr('reminder_time')}
          <input
            type="time"
            value={settings.reminderTime}
            onInput={(e) => e.currentTarget.value && update({ reminderTime: e.currentTarget.value })}
          />
        </label>
        <button class="plain" onClick={addToCalendar}>
          {tr('add_to_calendar')}
        </button>
        <p class="small">{tr('reminder_help')}</p>
      </div>

      <h2>{tr('backup')}</h2>
      <div class="card">
        <button class="big" onClick={() => void saveBackup()}>
          {tr('save_backup')}
        </button>
        <button class="plain" onClick={() => void sendBackup()}>
          <Icon name="share" />
          {tr('send_backup')}
        </button>
        <label>
          {tr('restore_backup')}
          <input type="file" accept=".json,.txt,application/json,text/plain" onChange={(e) => void restore(e.currentTarget)} />
        </label>
        {message && <p role="status">{tr(message)}</p>}
        <p class="small">{tr('backup_note')}</p>
      </div>

      <Voices />
      <VoiceKeep />

      <button class="plain" onClick={() => go({ name: 'journal' })}>
        {tr('journal')}
      </button>
      <button class="plain" onClick={() => go({ name: 'check' })}>
        {tr('checker')}
      </button>

      <h2>{tr('my_recordings')}</h2>
      {recordings?.length ? (
        <Recordings
          items={recordings}
          onShare={share}
          onDelete={(id) => void deps.store.deleteRecording(id).then(() => setVersion((v) => v + 1))}
        />
      ) : (
        <p class="card">{tr('no_recordings')}</p>
      )}

      <details class="card">
        <summary>{tr('voice_help_title', { lang: tr(`lang_${settings.target}`) })}</summary>
        <VoiceHelp />
      </details>
    </>
  )
}
