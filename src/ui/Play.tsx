import { useState } from 'preact/hooks'
import type { Line } from '../content/types.ts'
import { shuffle } from '../core/shuffle.ts'
import { useApp, useLoad } from './context.ts'
import { Art } from './art.tsx'
import { Bargain } from './games/Bargain.tsx'
import { EchoBeat } from './games/EchoBeat.tsx'
import { SoundTwins } from './games/SoundTwins.tsx'
import { findLine } from './lines.ts'

type Game = 'echo' | 'twins' | 'bargain'

/** The game shelf. With `game` set (the daily flow) it opens that game at once. */
export function Play({ game, onDone }: { game?: 'echo' | 'twins'; onDone?(): void }) {
  const { deps, settings, course, voice, tr } = useApp()
  const [playing, setPlaying] = useState<Game | null>(game ?? null)

  // Echo Beat uses lines the learner has met; a new learner gets lesson 1.
  const lines = useLoad(async (): Promise<Line[]> => {
    if (!course) return []
    const cards = await deps.store.getCards(settings.target)
    const met = cards.flatMap((c) => findLine(course, c.id) ?? [])
    const first = course.lessons[0].steps.flatMap((s) => (s.type === 'listen' ? [course.line(s.line)] : []))
    const pool = met.length > 0 ? met : first.length > 0 ? first : [course.line(`${course.lessons[0].id}-01`)]
    return shuffle(pool, deps.random)
  }, [course, playing])

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>

  const pairs = course.course.soundTwins
  const twinsBlocked = voice === false ? 'twins_need_voice' : pairs.length === 0 ? 'twins_none' : null
  const stop = () => (onDone ? onDone() : setPlaying(null))
  // The daily flow must not stall on a game this phone cannot play.
  const now = playing === 'twins' && (twinsBlocked || voice === null) ? (game && voice !== null ? 'echo' : null) : playing

  if (now === 'echo') return lines && lines.length > 0 ? <EchoBeat lines={lines} onDone={stop} /> : <p>{tr('loading')}</p>
  if (now === 'twins') return <SoundTwins pairs={pairs} onDone={stop} />
  if (now === 'bargain') return <Bargain game={course.bargain!} onDone={stop} />
  if (game) return <p>{tr('loading')}</p>

  return (
    <div class="stack">
      <div class="game" style={{ '--hue': 205 }}>
        <Art name="headphones" />
        <button class="big" onClick={() => setPlaying('echo')}>
          {tr('echo_title')}
        </button>
        <p>{tr('echo_help')}</p>
      </div>
      <div class="game" style={{ '--hue': 340 }}>
        <Art name="ear" />
        <button class="big" disabled={voice !== true || pairs.length === 0} onClick={() => setPlaying('twins')}>
          {tr('twins_title')}
        </button>
        <p>{tr(twinsBlocked ?? 'twins_help')}</p>
      </div>
      {course.bargain && (
        <div class="game" style={{ '--hue': 40 }}>
          <Art name="money" />
          <button class="big" onClick={() => setPlaying('bargain')}>
            {tr('bargain_title')}
          </button>
          <p>{tr('bargain_help')}</p>
        </div>
      )}
    </div>
  )
}
