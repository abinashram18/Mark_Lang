import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  Group,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  Object3D,
  PerspectiveCamera,
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
} from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { LIPS, type Lips } from '../visemes.ts'
import { shapeHead, surfaceZ } from './head.ts'
import { createMouth } from './mouth.ts'

export interface NovaScene {
  power(): void
  setMoving(moving: boolean): void
  dispose(): void
}

const POWER_SECONDS = 2.4
const GLOW = '#4fe3ff'
const EYE_X = 0.29
const EYE_Y = 0.07

/** A ball pulled into the shape of the head, grown by `swell` at each point. */
function headShape(swell: (x: number, y: number, z: number) => number = () => 1): BufferGeometry {
  const geometry = new SphereGeometry(1, 160, 120)
  const at = geometry.attributes.position
  for (let i = 0; i < at.count; i++) {
    const [x, y, z] = shapeHead(at.getX(i), at.getY(i), at.getZ(i))
    const by = swell(x, y, z)
    at.setXYZ(i, x * by, y * by, z * by)
  }
  geometry.computeVertexNormals()
  return geometry
}

/** The chin drops as the mouth opens. */
function addJaw(geometry: BufferGeometry) {
  const at = geometry.attributes.position
  const moved = new Float32Array(at.count * 3)
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i)
    const y = at.getY(i)
    const z = at.getZ(i)
    const how = z > 0 ? Math.min(1, Math.max(0, (-0.47 - y) / 0.2)) : 0
    const down = y - 0.1 * how
    const back = how > 0 ? Math.max(0, surfaceZ(x, y) - surfaceZ(x, down)) + 0.012 * how : 0
    moved.set([x, down, z - back], i * 3)
  }
  geometry.morphAttributes.position = [new BufferAttribute(moved, 3)]
}

/** Draws Nova in the canvas. `listen` is asked every frame what the mouth should do. */
export function createNova(canvas: HTMLCanvasElement, listen: () => { lips: Lips; speaking: boolean }): NovaScene {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio))
  renderer.toneMapping = NeutralToneMapping

  const scene = new Scene()
  const room = new RoomEnvironment()
  const pmrem = new PMREMGenerator(renderer)
  const environment = pmrem.fromScene(room, 0.04)
  scene.environment = environment.texture
  scene.environmentIntensity = 0.45
  room.dispose()
  pmrem.dispose()

  const camera = new PerspectiveCamera(24, 1 / 1.15, 0.1, 30)
  camera.position.set(0, -0.12, 7.1)
  camera.lookAt(0, -0.22, 0)

  const key = new DirectionalLight('#fff1e2', 1.9)
  key.position.set(1.8, 2.2, 3)
  const fill = new DirectionalLight('#bcd4ff', 0.5)
  fill.position.set(-3, 0.2, 2)
  const rim = new DirectionalLight(GLOW, 3.2)
  rim.position.set(-2.4, 1.4, -2)
  scene.add(key, fill, rim)

  const skin = new MeshPhysicalMaterial({ color: '#b97f5e', roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.45, sheen: 0.4, sheenColor: new Color('#ffc7a8') })
  const armour = new MeshPhysicalMaterial({ color: '#1b2233', metalness: 0.85, roughness: 0.28, clearcoat: 1 })
  const glow = new MeshStandardMaterial({ color: '#0b3a44', emissive: new Color(GLOW), emissiveIntensity: 1.6 })
  const dark = new MeshStandardMaterial({ color: '#2b1a12', roughness: 0.6 })

  const head = new Group()
  const faceGeometry = headShape()
  addJaw(faceGeometry)
  const face = new Mesh(faceGeometry, skin)
  face.updateMorphTargets()
  head.add(face)

  // Swept-back graphite hair, high at the forehead and low at the neck. Below the
  // hairline it shrinks inside the skin, which leaves a clean edge.
  const above = (x: number, y: number, z: number) => y - (0.55 + 0.09 * x * x - 1.2 * Math.max(0, 0.45 - z) + 0.03 * Math.sin(x * 5))
  head.add(new Mesh(headShape((x, y, z) => 1 + Math.max(-0.03, Math.min(0.045, above(x, y, z) * 0.9))), armour))

  for (const side of [-1, 1]) {
    const ear = new Mesh(new CylinderGeometry(0.17, 0.19, 0.13, 40), armour)
    ear.rotation.z = Math.PI / 2
    ear.position.set(side * 0.82, 0.02, -0.04)
    const ring = new Mesh(new TorusGeometry(0.115, 0.014, 12, 48), glow)
    ring.rotation.y = Math.PI / 2
    ring.position.set(side * 0.892, 0.02, -0.04)
    head.add(ear, ring)
  }

  const eyes: Object3D[] = []
  const lids: { upper: Mesh; lower: Mesh }[] = []
  const brows: Mesh[] = []
  const white = new MeshPhysicalMaterial({ color: '#d9d6d2', roughness: 0.15, clearcoat: 1 })
  const iris = new MeshStandardMaterial({ color: '#123c48', emissive: new Color('#1b8ea6'), emissiveIntensity: 0.9, roughness: 0.2 })
  const pupil = new MeshBasicMaterial({ color: '#05080a' })
  const shine = new MeshBasicMaterial({ color: '#ffffff' })
  for (const side of [-1, 1]) {
    const z = surfaceZ(side * EYE_X, EYE_Y) - 0.075
    const eye = new Group()
    eye.position.set(side * EYE_X, EYE_Y, z)
    eye.add(new Mesh(new SphereGeometry(0.1, 40, 32), white))
    const irisDisc = new Mesh(new CircleGeometry(0.048, 40), iris)
    irisDisc.position.z = 0.101
    const pupilDisc = new Mesh(new CircleGeometry(0.021, 32), pupil)
    pupilDisc.position.z = 0.1025
    const glint = new Mesh(new CircleGeometry(0.009, 16), shine)
    glint.position.set(0.018, 0.018, 0.104)
    eye.add(irisDisc, pupilDisc, glint)
    eyes.push(eye)

    const lidGeometry = (top: boolean) => new SphereGeometry(0.114, 40, 24, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2)
    const upper = new Mesh(lidGeometry(true), skin)
    const lower = new Mesh(lidGeometry(false), skin)
    upper.position.copy(eye.position)
    lower.position.copy(eye.position)
    lids.push({ upper, lower })

    const arc = [0.15, 0.27, 0.42].map((x, i) => {
      const px = side * x
      const py = [0.235, 0.268, 0.235][i]
      return new Vector3(px, py, surfaceZ(px, py) + 0.008)
    })
    const brow = new Mesh(new TubeGeometry(new CatmullRomCurve3(arc), 24, 0.017, 8), dark)
    brows.push(brow)
    head.add(eye, upper, lower, brow)
  }

  for (const side of [-1, 1]) {
    const nostril = new Mesh(new SphereGeometry(0.022, 16, 12), dark)
    nostril.scale.set(1.25, 0.6, 0.6)
    nostril.position.set(side * 0.047, -0.262, surfaceZ(side * 0.047, -0.262) - 0.006)
    head.add(nostril)
  }

  const mouth = createMouth()
  head.add(mouth.group)
  scene.add(head)

  // Neck, shoulders and the glowing core it draws its power from.
  const body = new Group()
  const neck = new Mesh(new CylinderGeometry(0.33, 0.42, 0.75, 48), armour)
  neck.position.set(0, -1.05, -0.12)
  const collar = new Mesh(new TorusGeometry(0.42, 0.03, 12, 64), glow)
  collar.rotation.x = Math.PI / 2
  collar.position.set(0, -1.33, -0.12)
  const shoulders = new Mesh(new SphereGeometry(1, 64, 40), armour)
  shoulders.scale.set(1.22, 0.56, 0.66)
  shoulders.position.set(0, -1.93, -0.14)
  const core = new Mesh(new CircleGeometry(0.11, 40), glow)
  core.position.set(0, -1.6, 0.5)
  const coreRing = new Mesh(new TorusGeometry(0.15, 0.018, 12, 48), glow)
  coreRing.position.copy(core.position)
  body.add(neck, collar, shoulders, core, coreRing)
  scene.add(body)

  // The power: two rings of light and a swarm of sparks.
  const light = (opacity: number) => new MeshBasicMaterial({ color: GLOW, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false })
  const rings = [0, 1].map(() => {
    const ring = new Mesh(new TorusGeometry(0.95, 0.018, 12, 96), light(0))
    ring.visible = false
    scene.add(ring)
    return ring
  })
  const sparkGeometry = new BufferGeometry()
  const sparks = new Float32Array(90 * 3)
  sparkGeometry.setAttribute('position', new BufferAttribute(sparks, 3))
  const sparkMaterial = new PointsMaterial({ color: GLOW, size: 0.06, transparent: true, blending: AdditiveBlending, depthWrite: false })
  const swarm = new Points(sparkGeometry, sparkMaterial)
  swarm.visible = false
  scene.add(swarm)

  let moving = true
  let frame = 0
  let last = 0
  let clock = 0
  let blinkAt = 2
  let gazeAt = 1
  let powerFrom = -10
  const gaze = { x: 0, y: 0 }
  const now: Lips = { ...LIPS.rest }
  let drawn = ''

  function draw(time: number) {
    frame = requestAnimationFrame(draw)
    if (time - last < 30) return
    const dt = Math.min(0.1, (time - last) / 1000)
    last = time
    clock += dt

    const { lips: target, speaking } = listen()
    // Lips glide from one sound to the next, as real ones do.
    const ease = moving ? 1 - Math.exp(-dt * 24) : 1
    const goal = !speaking ? LIPS.rest : moving ? target : LIPS.a
    for (const part of Object.keys(now) as (keyof Lips)[]) now[part] += (goal[part] - now[part]) * ease

    const width = canvas.clientWidth
    const height = canvas.clientHeight
    if (!width || !height) return
    const size = `${width}x${height}`
    const resized = size !== drawn
    if (resized) {
      drawn = size
      renderer.setSize(width, height, false)
      camera.aspect = width / height
      camera.updateProjectionMatrix()
    }

    mouth.set(now, speaking ? 0.004 : 0.016)
    face.morphTargetInfluences![0] = now.open

    const t = moving ? clock : 0
    const power = moving ? Math.min(1, (clock - powerFrom) / POWER_SECONDS) : 1
    const charge = power < 1 ? Math.sin(power * Math.PI) : 0

    if (moving && clock > gazeAt) {
      gazeAt = clock + 1.2 + Math.random() * 2.4
      const away = !speaking && Math.random() < 0.6
      gaze.x = away ? (Math.random() - 0.5) * 0.5 : 0
      gaze.y = away ? (Math.random() - 0.5) * 0.2 : 0
    }
    for (const eye of eyes) {
      eye.rotation.y += ((moving ? gaze.x : 0) - eye.rotation.y) * ease
      eye.rotation.x += ((moving ? -gaze.y : 0) - eye.rotation.x) * ease
    }

    if (clock > blinkAt + 0.18) blinkAt = clock + 2 + Math.random() * 3.5
    const blink = moving && clock > blinkAt ? Math.sin(Math.min(1, (clock - blinkAt) / 0.18) * Math.PI) : 0
    for (const { upper, lower } of lids) {
      upper.rotation.x = -0.44 + blink * 0.54 - charge * 0.14
      lower.rotation.x = 0.5 - blink * 0.44
    }
    for (const brow of brows) brow.position.y = (speaking ? now.open * 0.018 : 0) + charge * 0.03

    head.rotation.y = Math.sin(t * 0.45) * 0.13 + gaze.x * 0.25
    head.rotation.x = Math.sin(t * 0.7) * 0.025 + (speaking && moving ? now.open * 0.035 : 0) - charge * 0.08
    head.rotation.z = Math.sin(t * 0.31) * 0.03
    head.position.y = Math.sin(t * 1.6) * 0.012 + charge * 0.05
    body.rotation.y = head.rotation.y * 0.3

    glow.emissiveIntensity = 1.5 + Math.sin(t * 2.2) * 0.35 + charge * 3 + (speaking ? now.open * 0.8 : 0)
    iris.emissiveIntensity = 0.9 + charge * 2.5

    rings.forEach((ring, i) => {
      const p = power * 1.4 - i * 0.3
      ring.visible = power < 1 && p > 0 && p < 1
      ring.scale.setScalar(0.5 + p * 0.95)
      ring.position.y = -0.9 + p * 1.5
      ring.rotation.x = Math.PI / 2 - 0.25
      ;(ring.material as MeshBasicMaterial).opacity = Math.max(0, 1 - p)
    })
    swarm.visible = power < 1
    if (swarm.visible) {
      for (let i = 0; i < 90; i++) {
        const turn = i * 2.4 + clock * 4
        const rise = ((i / 90 + power * 1.5) % 1) * 3 - 1.8
        const radius = 1.02 + 0.2 * Math.sin(i * 1.7)
        sparks.set([Math.cos(turn) * radius, rise, Math.sin(turn) * radius], i * 3)
      }
      sparkGeometry.attributes.position.needsUpdate = true
      sparkMaterial.opacity = charge
    }

    renderer.render(scene, camera)
  }
  frame = requestAnimationFrame(draw)

  return {
    power() {
      powerFrom = clock
    },
    setMoving(next) {
      moving = next
    },
    dispose() {
      cancelAnimationFrame(frame)
      scene.traverse((thing) => {
        const mesh = thing as Mesh
        mesh.geometry?.dispose()
        ;(mesh.material as Material | undefined)?.dispose()
      })
      environment.dispose()
      renderer.dispose()
    },
  }
}
