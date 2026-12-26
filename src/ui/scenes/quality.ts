/**
 * How finely and how often the scene is drawn, from best to lightest. `scale` is screen pixels
 * per CSS pixel; `wait` is the least time between two pictures, where 0 means every frame.
 */
export const LEVELS = [
  { scale: 1.25, wait: 0 },
  { scale: 1, wait: 0 },
  { scale: 0.8, wait: 30 },
  { scale: 0.6, wait: 30 },
] as const

/** A frame that takes longer than this, on average, means the phone is falling behind. */
const SLOW_MS = 24

/** The level to use next, given how long frames have been taking. It only ever steps down. */
export function settle(level: number, frameMs: number): number {
  return frameMs > SLOW_MS ? Math.min(level + 1, LEVELS.length - 1) : level
}
