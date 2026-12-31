import {
  clampOptionalScale,
  clampScale,
  DAMPING_RANGE,
  DEFAULT_COLOR,
  DEFAULT_FIRMNESS,
  DEFAULT_NOISE,
  DEFAULT_NUMBER_POINTS,
  DEFAULT_RADIUS,
  DEFAULT_RIPPLE_SPEED,
  DEFAULT_SENSITIVITY,
  DEFAULT_SHAPE,
  DEFAULT_SPEED,
  DEFAULT_VISCOSITY,
  DEFAULT_WOBBLE,
  DRAG_RANGE,
  fromScale,
  MAX_BULGE,
  NOISE_RANGE,
  PHYSICS_STEP,
  RANDOM_SHAPE_MIN,
  REST_EPSILON,
  SPEED_RANGE,
  STIFFNESS_RANGE,
  TENSION_RANGE,
  WOBBLE_PER_UNIT
} from './blob.config'
import { BlobShape } from './blob.types'

export interface BlobOptions {
  color: string
  radius: number
  shape: BlobShape
  seed: number | undefined
  points: number
  smoothing: boolean
  markers: boolean
  showMousePosition: boolean
  speed: number
  viscosity: number
  rippleSpeed: number
  wobble: number
  firmness: number
  sensitivity: number
  noise: number
}

export const DEFAULT_OPTIONS: BlobOptions = {
  color: DEFAULT_COLOR,
  radius: DEFAULT_RADIUS,
  shape: DEFAULT_SHAPE,
  seed: undefined,
  points: DEFAULT_NUMBER_POINTS,
  smoothing: true,
  markers: false,
  showMousePosition: false,
  speed: DEFAULT_SPEED,
  viscosity: DEFAULT_VISCOSITY,
  rippleSpeed: DEFAULT_RIPPLE_SPEED,
  wobble: DEFAULT_WOBBLE,
  firmness: DEFAULT_FIRMNESS,
  sensitivity: DEFAULT_SENSITIVITY,
  noise: DEFAULT_NOISE
}

const SHAPES: readonly BlobShape[] = ['circle', 'square', 'triangle', 'random']
const MAX_POINTER_SPEED = 4000 // px/s
const MAX_STEPS_PER_FRAME = 400
const NOISE_MODES = 4 // background noise drives modes k = 2..5
const TAU = Math.PI * 2

/** Small seeded PRNG (mulberry32) so `seed` reproduces the same puddle. */
const prng = (seed: number) => {
  let t = seed >>> 0
  return (): number => {
    t = (t + 0x6d2b79f5) >>> 0
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
}

/** Polygon corners (unit circumradius) in drawing order, for perimeter sampling. */
const POLYGONS: Partial<Record<BlobShape, number[]>> = {
  // corners at 45°, 135°, ... so the sides are horizontal and vertical
  square: [1, 3, 5, 7].map((k) => (k * Math.PI) / 4),
  // pointing up (canvas y grows downwards)
  triangle: [-Math.PI / 2, Math.PI / 6, (5 * Math.PI) / 6]
}

/** Physical constants derived from the props (recomputed only when props change). */
interface Physics {
  timeScale: number // x real time
  stiffness: number // 1/s^2, bowl pulling back to the rest shape
  tension: number // 1/s^2, neighbour coupling (already divided by spacing^2)
  damping: number // 1/s
  drag: number // 1/s, pointer coupling
  noise: number // px/s^2, background forcing amplitude
  step: number // s, fixed integration step (stable for the stiffest mode)
}

/**
 * A puddle at the bottom of a bowl.
 *
 * The outline is `points` samples, each with a rest radius `rest[i]` (the
 * shape) and an offset `h[i]` from it. Each sample feels:
 *  - surface tension from its neighbours (ripples travel around the edge),
 *  - the bowl pulling it back towards its rest shape,
 *  - viscous damping,
 *  - viscous drag towards the pointer's motion when the pointer is near it,
 *  - optional smooth background noise.
 * The mean offset is removed every step so the puddle conserves its area:
 * pushing one side in makes the rest bulge out, like water.
 *
 * Integration is semi-implicit Euler with a fixed step (sub-stepped for
 * stability), so behaviour does not depend on display refresh rate. Without
 * noise, the animation loop sleeps when the surface is at rest and wakes on
 * input. It always pauses while the canvas is off screen.
 */
export default class BlobInstance {
  private readonly canvas: HTMLCanvasElement
  private readonly ctx: CanvasRenderingContext2D | null
  private opts: BlobOptions = { ...DEFAULT_OPTIONS }
  private phys: Physics = {
    timeScale: 1,
    stiffness: 0,
    tension: 0,
    damping: 0,
    drag: 0,
    noise: 0,
    step: PHYSICS_STEP
  }
  /** Seed used for the random shape when none is given; fixed for this instance. */
  private readonly autoSeed = Math.floor(Math.random() * 2 ** 31)
  private shapeKey = ''

  // per-point state (structure of arrays, no per-frame allocation)
  private n = 0
  private rest = new Float32Array(0) // rest radius (shape), px
  private h = new Float32Array(0) // offset from rest radius, px
  private v = new Float32Array(0) // radial velocity, px/s
  private a = new Float32Array(0) // scratch acceleration
  private theta = new Float32Array(0) // direction of each point, rad
  private cos = new Float32Array(0)
  private sin = new Float32Array(0)
  private px = new Float32Array(0)
  private py = new Float32Array(0)

  // background noise: a few slowly drifting standing waves
  private noisePhase = new Float64Array(NOISE_MODES)
  private noiseFreq = new Float64Array(NOISE_MODES)
  private noiseWeight = new Float64Array(NOISE_MODES)
  private time = 0 // simulation seconds

  private width = 0 // CSS px
  private height = 0 // CSS px

  private pointer = { x: 0, y: 0, vx: 0, vy: 0, t: 0, known: false }

  private raf: number | null = null
  private lastFrame = 0
  private accumulator = 0
  private visible = true
  private destroyed = false

  constructor(canvas: HTMLCanvasElement, options: Partial<BlobOptions> = {}) {
    this.canvas = canvas
    this.ctx = canvas.getContext('2d')
    const rand = prng(this.autoSeed ^ 0x9e3779b9)
    for (let k = 0; k < NOISE_MODES; k++) {
      this.noisePhase[k] = rand() * TAU
      // drift 0.3–1.2 rad/s, alternating direction so the waves travel both ways
      this.noiseFreq[k] = (0.3 + rand() * 0.9) * (k % 2 ? -1 : 1)
      // lower modes (big, slow shapes) carry most of the motion
      this.noiseWeight[k] = (0.6 + rand() * 0.4) / (k + 1)
    }
    this.setOptions(options)
    this.kick(this.opts.wobble)
  }

  /** Apply (possibly partial) options. Safe to call every render. */
  setOptions(options: Partial<BlobOptions>): void {
    const o = { ...this.opts }
    for (const key of Object.keys(options) as Array<keyof BlobOptions>) {
      if (options[key] !== undefined || key === 'seed') (o as any)[key] = options[key]
    }
    o.points = Math.max(3, Math.round(o.points) || DEFAULT_NUMBER_POINTS)
    o.radius = o.radius > 0 ? o.radius : DEFAULT_RADIUS
    o.shape = SHAPES.includes(o.shape) ? o.shape : DEFAULT_SHAPE
    o.firmness = clampScale(o.firmness ?? DEFAULT_FIRMNESS)
    o.viscosity = clampScale(o.viscosity ?? DEFAULT_VISCOSITY)
    o.rippleSpeed = clampScale(o.rippleSpeed ?? DEFAULT_RIPPLE_SPEED)
    o.speed = clampScale(o.speed ?? DEFAULT_SPEED)
    o.sensitivity = clampScale(o.sensitivity ?? DEFAULT_SENSITIVITY)
    o.wobble = clampOptionalScale(o.wobble)
    o.noise = clampOptionalScale(o.noise)
    this.opts = o

    const seed = o.seed ?? this.autoSeed
    const key = `${o.points}|${o.radius}|${o.shape}|${o.shape === 'random' ? seed : ''}`
    if (key !== this.shapeKey) {
      this.buildShape(o.points !== this.n)
      this.shapeKey = key
    }
    this.updatePhysics()
    this.draw()
    this.wake()
  }

  get options(): Readonly<BlobOptions> {
    return this.opts
  }

  /** Resize the drawing surface (CSS pixels); handles devicePixelRatio. */
  resize(width: number, height: number): void {
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1
    this.width = Math.max(0, width)
    this.height = Math.max(0, height)
    const bw = Math.round(this.width * dpr)
    const bh = Math.round(this.height * dpr)
    // only reallocate the backing store when the size really changed
    if (this.canvas.width !== bw) this.canvas.width = bw
    if (this.canvas.height !== bh) this.canvas.height = bh
    this.canvas.style.width = `${this.width}px`
    this.canvas.style.height = `${this.height}px`
    this.ctx?.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.draw()
  }

  /** Feed a pointer position in client (viewport) coordinates. */
  pointerMove(clientX: number, clientY: number, timeStamp: number): void {
    const rect = this.canvas.getBoundingClientRect()
    const x = clientX - rect.left
    const y = clientY - rect.top
    const p = this.pointer
    if (p.known) {
      const dt = (timeStamp - p.t) / 1000
      if (dt > 0 && dt < 0.1) {
        // light smoothing of the instantaneous velocity
        p.vx = 0.5 * p.vx + 0.5 * ((x - p.x) / dt)
        p.vy = 0.5 * p.vy + 0.5 * ((y - p.y) / dt)
        const s = Math.hypot(p.vx, p.vy)
        if (s > MAX_POINTER_SPEED) {
          p.vx *= MAX_POINTER_SPEED / s
          p.vy *= MAX_POINTER_SPEED / s
        }
      } else if (dt >= 0.1) {
        p.vx = 0
        p.vy = 0
      }
    }
    p.x = x
    p.y = y
    p.t = timeStamp
    p.known = true
    // only wake when the pointer is near enough to touch the puddle
    const dist = Math.hypot(x - this.width / 2, y - this.height / 2)
    if (dist < this.opts.radius * 2 + this.influence * 3) this.wake()
  }

  pointerLeave(): void {
    this.pointer.known = false
    this.pointer.vx = 0
    this.pointer.vy = 0
    this.wake()
  }

  /** Pause rendering while the canvas is off screen. */
  setVisible(visible: boolean): void {
    this.visible = visible
    if (visible) this.wake()
    else this.sleep()
  }

  /** Give the puddle a wobble (mode-2 "jiggle"), strength 0–10. */
  kick(strength: number): void {
    const s = clampOptionalScale(strength)
    if (s === 0) return
    const amp = s * WOBBLE_PER_UNIT * this.opts.radius
    for (let i = 0; i < this.n; i++) this.v[i] += amp * Math.cos(2 * this.theta[i])
    this.wake()
  }

  get isRunning(): boolean {
    return this.raf !== null
  }

  destroy(): void {
    this.destroyed = true
    this.sleep()
  }

  // ---------------------------------------------------------------- internals

  private get influence(): number {
    return Math.max(24, this.opts.radius * 0.35)
  }

  /**
   * (Re)build point directions and rest radii for the current shape.
   * When the point count is unchanged the blob morphs from its current outline
   * into the new shape instead of jumping.
   */
  private buildShape(resized: boolean): void {
    const n = this.opts.points
    const { radius, shape } = this.opts

    // remember the visible outline so we can morph from it
    const oldN = this.n
    const oldTheta = this.theta.slice() // copied: may be overwritten below
    const oldR = new Float32Array(oldN)
    for (let i = 0; i < oldN; i++) oldR[i] = this.rest[i] + this.h[i]

    if (resized) {
      this.n = n
      this.rest = new Float32Array(n)
      this.h = new Float32Array(n)
      this.v = new Float32Array(n)
      this.a = new Float32Array(n)
      this.theta = new Float32Array(n)
      this.cos = new Float32Array(n)
      this.sin = new Float32Array(n)
      this.px = new Float32Array(n)
      this.py = new Float32Array(n)
    }

    const corners = POLYGONS[shape]
    if (corners && n >= corners.length * 2) {
      this.samplePolygon(corners, radius)
    } else {
      const offset = corners ? corners[0] : 0
      const random = shape === 'random' ? this.randomProfile() : null
      for (let i = 0; i < n; i++) {
        const t = offset + (i * TAU) / n
        this.theta[i] = t
        this.rest[i] = radius * (random ? random(t) : corners ? polarPolygon(corners, t) : 1)
      }
    }
    for (let i = 0; i < n; i++) {
      this.cos[i] = Math.cos(this.theta[i])
      this.sin[i] = Math.sin(this.theta[i])
    }

    if (!resized && oldN === n && oldN > 0) {
      // morph: keep the old outline as a displacement from the new rest shape
      let mean = 0
      for (let i = 0; i < n; i++) {
        const r = interpolateRadius(oldTheta, oldR, this.theta[i])
        this.h[i] = r - this.rest[i]
        mean += this.h[i]
      }
      mean /= n
      for (let i = 0; i < n; i++) this.h[i] -= mean
    } else {
      this.h.fill(0)
      this.v.fill(0)
    }
  }

  /** Points evenly spaced along a polygon's perimeter, with one on every corner. */
  private samplePolygon(corners: number[], radius: number): void {
    const n = this.n
    const V = corners.length
    const base = Math.floor(n / V)
    const extra = n % V
    let i = 0
    for (let c = 0; c < V; c++) {
      const a0 = corners[c]
      const a1 = corners[(c + 1) % V]
      const x0 = Math.cos(a0)
      const y0 = Math.sin(a0)
      const x1 = Math.cos(a1)
      const y1 = Math.sin(a1)
      const m = base + (c < extra ? 1 : 0)
      for (let k = 0; k < m; k++, i++) {
        const t = k / m
        const x = x0 + (x1 - x0) * t
        const y = y0 + (y1 - y0) * t
        this.theta[i] = Math.atan2(y, x)
        this.rest[i] = radius * Math.hypot(x, y)
      }
    }
    // keep directions monotonic so neighbour coupling and morphing stay simple
    for (let j = 1; j < n; j++) {
      while (this.theta[j] < this.theta[j - 1]) this.theta[j] += TAU
    }
  }

  /** Smooth organic puddle outline: max 1, min RANDOM_SHAPE_MIN. */
  private randomProfile(): (theta: number) => number {
    const rand = prng(this.opts.seed ?? this.autoSeed)
    const terms: Array<[number, number, number]> = []
    for (let k = 2; k <= 5; k++) terms.push([k, (0.4 + rand() * 0.6) / k, rand() * TAU])
    const raw = (t: number) => terms.reduce((s, [k, amp, ph]) => s + amp * Math.cos(k * t + ph), 0)
    let lo = Infinity
    let hi = -Infinity
    for (let i = 0; i < 720; i++) {
      const r = raw((i * TAU) / 720)
      lo = Math.min(lo, r)
      hi = Math.max(hi, r)
    }
    const span = hi - lo || 1
    return (t) => RANDOM_SHAPE_MIN + (1 - RANDOM_SHAPE_MIN) * ((raw(t) - lo) / span)
  }

  private wake(): void {
    if (this.raf !== null || this.destroyed || !this.visible) return
    if (typeof requestAnimationFrame === 'undefined') return
    this.lastFrame = performance.now()
    this.accumulator = 0
    this.raf = requestAnimationFrame(this.frame)
  }

  private sleep(): void {
    if (this.raf !== null) cancelAnimationFrame(this.raf)
    this.raf = null
  }

  private frame = (now: number): void => {
    this.raf = null
    if (this.destroyed) return
    const elapsed = Math.min(0.1, Math.max(0, (now - this.lastFrame) / 1000))
    this.lastFrame = now

    // pointer that stopped moving no longer drags anything
    const p = this.pointer
    if (p.known && now - p.t > 50) {
      const decay = Math.exp(-elapsed * 20)
      p.vx *= decay
      p.vy *= decay
    }

    const dt = this.phys.step
    this.accumulator += elapsed * this.phys.timeScale
    let steps = 0
    while (this.accumulator >= dt && steps < MAX_STEPS_PER_FRAME) {
      this.step(dt)
      this.accumulator -= dt
      steps++
    }
    if (steps === MAX_STEPS_PER_FRAME) this.accumulator = 0

    if (this.atRest()) {
      this.h.fill(0)
      this.v.fill(0)
      this.draw()
      return // sleep until the next input
    }
    this.draw()
    if (this.visible) this.raf = requestAnimationFrame(this.frame)
  }

  private updatePhysics(): void {
    const { speed, firmness, rippleSpeed, viscosity, sensitivity, noise, radius } = this.opts
    const spacing = TAU / this.n
    const p = this.phys
    p.timeScale = fromScale(speed, SPEED_RANGE)
    p.stiffness = fromScale(firmness, STIFFNESS_RANGE)
    // tension is defined per radian so ripples move at the same angular speed
    // whatever the number of points
    p.tension = fromScale(rippleSpeed, TENSION_RANGE) / (spacing * spacing)
    p.damping = fromScale(viscosity, DAMPING_RANGE)
    p.drag = fromScale(sensitivity, DRAG_RANGE)
    p.noise = noise > 0 ? fromScale(noise, NOISE_RANGE) * radius : 0
    // largest step that keeps the stiffest mode stable (omega * dt <= 1)
    const omega = Math.sqrt(p.stiffness + 4 * p.tension)
    p.step = Math.min(PHYSICS_STEP, 1 / Math.max(omega, p.damping + p.drag, 1))
  }

  private step(dt: number): void {
    const { n, rest, h, v, a, theta, cos, sin } = this
    const { radius } = this.opts
    const { tension, stiffness, damping, drag, noise } = this.phys
    this.time += dt

    const p = this.pointer
    const dragging = p.known && drag > 0 && (p.vx !== 0 || p.vy !== 0)
    const cx = this.width / 2
    const cy = this.height / 2
    const sigma2 = this.influence * this.influence

    // background noise phases for this step (amplitude breathes slowly too)
    const phase = this.noisePhase
    const weight = this.noiseWeight
    if (noise > 0) {
      for (let k = 0; k < NOISE_MODES; k++) phase[k] += this.noiseFreq[k] * dt
    }

    let sum = 0
    for (let i = 0; i < n; i++) {
      const hl = h[i === 0 ? n - 1 : i - 1]
      const hr = h[i === n - 1 ? 0 : i + 1]
      let acc = tension * (hl + hr - 2 * h[i]) - stiffness * h[i] - damping * v[i]
      if (dragging) {
        const r = rest[i] + h[i]
        const dx = p.x - (cx + r * cos[i])
        const dy = p.y - (cy + r * sin[i])
        const w = Math.exp(-(dx * dx + dy * dy) / sigma2)
        if (w > 1e-3) {
          // drag the surface towards moving with the pointer (radial part)
          const ur = p.vx * cos[i] + p.vy * sin[i]
          acc += drag * w * (ur - v[i])
        }
      }
      if (noise > 0) {
        let f = 0
        for (let k = 0; k < NOISE_MODES; k++) f += weight[k] * Math.sin((k + 2) * theta[i] + phase[k])
        acc += noise * f
      }
      a[i] = acc
      sum += acc
    }

    // incompressible: no net change in area
    const meanA = sum / n
    let meanH = 0
    for (let i = 0; i < n; i++) {
      v[i] += (a[i] - meanA) * dt
      h[i] += v[i] * dt
      meanH += h[i]
    }
    meanH /= n
    const outer = radius * (1 + MAX_BULGE) // never leave the canvas
    for (let i = 0; i < n; i++) {
      let x = h[i] - meanH
      const lo = -0.9 * rest[i]
      const hi = outer - rest[i]
      if (x < lo) {
        x = lo
        v[i] = 0
      } else if (x > hi) {
        x = hi
        v[i] = 0
      }
      h[i] = x
    }
  }

  private atRest(): boolean {
    if (this.phys.noise > 0) return false
    const p = this.pointer
    if (p.known && Math.abs(p.vx) + Math.abs(p.vy) > 1) return false
    for (let i = 0; i < this.n; i++) {
      if (Math.abs(this.h[i]) > REST_EPSILON || Math.abs(this.v[i]) > REST_EPSILON * 10) return false
    }
    return true
  }

  private draw(): void {
    const ctx = this.ctx
    if (!ctx) return
    const { n, rest, h, cos, sin, px, py } = this
    const { radius, color, smoothing, markers, showMousePosition } = this.opts
    const cx = this.width / 2
    const cy = this.height / 2

    ctx.clearRect(0, 0, this.width, this.height)
    if (n === 0 || this.width === 0 || this.height === 0) return

    for (let i = 0; i < n; i++) {
      const r = Math.max(0, rest[i] + h[i])
      px[i] = cx + r * cos[i]
      py[i] = cy + r * sin[i]
    }

    ctx.fillStyle = color
    ctx.beginPath()
    if (smoothing) {
      // quadratic curves through midpoints, closed all the way round
      ctx.moveTo((px[n - 1] + px[0]) / 2, (py[n - 1] + py[0]) / 2)
      for (let i = 0; i < n; i++) {
        const j = i === n - 1 ? 0 : i + 1
        ctx.quadraticCurveTo(px[i], py[i], (px[i] + px[j]) / 2, (py[i] + py[j]) / 2)
      }
    } else {
      ctx.moveTo(px[0], py[0])
      for (let i = 1; i < n; i++) ctx.lineTo(px[i], py[i])
    }
    ctx.closePath()
    ctx.fill()

    if (markers) {
      for (let i = 0; i < n; i++) ctx.fillRect(px[i] - 5, py[i] - 5, 10, 10)
    }

    const p = this.pointer
    if (showMousePosition && p.known) {
      const angle = Math.atan2(p.y - cy, p.x - cx)
      ctx.fillRect(cx + Math.cos(angle) * radius - 5, cy + Math.sin(angle) * radius - 5, 10, 10)
    }
  }
}

/** Radius of a unit-circumradius polygon in direction `t` (used when too few points to sample corners). */
function polarPolygon(corners: number[], t: number): number {
  const V = corners.length
  const sector = TAU / V
  const apothem = Math.cos(Math.PI / V)
  const rel = (((t - corners[0]) % sector) + sector) % sector
  return apothem / Math.cos(rel - sector / 2)
}

/** Radius of a closed outline (monotonic angles) at angle `t`, by linear interpolation. */
function interpolateRadius(theta: Float32Array, r: Float32Array, t: number): number {
  const n = theta.length
  const start = theta[0]
  const x = ((((t - start) % TAU) + TAU) % TAU) + start
  for (let i = 0; i < n; i++) {
    const t0 = theta[i]
    const t1 = i === n - 1 ? theta[0] + TAU : theta[i + 1]
    if (x >= t0 && x <= t1) {
      const f = t1 > t0 ? (x - t0) / (t1 - t0) : 0
      return r[i] + (r[i === n - 1 ? 0 : i + 1] - r[i]) * f
    }
  }
  return r[0]
}
