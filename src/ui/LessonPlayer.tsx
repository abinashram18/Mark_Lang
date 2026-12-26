import { useEffect, useRef, useState } from 'preact/hooks'
import { playSfx } from '../audio/sfx.ts'
import type { LoadedLesson, Step } from '../content/types.ts'
import { addBadges, awardPoints, localDate, recordStudy } from '../core/progress.ts'
import { useApp } from './context.ts'
import { Choice } from './exercises/Choice.tsx'
import { Drill } from './exercises/Drill.tsx'
import { Listen } from './exercises/Listen.tsx'
import { RolePlay } from './exercises/RolePlay.tsx'
import { Talk } from './exercises/Talk.tsx'
import { Tiles } from './exercises/Tiles.tsx'
import { TypeAnswer } from './exercises/TypeAnswer.tsx'
import type { ExerciseResult } from './exercises/types.ts'
import { Mascot } from './mascot/Mascot.tsx'
import { Icon } from './icons.tsx'
import { Art, lessonArt } from './art.tsx'

export function LessonPlayer({ lessonId, onExit, inFlow }: { lessonId: string; onExit(): void; inFlow?: boolean }) {
  const { deps, settings, course, voice, tr, place } = useApp()
  const lesson = course?.lessons.find((l) => l.id === lessonId)
  const [index, setIndex] = useState<number | null>(null)
  const [earned, setEarned] = useState(0)
  const [badges, setBadges] = useState<string[]>([])
  const saving = useRef(false)
  /** Steps before this one are already counted: doing one again gives no new points or cards. */
  const reached = useRef(0)

  useEffect(() => {
    if (!lesson) return
    void deps.store.getCourse(settings.target).then(({ resume }) => {
      const here = resume?.lessonId === lessonId ? resume : null
      reached.current = here ? (here.reached ?? here.step) : 0
      // A lesson being done again is not in the saved progress; the open screen remembers its step.
      const step = here?.step ?? (place.kept(`step:${lessonId}`) as number | undefined) ?? 0
      setIndex(Math.min(step, lesson.steps.length - 1))
    })
  }, [lessonId])

  if (!lesson) return <p>{tr('coming_soon')}</p>
  if (index === null) return <p>{tr('loading')}</p>

  const total = lesson.steps.length
  const finished = index >= total

  async function save(result: ExerciseResult, stepIndex: number) {
    const { store, srs } = deps
    const lang = settings.target
    const now = deps.now()
    const today = localDate(now)
    const progress = await store.getCourse(lang)
    // Replaying a finished lesson must not move the place in the current one.
    const replay = progress.completed.includes(lessonId)
    if (stepIndex < reached.current) {
      // A step done again is practice: only the speaking time is new.
      if (!replay) await store.saveCourse({ ...progress, resume: { lessonId, step: stepIndex + 1, reached: reached.current } })
      if (result.speakingSeconds > 0) await store.addSpeaking(today, result.speakingSeconds)
      return
    }
    reached.current = stepIndex + 1
    const last = stepIndex + 1 >= total
    const first = last && !progress.completed.includes(lessonId)
    const completed = first ? [...progress.completed, lessonId] : progress.completed

    // The position is saved first: if the app is closed during saving, a step is
    // never done twice, so points and cards cannot double.
    const resume = replay ? progress.resume : last ? null : { lessonId, step: stepIndex + 1 }
    await store.saveCourse({ ...progress, completed, resume })

    const cards = await store.getCards(lang)
    for (const line of result.lines) {
      const card = cards.find((c) => c.id === line.lineId) ?? srs.add(line.lineId, lang, now)
      const graded = srs.grade(card, line.correct, now)
      // The same line can be answered twice in one step; the second builds on the first.
      const at = cards.findIndex((c) => c.id === line.lineId)
      if (at >= 0) cards[at] = graded
      else cards.push(graded)
      await store.putCard(graded)
      if (!line.correct && line.given) {
        const { lineId, given, noteKey, disputed = false } = line
        const noteLesson = noteKey && lessonId
        await store.addMistake({ lineId, lang, given, noteLesson, noteKey, disputed, lastAt: now })
      }
    }
    if (result.speakingSeconds > 0) await store.addSpeaking(today, result.speakingSeconds)

    const before = await store.getProfile()
    let profile = before
    for (const line of result.lines) profile = awardPoints(profile, line.correct ? 'correct' : 'attempt')
    if (last) {
      if (first) profile = awardPoints(profile, 'lesson')
      profile = addBadges(recordStudy(profile, today), { lessonsDone: completed.length })
      playSfx('done', settings.sound)
    }
    await store.saveProfile(profile)
    setBadges(profile.badges)
    setEarned((n) => n + profile.points - before.points)
    if (last && !inFlow) place.close()
  }

  /** Back to an earlier step, and remember it in case the app is closed here. */
  async function moveTo(step: number) {
    if (saving.current) return
    saving.current = true
    try {
      const progress = await deps.store.getCourse(settings.target)
      if (!progress.completed.includes(lessonId))
        await deps.store.saveCourse({ ...progress, resume: { lessonId, step, reached: reached.current } })
      show(step)
    } finally {
      saving.current = false
    }
  }

  function show(step: number) {
    place.keep(`step:${lessonId}`, step)
    setIndex(step)
    // A new step starts at its top.
    const sheet = document.querySelector('.sheet')
    if (sheet) sheet.scrollTop = 0
  }

  async function finishStep(result: ExerciseResult) {
    if (saving.current) return
    saving.current = true
    try {
      await save(result, index!)
      show(index! + 1)
    } finally {
      saving.current = false
    }
  }

  if (finished) {
    return (
      <div class="card good finish">
        <Art name="trophy" />
        <Mascot mood="cheer" badges={badges} />
        <h2>{tr('lesson_done')}</h2>
        <p>{tr('points_earned', { n: earned })}</p>
        {lesson.ending && <p class="card warn">{lesson.ending}</p>}
        <button class="big" onClick={onExit}>
          {tr(inFlow ? 'continue' : 'back_home')}
        </button>
      </div>
    )
  }

  const step = lesson.steps[index]
  return (
    <>
      <header class={index > 0 ? 'lesson-top moves' : 'lesson-top'}>
        {/* After the first step, the two ways back take the picture's place, so nothing moves down. */}
        {index > 0 ? (
          <button class="step-move" aria-label={tr('prev_step')} onClick={() => void moveTo(index - 1)}>
            <Icon name="left" />
            {tr('prev_short')}
          </button>
        ) : (
          <Art name={lessonArt(lessonId)} />
        )}
        <div>
          <h2>{lesson.title}</h2>
          <p class="small">{tr('step_count', { n: index + 1, total })}</p>
        </div>
        {index > 0 && (
          <button class="step-move" aria-label={tr('restart_lesson')} onClick={() => void moveTo(0)}>
            <Icon name="review" />
            {tr('restart_short')}
          </button>
        )}
        <progress value={index} max={total} />
      </header>
      {voice === false && <p class="card warn">{tr('no_voice_notice')}</p>}
      <Exercise key={step.id} step={step} lesson={lesson} onDone={(r) => void finishStep(r)} />
      {/* The words to say come first; the story and the grammar wait below. */}
      {index === 0 && <p class="card">{lesson.story}</p>}
      {lesson.tip && (
        <details key={lessonId} class="card tip">
          <summary>
            <Icon name="bulb" />
            {tr('grammar_tip')}
          </summary>
          <p>{lesson.tip}</p>
        </details>
      )}
    </>
  )
}

function Exercise({ step, lesson, onDone }: { step: Step; lesson: LoadedLesson; onDone(r: ExerciseResult): void }) {
  switch (step.type) {
    case 'listen':
      return <Listen step={step} lesson={lesson} onDone={onDone} />
    case 'choice':
      return <Choice step={step} lesson={lesson} onDone={onDone} />
    case 'tiles':
      return <Tiles step={step} lesson={lesson} onDone={onDone} />
    case 'type':
      return <TypeAnswer step={step} lesson={lesson} onDone={onDone} />
    case 'drill':
      return <Drill step={step} lesson={lesson} onDone={onDone} />
    case 'roleplay':
      return <RolePlay step={step} lesson={lesson} onDone={onDone} />
    case 'talk':
      return <Talk step={step} lesson={lesson} onDone={onDone} />
  }
}
