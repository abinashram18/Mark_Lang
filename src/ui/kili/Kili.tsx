export type Mood = 'happy' | 'cheer' | 'think' | 'sulk' | 'sleep'

const INK = '#1c1c28'

function Eyes({ mood }: { mood: Mood }) {
  if (mood === 'cheer' || mood === 'sleep') {
    const bend = mood === 'cheer' ? -7 : 5
    return (
      <g fill="none" stroke={INK} stroke-width="3" stroke-linecap="round">
        <path d={`M40 46 q7 ${bend} 14 0`} />
        <path d={`M66 46 q7 ${bend} 14 0`} />
      </g>
    )
  }
  const lift = mood === 'think' ? -4 : 0
  return (
    <g>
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

/** An original green parrot. Its outfit shows the badges the learner earned. */
export function Kili({ mood, badges }: { mood: Mood; badges: string[] }) {
  const crowned = badges.includes('all-lessons')
  const graduated = badges.includes('a0-passed')
  return (
    <svg class={`kili kili-${mood}`} viewBox="0 0 120 130" role="img" aria-label="Kili">
      <path d="M52 108 q-6 16 -18 18 q14 2 26 -10 z" fill="#0f6e8a" />
      <ellipse cx="60" cy="92" rx="30" ry="30" fill="#0f8a5f" />
      <ellipse cx="62" cy="96" rx="18" ry="20" fill="#f7d774" />
      <path class="wing" d="M32 80 q-16 20 2 34 q10 -14 8 -32 z" fill="#0b6e4c" />
      <circle cx="60" cy="50" r="38" fill="#18b07a" />
      <path d="M52 14 q4 -16 12 -12 q-4 6 -2 12 z" fill="#18b07a" />
      <path d="M64 13 q12 -12 18 -4 q-9 2 -12 9 z" fill="#f2a900" />
      <Eyes mood={mood} />
      <path d="M50 58 q10 -8 20 0 q-2 14 -10 18 q-8 -4 -10 -18 z" fill="#f25c3b" />
      <path d={mood === 'cheer' ? 'M54 74 q6 12 12 0 q-6 4 -12 0z' : 'M55 69 q5 4 10 0'} fill="#c63b22" stroke="#c63b22" stroke-width="2" />
      <g stroke="#e07a00" stroke-width="4" stroke-linecap="round">
        <path d="M50 120 v6" />
        <path d="M70 120 v6" />
      </g>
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
      {mood === 'think' && <text x="98" y="30" font-size="26" fill={INK}>?</text>}
      {mood === 'sleep' && <text x="94" y="28" font-size="18" fill={INK}>Zz</text>}
    </svg>
  )
}
