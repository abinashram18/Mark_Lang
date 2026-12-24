import { useEffect, useRef, useState } from 'preact/hooks'
import { spoken } from '../content/load.ts'
import type { Story } from '../content/types.ts'
import { useApp, useLoad } from './context.ts'
import { PlayButton, useGuide, useMeaning } from './guided.tsx'

/** Small stories where the learner picks each reply, and the reply changes what happens. */
export function Stories() {
  const { deps, settings, course, tr, say } = useApp()
  const profile = useLoad(() => deps.store.getProfile(), [])
  const [found, setFound] = useState<string[]>([])
  /** The nodes passed through and the replies given, in order. */
  const [path, setPath] = useState<{ story: Story; node: string; replies: string[] } | null>(null)
  /** Counts the learner's taps, so that older lines are not spoken over newer ones. */
  const turn = useRef(0)
  useEffect(() => () => void turn.current++, [])
  const guide = useGuide()
  const meaning = useMeaning()
  const pack = course?.stories

  if (!course || !pack) return <p class="card">{tr('coming_soon_lang')}</p>
  const lang = course.course.lang
  const hear = (key: string) => say(spoken(pack.lines[key].native, pack.lines[key].roman))
  const reached = [...new Set([...(profile?.endings ?? []), ...found])]
  const counts = (story: Story) => ({
    found: reached.filter((e) => e.startsWith(`${story.id}/`)).length,
    all: Object.values(story.nodes).filter((n) => n.end).length,
  })

  function start(story: Story) {
    turn.current++
    setPath({ story, node: story.start, replies: [] })
    void hear(story.nodes[story.start].npc)
  }

  async function reply(line: string, next: string) {
    const story = path!.story
    const mine = ++turn.current
    setPath({ story, node: next, replies: [...path!.replies, line] })
    if (story.nodes[next].end) {
      const ending = `${story.id}/${next}`
      setFound((had) => [...had, ending])
      const now = await deps.store.getProfile()
      if (!now.endings?.includes(ending)) await deps.store.saveProfile({ ...now, endings: [...(now.endings ?? []), ending] })
    }
    // The learner's own reply is played first, so they can copy it.
    if (mine !== turn.current) return
    await hear(line)
    if (mine !== turn.current) return
    await hear(story.nodes[next].npc)
  }

  if (!path) {
    return (
      <>
        <h2>{tr('stories')}</h2>
        <p class="card">{tr('stories_help')}</p>
        {pack.stories.map((story) => (
          <button class="big" key={story.id} onClick={() => start(story)}>
            <span aria-hidden="true">{story.icon} </span>
            {meaning(story.title)}
            <span class="small"> · {tr('endings_found', counts(story))}</span>
          </button>
        ))}
      </>
    )
  }

  const { story } = path
  const node = story.nodes[path.node]
  const npc = pack.lines[node.npc]
  return (
    <>
      <h2>
        <span aria-hidden="true">{story.icon} </span>
        {meaning(story.title)}
      </h2>
      {path.replies.length === 0 && <p class="card">{meaning(story.intro)}</p>}
      {path.replies.length > 0 && (
        <p class="small">
          {tr('your_reply')}: <span lang={lang}>{pack.lines[path.replies.at(-1)!].native}</span>
        </p>
      )}
      <div class="card bubble">
        <p class="native" lang={lang}>
          {npc.native}
        </p>
        <p class="pron">{guide(npc)}</p>
        <p class="meaning">{meaning(npc)}</p>
        <PlayButton line={npc} />
      </div>
      {node.choices?.map((choice) => {
        const line = pack.lines[choice.line]
        return (
          <button class="choice" key={choice.line} onClick={() => void reply(choice.line, choice.next)}>
            <span class="native" lang={lang}>
              {line.native}
            </span>
            <span class="pron">{guide(line)}</span>
            <span class="meaning">{meaning(line)}</span>
          </button>
        )
      })}
      {node.end && (
        <div class="card good">
          <p>
            <strong>{tr('the_end')}</strong>
          </p>
          <p>{meaning(node.end)}</p>
          <p class="small">{tr('endings_found', counts(story))}</p>
          <button class="big" onClick={() => start(story)}>
            {tr('story_again')}
          </button>
        </div>
      )}
      <button
        onClick={() => {
          turn.current++
          setPath(null)
        }}
      >
        {tr('other_stories')}
      </button>
    </>
  )
}
