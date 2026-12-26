import { useEffect, useState } from 'preact/hooks'
import type { Line } from '../../content/types.ts'
import { countableSeconds } from '../../core/progress.ts'
import { useApp } from '../context.ts'
import { Record } from './Record.tsx'
import type { ExerciseProps, LineResult } from './types.ts'
import { Icon } from '../icons.tsx'

/** A short scene: the other person speaks, the learner picks a reply and says it. */
export function RolePlay({ step, lesson, onDone }: ExerciseProps<'roleplay'>) {
  const { tr, say } = useApp()
  const [nodeId, setNodeId] = useState<string | null>(step.start)
  const [results, setResults] = useState<LineResult[]>([])
  const [said, setSaid] = useState<{ npc: Line; reply: Line }[]>([])
  const [note, setNote] = useState<string | null>(null)
  const [comment, setComment] = useState<string | null>(null)
  const [seconds, setSeconds] = useState(0)
  const node = step.nodes.find((n) => n.id === nodeId)
  const npc = node ? lesson.line(node.npc) : null

  useEffect(() => {
    if (npc) void say(npc)
  }, [nodeId])

  function choose(reply: NonNullable<typeof node>['replies'][number]) {
    const line = lesson.line(reply.line)
    if (!reply.ok) {
      setNote(reply.note ? lesson.notes[reply.note] : '')
      setResults([...results, { lineId: npc!.id, correct: false, given: line.native, noteKey: reply.note }])
      return
    }
    setNote(null)
    setComment(reply.note ? lesson.notes[reply.note] : null)
    setResults([...results, { lineId: line.id, correct: true }])
    setSaid([...said, { npc: npc!, reply: line }])
    setNodeId(reply.next)
  }

  return (
    <>
      <h2>{tr('roleplay_title')}</h2>
      <p class="card warn">{lesson.notes[step.goal]}</p>
      {said.map((turn, i) => (
        <div key={i} class="small turn">
          <p>
            <Icon name="chat" />
            {turn.npc.native} <span class="meaning">{turn.npc.meaning}</span>
          </p>
          <p class="reply">
            {turn.reply.native} <span class="meaning">{turn.reply.meaning}</span>
          </p>
        </div>
      ))}
      {comment && (
        <p class="card warn" role="status">
          {comment}
        </p>
      )}
      {npc && node ? (
        <>
          <div class="card">
            <p class="native">{npc.native}</p>
            <p class="pron">{npc.pron}</p>
            <p class="meaning">{npc.meaning}</p>
            <div class="row">
              <button onClick={() => void say(npc)}>
                <Icon name="speaker" />
                {tr('play')}
              </button>
            </div>
          </div>
          {note !== null && (
            <div class="card bad" role="status">
              {note && <p>{note}</p>}
              <p>{tr('try_again')}</p>
            </div>
          )}
          <p>{tr('choose_reply')}</p>
          <Record key={node.id} onTake={(take) => setSeconds((s) => s + countableSeconds(take.seconds))} />
          <div class="stack">
            {node.replies.map((reply) => {
              const line = lesson.line(reply.line)
              return (
                <button key={reply.line} onClick={() => choose(reply)}>
                  <span class="choice-native">{line.native}</span> <span class="small">{line.pron}</span>{' '}
                  <span class="meaning">{line.meaning}</span>
                </button>
              )
            })}
          </div>
        </>
      ) : (
        <div class="card good">
          <p>{tr('scene_done')}</p>
          <button class="big" onClick={() => onDone({ lines: results, speakingSeconds: seconds })}>
            {tr('next')}
          </button>
        </div>
      )}
    </>
  )
}
