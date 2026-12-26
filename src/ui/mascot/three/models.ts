/** The eight friends in 3D. Every one of them is an original character. */
import {
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three'
import type { MascotId } from '../Mascot.tsx'
import type { Lips } from '../visemes.ts'
import {
  type Anchor, type Ball, type Eye,
  ball, ballMesh, coat, eye, frontOf, glowing, hair, leaf, limb, mesh, metal, mouth, outfits, physical, shadow,
} from './kit.ts'

export interface Model {
  /** The whole friend; activities move this. */
  root: Group
  /** Turns to look around. */
  head: Group
  /** Everything below the head. */
  body: Group
  eyes: Eye[]
  /** The ball the face is built on, for a close-up. */
  skull: Ball
  mouth(lips: Lips, smile: number, grow?: number): void
  /** Its own movement: wings, tail, cape. `charge` rises and falls while the power is used. */
  move(time: number, charge: number): void
  /** The colour of its power. */
  aura: string
}

interface Built {
  eyes: Eye[]
  mouth(lips: Lips, smile: number, grow?: number): void
  move?(time: number, charge: number): void
  anchor: Anchor
  aura: string
}

type Builder = (head: Group, body: Group, root: Group) => Built

const pair = <T>(make: (side: number) => T): T[] => [make(-1), make(1)]

/** Eyes set into a head, a little sunk so the lids sit on the skin. */
function eyesOn(head: Group, shape: Ball, x: number, y: number, radius: number, iris: string, lid: Mesh['material'], shine?: number, white?: string) {
  const z = frontOf(shape)(x, y) - radius * 0.55
  return pair((side) => {
    const made = eye([side * x, y, z], radius, iris, Array.isArray(lid) ? lid[0] : lid, shine, white)
    head.add(made.ball, made.upper, made.lower)
    return made
  })
}

const eyeAnchor = (eyes: Eye[], radius: number) => ({ eyeX: Math.abs(eyes[1].ball.position.x), eyeY: eyes[1].ball.position.y, eyeZ: eyes[1].ball.position.z + radius + 0.05 })

/** A bat or dragon wing: thin skin stretched over three bones. */
function wing(side: number, skin: string, bone: string): Group {
  const made = new Group()
  const outline = new Shape()
  outline.moveTo(0, 0.05)
  outline.quadraticCurveTo(0.35, 0.55, 0.85, 0.42)
  outline.quadraticCurveTo(0.7, 0.22, 0.78, -0.08)
  outline.quadraticCurveTo(0.58, 0.06, 0.52, -0.26)
  outline.quadraticCurveTo(0.34, -0.06, 0.24, -0.34)
  outline.quadraticCurveTo(0.14, -0.14, 0, -0.18)
  const membrane = physical(skin, { roughness: 0.55, sheen: 0.8, sheenColor: new Color(skin).offsetHSL(0, 0, 0.25), side: DoubleSide, transparent: true, opacity: 0.96 })
  made.add(mesh(new ExtrudeGeometry(outline, { depth: 0.012, bevelEnabled: false, curveSegments: 24 }), membrane))
  const horn = physical(bone, { roughness: 0.4 })
  made.add(limb([[0, 0.05, 0.02], [0.36, 0.42, 0.04], [0.85, 0.42, 0.02]], 0.035, 0.008, horn))
  made.add(limb([[0.3, 0.37, 0.02], [0.52, -0.25, 0.02]], 0.018, 0.006, horn))
  made.add(limb([[0.18, 0.28, 0.02], [0.24, -0.33, 0.02]], 0.018, 0.006, horn))
  made.scale.x = side
  return made
}

const ghost: Builder = (head, body, root) => {
  const R = 0.78
  // A dome above a long sheet that ends in soft folds.
  const profile: Vector2[] = []
  for (let i = 0; i <= 24; i++) {
    const t = (i / 24) * (Math.PI / 2)
    profile.push(new Vector2(Math.max(0.001, Math.sin(t) * R), 0.32 + Math.cos(t) * R))
  }
  for (let i = 1; i <= 20; i++) profile.push(new Vector2(R + 0.1 * (i / 20) ** 2, 0.32 - (i / 20) * 1.45))
  profile.reverse()
  const cloth = new LatheGeometry(profile, 96)
  const at = cloth.attributes.position
  for (let i = 0; i < at.count; i++) {
    const low = Math.max(0, (-0.35 - at.getY(i)) / 0.78)
    const turn = Math.atan2(at.getX(i), at.getZ(i))
    at.setY(i, at.getY(i) + low * low * 0.17 * Math.sin(turn * 7))
    const fold = 1 + low * 0.07 * Math.sin(turn * 7 + 1.2)
    at.setX(i, at.getX(i) * fold)
    at.setZ(i, at.getZ(i) * fold)
  }
  cloth.computeVertexNormals()
  const ecto = physical('#e9e6ff', { roughness: 0.18, clearcoat: 1, transparent: true, opacity: 0.93, emissive: new Color('#5b4fc0'), emissiveIntensity: 0.16, sheen: 1, sheenColor: new Color('#b7a9ff'), side: DoubleSide })
  head.add(mesh(cloth, ecto))
  const arms = pair((side) => {
    const arm = new Group()
    arm.position.set(side * 0.7, -0.1, 0.1)
    arm.add(limb([[0, 0, 0], [side * 0.24, -0.06, 0.12], [side * 0.34, 0.08, 0.2]], 0.16, 0.08, ecto))
    head.add(arm)
    return arm
  })
  const face = (x: number, y: number) => (y > 0.32 ? Math.sqrt(Math.max(0, R * R - x * x - (y - 0.32) ** 2)) : Math.sqrt(Math.max(0, (R + 0.1 * ((0.32 - y) / 1.45) ** 2) ** 2 - x * x)))
  const radius = 0.15
  const eyes = pair((side) => {
    const made = eye([side * 0.26, 0.45, face(0.26, 0.45) - 0.08], radius, '#3b2f8f', ecto.clone(), 0.5, '#f4f2ff')
    head.add(made.ball, made.upper, made.lower)
    return made
  })
  for (const side of [-1, 1]) head.add(ballMesh(ball(side * 0.46, 0.17, face(0.46, 0.17) - 0.02, 0.11, 0.07, 0.03), physical('#ff9dbb', { transparent: true, opacity: 0.75 }), 24))
  const lips = mouth({ y: 0.08, size: 1.05, face, lip: physical('#6e5cc4', { roughness: 0.3, clearcoat: 0.8 }), thick: 0.75 })
  head.add(lips.group)
  return {
    eyes,
    mouth: lips.set,
    aura: '#b7a9ff',
    anchor: { head: ball(0, 0.32, 0, R), neckY: -0.3, neckR: R + 0.02, ...eyeAnchor(eyes, radius) },
    move(time, charge) {
      arms.forEach((arm, i) => (arm.rotation.z = (i ? 1 : -1) * Math.sin(time * 2 + i) * 0.22))
      // Its power: it fades almost away and comes back.
      ecto.opacity = 0.93 - 0.75 * charge
      root.position.y += 0.06 + Math.sin(time * 1.5) * 0.05 + charge * 0.18
      body.visible = true
    },
  }
}

const genie: Builder = (head, body, root) => {
  const skull = ball(0, 0.42, 0, 0.6, 0.64, 0.58)
  const skin = physical('#2f9fc4', { roughness: 0.38, clearcoat: 0.5, sheen: 0.7, sheenColor: new Color('#a8f0ff') })
  head.add(ballMesh(skull, skin, 64))
  head.add(ballMesh(ball(0, 0.32, 0.58, 0.075, 0.11, 0.09), skin, 24))
  for (const side of [-1, 1]) {
    head.add(ballMesh(ball(side * 0.6, 0.4, 0, 0.08, 0.14, 0.07), skin, 20))
    head.add(mesh(new TorusGeometry(0.085, 0.018, 12, 32), metal('#e7b53c'), side * 0.62, 0.22, 0.04))
  }
  // A wound silk turban with a jewel.
  const silk = physical('#5b2a86', { roughness: 0.4, sheen: 1, sheenColor: new Color('#e0b0ff'), clearcoat: 0.2 })
  head.add(ballMesh(ball(0, 0.92, -0.02, 0.56, 0.32, 0.54), silk))
  for (let i = 0; i < 6; i++) {
    const wrap = mesh(new TorusGeometry(0.55 - i * 0.012, 0.055, 14, 72), silk, 0, 0.82 + i * 0.045, -0.02)
    wrap.rotation.set(Math.PI / 2 + Math.sin(i * 2.1) * 0.2, Math.cos(i * 1.7) * 0.18, 0)
    head.add(wrap)
  }
  head.add(ballMesh(ball(0, 0.92, 0.55, 0.075, 0.095, 0.05), physical('#14c79a', { metalness: 0.4, roughness: 0.05, clearcoat: 1, emissive: new Color('#0a7a5e'), emissiveIntensity: 0.7 }), 24))
  head.add(mesh(new TorusGeometry(0.095, 0.018, 12, 40), metal('#e7b53c'), 0, 0.92, 0.57))
  head.add(limb([[0, -0.14, 0.45], [0.02, -0.34, 0.45], [0.09, -0.44, 0.38]], 0.09, 0.012, physical('#141225', { roughness: 0.5, sheen: 1 })))
  const radius = 0.11
  const eyes = eyesOn(head, skull, 0.22, 0.47, radius, '#7a4a12', skin)
  for (const side of [-1, 1]) head.add(limb([[side * 0.1, 0.64, 0.57], [side * 0.22, 0.69, 0.57], [side * 0.34, 0.63, 0.48]], 0.025, 0.012, physical('#141225')))
  const lips = mouth({ y: 0.1, size: 0.92, face: frontOf(skull), lip: physical('#1c6f8f', { roughness: 0.3, clearcoat: 0.6 }) })
  head.add(lips.group)

  // The smoke that carries him, and the old brass lamp it comes from.
  const smoke = physical('#3fb4d6', { roughness: 0.3, transparent: true, opacity: 0.85, emissive: new Color('#1c7b99'), emissiveIntensity: 0.3 })
  const tail = limb([[0, -0.1, -0.05], [0.05, -0.42, 0], [-0.22, -0.68, 0.05], [0.16, -0.9, 0.08], [0.5, -0.97, 0.05]], 0.34, 0.035, smoke)
  body.add(tail)
  const gold = metal('#d9a125', 0.2)
  body.add(ballMesh(ball(0.02, -1.17, 0, 0.52, 0.2, 0.34), gold))
  body.add(limb([[0.4, -1.15, 0], [0.72, -1.1, 0], [0.95, -0.92, 0]], 0.1, 0.045, gold))
  const handle = mesh(new TorusGeometry(0.17, 0.04, 14, 40), gold, -0.6, -1.12, 0)
  body.add(handle, mesh(new CylinderGeometry(0.2, 0.3, 0.12, 40), gold, 0.02, -1.38, 0), mesh(new CylinderGeometry(0.16, 0.2, 0.07, 40), gold, 0.02, -0.99, 0))
  return {
    eyes,
    mouth: lips.set,
    aura: '#5ff0d0',
    // Rewards sit on top of the turban.
    anchor: { head: ball(0, 0.53, 0, 0.6, 0.72, 0.58), neckY: -0.19, neckR: 0.3, ...eyeAnchor(eyes, radius) },
    move(time, charge) {
      tail.rotation.y = Math.sin(time * 1.3) * 0.12
      head.position.x += Math.sin(time * 1.1) * 0.03
      root.rotation.y += charge * charge * Math.PI * 2
      smoke.emissiveIntensity = 0.3 + charge * 1.6
    },
  }
}

const bat: Builder = (head, body) => {
  const skull = ball(0, 0.36, 0, 0.66, 0.62, 0.6)
  const muzzle = ball(0, 0.13, 0.45, 0.33, 0.26, 0.26)
  const fur = physical('#7a4f33', { roughness: 0.85, sheen: 1, sheenColor: new Color('#d9a06a') })
  const tan = physical('#c08a5c', { roughness: 0.7, sheen: 0.8, sheenColor: new Color('#ffd9b0') })
  const white = physical('#ffffff', { roughness: 0.75, sheen: 1, sheenColor: new Color('#e0b080') })
  head.add(ballMesh(skull, fur))
  // Thousands of single hairs make the coat.
  head.add(coat(skull, 4200, hair(0.085), white, ['#8a5a3a', '#6e452c', '#a06c45', '#5c3823'], (p) => !(p.z > 0.3 && p.y < 0.6 && Math.abs(p.x) < 0.46), 0.3))
  head.add(ballMesh(muzzle, tan))
  head.add(ballMesh(ball(0, 0.25, 0.7, 0.085, 0.06, 0.055), physical('#17100e', { roughness: 0.15, clearcoat: 1 }), 24))
  const mask = physical('#35214d', { metalness: 0.3, roughness: 0.32, clearcoat: 0.8 })
  for (const side of [-1, 1]) head.add(ballMesh(ball(side * 0.25, 0.47, frontOf(skull)(0.25, 0.47) - 0.1, 0.23, 0.17, 0.11), mask, 32))
  head.add(limb([[-0.55, 0.52, 0.33], [-0.2, 0.62, 0.55], [0, 0.55, 0.6], [0.2, 0.62, 0.55], [0.55, 0.52, 0.33]], 0.04, 0.04, mask))
  const ears = pair((side) => {
    const ear = new Group()
    ear.position.set(side * 0.36, 0.82, -0.05)
    ear.rotation.z = -side * 0.42
    const outer = mesh(new ConeGeometry(0.22, 0.52, 32), fur, 0, 0.2, 0)
    outer.scale.z = 0.45
    const inner = mesh(new ConeGeometry(0.13, 0.36, 32), physical('#d98a9a', { roughness: 0.5, sheen: 0.8 }), 0, 0.17, 0.085)
    inner.scale.z = 0.25
    ear.add(outer, inner)
    head.add(ear)
    return ear
  })
  const radius = 0.11
  const lid = mask.clone()
  const eyes = pair((side) => {
    const made = eye([side * 0.23, 0.47, frontOf(skull)(0.23, 0.47) - 0.04], radius, '#c97a12', lid, 0.5)
    head.add(made.ball, made.upper, made.lower)
    return made
  })
  const lips = mouth({ y: 0.07, size: 0.78, face: frontOf(muzzle), lip: physical('#4a241a', { roughness: 0.35 }), thick: 0.7, teeth: false })
  const fangs = pair((side) => {
    const fang = mesh(new ConeGeometry(0.022, 0.085, 12), physical('#f6f1e6', { roughness: 0.2, clearcoat: 1 }), side * 0.065, 0.045, frontOf(muzzle)(0.065, 0.06) + 0.012)
    fang.rotation.x = Math.PI
    head.add(fang)
    return fang
  })
  head.add(lips.group)

  const torso = ball(0, -0.6, -0.08, 0.4, 0.5, 0.34)
  body.add(ballMesh(torso, fur))
  body.add(coat(torso, 2000, hair(0.08), white.clone(), ['#8a5a3a', '#6e452c', '#a06c45'], (p) => !(p.z > 0.1 && Math.abs(p.x) < 0.25), 0.28))
  body.add(ballMesh(ball(0, -0.66, 0.15, 0.25, 0.34, 0.16), tan, 32))
  const wings = pair((side) => {
    const made = wing(side, '#4a2c6a', '#2c1b40')
    made.position.set(side * 0.3, -0.45, -0.2)
    body.add(made)
    return made
  })
  for (const side of [-1, 1]) body.add(limb([[side * 0.15, -1.02, 0], [side * 0.17, -1.22, 0.06], [side * 0.18, -1.28, 0.18]], 0.055, 0.03, physical('#2c1b40')))
  return {
    eyes,
    mouth(shape, smile) {
      lips.set(shape, smile)
      fangs.forEach((fang) => (fang.position.y = 0.045 + shape.open * 0.012 - shape.press * 0.02))
    },
    aura: '#c79bff',
    anchor: { head: skull, neckY: -0.19, neckR: 0.34, ...eyeAnchor(eyes, radius) },
    move(time, charge) {
      // Its power: a burst of fast wing beats.
      const beat = Math.sin(time * (2.4 + (charge > 0 ? 18 : 0))) * (0.2 + charge * 0.35)
      wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * beat))
      ears.forEach((ear, i) => (ear.rotation.x = Math.max(0, Math.sin(time * 3.1 + i * 4) - 0.85) * 1.4))
    },
  }
}

const flyer: Builder = (head, body, root) => {
  const skull = ball(0, 0.45, 0, 0.6, 0.62, 0.57)
  // A figure, not a portrait: smooth and simple like a fine collectible.
  const skin = physical('#c4875a', { roughness: 0.42, clearcoat: 0.45, sheen: 0.5, sheenColor: new Color('#ffcfa8') })
  head.add(ballMesh(skull, skin, 64))
  head.add(ballMesh(ball(0, 0.34, 0.57, 0.06, 0.075, 0.065), skin, 24))
  for (const side of [-1, 1]) head.add(ballMesh(ball(side * 0.6, 0.42, 0, 0.07, 0.12, 0.08), skin, 20))
  const strands = physical('#ffffff', { roughness: 0.45, sheen: 1, sheenColor: new Color('#8a5a40') })
  const cap = ball(0, 0.55, -0.06, 0.63, 0.58, 0.6)
  const hairline = (p: Vector3) => p.y > 0.86 || (p.z < 0.12 && p.y > 0.3)
  head.add(coat(cap, 3200, hair(0.17, 0.028), strands, ['#24160f', '#33201a', '#1b100b'], hairline, 0.22))
  head.add(limb([[-0.35, 0.95, 0.4], [-0.05, 1.12, 0.5], [0.3, 1.02, 0.44], [0.46, 0.86, 0.36]], 0.11, 0.03, physical('#2a1a12', { roughness: 0.4, sheen: 1 })))
  const brass = metal('#8d8f99', 0.25)
  const glass = physical('#49e0c0', { metalness: 0.3, roughness: 0.04, clearcoat: 1, transparent: true, opacity: 0.85 })
  const strap = mesh(new TorusGeometry(0.585, 0.035, 10, 72), physical('#2b2d36', { roughness: 0.6 }), 0, 0.82, -0.02)
  strap.rotation.x = Math.PI / 2 - 0.12
  head.add(strap)
  for (const side of [-1, 1]) {
    head.add(mesh(new TorusGeometry(0.135, 0.035, 14, 40), brass, side * 0.19, 0.88, 0.55))
    head.add(ballMesh(ball(side * 0.19, 0.88, 0.55, 0.125, 0.125, 0.055), glass, 32))
  }
  const radius = 0.105
  const eyes = eyesOn(head, skull, 0.22, 0.47, radius, '#4a2a10', skin)
  for (const side of [-1, 1]) head.add(limb([[side * 0.1, 0.63, 0.55], [side * 0.23, 0.67, 0.55], [side * 0.35, 0.62, 0.47]], 0.024, 0.012, physical('#24160f')))
  const lips = mouth({ y: 0.12, size: 0.9, face: frontOf(skull), lip: physical('#a35547', { roughness: 0.34, clearcoat: 0.5 }) })
  head.add(lips.group)

  const suit = physical('#39308f', { metalness: 0.35, roughness: 0.35, clearcoat: 0.8, sheen: 0.4, sheenColor: new Color('#9a8cff') })
  body.add(ballMesh(ball(0, -0.52, 0, 0.4, 0.46, 0.3), suit))
  body.add(mesh(new CylinderGeometry(0.29, 0.3, 0.09, 48), metal('#e7b53c'), 0, -0.82, 0))
  const bolt = new Shape()
  const points = [[0.05, 0.17], [-0.11, -0.02], [-0.01, -0.02], [-0.06, -0.18], [0.11, 0.03], [0.01, 0.03]]
  points.forEach(([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)))
  body.add(mesh(new ExtrudeGeometry(bolt, { depth: 0.03, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008 }), glowing('#ffd21f', 0.9), 0, -0.47, 0.29))
  for (const side of [-1, 1]) {
    body.add(limb([[side * 0.33, -0.3, 0], [side * 0.55, -0.55, 0.05], [side * 0.56, -0.78, 0.14]], 0.12, 0.085, suit))
    body.add(ballMesh(ball(side * 0.56, -0.83, 0.16, 0.095), skin, 24))
    body.add(limb([[side * 0.17, -0.85, 0], [side * 0.19, -1.12, 0.02], [side * 0.19, -1.3, 0.04]], 0.13, 0.1, suit))
    body.add(ballMesh(ball(side * 0.19, -1.33, 0.11, 0.12, 0.09, 0.19), physical('#d8551c', { roughness: 0.35, clearcoat: 0.8 }), 24))
  }
  // A cape that ripples.
  const cloth = new PlaneGeometry(1.1, 1.3, 16, 20)
  cloth.translate(0, -0.65, 0)
  const rest = Float32Array.from(cloth.attributes.position.array)
  const cape = mesh(cloth, physical('#e8641a', { roughness: 0.5, sheen: 1, sheenColor: new Color('#ffc38a'), side: DoubleSide }), 0, -0.2, -0.3)
  body.add(cape)
  return {
    eyes,
    mouth: lips.set,
    aura: '#7fc8ff',
    anchor: { head: skull, neckY: -0.14, neckR: 0.26, ...eyeAnchor(eyes, radius) },
    move(time, charge) {
      const at = cloth.attributes.position
      for (let i = 0; i < at.count; i++) {
        const x = rest[i * 3]
        const y = rest[i * 3 + 1]
        const down = -y / 1.3
        at.setXYZ(i, x * (0.7 + down * (0.55 + charge * 0.25)), y + charge * down * down * 0.45, -down * (0.2 + charge * 0.5) + Math.sin(time * (3 + charge * 12) + y * 5 + x * 3) * 0.09 * down)
      }
      at.needsUpdate = true
      cloth.computeVertexNormals()
      // Its power: it takes off.
      root.position.y += charge * 0.2
      root.rotation.x += charge * 0.18
    },
  }
}

const ant: Builder = (head, body, root) => {
  const skull = ball(0, 0.4, 0, 0.66, 0.6, 0.57)
  const shell = physical('#a8341f', { metalness: 0.25, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 })
  const dark = physical('#4a170d', { metalness: 0.3, roughness: 0.3, clearcoat: 1 })
  head.add(ballMesh(skull, shell, 64))
  const gold = metal('#e7b53c', 0.2)
  const feelers = pair((side) => {
    const feeler = new Group()
    feeler.position.set(side * 0.24, 0.9, 0.05)
    feeler.add(limb([[0, 0, 0], [side * 0.1, 0.34, 0.02], [side * 0.36, 0.46, 0.08]], 0.045, 0.025, dark))
    feeler.add(ballMesh(ball(side * 0.38, 0.47, 0.09, 0.085), gold, 24))
    head.add(feeler)
    return feeler
  })
  const radius = 0.14
  const eyes = eyesOn(head, skull, 0.25, 0.48, radius, '#1c120c', shell, 0.1)
  const lips = mouth({ y: 0.12, size: 0.86, face: frontOf(skull), lip: physical('#5c1c10', { roughness: 0.25, clearcoat: 1 }), thick: 0.8, teeth: false })
  head.add(lips.group)
  const jaws = pair((side) => {
    const jaw = new Group()
    jaw.position.set(side * 0.3, 0.1, 0.45)
    jaw.add(limb([[0, 0, 0], [side * 0.05, -0.16, 0.08], [-side * 0.08, -0.22, 0.1]], 0.05, 0.012, dark))
    head.add(jaw)
    return jaw
  })
  body.add(ballMesh(ball(0, -0.34, -0.05, 0.3, 0.28, 0.27), shell, 48))
  body.add(ballMesh(ball(0, -0.86, -0.18, 0.46, 0.42, 0.44), dark, 48))
  for (let i = 0; i < 3; i++) {
    const ring = mesh(new TorusGeometry(0.43 - i * 0.09, 0.018, 8, 56), shell, 0, -0.9 - i * 0.14, -0.18)
    ring.rotation.x = Math.PI / 2
    body.add(ring)
  }
  const legs: Group[] = []
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const leg = new Group()
      leg.position.set(side * 0.24, -0.3 - i * 0.14, -0.02)
      const reach = [0.62, 0.7, 0.55][i]
      const knee: [number, number, number] = [side * reach * 0.72, 0.06 - i * 0.12, 0.14 - i * 0.1]
      leg.add(limb([[0, 0, 0], knee], 0.06, 0.042, dark))
      leg.add(limb([knee, [side * reach, -0.5 - i * 0.14, 0.22 - i * 0.14]], 0.045, 0.022, dark))
      leg.add(ballMesh(ball(knee[0], knee[1], knee[2], 0.05), shell, 16))
      body.add(leg)
      legs.push(leg)
    }
  }
  return {
    eyes,
    mouth(shape, smile) {
      lips.set(shape, smile)
      jaws.forEach((jaw, i) => (jaw.rotation.z = (i ? 1 : -1) * shape.open * 0.35))
    },
    aura: '#ffc247',
    anchor: { head: skull, neckY: -0.14, neckR: 0.27, ...eyeAnchor(eyes, radius) },
    move(time, charge) {
      feelers.forEach((f, i) => f.rotation.set(Math.sin(time * 2.3 + i * 2) * 0.14, 0, Math.sin(time * 1.7 + i) * 0.1))
      legs.forEach((leg, i) => (leg.rotation.z = Math.sin(time * 2 + i * 1.3) * 0.05))
      // Its power: it shrinks to nothing much and springs back.
      root.scale.multiplyScalar(1 - 0.62 * charge)
      root.position.y -= charge * 0.7
    },
  }
}

const robot: Builder = (head, body) => {
  const skull = ball(0, 0.45, 0, 0.66, 0.67, 0.6)
  const chrome = metal('#c9d2dc', 0.14)
  const gun = metal('#3b4350', 0.3)
  const visor = physical('#060a12', { metalness: 0.7, roughness: 0.06, clearcoat: 1 })
  const eyeLight = glowing('#35e6ff', 1.8)
  head.add(ballMesh(skull, chrome, 64))
  // Seams between the plates.
  for (const [r, y, tilt] of [[0.645, 0.62, 0.08], [0.6, 0.15, -0.1]]) {
    const seam = mesh(new TorusGeometry(r, 0.007, 6, 80), gun, 0, y, 0)
    seam.rotation.x = Math.PI / 2 + tilt
    seam.scale.y = 0.91
    head.add(seam)
  }
  head.add(ballMesh(ball(0, 0.5, 0.33, 0.52, 0.2, 0.3), visor, 48))
  const ears = pair((side) => {
    const ear = new Group()
    ear.position.set(side * 0.66, 0.45, 0)
    const disc = mesh(new CylinderGeometry(0.17, 0.19, 0.13, 40), gun)
    disc.rotation.z = Math.PI / 2
    const ring = mesh(new TorusGeometry(0.11, 0.015, 10, 40), eyeLight, side * 0.07, 0, 0)
    ring.rotation.y = Math.PI / 2
    ear.add(disc, ring)
    head.add(ear)
    return ear
  })
  head.add(limb([[0, 1.08, 0], [0, 1.3, -0.02]], 0.028, 0.02, gun))
  const tip = glowing('#ff4757', 1.5)
  head.add(ballMesh(ball(0, 1.34, -0.02, 0.07), tip, 20))
  const radius = 0.088
  const eyes = pair((side) => {
    const made = eye([side * 0.21, 0.5, 0.585], radius, '#35e6ff', gun, 2.2, '#0b1520')
    head.add(made.ball, made.upper, made.lower)
    return made
  })
  const lips = mouth({ y: 0.11, size: 0.95, face: frontOf(skull), lip: metal('#8c97a8', 0.18), thick: 0.85, teeth: true })
  head.add(lips.group)
  const voice = glowing('#35e6ff', 0.2)
  const bars = Array.from({ length: 5 }, (_, i) => {
    const bar = mesh(new CylinderGeometry(0.012, 0.012, 0.05, 8), voice, (i - 2) * 0.055, -0.09, frontOf(skull)((i - 2) * 0.055, -0.09) + 0.005)
    head.add(bar)
    return bar
  })

  for (let i = 0; i < 3; i++) body.add(mesh(new TorusGeometry(0.19, 0.045, 12, 48), i % 2 ? chrome : gun, 0, -0.24 - i * 0.08, -0.03).rotateX(Math.PI / 2))
  body.add(ballMesh(ball(0, -0.82, -0.03, 0.55, 0.4, 0.34), chrome, 48))
  body.add(mesh(new CylinderGeometry(0.2, 0.2, 0.05, 48), visor, 0, -0.76, 0.3).rotateX(Math.PI / 2))
  const heart = glowing('#35e6ff', 1.6)
  body.add(mesh(new CircleGeometry(0.085, 40), heart, 0, -0.76, 0.33))
  body.add(mesh(new TorusGeometry(0.13, 0.016, 10, 48), heart, 0, -0.76, 0.33))
  const arms = pair((side) => {
    const arm = new Group()
    arm.position.set(side * 0.52, -0.68, -0.03)
    arm.add(ballMesh(ball(0, 0, 0, 0.14), gun, 24))
    arm.add(limb([[side * 0.08, -0.05, 0], [side * 0.24, -0.3, 0.04]], 0.075, 0.065, chrome))
    arm.add(ballMesh(ball(side * 0.25, -0.33, 0.04, 0.085), gun, 20))
    arm.add(limb([[side * 0.25, -0.36, 0.05], [side * 0.22, -0.6, 0.16]], 0.065, 0.05, chrome))
    body.add(arm)
    return arm
  })
  body.add(mesh(new CylinderGeometry(0.28, 0.36, 0.2, 48), gun, 0, -1.25, -0.03))
  return {
    eyes,
    mouth(shape, smile) {
      lips.set(shape, smile)
      voice.emissiveIntensity = 0.2 + shape.open * 2
      bars.forEach((bar, i) => (bar.scale.y = 0.5 + shape.open * (i === 2 ? 1.6 : i % 2 ? 1.1 : 0.7)))
    },
    aura: '#35e6ff',
    anchor: { head: skull, neckY: -0.24, neckR: 0.24, ...eyeAnchor(eyes, radius) },
    move(time, charge) {
      tip.emissiveIntensity = 1 + Math.max(0, Math.sin(time * 4)) * 1.4 + charge * 3
      heart.emissiveIntensity = 1.4 + Math.sin(time * 2.2) * 0.4 + charge * 3
      eyeLight.emissiveIntensity = 1.6 + charge * 3
      ears.forEach((ear) => (ear.rotation.x = time * (0.4 + charge * 6)))
      arms.forEach((arm, i) => (arm.rotation.z = (i ? 1 : -1) * (Math.sin(time * 1.4) * 0.05 + charge * 0.5)))
    },
  }
}

const dragon: Builder = (head, body) => {
  const skull = ball(0, 0.46, -0.04, 0.6, 0.57, 0.56)
  const snout = ball(0, 0.22, 0.42, 0.38, 0.27, 0.34)
  const hide = physical('#d4581f', { roughness: 0.4, clearcoat: 0.6, sheen: 0.5, sheenColor: new Color('#ffb070') })
  const scale = physical('#ffffff', { metalness: 0.55, roughness: 0.2, clearcoat: 1 })
  const ivory = physical('#f0d9a8', { roughness: 0.3, clearcoat: 0.7 })
  head.add(ballMesh(skull, hide))
  head.add(coat(skull, 420, leaf(0.15, 0.19), scale, ['#e06526', '#c9501a', '#ee7a34', '#b84414'], (p) => !(p.z > 0.25 && p.y < 0.7 && Math.abs(p.x) < 0.45), 0.02))
  head.add(ballMesh(snout, hide))
  for (const side of [-1, 1]) {
    head.add(ballMesh(ball(side * 0.11, 0.36, frontOf(snout)(0.11, 0.36), 0.045, 0.03, 0.03), physical('#4a1606'), 16))
    head.add(limb([[side * 0.28, 0.92, -0.05], [side * 0.45, 1.2, -0.18], [side * 0.5, 1.4, -0.34]], 0.1, 0.012, ivory))
    const fin = mesh(new ConeGeometry(0.13, 0.4, 3), physical('#b8400f', { roughness: 0.4, side: DoubleSide }), side * 0.64, 0.5, -0.1)
    fin.rotation.z = -side * 1.25
    head.add(fin)
  }
  for (let i = 0; i < 4; i++) head.add(mesh(new ConeGeometry(0.07 - i * 0.008, 0.2, 8), ivory, 0, 1.05 - i * 0.12, -0.1 - i * 0.2).rotateX(-0.3 - i * 0.35))
  const radius = 0.11
  const eyes = eyesOn(head, skull, 0.25, 0.6, radius, '#e8a400', hide, 0.6, '#f2e6c0')
  for (const eyeBall of eyes) eyeBall.ball.children[2].scale.x = 0.45 // a slit pupil
  const lips = mouth({ y: 0.14, size: 0.95, face: frontOf(snout), lip: physical('#8f2c0c', { roughness: 0.3, clearcoat: 0.8 }), thick: 0.8 })
  head.add(lips.group)

  const torso = ball(0, -0.6, -0.14, 0.45, 0.52, 0.4)
  body.add(ballMesh(torso, hide))
  body.add(coat(torso, 320, leaf(0.15, 0.19), scale.clone(), ['#e06526', '#c9501a', '#ee7a34'], (p) => !(p.z > 0.05 && Math.abs(p.x) < 0.3), 0.02))
  body.add(ballMesh(ball(0, -0.66, 0.12, 0.3, 0.42, 0.2), physical('#f2cc84', { roughness: 0.5 }), 40))
  for (let i = 0; i < 4; i++) {
    const y = -0.42 - i * 0.16
    body.add(limb([[-0.24, y, 0.25], [0, y - 0.03, 0.32], [0.24, y, 0.25]], 0.014, 0.014, physical('#d9a95c')))
  }
  const wings = pair((side) => {
    const made = wing(side, '#a52f12', '#6a1c08')
    made.position.set(side * 0.34, -0.3, -0.35)
    body.add(made)
    return made
  })
  const tail = new Group()
  tail.position.set(0.22, -0.95, -0.28)
  tail.add(limb([[0, 0, 0], [0.45, -0.28, 0.1], [0.82, -0.12, 0.12], [0.86, 0.2, 0.1]], 0.19, 0.035, hide))
  tail.add(mesh(new ConeGeometry(0.11, 0.24, 4), ivory, 0.86, 0.3, 0.1))
  body.add(tail)
  for (const side of [-1, 1]) {
    body.add(ballMesh(ball(side * 0.3, -1.12, 0.04, 0.17, 0.17, 0.24), hide, 32))
    body.add(limb([[side * 0.36, -0.5, 0.06], [side * 0.5, -0.74, 0.22], [side * 0.34, -0.8, 0.34]], 0.095, 0.06, hide))
    for (let i = -1; i <= 1; i++) body.add(mesh(new ConeGeometry(0.025, 0.08, 8), ivory, side * 0.3 + i * 0.07, -1.2, 0.27).rotateX(Math.PI / 2))
  }
  return {
    eyes,
    mouth: lips.set,
    aura: '#ff8a1f',
    anchor: { head: skull, neckY: -0.11, neckR: 0.32, ...eyeAnchor(eyes, radius) },
    move(time, charge) {
      wings.forEach((w, i) => (w.rotation.y = (i ? -1 : 1) * Math.sin(time * 2.6) * (0.22 + charge * 0.3)))
      tail.rotation.y = Math.sin(time * 1.8) * 0.2
      tail.rotation.z = Math.sin(time * 1.2) * 0.06
    },
  }
}

const parrot: Builder = (head, body) => {
  const skull = ball(0, 0.45, 0, 0.64, 0.64, 0.6)
  const base = physical('#0f9b63', { roughness: 0.55, sheen: 1, sheenColor: new Color('#8affc4') })
  const feather = physical('#ffffff', { roughness: 0.42, sheen: 1, sheenColor: new Color('#b0ffe0'), side: DoubleSide })
  const greens = ['#12a86a', '#0c8c5a', '#1dbd78', '#0a7a55']
  head.add(ballMesh(skull, base))
  head.add(coat(skull, 1100, leaf(0.17, 0.085), feather, greens, (p) => !(p.z > 0.32 && p.y < 0.72 && p.y > 0.0 && Math.abs(p.x) < 0.45), 0.1))
  for (const [x, lean, color] of [[-0.1, 0.5, '#f2b10f'], [0.04, 0.1, '#e8641a'], [0.17, -0.35, '#f2b10f']] as const) {
    head.add(limb([[x, 1.04, 0], [x - lean * 0.1, 1.28, -0.02], [x - lean * 0.36, 1.4, -0.08]], 0.06, 0.012, physical(color, { sheen: 1, roughness: 0.4 })))
  }
  const radius = 0.12
  const lid = base.clone()
  const eyes = pair((side) => {
    head.add(mesh(new TorusGeometry(0.17, 0.035, 12, 40), physical('#f4efe4', { roughness: 0.4 }), side * 0.27, 0.55, 0.52))
    const made = eye([side * 0.27, 0.55, 0.47], radius, '#3a2408', lid, 0.3, '#f7d36b')
    head.add(made.ball, made.upper, made.lower)
    return made
  })
  // A hooked beak whose lower half drops.
  const horn = physical('#f0602f', { roughness: 0.22, clearcoat: 1 })
  const hook = physical('#c23a18', { roughness: 0.25, clearcoat: 1 })
  const mouthGroup = new Group()
  mouthGroup.name = 'mouth'
  const upper = new Group()
  upper.add(ballMesh(ball(0, 0.3, 0.6, 0.19, 0.14, 0.17), horn, 32))
  upper.add(limb([[0, 0.35, 0.68], [0, 0.28, 0.86], [0, 0.1, 0.84]], 0.13, 0.014, horn))
  const jaw = new Group()
  jaw.position.set(0, 0.2, 0.55)
  jaw.add(limb([[0, -0.02, 0.02], [0, -0.08, 0.16], [0, -0.05, 0.24]], 0.11, 0.03, hook))
  jaw.add(ballMesh(ball(0, -0.02, 0.1, 0.075, 0.025, 0.1), physical('#c9505c', { roughness: 0.5 }), 20))
  const throat = ballMesh(ball(0, 0.16, 0.6, 0.11, 0.1, 0.06), physical('#2a0a0e', { roughness: 0.9 }), 24)
  mouthGroup.add(throat, jaw, upper)
  head.add(mouthGroup)

  const torso = ball(0, -0.6, -0.08, 0.5, 0.56, 0.42)
  body.add(ballMesh(torso, base))
  body.add(coat(torso, 900, leaf(0.2, 0.1), feather.clone(), greens, (p) => !(p.z > 0.05 && Math.abs(p.x) < 0.34), 0.1))
  const belly = ball(0, -0.66, 0.14, 0.34, 0.44, 0.24)
  body.add(ballMesh(belly, physical('#f2cf55', { roughness: 0.6, sheen: 1 })))
  body.add(coat(belly, 500, leaf(0.13, 0.07), feather.clone(), ['#f7d765', '#efc23f', '#fbe28a'], (p) => p.z > 0.2, 0.08))
  const wings = pair((side) => {
    const made = new Group()
    made.position.set(side * 0.44, -0.36, -0.05)
    for (let i = 0; i < 7; i++) {
      const long = 0.5 + i * 0.05
      const quill = mesh(leaf(long, 0.14), physical(i > 4 ? '#1668b8' : greens[i % 4], { roughness: 0.4, sheen: 1, side: DoubleSide }), side * (0.02 + i * 0.022), -i * 0.03, 0.12 - i * 0.035)
      quill.rotation.z = Math.PI - side * (0.08 + i * 0.05)
      made.add(quill)
    }
    body.add(made)
    return made
  })
  for (let i = -1; i <= 1; i++) {
    const quill = mesh(leaf(0.62, 0.14), physical(i ? '#1668b8' : '#c9342a', { roughness: 0.4, sheen: 1 }), i * 0.11, -0.98, -0.36)
    quill.rotation.set(-0.45, 0, Math.PI - i * 0.2)
    body.add(quill)
  }
  for (const side of [-1, 1]) {
    for (let i = -1; i <= 1; i++) body.add(limb([[side * 0.18, -1.1, 0.1], [side * 0.18 + i * 0.07, -1.28, 0.2], [side * 0.18 + i * 0.1, -1.3, 0.34]], 0.04, 0.022, physical('#d98324', { roughness: 0.6 })))
  }
  return {
    eyes,
    mouth(shape) {
      // The top of a beak cannot move; the lower half does the talking.
      const rounded = Math.max(0, -shape.wide)
      const open = shape.open * (1 - shape.press)
      jaw.rotation.x = open * 1.05
      jaw.position.y = 0.2 - open * 0.12
      throat.scale.y = 0.02 + open * 0.13
      throat.position.y = 0.17 - open * 0.04
      jaw.scale.set(1 - 0.3 * rounded + 0.12 * Math.max(0, shape.wide), 1, 1 + 0.12 * rounded)
    },
    aura: '#7dffb0',
    anchor: { head: skull, neckY: -0.14, neckR: 0.36, ...eyeAnchor(eyes, radius) },
    move(time, charge) {
      // Its power: a happy flap.
      const beat = charge > 0 ? Math.abs(Math.sin(time * 14)) * charge * 1.1 : Math.max(0, Math.sin(time * 1.3) - 0.9) * 2
      wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * beat))
    },
  }
}

const BUILDERS: Record<MascotId, Builder> = { ghost, genie, bat, flyer, ant, robot, dragon, parrot }

export function buildModel(id: MascotId, badges: string[]): Model {
  const root = new Group()
  const head = new Group()
  const body = new Group()
  root.add(body, head)
  const made = BUILDERS[id](head, body, root)
  head.add(outfits(badges, made.anchor))
  return {
    root,
    head,
    body,
    skull: made.anchor.head,
    eyes: made.eyes,
    mouth: made.mouth,
    aura: made.aura,
    move: (time, charge) => made.move?.(time, charge),
  }
}

/** The floor shadow stays still while the friend jumps. */
export const floor = () => shadow(-1.5, 0.85)
