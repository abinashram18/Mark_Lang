import type { ComponentChildren } from 'preact'
import type { MascotId } from './Mascot.tsx'
import type { Shape } from './talk.ts'

/**
 * What makes each friend itself. Every head is centred at (60, 50) with the eyes at (47, 46) and
 * (73, 46), so the same eyes and outfits fit them all. The box is 120 by 130.
 */
interface Body {
  body: ComponentChildren
  /** `open` for a big happy mouth. */
  mouth(open: boolean): ComponentChildren
  /** The mouth while speaking. */
  talk(shape: Shape): ComponentChildren
}

const smile = (y: number, color: string) => (open: boolean) =>
  open ? (
    <path d={`M48 ${y} q12 18 24 0 z`} fill={color} />
  ) : (
    <path d={`M50 ${y} q10 9 20 0`} fill="none" stroke={color} stroke-width="3" stroke-linecap="round" />
  )

/** An open mouth with a tongue, or closed lips, centred a little below the resting smile. */
const voice = (y: number, color: string) => (shape: Shape) => {
  if (shape === 'closed') {
    return <path d={`M51 ${y + 3} q9 4 18 0`} fill="none" stroke={color} stroke-width="3" stroke-linecap="round" />
  }
  const [rx, ry] = { half: [9, 4], wide: [10, 8], round: [6, 7] }[shape]
  return (
    <>
      <ellipse cx="60" cy={y + 5} rx={rx} ry={ry} fill={color} />
      <ellipse cx="60" cy={y + 5 + ry * 0.5} rx={rx * 0.6} ry={ry * 0.4} fill="#f27a8a" />
    </>
  )
}

export const BODIES: Record<MascotId, Body> = {
  // A friendly ghost with rosy cheeks.
  ghost: {
    body: (
      <>
        <path d="M22 58 a38 44 0 0 1 76 0 v62 l-13 -9 l-12 10 l-13 -10 l-13 10 l-12 -10 l-13 9 z" fill="#f6f3ff" stroke="#7c6fd0" stroke-width="3" stroke-linejoin="round" />
        <path d="M24 76 q-14 2 -16 16 q10 -6 18 -4 z M96 76 q14 2 16 16 q-10 -6 -18 -4 z" fill="#f6f3ff" stroke="#7c6fd0" stroke-width="3" />
        <circle cx="37" cy="62" r="6" fill="#ffb3c7" />
        <circle cx="83" cy="62" r="6" fill="#ffb3c7" />
      </>
    ),
    mouth: smile(65, '#4b3f9e'),
    talk: voice(65, '#4b3f9e'),
  },
  // A lamp genie with a turban, rising out of an old brass lamp.
  genie: {
    body: (
      <>
        <path d="M44 78 q-10 22 14 26 q16 4 4 14 q30 -8 20 -22 q-6 -8 -4 -18 z" fill="#49a7c9" />
        <path d="M34 118 q26 -12 50 0 l14 -8 q4 -2 3 3 l-11 11 q-30 12 -56 0 q-14 4 -14 -6 q2 -8 14 0 z" fill="#f2a900" stroke="#b97f00" stroke-width="2" />
        <circle cx="60" cy="52" r="33" fill="#63bedd" />
        <path d="M26 34 q4 -30 34 -30 q30 0 34 30 q-34 -16 -68 0 z" fill="#6b3fa0" />
        <path d="M32 22 q28 -8 56 4 M42 11 q22 0 40 12" fill="none" stroke="#8b5cc4" stroke-width="4" />
        <circle cx="60" cy="22" r="6" fill="#2bd4a8" stroke="#f2a900" stroke-width="2" />
        <circle cx="27" cy="62" r="5" fill="none" stroke="#f2a900" stroke-width="3" />
        <path d="M50 80 q10 12 20 0 q-4 16 -10 18 q-8 -4 -10 -18 z" fill="#2c2440" />
      </>
    ),
    mouth: smile(64, '#1d4e63'),
    talk: voice(64, '#1d4e63'),
  },
  // A masked fruit bat.
  bat: {
    body: (
      <>
        <path d="M34 74 q-30 -12 -32 20 q10 -8 14 2 q8 -8 12 4 q6 -8 12 0 z M86 74 q30 -12 32 20 q-10 -8 -14 2 q-8 -8 -12 4 q-6 -8 -12 0 z" fill="#4a3361" />
        <ellipse cx="60" cy="94" rx="24" ry="27" fill="#7a4f35" />
        <ellipse cx="60" cy="100" rx="14" ry="17" fill="#f0a94e" />
        <path d="M28 34 l-6 -30 l28 16 z M92 34 l6 -30 l-28 16 z" fill="#7a4f35" />
        <path d="M30 26 l-3 -15 l14 9 z M90 26 l3 -15 l-14 9 z" fill="#e89aa8" />
        <circle cx="60" cy="50" r="35" fill="#8b5c3e" />
        <path d="M27 40 q14 -10 33 2 q19 -12 33 -2 q-2 20 -20 20 q-9 0 -13 -7 q-4 7 -13 7 q-18 0 -20 -20 z" fill="#4a3361" />
        <ellipse cx="60" cy="68" rx="15" ry="11" fill="#c58a63" />
        <ellipse cx="60" cy="63" rx="5" ry="3.5" fill="#1c1c28" />
        <path d="M50 120 v6 M70 120 v6" stroke="#4a3361" stroke-width="4" stroke-linecap="round" />
      </>
    ),
    mouth: (open) => (
      <>
        {smile(70, '#3a1f12')(open)}
        <path d="M54 73 l2 5 l2 -5 z M62 73 l2 5 l2 -5 z" fill="#fff" />
      </>
    ),
    talk: (shape) => (
      <>
        {voice(70, '#3a1f12')(shape)}
        <path d="M54 71 l2 5 l2 -5 z M62 71 l2 5 l2 -5 z" fill="#fff" />
      </>
    ),
  },
  // A young flying hero with goggles pushed up and a lightning badge.
  flyer: {
    body: (
      <>
        <path d="M36 80 q-24 14 -30 44 q18 -8 30 -2 q4 -22 16 -34 z M84 80 q22 10 30 30 q-16 -6 -28 0 q-4 -16 -12 -24 z" fill="#ff7a1a" />
        <path d="M38 82 q22 -10 44 0 l-6 34 h-32 z" fill="#5b3fb5" />
        <path d="M64 86 l-12 17 h8 l-4 13 l14 -19 h-8 z" fill="#ffd21f" />
        <path d="M46 116 v10 M74 116 v10" stroke="#3d2a80" stroke-width="9" stroke-linecap="round" />
        <circle cx="60" cy="50" r="34" fill="#c98d5e" />
        <path d="M26 46 q-2 -34 34 -32 q28 -4 36 16 l-4 14 q-6 -16 -18 -16 q-24 8 -48 18 z" fill="#2b1d17" />
        <path d="M30 27 q30 -12 60 0" fill="none" stroke="#3b3b46" stroke-width="5" />
        <circle cx="47" cy="24" r="8" fill="#7be0c3" stroke="#3b3b46" stroke-width="3" />
        <circle cx="73" cy="24" r="8" fill="#7be0c3" stroke="#3b3b46" stroke-width="3" />
        <circle cx="36" cy="62" r="5" fill="#e07a6a" opacity="0.6" />
        <circle cx="84" cy="62" r="5" fill="#e07a6a" opacity="0.6" />
      </>
    ),
    mouth: smile(64, '#6b2b1c'),
    talk: voice(64, '#6b2b1c'),
  },
  // An explorer ant with long feelers.
  ant: {
    body: (
      <>
        <path d="M42 88 l-22 -4 l-8 10 M42 100 l-20 6 l-4 14 M46 110 l-10 8 v10 M78 88 l22 -4 l8 10 M78 100 l20 6 l4 14 M74 110 l10 8 v10" fill="none" stroke="#5a2417" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" />
        <ellipse cx="60" cy="108" rx="20" ry="17" fill="#8f3522" />
        <ellipse cx="60" cy="86" rx="14" ry="12" fill="#a8412b" />
        <path d="M44 20 q-6 -16 -22 -12 M76 20 q6 -16 22 -12" fill="none" stroke="#5a2417" stroke-width="4" stroke-linecap="round" />
        <circle cx="22" cy="8" r="6" fill="#f2a900" />
        <circle cx="98" cy="8" r="6" fill="#f2a900" />
        <ellipse cx="60" cy="50" rx="37" ry="34" fill="#c2503a" />
        <ellipse cx="50" cy="27" rx="12" ry="7" fill="#d97560" />
        <path d="M46 72 q-6 8 2 12 M74 72 q6 8 -2 12" fill="none" stroke="#5a2417" stroke-width="4" stroke-linecap="round" />
      </>
    ),
    mouth: smile(62, '#3a130b'),
    talk: voice(62, '#3a130b'),
  },
  // A dented little space robot.
  robot: {
    body: (
      <>
        <rect x="34" y="84" width="52" height="34" rx="10" fill="#8fa0b5" />
        <circle cx="48" cy="100" r="5" fill="#2bd4a8" />
        <circle cx="62" cy="100" r="5" fill="#f2a900" />
        <circle cx="76" cy="100" r="5" fill="#e5484d" />
        <path d="M44 118 v8 M76 118 v8" stroke="#5d6b7e" stroke-width="10" stroke-linecap="round" />
        <path d="M60 17 v-9" stroke="#5d6b7e" stroke-width="4" />
        <circle cx="60" cy="7" r="6" fill="#e5484d" />
        <rect x="17" y="40" width="9" height="22" rx="4" fill="#5d6b7e" />
        <rect x="94" y="40" width="9" height="22" rx="4" fill="#5d6b7e" />
        <rect x="24" y="16" width="72" height="68" rx="24" fill="#c9d4e2" stroke="#5d6b7e" stroke-width="3" />
        <rect x="32" y="32" width="56" height="28" rx="14" fill="#263347" />
        <path d="M80 70 l8 -6" stroke="#8fa0b5" stroke-width="3" stroke-linecap="round" />
      </>
    ),
    mouth: (open) => (
      <g>
        <rect x="46" y="66" width="28" height={open ? 13 : 7} rx="3" fill="#263347" />
        <path d={`M53 66 v${open ? 13 : 7} M60 66 v${open ? 13 : 7} M67 66 v${open ? 13 : 7}`} stroke="#c9d4e2" stroke-width="2" />
      </g>
    ),
    // A speaker grille: the bars jump with the voice.
    talk: (shape) => {
      const tall = { closed: [3, 3, 3], half: [6, 10, 6], wide: [12, 16, 12], round: [10, 7, 10] }[shape]
      return (
        <g fill="#2bd4a8">
          <rect x="44" y="63" width="32" height="18" rx="4" fill="#263347" />
          {tall.map((h, i) => (
            <rect key={i} x={50 + i * 8} y={72 - h / 2} width="4" height={h} rx="2" />
          ))}
        </g>
      )
    },
  },
  // A small dragon who has not quite learned to fly.
  dragon: {
    body: (
      <>
        <path d="M36 82 q-28 -18 -32 6 q8 -2 10 6 q8 -4 12 6 z M84 82 q28 -18 32 6 q-8 -2 -10 6 q-8 -4 -12 6 z" fill="#c2451f" />
        <path d="M76 112 q28 14 36 -8 l-4 -2 l8 -6 l2 12 l-3 -1 q-8 30 -44 16 z" fill="#e8743b" />
        <ellipse cx="60" cy="98" rx="26" ry="24" fill="#e8743b" />
        <ellipse cx="60" cy="102" rx="15" ry="17" fill="#ffe0a3" />
        <path d="M50 98 h20 M50 106 h20" stroke="#e8b96a" stroke-width="2" />
        <path d="M36 26 l-8 -22 l22 12 z M84 26 l8 -22 l-22 12 z" fill="#ffe0a3" />
        <circle cx="60" cy="48" r="34" fill="#f08a4b" />
        <path d="M52 17 l8 -13 l8 13 z" fill="#c2451f" />
        <ellipse cx="60" cy="68" rx="22" ry="15" fill="#f7a468" />
        <circle cx="53" cy="62" r="2.5" fill="#7a2c10" />
        <circle cx="67" cy="62" r="2.5" fill="#7a2c10" />
        <path d="M46 122 v5 M74 122 v5" stroke="#c2451f" stroke-width="8" stroke-linecap="round" />
      </>
    ),
    mouth: smile(70, '#7a2c10'),
    talk: voice(70, '#7a2c10'),
  },
  // The first friend: an original green parrot.
  parrot: {
    body: (
      <>
        <path d="M52 108 q-6 16 -18 18 q14 2 26 -10 z" fill="#0f6e8a" />
        <ellipse cx="60" cy="92" rx="30" ry="30" fill="#0f8a5f" />
        <ellipse cx="62" cy="96" rx="18" ry="20" fill="#f7d774" />
        <path class="wing" d="M32 80 q-16 20 2 34 q10 -14 8 -32 z" fill="#0b6e4c" />
        <circle cx="60" cy="50" r="38" fill="#18b07a" />
        <path d="M52 14 q4 -16 12 -12 q-4 6 -2 12 z" fill="#18b07a" />
        <path d="M64 13 q12 -12 18 -4 q-9 2 -12 9 z" fill="#f2a900" />
        <path d="M50 120 v6 M70 120 v6" stroke="#e07a00" stroke-width="4" stroke-linecap="round" />
      </>
    ),
    mouth: (open) => (
      <>
        <path d="M50 58 q10 -8 20 0 q-2 14 -10 18 q-8 -4 -10 -18 z" fill="#f25c3b" />
        <path d={open ? 'M54 74 q6 12 12 0 q-6 4 -12 0z' : 'M55 69 q5 4 10 0'} fill="#c63b22" stroke="#c63b22" stroke-width="2" />
      </>
    ),
    // The upper beak stays; the lower one drops.
    talk: (shape) => {
      const drop = { closed: 0, half: 6, wide: 12, round: 9 }[shape]
      return (
        <>
          <path d={`M52 70 q8 ${8 + drop} 16 0 q-8 ${drop / 2} -16 0 z`} fill="#c63b22" />
          <path d="M50 58 q10 -8 20 0 q-2 14 -10 18 q-8 -4 -10 -18 z" fill="#f25c3b" />
        </>
      )
    },
  },
}
