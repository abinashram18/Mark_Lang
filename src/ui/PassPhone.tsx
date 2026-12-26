import { useState } from 'preact/hooks'
import type { LoadedLesson, RoleNode, Step } from '../content/types.ts'
import { useApp, useLoad } from './context.ts'
import { Icon } from './icons.tsx'

const scene = (lesson: LoadedLesson) => lesson.steps.find((s): s is Extract<Step, { type: 'roleplay' }> => s.type === 'roleplay')

/** A friend reads the other side of a lesson's scene, so the learner answers a real voice. */
export function PassPhone() {
  const { deps, settings, course, tr, say } = useApp()
  const progress = useLoad(() => deps.store.getCourse(settings.target), [settings.target])
  const [picked, setPicked] = useState<string | null>(null)
  const [at, setAt] = useState<{ node: string | null; turn: 'friend' | 'me' | 'answer' } | null>(null)

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  const done = progress?.completed ?? []
  const open = course.lessons.filter(
    (l, i) => scene(l) && (done.includes(l.id) || course.lessons.slice(0, i).every((p) => done.includes(p.id))),
  )
  const lesson = open.find((l) => l.id === picked) ?? open.at(-1)
  if (!lesson) return <p class="card">{tr('coming_soon_lang')}</p>
  const step = scene(lesson)!
  const nodeId = at ? at.node : step.start
  const turn = at?.turn ?? 'friend'
  const node: RoleNode | undefined = step.nodes.find((n) => n.id === nodeId)
  const reply = node?.replies.find((r) => r.ok)
  const npc = node && lesson.line(node.npc)
  const mine = reply && lesson.line(reply.line)

  return (
    <>
      <h2>{tr('pass_phone')}</h2>
      <p class="card">{tr('pass_help')}</p>
      <label>
        {tr('which_lesson')}
        <select
          value={lesson.id}
          onChange={(e) => {
            setPicked(e.currentTarget.value)
            setAt(null)
          }}
        >
          {open.map((l) => (
            <option key={l.id} value={l.id}>
              {l.title}
            </option>
          ))}
        </select>
      </label>
      <p class="card warn">{lesson.notes[step.goal]}</p>
      {!npc || !mine ? (
        <div class="card good">
          <p>{tr('scene_done')}</p>
          <button class="big" onClick={() => setAt(null)}>
            {tr('try_again_scene')}
          </button>
        </div>
      ) : turn === 'friend' ? (
        <div class="card">
          <strong>{tr('pass_friend')}</strong>
          <p class="native">{npc.native}</p>
          <p class="roman">{npc.roman}</p>
          <p class="meaning">{npc.meaning}</p>
          <button class="big" onClick={() => setAt({ node: nodeId, turn: 'me' })}>
            {tr('pass_to_me')}
          </button>
        </div>
      ) : (
        <div class="card">
          <strong>{tr('pass_your_turn')}</strong>
          <p class="meaning">{mine.meaning}</p>
          {turn === 'me' ? (
            <button class="big" onClick={() => setAt({ node: nodeId, turn: 'answer' })}>
              {tr('show_answer')}
            </button>
          ) : (
            <>
              <p class="native">{mine.native}</p>
              <p class="pron">{mine.pron}</p>
              <div class="row">
                <button onClick={() => void say(mine)}>
                  <Icon name="speaker" />
                  {tr('play')}
                </button>
                <button onClick={() => setAt({ node: reply.next, turn: 'friend' })}>
                  {tr(reply.next === null ? 'pass_finish' : 'pass_to_friend')}
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </>
  )
}
