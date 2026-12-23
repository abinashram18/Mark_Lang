import { useEffect, useMemo, useState } from 'preact/hooks'
import type { Line } from '../content/types.ts'
import { t } from '../i18n/index.ts'
import type { Settings } from '../store/store.ts'
import { Checker } from './Checker.tsx'
import { Culture } from './Culture.tsx'
import { AppContext, useApp, type AppState } from './context.ts'
import type { Deps } from './deps.ts'
import { Exam } from './Exam.tsx'
import { Home } from './Home.tsx'
import { Journal } from './Journal.tsx'
import { Letters } from './Letters.tsx'
import { Listening } from './Listening.tsx'
import { LessonPlayer } from './LessonPlayer.tsx'
import { Me } from './Me.tsx'
import { Phrases } from './Phrases.tsx'
import { Play } from './Play.tsx'
import { ReviewTab } from './Review.tsx'
import { Today } from './Today.tsx'
import { Words } from './Words.tsx'

export type View =
  | { name: 'home' | 'play' | 'review' | 'me' | 'exam' | 'today' | 'journal' | 'check' | 'letters' | 'listening' | 'phrases' | 'words' | 'culture' }
  | { name: 'lesson'; id: string }

const TABS = [
  ['home', 'tab_home', '🏠'],
  ['play', 'tab_play', '🎮'],
  ['review', 'tab_review', '🔁'],
  ['me', 'tab_me', '🙂'],
] as const

export function App({ deps }: { deps: Deps }) {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [voice, setVoice] = useState<boolean | null>(null)
  const [view, setView] = useState<View>({ name: 'home' })

  useEffect(() => {
    void deps.store.getSettings().then(setSettings)
  }, [deps])

  const course = useMemo(
    () => (settings ? deps.courses(settings.target, settings.base) : null),
    [deps, settings?.target, settings?.base],
  )

  useEffect(() => {
    let current = true
    setVoice(null)
    if (course) void deps.speaker.available(course.course.ttsTag).then((ok) => current && setVoice(ok))
    return () => {
      current = false
    }
  }, [deps, course?.course.ttsTag])

  useEffect(() => {
    if (!settings) return
    document.documentElement.lang = settings.base
    document.documentElement.dataset.motion = settings.motion ? 'on' : 'off'
  }, [settings?.base, settings?.motion])

  if (!settings) {
    return (
      <main>
        <h1>Mozhi</h1>
        <p>{t('en', 'loading')}</p>
      </main>
    )
  }

  const state: AppState = {
    deps,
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
      setSettings(await deps.store.getSettings())
    },
    say: (line: Line) =>
      course ? deps.speaker.say(line, course.course.ttsTag, settings.voiceRate) : Promise.resolve(),
  }

  return (
    <AppContext.Provider value={state}>
      <Screen view={view} go={setView} />
    </AppContext.Provider>
  )
}

function Screen({ view, go }: { view: View; go(view: View): void }) {
  const { tr } = useApp()
  return (
    <>
      <main>
        {view.name !== 'home' && (
          <button class="back" onClick={() => go({ name: 'home' })}>
            <span aria-hidden="true">← </span>
            {tr('back')}
          </button>
        )}
        {view.name === 'home' ? (
          <Home go={go} />
        ) : view.name === 'lesson' ? (
          <LessonPlayer key={view.id} lessonId={view.id} onExit={() => go({ name: 'home' })} />
        ) : view.name === 'today' ? (
          <Today onExit={() => go({ name: 'home' })} />
        ) : view.name === 'review' ? (
          <ReviewTab onJournal={() => go({ name: 'journal' })} />
        ) : view.name === 'me' ? (
          <Me go={go} />
        ) : view.name === 'culture' ? (
          <Culture />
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
        ) : null}
      </main>
      <nav class="tabs">
        {TABS.map(([name, label, icon]) => (
          <button key={name} aria-current={view.name === name ? 'page' : undefined} onClick={() => go({ name })}>
            <span aria-hidden="true">{icon}</span>
            {tr(label)}
          </button>
        ))}
      </nav>
    </>
  )
}
