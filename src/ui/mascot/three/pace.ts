/** `cost` is how long one picture takes to draw, in milliseconds. */
export function pace(cost: number, screenRatio: number, speaking: boolean): { wait: number; ratio: number } {
  const slow = cost > 24
  // Drawing may use a fifth of the time at most, so taps and scrolling stay quick.
  // While talking the lips matter more, so it may use more than half for those few seconds.
  return { wait: Math.max(30, cost * (speaking ? 1.6 : 5)), ratio: Math.min(slow ? 1 : 2, screenRatio) }
}
