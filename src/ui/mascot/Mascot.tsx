import { useEffect, useState } from 'preact/hooks'
import { playSfx } from '../../audio/sfx.ts'
import type { TargetLang } from '../../content/types.ts'
import { localDate } from '../../core/progress.ts'
import { useApp } from '../context.ts'
import { ACT_MS, useAct, type Act } from './acts.ts'
import { BODIES } from './bodies.tsx'
import { Nova } from './nova/Nova.tsx'
import { POWERS } from './powers.tsx'
import { reducedMotion, useMouth, type Shape } from './talk.ts'

export type Mood = 'happy' | 'cheer' | 'think' | 'sulk' | 'sleep'

/** The learner's friends. All of them are original drawings. */
export const MASCOTS = ['ghost', 'genie', 'bat', 'flyer', 'ant', 'robot', 'dragon', 'parrot'] as const
export type MascotId = (typeof MASCOTS)[number]

/** The drawn friends and the 3D one, which only comes when asked for. */
export type BuddyId = MascotId | 'nova'
export const BUDDIES: readonly BuddyId[] = ['nova', ...MASCOTS]

/** The parrot only comes when the learner asks for it. */
const ROTATION = MASCOTS.filter((id) => id !== 'parrot')

/** A different friend every day, the same one all day. `date` is YYYY-MM-DD. */
export function mascotOfDay(date: string): MascotId {
  return ROTATION[Math.floor(Date.parse(date) / 86_400_000) % ROTATION.length]
}

/** The learner's choice, or today's friend. */
export function chosenMascot(choice: string, date: string): BuddyId {
  return BUDDIES.find((id) => id === choice) ?? mascotOfDay(date)
}

const INK = '#1c1c28'

function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'cheer' || mood === 'sleep') {
    const bend = mood === 'cheer' ? -7 : 5
    const line = (d: string) => (
      // A pale edge keeps closed eyes visible on a dark face.
      <>
        <path d={d} stroke="#fff" stroke-width="6" />
        <path d={d} stroke={INK} stroke-width="3" />
      </>
    )
    return (
      <g fill="none" stroke-linecap="round">
        {line(`M40 46 q7 ${bend} 14 0`)}
        {line(`M66 46 q7 ${bend} 14 0`)}
      </g>
    )
  }
  const lift = mood === 'think' ? -4 : 0
  return (
    <g class="eyes">
      {[47, 73].map((x) => (
        <g key={x}>
          <circle cx={x} cy="46" r="9" fill="#fff" />
          <circle cx={x + 1} cy={46 + lift} r="4.5" fill={INK} />
          <circle cx={x + 2.5} cy={44 + lift} r="1.5" fill="#fff" />
        </g>
      ))}
      {mood === 'sulk' && (
        <g stroke={INK} stroke-width="3" stroke-linecap="round">
          <path d="M38 34 l17 7" />
          <path d="M82 34 l-17 7" />
        </g>
      )}
    </g>
  )
}

/** Rewards, placed the same way on every friend: each head is centred at (60, 50). */
function Outfits({ badges }: { badges: string[] }) {
  const crowned = badges.includes('all-lessons')
  const graduated = badges.includes('a0-passed')
  return (
    <>
      {badges.includes('streak-7') && (
        <g data-outfit="sunglasses" fill={INK}>
          <rect x="35" y="39" width="22" height="14" rx="6" />
          <rect x="63" y="39" width="22" height="14" rx="6" />
          <rect x="55" y="43" width="10" height="3" />
        </g>
      )}
      {badges.includes('first-stamp') && !graduated && !crowned && (
        <g data-outfit="cap">
          <path d="M30 30 q30 -34 60 0 z" fill="#e5484d" />
          <rect x="78" y="25" width="26" height="6" rx="3" fill="#c13338" />
        </g>
      )}
      {graduated && !crowned && (
        <g data-outfit="grad-hat" fill={INK}>
          <path d="M60 4 l38 13 l-38 13 l-38 -13 z" />
          <rect x="42" y="22" width="36" height="12" />
          <path d="M92 19 v18" stroke="#f2a900" stroke-width="3" />
          <circle cx="92" cy="39" r="4" fill="#f2a900" />
        </g>
      )}
      {crowned && (
        <g data-outfit="crown">
          <path d="M36 24 l4 -20 l12 12 l8 -15 l8 15 l12 -12 l4 20 z" fill="#f2a900" stroke="#c98800" stroke-width="2" />
          <circle cx="60" cy="17" r="3" fill="#e5484d" />
        </g>
      )}
      {badges.includes('week-5') && (
        <g data-outfit="headphones" fill="#5b4bd6">
          <path d="M22 50 a38 38 0 0 1 76 0" fill="none" stroke="#5b4bd6" stroke-width="5" />
          <rect x="16" y="44" width="12" height="22" rx="6" />
          <rect x="92" y="44" width="12" height="22" rx="6" />
        </g>
      )}
      {badges.includes('points-500') && (
        <g data-outfit="scarf" fill="#e5484d">
          <path d="M34 80 q26 14 52 0 l-3 9 q-23 11 -46 0 z" />
          <path d="M72 88 l9 20 l-11 3 l-5 -20 z" />
        </g>
      )}
      {badges.includes('streak-30') && (
        <g data-outfit="medal">
          <path d="M50 84 l10 16 l10 -16" fill="none" stroke="#1d6fd6" stroke-width="4" />
          <circle cx="60" cy="104" r="8" fill="#f2a900" stroke="#c98800" stroke-width="2" />
        </g>
      )}
    </>
  )
}

/** One friend, drawn with a mood and the outfits of the earned badges. */
export function MascotArt(props: { id: MascotId; mood: Mood; badges: string[]; label: string; shape?: Shape | null; act?: Act | null }) {
  const { id, mood, badges, label, shape, act } = props
  const { body, mouth, talk } = BODIES[id]
  return (
    <svg class={`mascot mascot-${mood}${shape ? ' talking' : ''}${act ? ` act-${act}` : ''}`} data-mascot={id} data-act={act ?? undefined} viewBox="0 0 120 130" role="img" aria-label={label}>
      {body}
      <Eyes mood={mood} />
      {shape ? <g data-shape={shape}>{talk(shape)}</g> : mouth(mood === 'cheer')}
      <Outfits badges={badges} />
      {act === 'power' && <g data-power={id}>{POWERS[id]}</g>}
      {shape && (
        <g class="waves" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round">
          <path d="M104 52 q6 8 0 16" />
          <path d="M111 46 q11 14 0 28" />
        </g>
      )}
      {mood === 'think' && <text x="98" y="30" font-size="26" fill="currentColor">?</text>}
      {mood === 'sleep' && <text x="94" y="28" font-size="18" fill="currentColor">Zz</text>}
    </svg>
  )
}

/** Today's friend, or the one the learner chose. `burst` counts the taps that call up its power. */
export function Mascot({ mood, badges, burst = 0 }: { mood: Mood; badges: string[]; burst?: number }) {
  const { deps, settings, tr, talk } = useApp()
  const id = chosenMascot(settings.mascot, localDate(deps.now()))
  const { shape } = useMouth(talk, settings.motion)
  const [boosted, setBoosted] = useState(false)
  useEffect(() => {
    if (!burst) return
    setBoosted(true)
    const timer = setTimeout(() => setBoosted(false), ACT_MS)
    return () => clearTimeout(timer)
  }, [burst])
  // A sleeping buddy wakes up to speak.
  const face = shape && mood === 'sleep' ? 'happy' : mood
  const free = settings.motion && !shape && mood === 'happy' && !reducedMotion()
  const act = useAct(free && id !== 'nova')
  const label = tr(`mascot_${id}`)
  if (id === 'nova') {
    const moving = settings.motion && !reducedMotion()
    const flat = <MascotArt id="robot" mood={face} badges={badges} label={label} shape={shape} />
    return <Nova label={label} shape={shape} moving={moving} burst={burst} power={boosted} talk={talk} fallback={flat} />
  }
  return <MascotArt id={id} mood={face} badges={badges} label={label} shape={shape} act={boosted ? 'power' : act} />
}

/** What the buddy says when tapped, in the language being learnt: hello and thank you. */
const HELLO: Record<TargetLang, string> = {
  hi: 'नमस्ते! धन्यवाद!',
  en: 'Hello! Thank you!',
  ta: 'வணக்கம்! நன்றி!',
  ml: 'നമസ്കാരം! നന്ദി!',
  te: 'నమస్కారం! ధన్యవాదాలు!',
  kn: 'ನಮಸ್ಕಾರ! ಧನ್ಯವಾದ!',
  de: 'Hallo! Danke!',
  fr: 'Bonjour ! Merci !',
}

/** A buddy that answers a tap: a sound, its power, and a greeting. */
export function TapBuddy({ mood, badges }: { mood: Mood; badges: string[] }) {
  const { settings, course, speak, tr } = useApp()
  const [burst, setBurst] = useState(0)

  function tap() {
    setBurst((n) => n + 1)
    playSfx('power', settings.sound)
    if (!course) return
    const native = HELLO[settings.target]
    const line = { id: 'buddy-hello', native, roman: '', register: 'neutral' as const, pron: '', meaning: '', verified: false, accept: [] }
    void speak(line, course.course.ttsTag, settings.voiceRate)
  }

  return (
    <button class="buddy-tap" aria-label={tr('buddy_tap')} onClick={tap}>
      <Mascot mood={mood} badges={badges} burst={burst} />
    </button>
  )
}
