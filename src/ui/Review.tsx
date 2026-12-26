import { useRef, useState } from 'preact/hooks'
import { addBadges, awardPoints, localDate, recordStudy } from '../core/progress.ts'
import { dueCards } from '../core/srs.ts'
import { useApp, useLoad } from './context.ts'
import { Art } from './art.tsx'
import { LineCard } from './exercises/LineCard.tsx'
import { findLine } from './lines.ts'

/** Meaning first: the learner says it, then looks, then judges. */
export function Review({ lineIds, onDone }: { lineIds: string[]; onDone(): void }) {
  const { deps, settings, course, tr, say } = useApp()
  const [index, setIndex] = useState(0)
  const [shown, setShown] = useState(false)
  const saving = useRef(false)
  const words = useLoad(() => deps.store.getWords(settings.target), [settings.target])
  const line = course && words && findLine(course, lineIds[index], words)

  async function grade(correct: boolean) {
    if (saving.current) return
    saving.current = true
    try {
      const { store, srs } = deps
      const now = deps.now()
      const card = (await store.getCards(settings.target)).find((c) => c.id === lineIds[index])
      if (card) await store.putCard(srs.grade(card, correct, now))
      let profile = awardPoints(await store.getProfile(), correct ? 'correct' : 'attempt')
      const last = index + 1 >= lineIds.length
      if (last) {
        const { completed } = await store.getCourse(settings.target)
        profile = addBadges(recordStudy(profile, localDate(now)), { lessonsDone: completed.length })
      }
      await store.saveProfile(profile)
      if (last) return onDone()
      setShown(false)
      setIndex(index + 1)
    } finally {
      saving.current = false
    }
  }

  if (!line) return null
  return (
    <>
      <h2>{tr('review_title')}</h2>
      <p class="small">{tr('step_count', { n: index + 1, total: lineIds.length })}</p>
      {!shown ? (
        <>
          <p class="card meaning-first">{line.meaning}</p>
          <p>{tr('say_in', { lang: tr(`lang_${settings.target}`) })}</p>
          <button
            class="big"
            onClick={() => {
              setShown(true)
              void say(line)
            }}
          >
            {tr('show_line')}
          </button>
        </>
      ) : (
        <>
          <LineCard line={line} />
          <div class="row">
            <button onClick={() => void grade(true)}>{tr('knew_it')}</button>
            <button onClick={() => void grade(false)}>{tr('not_yet')}</button>
          </div>
        </>
      )}
    </>
  )
}

export function ReviewTab({ onJournal }: { onJournal(): void }) {
  const { deps, settings, course, tr } = useApp()
  const [round, setRound] = useState(0)
  const due = useLoad(
    async () => {
      const words = await deps.store.getWords(settings.target)
      const cards = (await deps.store.getCards(settings.target)).filter((c) => course && findLine(course, c.id, words))
      return { round, ids: dueCards(cards, deps.now()).map((c) => c.id) }
    },
    [settings.target, course, round],
  )

  return (
    <>
      {due &&
        due.round === round &&
        (due.ids.length > 0 ? (
          <Review key={round} lineIds={due.ids} onDone={() => setRound(round + 1)} />
        ) : (
          <div class="card empty">
            <Art name="gift" />
            <p>{tr('nothing_due')}</p>
          </div>
        ))}
      <button class="plain" onClick={onJournal}>
        <Art name="memo" />
        {tr('journal')}
      </button>
    </>
  )
}
