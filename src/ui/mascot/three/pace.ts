/**
 * `cost` is how long one picture takes to draw, in milliseconds. `close` is the big head on a
 * learning screen, where the lips must be crisp.
 */
export function pace(cost: number, screenRatio: number, speaking: boolean, close = false): { wait: number; ratio: number } {
  const slow = cost > 24
  // Drawing may use a fifth of the time at most, so taps and scrolling stay quick.
  // While talking the lips matter more, so it may use more than half for those few seconds.
  return { wait: speaking ? Math.max(16, cost * 1.6) : Math.max(30, cost * 5), ratio: Math.min(close ? (slow ? 1.5 : 2.5) : slow ? 1 : 2, screenRatio) }
}
