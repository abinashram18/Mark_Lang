import { useEffect, useMemo, useState } from 'preact/hooks'
import { createPlace } from './place.ts'
import type { Line } from '../content/types.ts'
import { t } from '../i18n/index.ts'
import type { Settings, VoicePack } from '../store/store.ts'
import { Board } from './Board.tsx'
import { CanDo } from './CanDo.tsx'
import { Dictation } from './Dictation.tsx'
import { Faster } from './Faster.tsx'
import { Checker } from './Checker.tsx'
import { Cousins } from './Cousins.tsx'
import { Culture } from './Culture.tsx'
import { AppContext, useApp, type AppState } from './context.ts'
import type { Deps } from './deps.ts'
import { Exam } from './Exam.tsx'
import { Home } from './Home.tsx'
import { Journal } from './Journal.tsx'
import { Letters } from './Letters.tsx'
import { Listening } from './Listening.tsx'
import { LessonPlayer } from './LessonPlayer.tsx'
import { Loop } from './Loop.tsx'
import { Me } from './Me.tsx'
import { Companion } from './mascot/Companion.tsx'
import { createTalk } from './mascot/talk.ts'
import { MyLife } from './MyLife.tsx'
import { PassPhone } from './PassPhone.tsx'
import { Photos } from './Photos.tsx'
import { Phrases } from './Phrases.tsx'
import { Play } from './Play.tsx'
import { ReviewTab } from './Review.tsx'
import { Sayings } from './Sayings.tsx'
import { Search } from './Search.tsx'
import { Shadow } from './Shadow.tsx'
import { Stories } from './Stories.tsx'
import { Swap } from './Swap.tsx'
import { Today } from './Today.tsx'
import { Travel } from './Travel.tsx'
import { Words } from './Words.tsx'
import { LanguagePickers } from './parts.tsx'
import { applyTheme } from './themes.ts'
import { Backdrop } from './scenes/Backdrop.tsx'
import { Icon } from './icons.tsx'

export type View =
  | { name: 'home' | 'play' | 'review' | 'me' | 'exam' | 'today' | 'journal' | 'check' | 'letters' | 'listening' | 'phrases' | 'words' | 'culture' | 'travel' | 'shadow' | 'loop' | 'stories' | 'swap' | 'sayings' | 'photos' | 'cousins' | 'life' | 'pass' | 'search' | 'board' | 'faster' | 'dictation' | 'cando' }
  | { name: 'lesson'; id: string }

const TABS = [
  ['home', 'tab_home', 'home'],
  ['play', 'tab_play', 'game'],
  ['review', 'tab_review', 'review'],
  ['me', 'tab_me', 'me'],
] as const

export function App({ deps }: { deps: Deps }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [voice, setVoice] = useState<boolean | null>(null)
  const [view, setView] = useState<View>({ name: 'home' })
  const place = useMemo(() => createPlace(deps.store), [deps])

  // Open where the learner left off.
  useEffect(() => {
    void Promise.all([deps.store.getSettings(), place.load()]).then(([saved, left]) => {
      // An icon shortcut says where to go; otherwise open where the learner left off.
      if (deps.start) place.go(deps.start)
      setView(deps.start ?? left)
      setSettings(saved)
    })
  }, [deps])

  useEffect(() => place.watchScroll(), [place])

  const talk = useMemo(() => createTalk(undefined, deps.decode, deps.speeds), [])
  const speaker = useMemo(() => talk.wrap(deps.speaker), [deps, talk])

  const [arrived, setArrived] = useState<{ lang: string; ok: boolean } | null>(null)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!settings || !deps.prepare) return
    let current = true
    const lang = settings.target
    // Keep a language that is already here: blanking the screen would lose what it shows.
    setArrived((now) => (now?.lang === lang && now.ok ? now : null))
    deps.prepare(lang).then(
      () => current && setArrived({ lang, ok: true }),
      () => current && setArrived({ lang, ok: false }),
    )
    return () => {
      current = false
    }
  }, [deps, settings?.target, attempt])
  const here = !deps.prepare || (arrived?.lang === settings?.target && arrived?.ok === true)

  const course = useMemo(
    () => (settings && here ? deps.courses(settings.target, settings.base) : null),
    [deps, settings?.target, settings?.base, here],
  )

  useEffect(() => {
    let current = true
    setVoice(null)
    if (course) void deps.speaker.available(course.course.ttsTag).then((ok) => current && setVoice(ok))
    return () => {
      current = false
    }
  }, [deps, course?.course.ttsTag])

  const [friend, setFriend] = useState<VoicePack | null>(null)
  useEffect(() => {
    if (!settings) return
    let current = true
    const { target, voicePick } = settings
    void deps.store.getVoicePacks(target).then((packs) => current && setFriend(packs.find((p) => p.id === voicePick[target]) ?? null))
    return () => {
      current = false
    }
  }, [deps, settings?.target, settings?.voicePick])

  useEffect(() => {
    if (!settings) return
    document.documentElement.lang = settings.base
    document.documentElement.dataset.motion = settings.motion ? 'on' : 'off'
    document.documentElement.dataset.text = settings.bigText ? 'big' : 'normal'
  }, [settings?.base, settings?.motion, settings?.bigText])

  useEffect(() => {
    if (settings) applyTheme(settings.theme)
  }, [settings?.theme])
  useEffect(() => talk.setShift(settings?.lipShift ?? 0), [settings?.lipShift])
  // The screen comes back scrolled as it was, once it has its words.
  useEffect(() => {
    if (course) place.restoreScroll()
  }, [course])

  function go(next: View) {
    place.go(next)
    document.documentElement.scrollTop = 0
    setView(next)
  }

  if (!settings || (deps.prepare && arrived?.lang !== settings.target)) {
    return (
      <main>
        <h1>Mozhi</h1>
        <p>{t(settings?.base ?? 'en', 'loading')}</p>
      </main>
    )
  }

  const state: AppState = {
    deps,
    speak: (line, tag, rate) => speaker.say(line, tag, rate),
    talk,
    place,
    settings,
    course,
    voice,
    async update(part) {
      const next = { ...settings, ...part }
      // A course cannot teach the language you already speak.
      if ((next.target as string) === next.base) next.target = 'hi'
      setSettings(next)
      await deps.store.saveSettings(next)
    },
    async reload() {
      const next = await deps.store.getSettings()
      // Have its lessons ready first, so the open screen stays, with any message on it.
      try {
        await deps.prepare?.(next.target)
        setArrived({ lang: next.target, ok: true })
      } catch {
        // The effect above tries again and offers a retry.
      }
      setSettings(next)
    },
    friend: friend?.lang === settings.target ? friend : null,
    say(line: Line) {
      if (!course) return Promise.resolve()
      // A friend's own recording of this line comes before any other voice.
      const clip = state.friend?.clips[line.id]
      const heard = clip ? { ...line, audio: `data:${clip.type};base64,${clip.data}` } : line
      return speaker.say(heard, course.course.ttsTag, settings.voiceRate)
    },
  }

  return (
    <AppContext.Provider value={state}>
      <Backdrop theme={settings.theme} moving={settings.motion} />
      {here ? <Screen view={view} go={go} /> : <LoadFailed onRetry={() => setAttempt(attempt + 1)} />}
    </AppContext.Provider>
  )
}

function LoadFailed({ onRetry }: { onRetry(): void }) {
  const { tr } = useApp()
  return (
    <main>
      <h1>Mozhi</h1>
      <LanguagePickers />
      <p class="card warn">{tr('load_failed')}</p>
      <button class="big" onClick={onRetry}>
        {tr('retry')}
      </button>
    </main>
  )
}

/** Screens where the learner listens and speaks: the buddy's face stays big above them. */
const LEARNING: ReadonlySet<View['name']> = new Set([
  'lesson', 'today', 'review', 'shadow', 'loop', 'stories', 'swap', 'sayings', 'phrases', 'words',
  'listening', 'letters', 'travel', 'cousins', 'life', 'pass', 'faster', 'dictation',
])

/** Screens another person reads: nothing sits on top of the words. */
const BARE: ReadonlySet<View['name']> = new Set(['board'])

function Screen({ view, go }: { view: View; go(view: View): void }) {
  const { tr } = useApp()
  const learning = LEARNING.has(view.name)
  const screen =
    view.name === 'home' ? (
          <Home go={go} />
        ) : view.name === 'lesson' ? (
          <LessonPlayer key={view.id} lessonId={view.id} onExit={() => go({ name: 'home' })} />
        ) : view.name === 'today' ? (
          <Today onExit={() => go({ name: 'home' })} />
        ) : view.name === 'review' ? (
          <ReviewTab onJournal={() => go({ name: 'journal' })} />
        ) : view.name === 'me' ? (
          <Me go={go} />
        ) : view.name === 'travel' ? (
          <Travel />
        ) : view.name === 'shadow' ? (
          <Shadow />
        ) : view.name === 'loop' ? (
          <Loop />
        ) : view.name === 'stories' ? (
          <Stories />
        ) : view.name === 'swap' ? (
          <Swap />
        ) : view.name === 'sayings' ? (
          <Sayings />
        ) : view.name === 'photos' ? (
          <Photos />
        ) : view.name === 'cousins' ? (
          <Cousins />
        ) : view.name === 'life' ? (
          <MyLife />
        ) : view.name === 'pass' ? (
          <PassPhone />
        ) : view.name === 'culture' ? (
          <Culture />
        ) : view.name === 'search' ? (
          <Search />
        ) : view.name === 'board' ? (
          <Board />
        ) : view.name === 'faster' ? (
          <Faster />
        ) : view.name === 'dictation' ? (
          <Dictation />
        ) : view.name === 'cando' ? (
          <CanDo />
        ) : view.name === 'phrases' ? (
          <Phrases />
        ) : view.name === 'words' ? (
          <Words />
        ) : view.name === 'listening' ? (
          <Listening />
        ) : view.name === 'letters' ? (
          <Letters />
        ) : view.name === 'check' ? (
          <Checker />
        ) : view.name === 'exam' ? (
          <Exam />
        ) : view.name === 'play' ? (
          <Play />
        ) : view.name === 'journal' ? (
          <Journal />
        ) : null
  return (
    <>
      <main key={learning ? view.name : 'page'} class={learning ? 'learning' : view.name !== 'home' && !BARE.has(view.name) ? 'with-buddy' : undefined}>
        {view.name !== 'home' && (
          <button class="back" onClick={() => go({ name: 'home' })}>
            <span aria-hidden="true">← </span>
            {tr('back')}
          </button>
        )}
        {learning ? (
          <>
            <Companion screen={view.name} face />
            <div class="sheet">{screen}</div>
          </>
        ) : (
          screen
        )}
      </main>
      {view.name !== 'home' && !learning && !BARE.has(view.name) && <Companion screen={view.name} />}
      <nav class="tabs">
        {TABS.map(([name, label, icon]) => (
          <button key={name} aria-current={view.name === name ? 'page' : undefined} onClick={() => go({ name })}>
            <Icon name={icon} />
            {tr(label)}
          </button>
        ))}
      </nav>
    </>
  )
}
