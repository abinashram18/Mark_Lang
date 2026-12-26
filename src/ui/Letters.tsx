import { useEffect, useRef, useState } from 'preact/hooks'
import type { Letter, ScriptGroup } from '../content/types.ts'
import { awardPoints } from '../core/progress.ts'
import { passed } from '../core/levelTest.ts'
import { shuffle } from '../core/shuffle.ts'
import { useApp, useLoad } from './context.ts'
import { Icon } from './icons.tsx'

/** Learn the letters: groups, then each letter's sound, tracing and a quiz. */
export function Letters() {
  const { deps, settings, course, base, tr } = useApp()
  const [open, setOpen] = useState<ScriptGroup | null>(null)
  const done = useLoad(async () => (await deps.store.getCourse(settings.target)).scripts ?? [], [settings.target, open])

  if (!course?.script) return <p class="card">{tr('coming_soon_lang')}</p>
  if (open) return <Group group={open} onBack={() => setOpen(null)} />

  return (
    <>
      <h2>{tr('letters')}</h2>
      <p class="card">{tr('letters_intro')}</p>
      <div class="stack">
        {course.script.groups.map((group) => (
          <button key={group.id} onClick={() => setOpen(group)}>
            {done?.includes(group.id) && <Icon name="check" />}
            {group.title[base]}
            <span class="glyphs" lang={settings.target}>
              {' '}
              {group.letters.slice(0, 5).map((l) => l.char).join(' ')}
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

function Group({ group, onBack }: { group: ScriptGroup; onBack(): void }) {
  const { settings, base, tr, say } = useApp()
  const [picked, setPicked] = useState<Letter | null>(null)
  const [quiz, setQuiz] = useState(false)

  const hear = (letter: Letter) =>
    void say({
      id: letter.char,
      native: letter.say ?? letter.char,
      roman: letter.en,
      register: 'neutral',
      pron: '',
      meaning: '',
      verified: false,
      accept: [],
    })

  if (quiz) return <Quiz group={group} onDone={() => setQuiz(false)} />

  return (
    <>
      <h2>{group.title[base]}</h2>
      <p>{tr('letters_tap')}</p>
      <div class="letters">
        {group.letters.map((letter) => (
          <button
            key={letter.char}
            aria-pressed={picked === letter}
            onClick={() => {
              setPicked(letter)
              hear(letter)
            }}
          >
            <span class="glyph" lang={settings.target}>
              {letter.char}
            </span>
            <span class="small">{letter[base]}</span>
          </button>
        ))}
      </div>
      {picked && <Trace key={picked.char} letter={picked.char} />}
      <button class="big" onClick={() => setQuiz(true)}>
        {tr('letters_quiz')}
      </button>
      <button class="plain" onClick={onBack}>
        {tr('letters_all')}
      </button>
    </>
  )
}

/** A faint letter to draw over with a finger. Nothing is scored. */
function Trace({ letter }: { letter: string }) {
  const { tr } = useApp()
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)

  function clear() {
    const pen = canvas.current?.getContext('2d')
    if (!pen) return
    pen.clearRect(0, 0, 300, 300)
    pen.fillStyle = 'rgba(0, 0, 0, 0.12)'
    pen.font = '200px sans-serif'
    pen.textAlign = 'center'
    pen.textBaseline = 'middle'
    pen.fillText(letter, 150, 160, 290)
  }
  useEffect(clear, [letter])

  function draw(event: PointerEvent, start: boolean) {
    const box = canvas.current!
    const pen = box.getContext('2d')
    if (!pen || (!start && !drawing.current)) return
    const area = box.getBoundingClientRect()
    const x = ((event.clientX - area.left) * 300) / area.width
    const y = ((event.clientY - area.top) * 300) / area.height
    if (start) {
      drawing.current = true
      box.setPointerCapture?.(event.pointerId)
      pen.beginPath()
      pen.moveTo(x, y)
      return
    }
    pen.lineWidth = 12
    pen.lineCap = 'round'
    pen.strokeStyle = '#11875d'
    pen.lineTo(x, y)
    pen.stroke()
  }

  const stop = () => (drawing.current = false)
  return (
    <div class="card">
      <canvas
        ref={canvas}
        class="trace"
        width="300"
        height="300"
        role="img"
        aria-label={tr('letters_trace', { letter })}
        onPointerDown={(e) => draw(e, true)}
        onPointerMove={(e) => draw(e, false)}
        onPointerUp={stop}
        onPointerCancel={stop}
      />
      <button onClick={clear}>{tr('letters_clear')}</button>
    </div>
  )
}

/** See a letter, pick its sound. Passing puts a tick on the group. */
function Quiz({ group, onDone }: { group: ScriptGroup; onDone(): void }) {
  const { deps, settings, base, tr } = useApp()
  const [questions] = useState(() =>
    shuffle(group.letters, deps.random).map((letter) => {
      const others = shuffle(group.letters.filter((l) => l !== letter), deps.random).slice(0, 3)
      return { letter, options: shuffle([letter, ...others], deps.random) }
    }),
  )
  const [index, setIndex] = useState(0)
  const [picked, setPicked] = useState<Letter | null>(null)
  const [right, setRight] = useState(0)
  const [finished, setFinished] = useState(false)

  async function next() {
    if (index + 1 < questions.length) {
      setPicked(null)
      return setIndex(index + 1)
    }
    setFinished(true)
    if (!passed(right, questions.length)) return
    const progress = await deps.store.getCourse(settings.target)
    if (progress.scripts?.includes(group.id)) return
    await deps.store.saveCourse({ ...progress, scripts: [...(progress.scripts ?? []), group.id] })
    await deps.store.saveProfile(awardPoints(await deps.store.getProfile(), 'lesson'))
  }

  if (finished) {
    return (
      <div class="card">
        <h2>{tr('test_score', { n: right, total: questions.length })}</h2>
        <p>{tr(passed(right, questions.length) ? 'letters_passed' : 'letters_again')}</p>
        <button class="big" onClick={onDone}>
          {tr('continue')}
        </button>
      </div>
    )
  }

  const { letter, options } = questions[index]
  return (
    <>
      <p class="small">{tr('step_count', { n: index + 1, total: questions.length })}</p>
      <p class="card">
        <span class="glyph big-glyph" lang={settings.target}>
          {letter.char}
        </span>
      </p>
      <div class="stack">
        {options.map((option) => (
          <button
            key={option.char}
            disabled={picked !== null}
            aria-pressed={picked === option}
            onClick={() => {
              setPicked(option)
              if (option === letter) setRight(right + 1)
            }}
          >
            {option[base]}
          </button>
        ))}
      </div>
      {picked && (
        <>
          <p role="status">{picked === letter ? tr('correct') : `${letter.char} = ${letter[base]}`}</p>
          <button class="big" onClick={() => void next()}>
            {tr('next')}
          </button>
        </>
      )}
    </>
  )
}
