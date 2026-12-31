/** Rest shape of the blob. `radius` is always the furthest point from the centre. */
export type BlobShape = 'circle' | 'square' | 'triangle' | 'random'

export interface BlobInterface {
  /** Fill colour of the blob. Solid colours only. @default '#2f4acf' */
  color?: string
  /** Furthest distance from the centre to the edge at rest, in CSS px. Also sets the canvas height. @default 128 */
  radius?: number
  /** Rest shape the blob settles back into. `random` is an organic puddle. @default 'circle' */
  shape?: BlobShape
  /** Seed for the `random` shape so the same puddle is drawn every time. Random per mount if omitted. */
  seed?: number
  /** 1–10: how strongly the pointer drags the surface, like a finger through water. @default 5 */
  sensitivity?: number
  /** 1–10: how quickly ripples die out. 1 = watery, 10 = syrupy. @default 5 */
  viscosity?: number
  /** 1–10: how fast ripples travel around the edge. @default 5 */
  rippleSpeed?: number
  /** 1–10: how firmly the blob is pulled back into its rest shape. @default 5 */
  firmness?: number
  /** 1–10: simulation speed. 5 = real time. @default 5 */
  speed?: number
  /** 0–10: wobble given on mount. 0 = starts still. @default 0 */
  wobble?: number
  /** 0–10: background motion so the blob keeps moving gently on its own. 0 = off. @default 0 */
  noise?: number
  /** Number of points used to build the outline (minimum 3). @default 32 */
  points?: number
  /** Draw smooth curves between points instead of straight lines. @default true */
  smoothing?: boolean
  /** Show square markers at each point. @default false */
  markers?: boolean
  /** Show the pointer's direction projected onto the blob. @default false */
  showMousePosition?: boolean
}

export type coordinate2D = { x: number; y: number }
