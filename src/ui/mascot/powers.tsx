import type { ComponentChildren } from 'preact'
import type { MascotId } from './Mascot.tsx'

/** A small four-pointed sparkle. */
const spark = (x: number, y: number, color: string) => (
  <path key={`${x}-${y}`} class="spark" d={`M${x} ${y - 7} l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 z`} fill={color} />
)

/** What appears while each friend uses its power. The movement itself is in theme.css. */
export const POWERS: Record<MascotId, ComponentChildren> = {
  // Fades away and comes back, leaving sparkles.
  ghost: [spark(12, 34, '#b9a8ff'), spark(108, 60, '#b9a8ff'), spark(104, 16, '#ffb3c7')],
  // Magic from the lamp.
  genie: [spark(12, 84, '#f2a900'), spark(106, 80, '#2bd4a8'), spark(100, 20, '#f2a900'), spark(18, 24, '#c58bff')],
  // Echo rings, as a bat finds its way.
  bat: (
    <g class="rings" fill="none" stroke="#b08ae0" stroke-width="2.5">
      <circle cx="60" cy="56" r="44" />
      <circle cx="60" cy="56" r="54" />
    </g>
  ),
  // Flies up, with wind behind.
  flyer: (
    <g class="wind" stroke="#7fc8ff" stroke-width="3" stroke-linecap="round">
      <path d="M22 112 v16 M38 122 v8 M82 122 v8 M98 112 v16" />
    </g>
  ),
  // Shrinks to nothing and grows huge.
  ant: [spark(14, 60, '#f2a900'), spark(106, 60, '#f2a900')],
  // Electric bolts from the antenna.
  robot: (
    <g class="bolts" fill="#ffd21f">
      <path d="M44 2 l-9 10 h6 l-5 10 l13 -13 h-6 l5 -7 z" />
      <path d="M78 2 l9 10 h-6 l5 10 l-13 -13 h6 l-5 -7 z" />
    </g>
  ),
  // A puff of fire.
  dragon: (
    <g class="flame">
      <path d="M78 70 q18 -12 40 -6 q-8 4 -6 8 q8 0 8 4 q-10 2 -8 8 q-18 4 -34 -10 z" fill="#ff7a1a" />
      <path d="M80 70 q14 -6 26 -2 q-6 3 -4 6 q-12 3 -22 -2 z" fill="#ffd21f" />
    </g>
  ),
  // Sings.
  parrot: (
    <g class="notes" fill="currentColor" font-size="20">
      <text x="92" y="34">♪</text>
      <text x="102" y="60">♫</text>
      <text x="10" y="40">♪</text>
    </g>
  ),
}
