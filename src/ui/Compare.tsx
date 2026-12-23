import { useState } from 'preact/hooks'
import type { LoadedLesson } from '../content/types.ts'
import { countableSeconds, localDate } from '../core/progress.ts'
import type { Recording } from '../store/store.ts'
import { useApp, useLoad } from './context.ts'
import { Record } from './exercises/Record.tsx'
import { Recordings } from './Recordings.tsx'

const DAY = 86_400_000

/** A month after a first recording: say it again and hear how far you came. */
export function Compare() {
  const { deps, settings, course, tr } = useApp()
  const [version, setVersion] = useState(0)
  const items = useLoad(() => deps.store.getRecordings(settings.target), [settings.target, version])
  const now = deps.now().getTime()
  const found = course && items ? dueComparison(items, course.lessons, now) : null
  if (!found) return null

  const { first, mine, prompt } = found
  const reload = () => setVersion((v) => v + 1)

  return (
    <section class="card warn">
      <p>{tr('compare_title', { n: Math.floor((now - first.at.getTime()) / DAY) })}</p>
      <p>{prompt}</p>
      <Record
        max={120}
        onTake={async (take) => {
          const at = deps.now()
          await deps.store.saveRecording({
            id: `${first.promptId}:${at.getTime()}`,
            lang: first.lang,
            promptId: first.promptId,
            at,
            blob: take.blob,
          })
          const seconds = countableSeconds(take.seconds)
          if (seconds > 0) await deps.store.addSpeaking(localDate(at), seconds)
          reload()
        }}
      />
      <Recordings items={mine} onDelete={(id) => void deps.store.deleteRecording(id).then(reload)} />
    </section>
  )
}

/** The first talk that is 30 days old, or that was just compared (shown for a week). */
function dueComparison(items: Recording[], lessons: LoadedLesson[], now: number) {
  const prompts = new Map<string, Recording[]>()
  for (const r of [...items].sort((a, b) => a.at.getTime() - b.at.getTime())) {
    prompts.set(r.promptId, [...(prompts.get(r.promptId) ?? []), r])
  }
  for (const [promptId, mine] of prompts) {
    const first = mine[0]
    const newest = mine[mine.length - 1]
    const age = now - newest.at.getTime()
    const due = now - first.at.getTime() >= 30 * DAY && (age >= 30 * DAY || (newest !== first && age < 7 * DAY))
    if (!due) continue
    const [lessonId, stepId] = promptId.split(':')
    const lesson = lessons.find((l) => l.id === lessonId)
    const step = lesson?.steps.find((s) => s.id === stepId)
    if (step?.type === 'talk') return { first, mine, prompt: lesson!.notes[step.prompt] }
  }
  return null
}
