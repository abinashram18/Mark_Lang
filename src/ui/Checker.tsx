import { useState } from 'preact/hooks'
import type { Take } from '../audio/recorder.ts'
import type { Board, Line } from '../content/types.ts'
import type { Check } from '../store/store.ts'
import { useApp, useLoad } from './context.ts'
import { LineCard } from './exercises/LineCard.tsx'
import { Record } from './exercises/Record.tsx'

async function base64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(text)
}

/** The board's own sentences. The ones it borrows are already listed under "I need it now". */
function boardLines(board: Board): Line[] {
  const all = [board.prompt, ...board.cards.flatMap((c) => [c.say, ...c.replies])]
  return [...new Map(all.filter((l) => l.id.includes('-bd-')).map((l) => [l.id, l])).values()]
}

/** For a friend who speaks the language: mark each line, add a note, record it, send one file. */
export function Checker() {
  const { deps, base, settings, course, tr, update } = useApp()
  const [group, setGroup] = useState(0)
  const [index, setIndex] = useState(0)
  const [consent, setConsent] = useState(false)
  const [marks, setMarks] = useState<globalThis.Record<string, Check>>({})
  const saved = useLoad(async () => {
    const all = await deps.store.getChecks(settings.target, base)
    setMarks(Object.fromEntries(all.map((c) => [c.id, c])))
    return true
  }, [settings.target, base])

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  if (!saved) return <p>{tr('loading')}</p>

  const groups = [
    ...course.lessons.map((l) => ({ title: l.title, lines: l.lineIds.map(l.line) })),
    ...(course.phrases.length ? [{ title: tr('need_now'), lines: course.phrases as Line[] }] : []),
    ...(course.board ? [{ title: tr('board_title'), lines: boardLines(course.board) }] : []),
  ]
  const lines: Line[] = groups[group].lines
  const line = lines[index]
  const mark = marks[line.id] ?? { id: line.id, lang: settings.target, base }
  const done = Object.values(marks).filter((c) => c.sentence || c.explanation || c.note || c.casual || c.audio).length

  function change(part: Partial<Check>) {
    const next = { ...mark, ...part }
    setMarks((all) => ({ ...all, [line.id]: next }))
    void deps.store.saveCheck(next)
  }

  const judge = (key: 'sentence' | 'explanation') => (
    <div class="row">
      <strong>{tr(`check_${key}`)}</strong>
      {(['ok', 'wrong'] as const).map((value) => (
        <button
          key={value}
          aria-pressed={mark[key] === value}
          aria-label={`${tr(`check_${key}`)}: ${tr(`check_${value}`)}`}
          onClick={() => change({ [key]: value })}
        >
          {value === 'ok' ? '✓ ' : '✗ '}
          {tr(`check_${value}`)}
        </button>
      ))}
    </div>
  )

  async function send() {
    const all = await deps.store.getChecks(settings.target, base)
    const items = []
    for (const c of all.sort((a, b) => a.id.localeCompare(b.id))) {
      const audio = consent && c.audio ? { type: c.audio.type, data: await base64(c.audio) } : undefined
      const { id, sentence, explanation, note, casual } = c
      if (sentence || explanation || note || casual || audio) {
        items.push({ id, sentence, explanation, note: note || undefined, casual: casual || undefined, audio })
      }
    }
    const file = {
      app: 'mozhi-check',
      version: 1,
      lang: settings.target,
      base,
      voiceConsent: consent,
      from: settings.checkerName.trim() || undefined,
      region: settings.checkerRegion.trim() || undefined,
      items,
    }
    const name = `mozhi-check-${settings.target}-${base}.json`
    deps.download(name, new Blob([JSON.stringify(file)], { type: 'application/json' }))
  }

  return (
    <>
      <h2>{tr('checker')}</h2>
      <p class="card">{tr('check_intro', { lang: tr(`lang_${settings.target}`) })}</p>
      <label>
        {tr('check_name')}
        <input type="text" value={settings.checkerName} onInput={(e) => void update({ checkerName: e.currentTarget.value })} />
      </label>
      <label>
        {tr('check_region')}
        <input type="text" value={settings.checkerRegion} onInput={(e) => void update({ checkerRegion: e.currentTarget.value })} />
      </label>
      <label class="checkline">
        <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.currentTarget.checked)} />
        <span>{tr('check_consent')}</span>
      </label>
      <label>
        {tr('check_lesson')}
        <select
          value={group}
          onChange={(e) => {
            setGroup(Number(e.currentTarget.value))
            setIndex(0)
          }}
        >
          {groups.map((g, i) => (
            <option key={i} value={i}>
              {i + 1}. {g.title}
            </option>
          ))}
        </select>
      </label>
      <p class="small">{tr('step_count', { n: index + 1, total: lines.length })}</p>
      <LineCard key={line.id} line={line} />
      {judge('sentence')}
      {judge('explanation')}
      <label>
        {tr('check_note')}
        <input type="text" value={mark.note ?? ''} onInput={(e) => change({ note: e.currentTarget.value })} />
      </label>
      <label>
        {tr('check_casual')}
        <input type="text" lang={settings.target} value={mark.casual ?? ''} onInput={(e) => change({ casual: e.currentTarget.value })} />
      </label>
      {consent && <p class="small">{tr('check_record_how')}</p>}
      {consent && <Record key={line.id} onTake={(take: Take) => change({ audio: take.blob })} />}
      {mark.audio && <p class="small">{tr('check_voice_saved')}</p>}
      <div class="row">
        <button disabled={index === 0} onClick={() => setIndex(index - 1)}>
          {tr('previous')}
        </button>
        <button disabled={index === lines.length - 1} onClick={() => setIndex(index + 1)}>
          {tr('next')}
        </button>
      </div>
      <button class="big" disabled={done === 0} onClick={() => void send()}>
        {tr('check_export', { n: done })}
      </button>
    </>
  )
}
