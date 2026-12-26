import { useRef, useState } from 'preact/hooks'
import { spoken } from '../content/load.ts'
import type { Photo } from '../store/store.ts'
import { useApp, useLoad } from './context.ts'
import { useGuide, useMeaning } from './guided.tsx'
import { Icon } from './icons.tsx'

const OWN = ''

/** Photos of the learner's own things, each named in the language they are learning. */
export function Photos() {
  const { deps, settings, course, tr, say } = useApp()
  const lang = settings.target
  const [version, setVersion] = useState(0)
  const photos = useLoad(() => deps.store.getPhotos(lang), [lang, version])
  const [image, setImage] = useState<string | null>(null)
  const [failed, setFailed] = useState(false)
  const [unsaved, setUnsaved] = useState(false)
  const saving = useRef(false)
  const [wordId, setWordId] = useState(OWN)
  const [native, setNative] = useState('')
  const [meaningText, setMeaningText] = useState('')
  const [doomed, setDoomed] = useState<string | null>(null)
  const [quiz, setQuiz] = useState<{ at: number; shown: boolean } | null>(null)
  const guide = useGuide()
  const meaning = useMeaning()

  if (!course) return <p class="card">{tr('coming_soon_lang')}</p>
  if (!photos) return <p>{tr('loading')}</p>
  // Things from around the house first: they are the easiest to photograph.
  const words = [...(course.swap?.words ?? [])].sort((a, b) => Number(b.group === 'home') - Number(a.group === 'home'))
  const word = words.find((w) => w.id === wordId)
  const ready = word !== undefined || (native.trim() !== '' && meaningText.trim() !== '')

  const hear = (photo: Photo) => say(spoken(photo.native, photo.roman))

  async function pick(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    setFailed(false)
    setUnsaved(false)
    try {
      setImage(await deps.shrink(file))
    } catch {
      setImage(null)
      setFailed(true)
    }
  }

  async function save() {
    if (saving.current) return
    saving.current = true
    setUnsaved(false)
    const label = word && (word.label ?? word)
    const at = deps.now()
    const photo: Photo = {
      id: `photo-${at.getTime()}-${Math.floor(deps.random() * 1e9)}`,
      lang,
      native: label?.native ?? native.trim(),
      roman: label?.roman ?? native.trim(),
      pron: label?.pron,
      say: label?.say,
      meaning: word ? meaning(word) : meaningText.trim(),
      image: image!,
      at,
    }
    try {
      await deps.store.savePhoto(photo)
    } catch {
      setUnsaved(true)
      return
    } finally {
      saving.current = false
    }
    setImage(null)
    setWordId(OWN)
    setNative('')
    setMeaningText('')
    setVersion((v) => v + 1)
  }

  async function remove(id: string) {
    await deps.store.deletePhoto(id)
    setDoomed(null)
    setVersion((v) => v + 1)
  }

  const label = (photo: Photo) => (
    <>
      <p class="native" lang={lang}>
        {photo.native}
      </p>
      <p class="pron">{guide(photo)}</p>
      <p class="meaning">{photo.meaning}</p>
    </>
  )

  if (quiz && photos.length > 1) {
    const photo = photos[quiz.at % photos.length]
    return (
      <>
        <h2>{tr('photos')}</h2>
        <div class="card photo">
          <img data-testid="quiz-photo" src={photo.image} alt="" />
          {quiz.shown ? label(photo) : <p>{tr('what_is_this')}</p>}
        </div>
        {quiz.shown ? (
          <button
            class="big"
            onClick={() => {
              const step = 1 + Math.floor(deps.random() * (photos.length - 1))
              setQuiz({ at: (quiz.at + step) % photos.length, shown: false })
            }}
          >
            {tr('next_photo')}
          </button>
        ) : (
          <button
            class="big"
            onClick={() => {
              setQuiz({ ...quiz, shown: true })
              void hear(photo)
            }}
          >
            {tr('show_answer')}
          </button>
        )}
        <button onClick={() => setQuiz(null)}>{tr('stop')}</button>
      </>
    )
  }

  return (
    <>
      <h2>{tr('photos')}</h2>
      <p class="card">{tr('photos_help')}</p>
      <label class="card">
        {tr('take_photo')}
        <input type="file" accept="image/*" onChange={(e) => void pick(e.currentTarget)} />
      </label>
      {failed && <p class="card bad">{tr('not_a_photo')}</p>}
      {image && (
        <div class="card photo">
          <img src={image} alt="" />
          <label>
            {tr('what_is_it')}
            <select value={wordId} onChange={(e) => setWordId(e.currentTarget.value)}>
              <option value={OWN}>{tr('my_own_word')}</option>
              {words.map((w) => (
                <option key={w.id} value={w.id}>
                  {meaning(w)}
                </option>
              ))}
            </select>
          </label>
          {!word && (
            <>
              <label>
                {tr('word_in_target', { lang: tr(`lang_${lang}`) })}
                <input lang={lang} value={native} onInput={(e) => setNative(e.currentTarget.value)} />
              </label>
              <label>
                {tr('word_meaning')}
                <input value={meaningText} onInput={(e) => setMeaningText(e.currentTarget.value)} />
              </label>
            </>
          )}
          {unsaved && <p class="card bad">{tr('photo_not_saved')}</p>}
          <button class="big" disabled={!ready} onClick={() => void save()}>
            {tr('save_label')}
          </button>
        </div>
      )}
      {photos.length > 1 && (
        <button class="big" onClick={() => setQuiz({ at: Math.floor(deps.random() * photos.length), shown: false })}>
          {tr('quiz_me')}
        </button>
      )}
      {[...photos].reverse().map((photo) => (
        <div class="card photo" key={photo.id}>
          <img src={photo.image} alt={photo.meaning} />
          {label(photo)}
          <button onClick={() => void hear(photo)}>
            <Icon name="speaker" />
            {tr('play')}
          </button>
          {doomed === photo.id ? (
            <button onClick={() => void remove(photo.id)}>{tr('delete_sure')}</button>
          ) : (
            <button onClick={() => setDoomed(photo.id)}>{tr('delete_photo')}</button>
          )}
        </div>
      ))}
    </>
  )
}
