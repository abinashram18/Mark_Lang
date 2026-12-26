import { useState } from 'preact/hooks'
import { useApp, useLoad } from './context.ts'
import { Icon } from './icons.tsx'

/** Words heard outside join the review. */
export function Words() {
  const { deps, settings, course, tr, say } = useApp()
  const [native, setNative] = useState('')
  const [meaning, setMeaning] = useState('')
  const [version, setVersion] = useState(0)
  const words = useLoad(() => deps.store.getWords(settings.target), [settings.target, version])
  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>

  async function add(event: Event) {
    event.preventDefault()
    if (!native.trim() || !meaning.trim()) return
    const now = deps.now()
    const id = `own-${settings.target}-${now.getTime()}-${Math.floor(deps.random() * 1e6)}`
    await deps.store.saveWord({ id, lang: settings.target, native: native.trim(), meaning: meaning.trim(), at: now })
    await deps.store.putCard(deps.srs.add(id, settings.target, now))
    setNative('')
    setMeaning('')
    setVersion((v) => v + 1)
  }

  return (
    <>
      <h2>{tr('my_words')}</h2>
      <form class="card" onSubmit={(e) => void add(e)}>
        <label>
          {tr('word_new', { lang: tr(`lang_${settings.target}`) })}
          <input type="text" lang={settings.target} value={native} onInput={(e) => setNative(e.currentTarget.value)} />
        </label>
        <label>
          {tr('word_meaning')}
          <input type="text" value={meaning} onInput={(e) => setMeaning(e.currentTarget.value)} />
        </label>
        <button class="big" type="submit">
          {tr('word_add')}
        </button>
      </form>
      {words?.map((word) => (
        <div class="card" key={word.id}>
          <p class="native" lang={settings.target}>
            {word.native}
          </p>
          <p class="meaning">{word.meaning}</p>
          <div class="row">
            <button onClick={() => void say({ ...word, roman: word.native, register: 'neutral', pron: '', verified: false, accept: [] })}>
              <Icon name="speaker" />
              {tr('play')}
            </button>
            <button
              aria-label={`${tr('delete')}: ${word.native}`}
              onClick={() => void deps.store.deleteWord(word.id).then(() => setVersion((v) => v + 1))}
            >
              {tr('delete')}
            </button>
          </div>
        </div>
      ))}
    </>
  )
}
