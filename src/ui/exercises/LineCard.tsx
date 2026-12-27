import { useState } from 'preact/hooks'
import type { Line } from '../../content/types.ts'
import { useApp } from '../context.ts'
import { Icon } from '../icons.tsx'
import { Spoken } from '../Spoken.tsx'

export function LineCard({ line, hideMeaning }: { line: Line; hideMeaning?: boolean }) {
  const { deps, tr, say, settings, friend } = useApp()
  const casual = friend?.casual[line.id]
  const [copied, setCopied] = useState(false)

  /** The learner picks who to send it to; the app keeps no address. */
  async function report() {
    const sent = await deps.tell(
      `Mozhi: this line looks wrong.\nLanguage: ${settings.target}\nLine: ${line.id}\nSentence: ${line.native}\nMeaning: ${line.meaning}\nWhat is wrong: `,
    )
    setCopied(sent === 'copied')
  }
  return (
    <div class="card line">
      <p class="native" lang={settings.target}>
        <Spoken text={line.native} />
      </p>
      {line.pron && <p class="pron">{line.pron}</p>}
      {/[²³⁴≈]/.test(line.pron) && (
        <details class="small">
          <summary aria-label={tr('pron_help')}>?</summary>
          <p>{tr('pron_key')}</p>
        </details>
      )}
      {line.roman !== line.native && <p class="roman">{line.roman}</p>}
      {!hideMeaning && <p class="meaning">{line.meaning}</p>}
      {casual && (
        <p class="friend">
          <span class="small">{tr('friend_says', { name: friend.from })}</span> <strong lang={settings.target}>{casual}</strong>
        </p>
      )}
      <div class="row">
        <button class="hear" onClick={() => void say(line)}>
          <Icon name="speaker" />
          {tr('play')}
        </button>
      </div>
      {line.safety === 'friends_only' && <p class="small warn">{tr('friends_only')}</p>}
      {!line.verified && <span class="badge">{tr(line.own ? 'own_word' : 'not_verified')}</span>}
      {!line.own && (
        <button class="report" onClick={() => void report()}>
          {tr('line_wrong')}
        </button>
      )}
      {copied && (
        <p class="small" role="status">
          {tr('line_copied')}
        </p>
      )}
    </div>
  )
}
