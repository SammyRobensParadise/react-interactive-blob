import { coordinate2D } from './blob.types'

export const DEFAULT_NUMBER_POINTS: number = 32
export const DEFAULT_RADIUS: number = 128
export const DEFAULT_CENTER: coordinate2D = {
  x: 0.5,
  y: 0.5
}
export const DEFAULT_COLOR: string = '#2f4acf'

/*
 * Physics props all use a 1–10 scale:
 *   1  = gentlest sensible value
 *   5  = tuned default
 *   10 = strongest sensible value
 * Steps are geometric (each step multiplies the underlying physical quantity
 * by a constant factor) so every step feels like a similar amount of change.
 */
export const SCALE_MIN = 1
export const SCALE_DEFAULT = 5
export const SCALE_MAX = 10

/** Simulation speed. 5 = real time. */
export const DEFAULT_SPEED: number = SCALE_DEFAULT
/** How strongly the bowl pulls the puddle back into a circle. */
export const DEFAULT_FIRMNESS: number = SCALE_DEFAULT
/** Surface tension: how fast ripples travel around the edge. */
export const DEFAULT_RIPPLE_SPEED: number = SCALE_DEFAULT
/** Viscosity: how quickly ripples die out (1 = watery, 10 = syrupy). */
export const DEFAULT_VISCOSITY: number = SCALE_DEFAULT
/** How strongly the pointer drags the surface along with it. */
export const DEFAULT_SENSITIVITY: number = SCALE_DEFAULT
/** Wobble given on mount, 0–10. 0 = starts perfectly still. */
export const DEFAULT_WOBBLE: number = 0
/** Background motion, 0–10. 0 = still when nothing touches it. */
export const DEFAULT_NOISE: number = 0
/** Rest shape the blob settles into. */
export const DEFAULT_SHAPE = 'circle' as const

/** Physical value at scale 1, 5 and 10 for each parameter. */
export type ScaleRange = { min: number; mid: number; max: number }

export const SPEED_RANGE: ScaleRange = { min: 0.25, mid: 1, max: 3 } // x real time
export const STIFFNESS_RANGE: ScaleRange = { min: 5, mid: 50, max: 400 } // 1/s^2
export const TENSION_RANGE: ScaleRange = { min: 2, mid: 25, max: 150 } // rad^2/s^2
export const DAMPING_RANGE: ScaleRange = { min: 0.4, mid: 2.4, max: 20 } // 1/s
export const DRAG_RANGE: ScaleRange = { min: 4, mid: 20, max: 80 } // 1/s
/**
 * Background noise forcing at scale 1, 5 and 10, in multiples of the radius
 * per second squared. Roughly ±1%, ±3.5% and ±10% of the radius of movement.
 */
export const NOISE_RANGE: ScaleRange = { min: 1.8, mid: 5.5, max: 15 }
/** Initial wobble velocity per unit of `wobble`, as a fraction of radius per second. */
export const WOBBLE_PER_UNIT = 0.48

/** Clamp a 0–10 prop where 0 means off (wobble, noise). */
export const clampOptionalScale = (value: number): number =>
  Number.isFinite(value) ? Math.min(SCALE_MAX, Math.max(0, value)) : 0

/** Clamp a prop to 1–10 (non-numbers fall back to 5). */
export const clampScale = (value: number): number =>
  Number.isFinite(value) ? Math.min(SCALE_MAX, Math.max(SCALE_MIN, value)) : SCALE_DEFAULT

/** Map a 1–10 prop onto a physical quantity, geometrically through min/mid/max. */
export const fromScale = (value: number, { min, mid, max }: ScaleRange): number => {
  const v = clampScale(value)
  return v <= SCALE_DEFAULT
    ? mid * Math.pow(min / mid, (SCALE_DEFAULT - v) / (SCALE_DEFAULT - SCALE_MIN))
    : mid * Math.pow(max / mid, (v - SCALE_DEFAULT) / (SCALE_MAX - SCALE_DEFAULT))
}

/** Furthest the surface may bulge outwards, as a fraction of the radius. */
export const MAX_BULGE = 0.5
/** Breathing room around the blob inside the canvas, in CSS px (fits markers). */
export const CANVAS_PADDING = 8
/** Smallest radius of the random puddle shape, as a fraction of `radius`. */
export const RANDOM_SHAPE_MIN = 0.6

/** Canvas height needed to show a blob of `radius` at its largest bulge. */
export const canvasHeightFor = (radius: number): number =>
  Math.ceil(2 * radius * (1 + MAX_BULGE)) + 2 * CANVAS_PADDING

/** Fixed physics step, independent of display refresh rate. */
export const PHYSICS_STEP = 1 / 120
/** Below this (px, and 10x this in px/s) the puddle is considered at rest and the loop sleeps. */
export const REST_EPSILON = 0.2
