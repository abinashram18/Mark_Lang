/** The parts every 3D friend is made from: surfaces, eyes, mouths, coats and rewards. */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Group,
  InstancedMesh,
  Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  type MeshPhysicalMaterialParameters,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three'
import type { Lips } from '../visemes.ts'

export const physical = (color: string, more: MeshPhysicalMaterialParameters = {}) =>
  new MeshPhysicalMaterial({ color, roughness: 0.45, ...more })
export const metal = (color: string, roughness = 0.22) => physical(color, { metalness: 1, roughness, clearcoat: 0.6 })
export const glowing = (color: string, power = 1.4) =>
  new MeshStandardMaterial({ color: '#101820', emissive: new Color(color), emissiveIntensity: power })

export function mesh(geometry: BufferGeometry, material: Material, x = 0, y = 0, z = 0): Mesh {
  const made = new Mesh(geometry, material)
  made.position.set(x, y, z)
  return made
}

/** A stretched ball, the base of most heads and bodies. */
export interface Ball {
  x: number
  y: number
  z: number
  rx: number
  ry: number
  rz: number
}

export const ball = (x: number, y: number, z: number, rx: number, ry = rx, rz = rx): Ball => ({ x, y, z, rx, ry, rz })

export function ballMesh(shape: Ball, material: Material, detail = 48): Mesh {
  const made = mesh(new SphereGeometry(1, detail, Math.round(detail * 0.75)), material, shape.x, shape.y, shape.z)
  made.scale.set(shape.rx, shape.ry, shape.rz)
  return made
}

/** How far forward the front of a ball is at (x, y). */
export function frontOf(shape: Ball): (x: number, y: number) => number {
  return (x, y) => shape.z + shape.rz * Math.sqrt(Math.max(0, 1 - ((x - shape.x) / shape.rx) ** 2 - ((y - shape.y) / shape.ry) ** 2))
}

/** A smooth limb, horn or tail through the points, thinning from `from` to `to`. */
export function limb(points: [number, number, number][], from: number, to: number, material: Material): Mesh {
  const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)))
  const along = 40
  const around = 14
  const geometry = new TubeGeometry(curve, along, 1, around)
  const at = geometry.attributes.position
  const point = new Vector3()
  for (let i = 0; i <= along; i++) {
    const centre = curve.getPointAt(i / along)
    const radius = from + (to - from) * (i / along)
    for (let j = 0; j <= around; j++) {
      const n = i * (around + 1) + j
      point.fromBufferAttribute(at, n).sub(centre).multiplyScalar(radius).add(centre)
      at.setXYZ(n, point.x, point.y, point.z)
    }
  }
  geometry.computeVertexNormals()
  const made = new Mesh(geometry, material)
  // Round off both ends.
  const cap = (p: [number, number, number], radius: number) => made.add(mesh(new SphereGeometry(radius, 14, 12), material, ...p))
  cap(points[0], from)
  cap(points.at(-1)!, to)
  return made
}

/**
 * Covers a ball with many small pieces lying downwards: fur, feathers or scales.
 * `keep` leaves bare places such as the face.
 */
export function coat(
  shape: Ball,
  count: number,
  piece: BufferGeometry,
  material: Material,
  shades: string[],
  keep: (p: Vector3) => boolean = () => true,
  lift = 0.35,
): InstancedMesh {
  const places: { at: Vector3; way: Vector3 }[] = []
  // A golden spiral spreads the pieces evenly, the same every time.
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) / count) * 2
    const r = Math.sqrt(1 - y * y)
    const turn = i * 2.39996
    const n = new Vector3(Math.cos(turn) * r, y, Math.sin(turn) * r)
    const at = new Vector3(shape.x + n.x * shape.rx, shape.y + n.y * shape.ry, shape.z + n.z * shape.rz)
    if (!keep(at)) continue
    const normal = new Vector3(n.x / shape.rx, n.y / shape.ry, n.z / shape.rz).normalize()
    const down = new Vector3(0, -1, 0).addScaledVector(normal, normal.y).normalize()
    places.push({ at, way: down.lerp(normal, lift).normalize() })
  }
  const made = new InstancedMesh(piece, material, places.length)
  const turn = new Quaternion()
  const size = new Vector3(1, 1, 1)
  const matrix = new Matrix4()
  places.forEach(({ at, way }, i) => {
    turn.setFromUnitVectors(new Vector3(0, 1, 0), way)
    const grow = 0.8 + ((i * 7) % 11) / 25
    made.setMatrixAt(i, matrix.compose(at, turn, size.setScalar(grow)))
    made.setColorAt(i, new Color(shades[(i * 13) % shades.length]))
  })
  return made
}

export const hair = (length: number, width = 0.011) => new ConeGeometry(width, length, 3).translate(0, length / 2, 0)
export const leaf = (length: number, width: number) =>
  new SphereGeometry(1, 8, 6).scale(width / 2, length / 2, width / 9).translate(0, length / 3, 0)

export interface Eye {
  ball: Object3D
  upper: Mesh
  lower: Mesh
}

/** A glossy eye with its two lids. */
export function eye(at: [number, number, number], radius: number, iris: string, lid: Material, shine = 0.35, white = '#e8e6e2'): Eye {
  const orb = new Group()
  orb.position.set(...at)
  orb.add(mesh(new SphereGeometry(radius, 32, 24), physical(white, { roughness: 0.12, clearcoat: 1 })))
  const disc = (r: number, material: Material, z: number, x = 0, y = 0) => orb.add(mesh(new CircleGeometry(r, 32), material, x, y, z))
  disc(radius * 0.56, new MeshStandardMaterial({ color: iris, emissive: new Color(iris), emissiveIntensity: shine, roughness: 0.2 }), radius * 1.005)
  disc(radius * 0.28, new MeshBasicMaterial({ color: '#06070a' }), radius * 1.02)
  disc(radius * 0.11, new MeshBasicMaterial({ color: '#ffffff' }), radius * 1.035, radius * 0.19, radius * 0.19)
  const half = (top: boolean) => {
    const made = mesh(new SphereGeometry(radius * 1.13, 32, 16, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2), lid, ...at)
    made.rotation.x = top ? -0.62 : 0.62
    return made
  }
  return { ball: orb, upper: half(true), lower: half(false) }
}

/** `closed` goes from 0 (awake) to 1 (shut); `wide` opens them further. */
export function lids({ upper, lower }: Eye, closed: number, wide = 0): void {
  upper.rotation.x = -0.62 - wide + closed * (0.72 + wide)
  lower.rotation.x = 0.62 + wide - closed * (0.56 + wide)
}

const ALONG = 32
const AROUND = 10

/** A grid of points whose places change every frame. */
function sheet(rows: number, material: Material) {
  const geometry = new BufferGeometry()
  const positions = new Float32Array(ALONG * rows * 3)
  geometry.setAttribute('position', new BufferAttribute(positions, 3))
  const index: number[] = []
  for (let c = 0; c < ALONG - 1; c++) {
    for (let r = 0; r < rows - 1; r++) {
      const a = c * rows + r
      const b = a + rows
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  }
  geometry.setIndex(index)
  const made = new Mesh(geometry, material)
  made.frustumCulled = false
  return {
    mesh: made,
    place(at: (c: number, r: number) => [number, number, number]) {
      for (let c = 0; c < ALONG; c++) for (let r = 0; r < rows; r++) positions.set(at(c, r), (c * rows + r) * 3)
      geometry.attributes.position.needsUpdate = true
      geometry.computeVertexNormals()
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
    },
  }
}

interface MouthLook {
  y: number
  /** 1 is a mouth 0.46 wide. */
  size: number
  /** The front of the face at (x, y). */
  face: (x: number, y: number) => number
  lip: Material
  /** Lip thickness, 1 being usual. */
  thick?: number
  teeth?: boolean
}

/** Lips, teeth, tongue and the dark inside, all built from two curves. */
export function mouth({ y: centre, size: base, face, lip, thick = 1, teeth = true }: MouthLook) {
  lip.side = DoubleSide
  const flat = (color: string, roughness: number) => new MeshStandardMaterial({ color, roughness, side: DoubleSide })
  const upperLip = sheet(AROUND, lip)
  const lowerLip = sheet(AROUND, lip)
  const cavity = sheet(6, flat('#24070b', 0.9))
  const upperTeeth = sheet(3, flat('#ece9e2', 0.28))
  const lowerTeeth = sheet(3, flat('#ece9e2', 0.28))
  const tongueSheet = sheet(5, flat('#b04a58', 0.5))
  const group = new Group()
  group.name = 'mouth'
  group.add(cavity.mesh, tongueSheet.mesh, upperTeeth.mesh, lowerTeeth.mesh, upperLip.mesh, lowerLip.mesh)

  /** `smile` lifts the corners when nothing is being said. `grow` makes a bigger mouth for close-ups. */
  function set({ open, wide, press, bite, tongue }: Lips, smile: number, grow = 1) {
    const size = base * grow
    const rounded = Math.max(0, -wide)
    const half = 0.23 * size * (1 + 0.24 * Math.max(0, wide)) * (1 - 0.4 * rounded)
    const gap = 0.27 * size * open * (1 - press) * (1 - 0.12 * rounded)
    const u = (c: number) => (c / (ALONG - 1)) * 2 - 1
    const arch = (v: number) => (1 - v * v) ** (1 - 0.55 * rounded)
    const corner = (v: number) => centre + (smile + 0.014 * Math.max(0, wide)) * size * v * v
    const top = (v: number) => corner(v) + (gap * 0.24 + 0.018 * bite * size) * arch(v)
    const bottom = (v: number) => (bite > 0.5 ? top(v) - 0.01 * size : corner(v) - gap * 0.76 * arch(v))
    const pout = (v: number) => 0.075 * size * rounded * arch(v)
    const front = (x: number, y: number, lift: number) => face(x, y) + lift * size

    const lips = (piece: ReturnType<typeof sheet>, up: boolean) => {
      const full = (up ? 0.028 : 0.042) * size * thick * (1 - 0.3 * press) * (1 + 0.25 * rounded)
      piece.place((c, r) => {
        const v = u(c)
        const x = v * half
        const radius = full * (0.16 + 0.84 * arch(v) ** 0.55)
        const bow = up ? size * (-0.012 * Math.exp(-((v / 0.14) ** 2)) + 0.007 * Math.exp(-(((Math.abs(v) - 0.28) / 0.14) ** 2))) : 0
        const middle = up ? top(v) + radius * 0.85 + bow : bottom(v) - radius * 0.85
        const angle = (r / (AROUND - 1)) * Math.PI * 2
        return [x, middle + Math.sin(angle) * radius, front(x, middle, 0.012) + pout(v) + Math.cos(angle) * radius * 0.85]
      })
    }
    lips(upperLip, true)
    lips(lowerLip, false)

    /** A strip inside the mouth between two heights, so nothing can spill past the lips. */
    const strip = (piece: ReturnType<typeof sheet>, rows: number, across: number, lift: number, low: (v: number) => number, high: (v: number) => number) => {
      piece.place((c, r) => {
        const v = u(c) * across
        const x = v * half
        const from = low(v)
        const y = from + Math.max(0, high(v) - from) * (r / (rows - 1))
        return [x, y, front(x, y, lift) + pout(v) * 0.6]
      })
    }
    strip(cavity, 6, 1, 0.006, bottom, top)
    upperTeeth.mesh.visible = teeth && (gap > 0.012 || bite > 0.5)
    strip(upperTeeth, 3, 0.8, 0.012, (v) => Math.max(bottom(v), top(v) - 0.044 * size * arch(v)), top)
    lowerTeeth.mesh.visible = teeth && gap > 0.09 * size
    strip(lowerTeeth, 3, 0.7, 0.011, bottom, (v) => Math.min(top(v), bottom(v) + 0.028 * size * arch(v)))
    tongueSheet.mesh.visible = gap > 0.03 * size
    strip(tongueSheet, 5, 0.66, 0.009 + 0.006 * tongue, bottom, (v) => Math.min(top(v), bottom(v) + gap * (0.3 + 0.66 * tongue) * arch(v)))
  }
  return { group, set }
}

/** A soft round shadow on the floor, which makes the friend feel solid. */
export function shadow(y: number, radius: number): Mesh {
  const side = 64
  const pixels = new Uint8Array(side * side * 4)
  for (let i = 0; i < side * side; i++) {
    const d = Math.hypot((i % side) - side / 2 + 0.5, Math.floor(i / side) - side / 2 + 0.5) / (side / 2)
    pixels[i * 4 + 3] = Math.round(120 * Math.max(0, 1 - d) ** 1.6)
  }
  const map = new DataTexture(pixels, side, side, RGBAFormat)
  map.needsUpdate = true
  const made = mesh(new PlaneGeometry(radius * 2, radius * 2), new MeshBasicMaterial({ map, transparent: true, depthWrite: false }), 0, y, 0)
  made.rotation.x = -Math.PI / 2
  made.name = 'shadow'
  return made
}

/** Where rewards sit on a friend. */
export interface Anchor {
  head: Ball
  eyeX: number
  eyeY: number
  eyeZ: number
  neckY: number
  neckR: number
}

/** The things earned by learning, made to fit any friend. */
export function outfits(badges: string[], { head, eyeX, eyeY, eyeZ, neckY, neckR }: Anchor): Group {
  const all = new Group()
  const add = (name: string, ...parts: Object3D[]) => {
    const group = new Group()
    group.name = name
    group.add(...parts)
    all.add(group)
  }
  const top = head.y + head.ry
  const crowned = badges.includes('all-lessons')
  const graduated = badges.includes('a0-passed')
  if (badges.includes('streak-7')) {
    const glass = physical('#0b0d12', { metalness: 0.6, roughness: 0.08, clearcoat: 1 })
    const frame = metal('#d9b45a')
    const lens = (side: number) => {
      const disc = ballMesh(ball(side * eyeX, eyeY, eyeZ, 0.14, 0.11, 0.03), glass, 32)
      const rim = mesh(new TorusGeometry(0.14, 0.012, 8, 40), frame, side * eyeX, eyeY, eyeZ)
      rim.scale.y = 0.8
      return [disc, rim]
    }
    const bridge = mesh(new CylinderGeometry(0.01, 0.01, Math.max(0.02, eyeX * 2 - 0.26), 8), frame, 0, eyeY + 0.03, eyeZ)
    bridge.rotation.z = Math.PI / 2
    add('sunglasses', ...lens(-1), ...lens(1), bridge)
  }
  if (crowned) {
    const gold = metal('#e7b53c', 0.18)
    const parts: Object3D[] = [mesh(new CylinderGeometry(0.27, 0.25, 0.12, 40, 1, true), gold, 0, top + 0.03, 0)]
    for (let i = 0; i < 7; i++) {
      const turn = (i / 7) * Math.PI * 2
      parts.push(mesh(new ConeGeometry(0.06, 0.16, 12), gold, Math.sin(turn) * 0.25, top + 0.16, Math.cos(turn) * 0.25))
    }
    parts.push(mesh(new SphereGeometry(0.04, 16, 12), physical('#c0283a', { clearcoat: 1, roughness: 0.1 }), 0, top + 0.04, 0.27))
    gold.side = DoubleSide
    add('crown', ...parts)
  } else if (graduated) {
    const cloth = physical('#12141c', { roughness: 0.7, sheen: 0.6 })
    const board = mesh(new CylinderGeometry(0.52, 0.52, 0.045, 4), cloth, 0, top + 0.12, 0)
    board.rotation.y = Math.PI / 4
    board.scale.z = 0.8
    const cap = mesh(new CylinderGeometry(0.24, 0.27, 0.13, 32), cloth, 0, top + 0.02, 0)
    const gold = metal('#e7b53c', 0.3)
    add('grad-hat', board, cap, limb([[0, top + 0.13, 0], [0.26, top + 0.12, 0.14], [0.3, top - 0.08, 0.17]], 0.012, 0.012, gold), mesh(new SphereGeometry(0.035, 12, 10), gold, 0.3, top - 0.1, 0.17))
  } else if (badges.includes('first-stamp')) {
    const red = physical('#b3262f', { roughness: 0.6, sheen: 0.5 })
    const dome = mesh(new SphereGeometry(0.4, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, top - 0.14, 0)
    dome.scale.y = 0.6
    add('cap', dome, ballMesh(ball(0, top - 0.13, 0.42, 0.24, 0.025, 0.2), red, 24))
  }
  if (badges.includes('week-5')) {
    const shell = physical('#3b3f8f', { metalness: 0.5, roughness: 0.25, clearcoat: 1 })
    const reach = head.rx + 0.03
    const band = mesh(new TorusGeometry(reach, 0.028, 10, 60, Math.PI), shell, 0, head.y, head.z)
    const cup = (side: number) => {
      const made = mesh(new CylinderGeometry(0.14, 0.14, 0.1, 28), shell, side * reach, head.y - 0.02, head.z)
      made.rotation.z = Math.PI / 2
      return made
    }
    add('headphones', band, cup(-1), cup(1))
  }
  if (badges.includes('points-500')) {
    const wool = physical('#a81f2d', { roughness: 0.85, sheen: 1, sheenColor: new Color('#ff8a8a') })
    const ring = mesh(new TorusGeometry(neckR, 0.075, 14, 56), wool, 0, neckY, head.z)
    ring.rotation.x = Math.PI / 2 - 0.12
    add('scarf', ring, limb([[neckR * 0.5, neckY - 0.03, head.z + neckR * 0.9], [neckR * 0.62, neckY - 0.22, head.z + neckR + 0.04], [neckR * 0.6, neckY - 0.42, head.z + neckR]], 0.07, 0.05, wool))
  }
  if (badges.includes('streak-30')) {
    const ribbon = physical('#1d5fc4', { roughness: 0.6 })
    const z = head.z + neckR + 0.06
    const disc = mesh(new CylinderGeometry(0.11, 0.11, 0.035, 32), physical('#ffcc33', { metalness: 0.75, roughness: 0.3, clearcoat: 1, emissive: new Color('#5a3d00') }), 0, neckY - 0.37, z)
    disc.rotation.x = Math.PI / 2
    add('medal', limb([[-0.13, neckY - 0.02, z - 0.04], [0, neckY - 0.3, z]], 0.02, 0.02, ribbon), limb([[0.13, neckY - 0.02, z - 0.04], [0, neckY - 0.3, z]], 0.02, 0.02, ribbon), disc)
  }
  return all
}
