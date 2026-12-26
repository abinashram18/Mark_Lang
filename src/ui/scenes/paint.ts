/** Runs one of the scene shaders on a canvas that fills the screen. */
import { LEVELS, settle } from './quality.ts'
import { SCENES } from './shaders.ts'

export interface Painter {
  /** `moving` false draws one still picture. */
  show(id: keyof typeof SCENES, moving: boolean): void
  stop(): void
}

/** How many frames are timed before deciding whether the phone keeps up. */
const SAMPLE = 40
const NOTHING: Painter = { show() {}, stop() {} }

export function startScene(canvas: HTMLCanvasElement): Painter {
  // Phones (and test machines) without 3D keep the plain background colour.
  if (typeof WebGLRenderingContext === 'undefined' || !WebGLRenderingContext.prototype.getParameter) return NOTHING
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: true })
  if (!gl) return NOTHING

  // A processor pretending to be a graphics chip is too slow to animate with.
  const info = gl.getExtension('WEBGL_debug_renderer_info')
  const software = /swiftshader|llvmpipe|software/i.test(info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '')

  const corners = gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER, corners)
  // One triangle big enough to cover the screen.
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(shader))
    return shader
  }
  const corner = compile(gl.VERTEX_SHADER, 'attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }')
  const made = new Map<string, { program: WebGLProgram; size: WebGLUniformLocation | null; time: WebGLUniformLocation | null } | null>()

  function programFor(id: keyof typeof SCENES) {
    if (made.has(id)) return made.get(id)!
    const program = gl!.createProgram()!
    gl!.attachShader(program, corner)
    gl!.attachShader(program, compile(gl!.FRAGMENT_SHADER, SCENES[id]))
    gl!.bindAttribLocation(program, 0, 'at')
    gl!.linkProgram(program)
    const ready = gl!.getProgramParameter(program, gl!.LINK_STATUS)
      ? { program, size: gl!.getUniformLocation(program, 'u_res'), time: gl!.getUniformLocation(program, 'u_time') }
      : null
    made.set(id, ready)
    return ready
  }

  let frame = 0
  let last = 0
  let level = 0
  /** The time of the frame before, and the total and count of the frames being timed. */
  let before = 0
  let spent = 0
  let timed = 0
  let current: keyof typeof SCENES = 'light'
  let animate = false

  function draw(seconds: number) {
    const ready = programFor(current)
    // A scene that will not build leaves the plain colour in sight.
    canvas.style.visibility = ready ? '' : 'hidden'
    if (!ready) return
    // Never finer than the screen itself.
    const scale = Math.min(LEVELS[level].scale, window.devicePixelRatio || 1)
    const width = Math.max(1, Math.round(canvas.clientWidth * scale))
    const height = Math.max(1, Math.round(canvas.clientHeight * scale))
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width
      canvas.height = height
    }
    gl!.viewport(0, 0, width, height)
    gl!.useProgram(ready.program)
    gl!.enableVertexAttribArray(0)
    gl!.vertexAttribPointer(0, 2, gl!.FLOAT, false, 0, 0)
    gl!.uniform2f(ready.size, width, height)
    gl!.uniform1f(ready.time, seconds % 3600)
    gl!.drawArrays(gl!.TRIANGLES, 0, 3)
  }

  const still = () => draw(3)
  function tick(stamp: number) {
    frame = requestAnimationFrame(tick)
    const gap = stamp - before
    before = stamp
    // A long gap means the app was in the background, not that the phone is slow.
    if (gap > 0 && gap < 250) {
      spent += gap
      if (++timed === SAMPLE) {
        level = settle(level, spent / timed)
        spent = timed = 0
      }
    }
    if (stamp - last < LEVELS[level].wait) return
    last = stamp
    draw(stamp / 1000)
  }
  const resized = () => !animate && still()
  window.addEventListener('resize', resized)
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame)
    canvas.style.visibility = 'hidden'
  })

  return {
    show(id, moving) {
      current = id
      animate = moving && !software
      cancelAnimationFrame(frame)
      still()
      if (animate) frame = requestAnimationFrame(tick)
    },
    stop() {
      cancelAnimationFrame(frame)
      window.removeEventListener('resize', resized)
    },
  }
}
