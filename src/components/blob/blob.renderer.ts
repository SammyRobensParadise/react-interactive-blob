import {
  clampScale,
  DAMPING_RANGE,
  DEFAULT_COLOR,
  DEFAULT_RIPPLE_SPEED,
  DEFAULT_VISCOSITY,
  DEFAULT_WOBBLE,
  DEFAULT_NUMBER_POINTS,
  DEFAULT_FIRMNESS,
  DEFAULT_RADIUS,
  DEFAULT_SENSITIVITY,
  DEFAULT_SPEED,
  DRAG_RANGE,
  fromScale,
  MAX_BULGE,
  PHYSICS_STEP,
  REST_EPSILON,
  SCALE_MAX,
  SPEED_RANGE,
  STIFFNESS_RANGE,
  TENSION_RANGE,
  WOBBLE_PER_UNIT
} from './blob.config'

export interface BlobOptions {
  color: string
  radius: number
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
}

export const DEFAULT_OPTIONS: BlobOptions = {
  color: DEFAULT_COLOR,
  radius: DEFAULT_RADIUS,
  points: DEFAULT_NUMBER_POINTS,
  smoothing: true,
  markers: false,
  showMousePosition: false,
  speed: DEFAULT_SPEED,
  viscosity: DEFAULT_VISCOSITY,
  rippleSpeed: DEFAULT_RIPPLE_SPEED,
  wobble: DEFAULT_WOBBLE,
  firmness: DEFAULT_FIRMNESS,
  sensitivity: DEFAULT_SENSITIVITY
}

const MAX_POINTER_SPEED = 4000 // px/s
const MAX_STEPS_PER_FRAME = 400

/** Physical constants derived from the 1–10 props (recomputed only when props change). */
interface Physics {
  timeScale: number // x real time
  stiffness: number // 1/s^2, bowl pulling back to the circle
  tension: number // 1/s^2, neighbour coupling (already divided by spacing^2)
  damping: number // 1/s
  drag: number // 1/s, pointer coupling
  step: number // s, fixed integration step (stable for the stiffest mode)
}

/**
 * A puddle at the bottom of a bowl.
 *
 * The outline is `points` samples of a firmness offset `h[i]` from the rest
 * radius. Each sample feels:
 *  - surface tension from its neighbours (ripples travel around the edge),
 *  - the bowl pulling it back towards the rest circle,
 *  - viscous damping,
 *  - viscous drag towards the pointer's motion when the pointer is near it.
 * The mean offset is removed every step so the puddle conserves its area:
 * pushing one side in makes the rest bulge out, like water.
 *
 * Integration is semi-implicit Euler with a fixed step (sub-stepped for
 * stability), so behaviour does not depend on display refresh rate. The
 * animation loop sleeps when the surface is at rest and wakes on input.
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
    step: PHYSICS_STEP
  }

  // per-point state (structure of arrays, no per-frame allocation)
  private n = 0
  private h = new Float32Array(0) // firmness offset, px
  private v = new Float32Array(0) // firmness velocity, px/s
  private a = new Float32Array(0) // scratch wobble
  private cos = new Float32Array(0)
  private sin = new Float32Array(0)
  private px = new Float32Array(0)
  private py = new Float32Array(0)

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
    this.setOptions(options)
    this.kick(this.opts.wobble)
  }

  /** Apply (possibly partial) options. Safe to call every render. */
  setOptions(options: Partial<BlobOptions>): void {
    const o = { ...this.opts }
    for (const key of Object.keys(options) as Array<keyof BlobOptions>) {
      if (options[key] !== undefined) (o as any)[key] = options[key]
    }
    o.points = Math.max(3, Math.round(o.points) || DEFAULT_NUMBER_POINTS)
    o.radius = o.radius > 0 ? o.radius : DEFAULT_RADIUS
    o.firmness = clampScale(o.firmness ?? DEFAULT_FIRMNESS)
    o.viscosity = clampScale(o.viscosity ?? DEFAULT_VISCOSITY)
    o.rippleSpeed = clampScale(o.rippleSpeed ?? DEFAULT_RIPPLE_SPEED)
    o.speed = clampScale(o.speed ?? DEFAULT_SPEED)
    o.sensitivity = clampScale(o.sensitivity ?? DEFAULT_SENSITIVITY)
    o.wobble = Number.isFinite(o.wobble)
      ? Math.min(SCALE_MAX, Math.max(0, o.wobble))
      : 0
    this.opts = o
    if (o.points !== this.n) this.allocate(o.points)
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
    if (!(strength > 0)) return
    const amp = Math.min(SCALE_MAX, strength) * WOBBLE_PER_UNIT * this.opts.radius
    for (let i = 0; i < this.n; i++) this.v[i] += amp * Math.cos(2 * i * (Math.PI * 2 / this.n))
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

  private allocate(n: number): void {
    this.n = n
    this.h = new Float32Array(n)
    this.v = new Float32Array(n)
    this.a = new Float32Array(n)
    this.cos = new Float32Array(n)
    this.sin = new Float32Array(n)
    this.px = new Float32Array(n)
    this.py = new Float32Array(n)
    const d = (Math.PI * 2) / n
    for (let i = 0; i < n; i++) {
      this.cos[i] = Math.cos(i * d)
      this.sin[i] = Math.sin(i * d)
    }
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
    const { speed, firmness, rippleSpeed, viscosity, sensitivity } = this.opts
    const spacing = (Math.PI * 2) / this.n
    const p = this.phys
    p.timeScale = fromScale(speed, SPEED_RANGE)
    p.stiffness = fromScale(firmness, STIFFNESS_RANGE)
    // tension is defined per radian so ripples move at the same angular speed
    // whatever the number of points
    p.tension = fromScale(rippleSpeed, TENSION_RANGE) / (spacing * spacing)
    p.damping = fromScale(viscosity, DAMPING_RANGE)
    p.drag = fromScale(sensitivity, DRAG_RANGE)
    // largest step that keeps the stiffest mode stable (omega * dt <= 1)
    const omega = Math.sqrt(p.stiffness + 4 * p.tension)
    p.step = Math.min(PHYSICS_STEP, 1 / Math.max(omega, p.damping + p.drag, 1))
  }

  private step(dt: number): void {
    const { n, h, v, a, cos, sin } = this
    const { radius } = this.opts
    const { tension, stiffness, damping, drag } = this.phys

    const p = this.pointer
    const dragging = p.known && drag > 0 && (p.vx !== 0 || p.vy !== 0)
    const cx = this.width / 2
    const cy = this.height / 2
    const sigma2 = this.influence * this.influence

    let sum = 0
    for (let i = 0; i < n; i++) {
      const hl = h[i === 0 ? n - 1 : i - 1]
      const hr = h[i === n - 1 ? 0 : i + 1]
      let acc = tension * (hl + hr - 2 * h[i]) - stiffness * h[i] - damping * v[i]
      if (dragging) {
        const r = radius + h[i]
        const dx = p.x - (cx + r * cos[i])
        const dy = p.y - (cy + r * sin[i])
        const w = Math.exp(-(dx * dx + dy * dy) / sigma2)
        if (w > 1e-3) {
          // drag the surface towards moving with the pointer (firmness part)
          const ur = p.vx * cos[i] + p.vy * sin[i]
          acc += drag * w * (ur - v[i])
        }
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
    const lo = -0.9 * radius
    const hi = MAX_BULGE * radius
    for (let i = 0; i < n; i++) {
      let x = h[i] - meanH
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
    const { n, h, cos, sin, px, py } = this
    const { radius, color, smoothing, markers, showMousePosition } = this.opts
    const cx = this.width / 2
    const cy = this.height / 2

    ctx.clearRect(0, 0, this.width, this.height)
    if (n === 0 || this.width === 0 || this.height === 0) return

    for (let i = 0; i < n; i++) {
      const r = Math.max(0, radius + h[i])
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
