import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Material,
} from 'three'
import type { Lips } from '../visemes.ts'
import { surfaceZ } from './head.ts'

const ALONG = 40
const AROUND = 12
const CENTRE = -0.47

/** A grid of points whose places change every frame. */
function sheet(columns: number, rows: number, material: Material): { mesh: Mesh; place(at: (c: number, r: number) => [number, number, number]): void } {
  const geometry = new BufferGeometry()
  const positions = new Float32Array(columns * rows * 3)
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  const index: number[] = []
  for (let c = 0; c < columns - 1; c++) {
    for (let r = 0; r < rows - 1; r++) {
      const a = c * rows + r
      const b = a + rows
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  geometry.setIndex(index)
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  return {
    mesh,
    place(at) {
      for (let c = 0; c < columns; c++) {
        for (let r = 0; r < rows; r++) positions.set(at(c, r), (c * rows + r) * 3)
      }
      geometry.attributes.position.needsUpdate = true
      geometry.computeVertexNormals()
    },
  }
}

/** Lips, teeth, tongue and the dark inside, all built from two curves. */
export function createMouth() {
  const lip = new MeshPhysicalMaterial({ color: '#a4575c', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.3, side: DoubleSide })
  const inside = new MeshStandardMaterial({ color: '#2a0a0e', roughness: 0.9, side: DoubleSide })
  const teeth = new MeshStandardMaterial({ color: '#e9e6df', roughness: 0.3, side: DoubleSide })
  const tongue = new MeshStandardMaterial({ color: '#b04a55', roughness: 0.55, side: DoubleSide })

  const upperLip = sheet(ALONG, AROUND, lip)
  const lowerLip = sheet(ALONG, AROUND, lip)
  const cavity = sheet(ALONG, 6, inside)
  const upperTeeth = sheet(ALONG, 3, teeth)
  const lowerTeeth = sheet(ALONG, 3, teeth)
  const tongueSheet = sheet(ALONG, 5, tongue)
  const group = new Group()
  group.add(cavity.mesh, tongueSheet.mesh, upperTeeth.mesh, lowerTeeth.mesh, upperLip.mesh, lowerLip.mesh)

  /** `smile` lifts the corners a little when nothing is being said. */
  function set({ open, wide, press, bite, tongue: reach }: Lips, smile: number) {
    const rounded = Math.max(0, -wide)
    const half = 0.23 * (1 + 0.22 * Math.max(0, wide)) * (1 - 0.38 * rounded)
    const gap = 0.25 * open * (1 - press) * (1 - 0.15 * rounded)
    const u = (c: number) => (c / (ALONG - 1)) * 2 - 1
    // A round mouth is more like a circle than a pointed oval.
    const arch = (v: number) => (1 - v * v) ** (1 - 0.55 * rounded)
    const corner = (v: number) => CENTRE + (smile + 0.014 * Math.max(0, wide)) * v * v
    const top = (v: number) => corner(v) + (gap * 0.24 + 0.018 * bite) * arch(v)
    const bottom = (v: number) => (bite > 0.5 ? top(v) - 0.01 : corner(v) - gap * 0.76 * arch(v))
    const front = (x: number, y: number, lift: number) => surfaceZ(x, y) + lift
    const pout = (v: number) => 0.07 * rounded * arch(v)

    const lips = (piece: ReturnType<typeof sheet>, up: boolean) => {
      const thick = (up ? 0.028 : 0.043) * (1 - 0.3 * press) * (1 + 0.25 * rounded)
      piece.place((c, r) => {
        const v = u(c)
        const x = v * half
        const radius = thick * (0.16 + 0.84 * arch(v) ** 0.55)
        // The little dip in the middle of the top lip.
        const bow = up ? -0.012 * Math.exp(-((v / 0.14) ** 2)) + 0.007 * Math.exp(-(((Math.abs(v) - 0.28) / 0.14) ** 2)) : 0
        const middle = up ? top(v) + radius * 0.85 + bow : bottom(v) - radius * 0.85
        const angle = (r / (AROUND - 1)) * Math.PI * 2
        const y = middle + Math.sin(angle) * radius
        const tuck = !up && bite > 0.5 ? -0.012 : 0
        return [x, y, front(x, middle, 0.008 + pout(v) + tuck) + Math.cos(angle) * radius * 0.85]
      })
    }
    lips(upperLip, true)
    lips(lowerLip, false)

    /** A strip inside the mouth between two heights, so nothing can spill past the lips. */
    const strip = (piece: ReturnType<typeof sheet>, rows: number, reachAcross: number, lift: number, low: (v: number) => number, high: (v: number) => number) => {
      piece.place((c, r) => {
        const v = u(c) * reachAcross
        const x = v * half
        const from = low(v)
        const y = from + Math.max(0, high(v) - from) * (r / (rows - 1))
        return [x, y, front(x, y, lift + pout(v) * 0.6)]
      })
    }
    strip(cavity, 6, 1, 0.004, bottom, top)
    const showing = gap > 0.012 || bite > 0.5
    upperTeeth.mesh.visible = showing
    strip(upperTeeth, 3, 0.8, 0.01, (v) => Math.max(bottom(v), top(v) - 0.042 * arch(v)), top)
    lowerTeeth.mesh.visible = gap > 0.09
    strip(lowerTeeth, 3, 0.7, 0.009, bottom, (v) => Math.min(top(v), bottom(v) + 0.026 * arch(v)))
    tongueSheet.mesh.visible = gap > 0.03
    strip(tongueSheet, 5, 0.66, 0.007 + 0.006 * reach, bottom, (v) => Math.min(top(v), bottom(v) + gap * (0.3 + 0.66 * reach) * arch(v)))
  }

  set({ open: 0.02, wide: 0, press: 0, bite: 0, tongue: 0 }, 0.016)
  return { group, set }
}
