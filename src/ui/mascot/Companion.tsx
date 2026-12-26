import { useApp, useLoad } from '../context.ts'
import { TapBuddy } from './Mascot.tsx'
import { useSaying } from './talk.ts'

/** The buddy in the corner of every screen. It grows and says the words while a line plays. */
export function Companion({ screen }: { screen: string }) {
  const { deps, talk } = useApp()
  const profile = useLoad(() => deps.store.getProfile(), [screen])
  const saying = useSaying(talk)
  return (
    <div class="companion" data-talking={saying ? 'yes' : undefined}>
      {/* Drawn by CSS: the words are already on the page, so they are not repeated for screen readers. */}
      {saying && <p class="say-bubble" data-text={saying.text} aria-hidden="true" />}
      <TapBuddy mood="happy" badges={profile?.badges ?? []} />
    </div>
  )
}
