/**
 * Draws the 3D friends. One renderer is shared by every buddy on the screen and its picture is
 * copied into each buddy's own canvas, so phones are never asked for many 3D contexts.
 */
import {
  AdditiveBlending,
  Box3,
  BufferAttribute,
  BufferGeometry,
  DirectionalLight,
  HemisphereLight,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  Texture,
  TorusGeometry,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { ACT_MS, type Act } from '../acts.ts'
import type { MascotId, Mood } from '../Mascot.tsx'
import { LIPS, type Lips } from '../visemes.ts'
import { lids } from './kit.ts'
import { buildModel, floor, type Model } from './models.ts'
import { pace } from './pace.ts'

export interface Listening {
  lips: Lips
  speaking: boolean
  mood: Mood
  act: Act | null
  moving: boolean
}

/** The whole friend, or just its head filling the picture. */
export type Framing = 'full' | 'head'

export interface Stage {
  power(): void
  dispose(): void
}

const POWER_SECONDS = ACT_MS / 1000

let shared: { renderer: WebGLRenderer; environment: Texture } | null = null
/** How long a picture has been taking here, kept from one screen to the next. */
let cost = 0

function studio() {
  if (shared) return shared
  // Without a graphics chip this throws, and the flat drawings are used instead.
  const renderer = new WebGLRenderer({ alpha: true, antialias: true, failIfMajorPerformanceCaveat: true })
  renderer.setPixelRatio(1)
  renderer.toneMapping = NeutralToneMapping
  const room = new RoomEnvironment()
  const pmrem = new PMREMGenerator(renderer)
  const environment = pmrem.fromScene(room, 0.04).texture
  room.dispose()
  pmrem.dispose()
  renderer.domElement.addEventListener('webglcontextlost', () => {
    shared = null
    sets.clear()
  })
  shared = { renderer, environment }
  return shared
}

/** Where the friend is looked at from. */
function viewer(aspect: number) {
  const camera = new PerspectiveCamera(24, aspect, 0.1, 40)
  camera.position.set(0, 0.55, 8.4)
  camera.lookAt(0, -0.02, 0)
  return camera
}

/** A close-up: from just under the chin to the top of the ears, horns or antennae. */
function portrait(aspect: number, { head, skull: { x, y, z, ry, rz } }: Model) {
  const camera = new PerspectiveCamera(20, aspect, 0.1, 40)
  const bottom = y - ry * 1.14
  const top = Math.min(y + ry * 2.1, Math.max(y + ry * 1.2, new Box3().setFromObject(head).max.y + 0.05))
  const middle = (top + bottom) / 2
  const distance = (top - bottom) / 2 / Math.tan((10 * Math.PI) / 180)
  camera.position.set(x, middle + distance * 0.04, z + rz + distance)
  camera.lookAt(x, middle, z)
  return camera
}

/** Standing still and facing forwards. Friends are shared, so every picture starts here. */
function upright({ root, head, body }: Model) {
  body.visible = true
  root.position.set(0, 0, 0)
  root.rotation.set(0, 0, 0)
  root.scale.setScalar(1)
  head.position.set(0, 0, 0)
  head.rotation.set(0, 0, 0)
  head.scale.setScalar(1)
}

/** One still picture of a friend, for the progress card. */
export function snapshot(who: { id: MascotId; badges: string[] }): HTMLCanvasElement {
  const { renderer } = studio()
  const { model, scene, ground, rings, swarm } = setFor(who)
  const width = 840
  const height = 966
  upright(model)
  model.mouth(LIPS.rest, 0.05)
  model.move(0, 0)
  for (const eye of model.eyes) {
    eye.ball.rotation.set(0, 0, 0)
    lids(eye, 0)
  }
  for (const ring of rings) ring.visible = false
  swarm.visible = false
  ground.visible = true
  const source = renderer.domElement
  if (source.width < width || source.height < height) renderer.setSize(Math.max(source.width, width), Math.max(source.height, height), false)
  renderer.setViewport(0, 0, width, height)
  renderer.setScissor(0, 0, width, height)
  renderer.setScissorTest(true)
  renderer.render(scene, viewer(width / height))
  const picture = document.createElement('canvas')
  picture.width = width
  picture.height = height
  picture.getContext('2d')!.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height)
  return picture
}

/** Poses the whole friend for one moment of an activity. `p` goes from 0 to 1. */
function perform(model: Model, act: Act | null, time: number, p: number) {
  const { root, head } = model
  if (act === 'jump') {
    const hop = Math.abs(Math.sin(time * 3.4))
    root.position.y += hop * 0.2
    root.scale.set(1.04 - hop * 0.07, 0.95 + hop * 0.08, 1)
  } else if (act === 'look') {
    head.rotation.y += Math.sin(time * 2) * 0.55
    head.rotation.z += Math.sin(time * 2) * 0.1
  } else if (act === 'dance') {
    root.position.x += Math.sin(time * 4) * 0.12
    root.position.y += Math.abs(Math.sin(time * 4)) * 0.08
    root.rotation.z += Math.sin(time * 4) * 0.14
    head.rotation.z -= Math.sin(time * 4) * 0.18
  } else if (act === 'spin') {
    // Ease in and out of one full turn.
    root.rotation.y += (1 - Math.cos(Math.PI * p)) * Math.PI
    root.position.y += Math.sin(Math.PI * p) * 0.1
  }
}

/** A built friend with its lights. Building is the slow part, so it is kept and used again. */
function buildSet(who: { id: MascotId; badges: string[] }) {
  const model = buildModel(who.id, who.badges)
  const scene = new Scene()
  scene.environment = studio().environment
  scene.environmentIntensity = 0.5

  const key = new DirectionalLight('#fff0dd', 2.1)
  key.position.set(2, 2.5, 3.2)
  const rim = new DirectionalLight(model.aura, 2.6)
  rim.position.set(-2.6, 1.2, -2)
  const ground = floor()
  scene.add(new HemisphereLight('#dfe8ff', '#2a2036', 0.55), key, rim, ground, model.root)

  // The power: two rings of light and a swarm of sparks in the friend's own colour.
  const glowing = { color: model.aura, transparent: true, blending: AdditiveBlending, depthWrite: false }
  const rings = [0, 1].map(() => {
    const ring = new Mesh(new TorusGeometry(1.05, 0.022, 10, 80), new MeshBasicMaterial(glowing))
    ring.visible = false
    scene.add(ring)
    return ring
  })
  const sparkGeometry = new BufferGeometry()
  const sparks = new Float32Array(90 * 3)
  sparkGeometry.setAttribute('position', new BufferAttribute(sparks, 3))
  const sparkMaterial = new PointsMaterial({ ...glowing, size: 0.07 })
  const swarm = new Points(sparkGeometry, sparkMaterial)
  swarm.visible = false
  scene.add(swarm)
  return { model, scene, ground, rings, sparks, sparkGeometry, sparkMaterial, swarm }
}

function drop({ scene }: ReturnType<typeof buildSet>): void {
  scene.traverse((thing) => {
    const mesh = thing as Mesh
    // Fur and feathers keep their own lists on the graphics chip.
    if (thing instanceof InstancedMesh) thing.dispose()
    mesh.geometry?.dispose()
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of materials) {
      ;(material as MeshBasicMaterial | undefined)?.map?.dispose()
      material?.dispose()
    }
  })
}

/** The last two friends seen; an older one is thrown away. */
const sets = new Map<string, ReturnType<typeof buildSet>>()

function setFor(who: { id: MascotId; badges: string[] }) {
  const name = `${who.id} ${who.badges.join()}`
  const made = sets.get(name) ?? buildSet(who)
  sets.delete(name)
  sets.set(name, made)
  for (const [old, set] of sets) {
    if (sets.size <= 2) break
    sets.delete(old)
    drop(set)
  }
  return made
}

export function createStage(
  canvas: HTMLCanvasElement,
  who: { id: MascotId; badges: string[] },
  listen: () => Listening,
  framing: Framing = 'full',
): Stage {
  const { renderer } = studio()
  const paint = canvas.getContext('2d')!
  const { model, scene, ground, rings, sparks, sparkGeometry, sparkMaterial, swarm } = setFor(who)

  const close = framing === 'head'
  const camera = close ? (upright(model), portrait(1.1, model)) : viewer(1 / 1.15)

  let frame = 0
  let last = 0
  let clock = 0
  let blinkAt = 2
  let gazeAt = 1
  let actFrom = 0
  let lastAct: Act | null = null
  let powerFrom = -10
  let drawn = ''
  let pictures = 0
  const gaze = { x: 0, y: 0 }
  const now: Lips = { ...LIPS.rest }
  /** A jaw is heavier than a lip, so it follows a little behind. */
  let jaw = 0

  // Nothing is drawn while the buddy is scrolled out of sight, to save the battery.
  let seen = true
  const watcher = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((entries) => (seen = entries.at(-1)!.isIntersecting))
  watcher?.observe(canvas)

  function draw(stamp: number) {
    frame = requestAnimationFrame(draw)
    const heard = listen()
    const { wait, ratio } = pace(cost, window.devicePixelRatio || 1, heard.speaking, close)
    if (!seen || stamp - last < wait) return
    const dt = Math.min(0.1, (stamp - last) / 1000)
    last = stamp
    clock += dt

    const { lips: target, speaking, mood, act, moving } = heard
    const ease = moving ? 1 - Math.exp(-dt * 24) : 1
    // The lip shapes already glide, so the mouth follows them closely.
    const follow = moving ? 1 - Math.exp(-dt * 55) : 1
    const goal = !speaking ? LIPS.rest : moving ? target : LIPS.a
    for (const part of Object.keys(now) as (keyof Lips)[]) now[part] += (goal[part] - now[part]) * follow
    jaw += (now.open * (1 - now.press) - jaw) * (moving ? 1 - Math.exp(-dt * 20) : 1)

    const width = Math.round(canvas.clientWidth * ratio)
    const height = Math.round(canvas.clientHeight * ratio)
    if (!width || !height) return
    // A still buddy is only redrawn when something about it changes.
    const still = `${width}x${height} ${mood} ${speaking} ${Object.values(goal).join()}`
    if (!moving && still === drawn) return
    drawn = still
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }

    if (act !== lastAct) {
      lastAct = act
      actFrom = clock
      // Close up, sparks would cross the lips, so only a tap calls up the power there.
      if (act === 'power' && !close) powerFrom = clock
    }
    const t = moving ? clock : 0
    const p = moving ? Math.min(1, (clock - actFrom) / POWER_SECONDS) : 0
    const power = moving ? Math.min(1, (clock - powerFrom) / POWER_SECONDS) : 1
    const charge = power < 1 ? Math.sin(power * Math.PI) : 0

    const { root, head, eyes } = model
    upright(model)
    // Close up, the friend faces the learner and moves only a little, so the lips are easy to read.
    const sway = close ? 0.3 : 1
    root.position.y = Math.sin(t * 1.8) * 0.025 * sway
    root.rotation.y = Math.sin(t * 0.55) * 0.16 * sway
    head.rotation.set(Math.sin(t * 0.8) * 0.03 * sway, Math.sin(t * 0.43) * 0.08 * sway, Math.sin(t * 0.33) * 0.03 * sway)

    if (mood === 'sulk' || mood === 'sleep') head.rotation.x += 0.2
    if (mood === 'think') head.rotation.z += 0.2
    if (mood === 'cheer') root.position.y += Math.abs(Math.sin(t * 4)) * 0.12 * sway
    if (speaking && moving) {
      // The jaw drops and the face stretches with it, keeping the top of the head still.
      head.scale.set(1 - jaw * 0.018, 1 + jaw * 0.045, 1)
      head.position.y = -jaw * 0.04
      head.rotation.x += jaw * 0.05 - 0.015
    }
    // Jumps and spins would carry the head out of a close-up.
    if (moving && !close) perform(model, act, t, p)

    model.mouth(now, mood === 'sulk' ? -0.02 : mood === 'cheer' ? 0.05 : speaking ? 0.006 : 0.024, close ? 1.32 : 1)
    model.move(t, charge)
    model.body.visible = !close
    ground.visible = !close

    if (moving && clock > gazeAt) {
      gazeAt = clock + 1.2 + Math.random() * 2.4
      const away = !speaking && Math.random() < 0.55
      gaze.x = away ? (Math.random() - 0.5) * 0.55 : 0
      gaze.y = away ? (Math.random() - 0.5) * 0.25 : 0
    }
    if (clock > blinkAt + 0.18) blinkAt = clock + 2 + Math.random() * 3.5
    const blink = moving && clock > blinkAt ? Math.sin(Math.min(1, (clock - blinkAt) / 0.18) * Math.PI) : 0
    const closed = mood === 'sleep' && !speaking ? 1 : Math.max(blink, mood === 'sulk' ? 0.4 : mood === 'cheer' ? 0.3 : 0)
    for (const eye of eyes) {
      eye.ball.rotation.y += ((moving ? gaze.x : 0) - eye.ball.rotation.y) * ease
      eye.ball.rotation.x += ((moving ? -gaze.y : 0) - eye.ball.rotation.x) * ease
      lids(eye, closed, charge * 0.15)
    }

    rings.forEach((ring, i) => {
      const at = power * 1.4 - i * 0.3
      ring.visible = !close && power < 1 && at > 0 && at < 1
      ring.scale.setScalar(0.45 + at * 0.85)
      ring.position.y = -1.3 + at * 2
      ring.rotation.x = Math.PI / 2 - 0.25
      ;(ring.material as MeshBasicMaterial).opacity = Math.max(0, 1 - at)
    })
    swarm.visible = power < 1
    if (swarm.visible) {
      for (let i = 0; i < 90; i++) {
        const turn = i * 2.4 + clock * 4
        const rise = ((i / 90 + power * 1.5) % 1) * 3 - 1.5
        const radius = 1.15 + 0.2 * Math.sin(i * 1.7)
        sparks.set([Math.cos(turn) * radius, rise, Math.sin(turn) * radius], i * 3)
      }
      sparkGeometry.attributes.position.needsUpdate = true
      sparkMaterial.opacity = charge
    }

    const began = performance.now()
    const source = renderer.domElement
    if (source.width < width || source.height < height) renderer.setSize(Math.max(source.width, width), Math.max(source.height, height), false)
    renderer.setViewport(0, 0, width, height)
    renderer.setScissor(0, 0, width, height)
    renderer.setScissorTest(true)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    paint.clearRect(0, 0, width, height)
    paint.drawImage(source, 0, source.height - height, width, height, 0, 0, width, height)
    const took = performance.now() - began
    // The very first pictures are slow while the phone gets ready, so they do not count.
    if (++pictures > 3) cost = cost ? cost * 0.8 + took * 0.2 : took
  }
  frame = requestAnimationFrame(draw)

  return {
    power() {
      powerFrom = clock
    },
    dispose() {
      cancelAnimationFrame(frame)
      watcher?.disconnect()
    },
  }
}
