import { useEffect, useState } from 'preact/hooks'
import type { BoardCard, BoardGroup, BoardNumber, Line } from '../content/types.ts'
import { useApp, useKept } from './context.ts'
import { Icon, type IconName } from './icons.tsx'
import { Spoken } from './Spoken.tsx'

const GROUPS: [BoardGroup, IconName][] = [
  ['help', 'help'],
  ['health', 'health'],
  ['travel', 'bus'],
  ['shop', 'cart'],
]

/**
 * Show and reply: the phone says the learner's sentence and shows it big, the other person taps an
 * answer in their own language, and the learner reads what it meant.
 */
export function Board() {
  const { course, settings, say, tr } = useApp()
  const [group, setGroup] = useKept<BoardGroup | null>('group', null)
  const [picked, setPicked] = useKept<string | null>('card', null)
  const [reply, setReply] = useState<Line | { number: string; kind: BoardNumber } | null>(null)
  const [typed, setTyped] = useState('')
  const board = course?.board
  const card = board?.cards.find((c) => c.say.id === picked) ?? null

  // Each step starts at the top, so the big sentence is what gets seen.
  useEffect(() => {
    document.documentElement.scrollTop = 0
  }, [card, reply])

  if (!board) return <p class="card">{tr('coming_soon_lang')}</p>
  const lang = settings.target
  // Europe pays in euros; the lessons elsewhere count in rupees.
  const money = lang === 'de' || lang === 'fr' ? '€' : '₹'

  function show(next: BoardCard | null) {
    setPicked(next?.say.id ?? null)
    setReply(null)
    setTyped('')
    if (next) void say(next.say)
  }

  const listen = (line: Line) => (
    <button class="hear" onClick={() => void say(line)}>
      <Icon name="speaker" />
      {tr('play')}
    </button>
  )

  if (card && reply) {
    return (
      <div class="show-and-reply">
        <div class="card show-answer">
          <p class="small">{tr('board_they_said')}</p>
          {'number' in reply ? (
            <p class="show-meaning">{reply.kind === 'money' ? `${money} ${reply.number}` : reply.number}</p>
          ) : (
            <>
              <p class="show-meaning">{reply.meaning}</p>
              <p class="native" lang={lang}>
                <Spoken text={reply.native} />
              </p>
              {reply.pron && <p class="pron">{reply.pron}</p>}
              {listen(reply)}
            </>
          )}
        </div>
        <button class="big" onClick={() => show(null)}>
          {tr('board_other')}
        </button>
        <button class="plain" onClick={() => setReply(null)}>
          {tr('board_back')}
        </button>
      </div>
    )
  }

  if (card) {
    return (
      <div class="show-and-reply">
        <p class="small">{card.say.meaning}</p>
        <div class="card show-me">
          <p class="show-big" lang={lang}>
            <Spoken text={card.say.native} />
          </p>
          {listen(card.say)}
        </div>
        <div class="show-them" lang={lang}>
          <p class="show-prompt">{board.prompt.native}</p>
          {card.replies.map((line) => (
            <button key={line.id} class="show-reply" onClick={() => setReply(line)}>
              {line.native}
            </button>
          ))}
          {card.number && (
            <form
              class="show-number"
              onSubmit={(e) => {
                e.preventDefault()
                if (typed) setReply({ number: typed, kind: card.number! })
              }}
            >
              <input
                type="number"
                inputMode="numeric"
                min="0"
                aria-label={board.prompt.native}
                placeholder={card.number === 'money' ? `${money} 0` : '0'}
                value={typed}
                onInput={(e) => setTyped(e.currentTarget.value)}
              />
              <button type="submit">✓</button>
            </form>
          )}
        </div>
        <button class="plain" onClick={() => show(null)}>
          {tr('board_other')}
        </button>
      </div>
    )
  }

  return (
    <div class="show-and-reply">
      <h2>{tr('board_title')}</h2>
      <p class="card">{tr('board_help')}</p>
      <div class="tiles">
        {GROUPS.filter(([name]) => board.cards.some((c) => c.group === name)).map(([name, icon]) => (
          <button key={name} aria-pressed={group === name} onClick={() => setGroup(name)}>
            <Icon name={icon} />
            {tr(`ph_${name}`)}
          </button>
        ))}
      </div>
      <div class="picks">
        {board.cards
          .filter((c) => c.group === group)
          .map((c) => (
            <button key={c.say.id} onClick={() => show(c)}>
              <span>{c.say.meaning}</span>
              <span class="small" lang={lang}>
                {c.say.native}
              </span>
              {!c.say.verified && <span class="badge">{tr('not_verified')}</span>}
            </button>
          ))}
      </div>
      <p class="small">{tr('emergency_number')}</p>
    </div>
  )
}
