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
import { Art, lessonArt, lessonHue } from './art.tsx'

export function LessonPlayer({ lessonId, onExit, inFlow }: { lessonId: string; onExit(): void; inFlow?: boolean }) {
  const { deps, settings, course, voice, tr } = useApp()
  const lesson = course?.lessons.find((l) => l.id === lessonId)
  const [index, setIndex] = useState<number | null>(null)
  const [earned, setEarned] = useState(0)
  const [badges, setBadges] = useState<string[]>([])
  const saving = useRef(false)

  useEffect(() => {
    if (!lesson) return
    void deps.store.getCourse(settings.target).then(({ resume }) => {
      setIndex(resume?.lessonId === lessonId ? Math.min(resume.step, lesson.steps.length - 1) : 0)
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
    const last = stepIndex + 1 >= total
    const first = last && !progress.completed.includes(lessonId)
    const completed = first ? [...progress.completed, lessonId] : progress.completed

    // The position is saved first: if the app is closed during saving, a step is
    // never done twice, so points and cards cannot double.
    // Replaying a finished lesson must not move the place in the current one.
    const replay = progress.completed.includes(lessonId)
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
  }

  async function finishStep(result: ExerciseResult) {
    if (saving.current) return
    saving.current = true
    try {
      await save(result, index!)
      setIndex(index! + 1)
      // A new step starts at its top.
      const sheet = document.querySelector('.sheet')
      if (sheet) sheet.scrollTop = 0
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
      <header class="lesson-top" style={{ '--hue': lessonHue(lessonId) }}>
        <Art name={lessonArt(lessonId)} />
        <div>
          <h2>{lesson.title}</h2>
          <p class="small">{tr('step_count', { n: index + 1, total })}</p>
        </div>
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
