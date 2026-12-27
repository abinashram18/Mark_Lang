import { useState } from 'preact/hooks'
import type { Level } from '../content/types.ts'
import { localDate } from '../core/progress.ts'
import type { StringKey } from '../i18n/index.ts'
import { useBuddyPicture } from './buddyPicture.tsx'
import { useApp, useLoad } from './context.ts'
import { Icon } from './icons.tsx'

const STATEMENTS = [1, 2, 3, 4]

/** What the learner says they can do at each level. Their own honest ticks, not a test. */
export function CanDo() {
  const { deps, settings, course, tr } = useApp()
  const data = useLoad(
    async () => ({ progress: await deps.store.getCourse(settings.target), profile: await deps.store.getProfile() }),
    [settings.target],
  )
  const [changed, setChanged] = useState<{ lang: string; ticks: string[] } | null>(null)
  const [failed, setFailed] = useState(false)
  const buddy = useBuddyPicture(data?.profile.badges ?? [])

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  if (!data) return <p>{tr('loading')}</p>
  const ticks = changed?.lang === settings.target ? changed.ticks : (data.progress.canDo ?? [])
  const levels = [...new Set(course.lessons.map((l) => l.level))]
  const idsOf = (level: Level) => STATEMENTS.map((n) => `${level.toLowerCase()}-${n}`)
  const words = (id: string) => tr(`cando_${id.replace('-', '_')}` as StringKey)

  async function tick(id: string, on: boolean) {
    const next = on ? [...ticks, id] : ticks.filter((t) => t !== id)
    setChanged({ lang: settings.target, ticks: next })
    // Read again, so that nothing learnt meanwhile is written over.
    await deps.store.saveCourse({ ...(await deps.store.getCourse(settings.target)), canDo: next })
  }

  async function share(level: Level) {
    setFailed(false)
    try {
      const blob = await deps.picture({
        buddy: await buddy.take(),
        title: tr('cando_card', { lang: tr(`lang_${settings.target}`), level }),
        lines: idsOf(level).map(words),
      })
      deps.share(`mozhi-${settings.target}-${level}-${localDate(deps.now())}.png`, blob)
    } catch {
      setFailed(true)
    }
  }

  return (
    <>
      <h2>{tr('cando')}</h2>
      <p class="card">{tr('cando_help')}</p>
      {levels.map((level) => {
        const ids = idsOf(level)
        const count = ids.filter((id) => ticks.includes(id)).length
        return (
          <section key={level} class="card">
            <h3>{tr('level_heading', { level })}</h3>
            <p class="small">{tr('cando_count', { n: count, total: ids.length })}</p>
            {ids.map((id) => (
              <label key={id} class="checkline">
                <input type="checkbox" checked={ticks.includes(id)} onChange={(e) => void tick(id, e.currentTarget.checked)} />
                <span>{words(id)}</span>
              </label>
            ))}
            {count === ids.length && (
              <button class="plain" onClick={() => void share(level)}>
                <Icon name="share" />
                {tr('cando_share')}
              </button>
            )}
          </section>
        )
      })}
      {failed && <p role="status">{tr('share_failed')}</p>}
      {buddy.drawing}
    </>
  )
}
