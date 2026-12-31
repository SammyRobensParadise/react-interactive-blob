export interface BlobInterface {
  // color of the blob
  color?: string
  // outer radius of the blob component.
  radius?: number
  // 1–10: how strongly the pointer drags the surface (default 5)
  sensitivity?: number
  // the number of points used to construct the blob
  points?: number
  // 1–10: simulation speed, 5 = real time (default 5)
  speed?: number
  // smoothing between points
  smoothing?: boolean
  // 1–10: viscosity, 1 = watery, 10 = syrupy (default 5)
  viscosity?: number
  // 1–10: surface tension, how fast ripples travel (default 5)
  rippleSpeed?: number
  // 0–10: wobble on mount, 0 = starts still (default 0)
  wobble?: number
  // 1–10: how firmly the blob is pulled back into a circle (default 5)
  firmness?: number
  // show markers at each point
  markers?: boolean
  // show the position of the mouse relative to the blob
  showMousePosition?: boolean
}

export type coordinate2D = { x: number; y: number }
