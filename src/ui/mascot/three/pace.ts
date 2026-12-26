/** `cost` is how long one picture takes to draw, in milliseconds. */
export function pace(cost: number, screenRatio: number): { wait: number; ratio: number } {
  const slow = cost > 24
  // Drawing may use a fifth of the time at most, so taps and scrolling stay quick.
  return { wait: Math.max(30, cost * 5), ratio: Math.min(slow ? 1 : 2, screenRatio) }
}
