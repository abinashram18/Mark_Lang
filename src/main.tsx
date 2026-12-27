import { render } from 'preact'
import { decodeSound } from './audio/decode.ts'
import { voiceSpeeds } from './audio/speeds.ts'
import { createRecorder } from './audio/recorder.ts'
import { createSpeaker } from './audio/speaker.ts'
import { createBuiltIn } from './audio/builtin.ts'
import { ensureCourse, loadCourse } from './content/load.ts'
import { createSrs } from './core/srs.ts'
import { openStore } from './store/store.ts'
import { App } from './ui/App.tsx'
import { progressCard } from './ui/card.ts'
import { download, share, shrink, tell } from './ui/files.ts'
import { shortcutFrom } from './ui/shortcuts.ts'
import { watchForInstall } from './install.ts'
import './ui/themes.css'
import './ui/theme.css'
import { watchForUpdates } from './updates.ts'

const root = document.getElementById('app')!
// Ask the phone not to clear the learner's progress when it runs short of space.
void navigator.storage?.persist?.().catch(() => {})
const updates = watchForUpdates()
const voice = createBuiltIn()
const install = watchForInstall()
// An icon shortcut is used once: a later reload comes back to wherever the learner is.
const start = shortcutFrom(location.search)
if (start) history.replaceState(null, '', location.pathname)

Promise.all([openStore(), createSrs()]).then(
  ([store, srs]) =>
    render(
      <App
        deps={{
          store,
          srs,
          speaker: createSpeaker(undefined, voice),
          voice,
          recorder: createRecorder(),
          now: () => new Date(),
          random: Math.random,
          courses: loadCourse,
          prepare: ensureCourse,
          updates,
          install,
          download,
          shrink,
          share,
          tell,
          start,
          picture: progressCard,
          decode: typeof AudioContext === 'function' ? decodeSound : undefined,
          speeds: voiceSpeeds,
        }}
      />,
      root,
    ),
  (error: unknown) => {
    root.textContent = `Mozhi could not start: ${String(error)}`
  },
)
