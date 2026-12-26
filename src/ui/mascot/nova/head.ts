/** The shape of Nova's head, so the face parts can sit exactly on the skin. */
const SX = 0.8
const SY = 1
const SZ = 0.86

const bell = (value: number, centre: number, width: number) => Math.exp(-(((value - centre) / width) ** 2))

/** Nose, brow ridge, eye hollows, cheeks and chin, as pushes towards the viewer. */
function relief(x: number, y: number): number {
  const side = Math.abs(x)
  return (
    0.115 * bell(x, 0, 0.072) * bell(y, -0.19, 0.13) +
    0.055 * bell(x, 0, 0.06) * bell(y, -0.02, 0.17) +
    0.035 * bell(y, 0.25, 0.08) * bell(side, 0.28, 0.24) -
    0.085 * bell(side, 0.29, 0.13) * bell(y, 0.07, 0.085) +
    0.03 * bell(side, 0.44, 0.16) * bell(y, -0.14, 0.14) +
    0.045 * bell(x, 0, 0.2) * bell(y, -0.8, 0.1)
  )
}

/** How much narrower the head gets towards the chin. */
const taper = (unitY: number) => Math.max(0, -unitY) ** 2

/** Turns a point of a plain ball into a point of the head. */
export function shapeHead(ux: number, uy: number, uz: number): [number, number, number] {
  const t = taper(uy)
  const x = ux * SX * (1 - 0.23 * t)
  const y = uy * SY
  let z = uz * SZ * (1 - 0.12 * t)
  if (uz > 0) z += relief(x, y) * uz
  return [x, y, z]
}

/** How far forward the skin of the face is at (x, y). */
export function surfaceZ(x: number, y: number): number {
  const uy = Math.max(-1, Math.min(1, y / SY))
  const t = taper(uy)
  const ux = x / (SX * (1 - 0.23 * t))
  const uz = Math.sqrt(Math.max(0, 1 - ux * ux - uy * uy))
  return uz * SZ * (1 - 0.12 * t) + relief(x, y) * uz
}
