import { useApp, useLoad } from '../context.ts'
import { TapBuddy } from './Mascot.tsx'
import { useSaying } from './talk.ts'

/**
 * The buddy on every screen but Home, saying the words while a line plays. On learning screens
 * (`face`) it is a big head above the lesson; elsewhere it waits in the corner.
 */
export function Companion({ screen, face }: { screen: string; face?: boolean }) {
  const { deps, talk } = useApp()
  const profile = useLoad(() => deps.store.getProfile(), [screen])
  const saying = useSaying(talk)
  return (
    <div class={face ? 'companion face' : 'companion'} data-talking={saying ? 'yes' : undefined}>
      {/* Drawn by CSS: the words are already on the page, so they are not repeated for screen readers. */}
      {saying && <p class="say-bubble" data-text={saying.text} data-meaning={saying.meaning || undefined} aria-hidden="true" />}
      <TapBuddy mood="happy" badges={profile?.badges ?? []} face={face} />
    </div>
  )
}
