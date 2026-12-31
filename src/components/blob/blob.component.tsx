import React, { useEffect, useRef, forwardRef, useImperativeHandle } from 'react'
import BlobInstance, { DEFAULT_OPTIONS } from './blob.renderer'
import { canvasHeightFor } from './blob.config'
import { BlobInterface } from './blob.types'

/** Width available inside the parent's padding box. */
const contentWidth = (el: HTMLElement): number => {
  const style = window.getComputedStyle(el)
  return Math.max(
    0,
    el.clientWidth - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0)
  )
}

const Blob = forwardRef<HTMLCanvasElement, BlobInterface>((props, ref): JSX.Element => {
  const {
    color = DEFAULT_OPTIONS.color,
    radius = DEFAULT_OPTIONS.radius,
    sensitivity = DEFAULT_OPTIONS.sensitivity,
    points = DEFAULT_OPTIONS.points,
    speed = DEFAULT_OPTIONS.speed,
    smoothing = DEFAULT_OPTIONS.smoothing,
    markers = DEFAULT_OPTIONS.markers,
    showMousePosition = DEFAULT_OPTIONS.showMousePosition,
    viscosity = DEFAULT_OPTIONS.viscosity,
    rippleSpeed = DEFAULT_OPTIONS.rippleSpeed,
    wobble = DEFAULT_OPTIONS.wobble,
    firmness = DEFAULT_OPTIONS.firmness,
    noise = DEFAULT_OPTIONS.noise,
    shape = DEFAULT_OPTIONS.shape,
    seed
  } = props

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const blobRef = useRef<BlobInstance | null>(null)
  // the canvas is exactly tall enough for the blob at its largest bulge
  const height = canvasHeightFor(radius > 0 ? radius : DEFAULT_OPTIONS.radius)
  const heightRef = useRef(height)
  const measureRef = useRef<() => void>(() => undefined)
  heightRef.current = height

  useImperativeHandle(ref, () => canvasRef.current as HTMLCanvasElement)

  const options = {
    color,
    radius,
    sensitivity,
    points,
    speed,
    smoothing,
    markers,
    showMousePosition,
    viscosity,
    rippleSpeed,
    wobble,
    firmness,
    noise,
    shape,
    seed
  }
  const optionsRef = useRef(options)
  optionsRef.current = options

  // create / destroy the simulation with the canvas
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const blob = new BlobInstance(canvas, optionsRef.current)
    blobRef.current = blob

    const measure = () => {
      const parent = canvas.parentElement
      blob.resize(parent ? contentWidth(parent) : canvas.clientWidth, heightRef.current)
    }
    measureRef.current = measure
    measure()

    const parent = canvas.parentElement
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' && parent ? new ResizeObserver(measure) : null
    if (resizeObserver && parent) resizeObserver.observe(parent)
    window.addEventListener('resize', measure)

    const intersectionObserver =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver((entries) => blob.setVisible(entries[0].isIntersecting))
        : null
    intersectionObserver?.observe(canvas)

    const onMove = (e: PointerEvent) => blob.pointerMove(e.clientX, e.clientY, e.timeStamp)
    const onLeave = () => blob.pointerLeave()
    window.addEventListener('pointermove', onMove, { passive: true })
    document.documentElement.addEventListener('pointerleave', onLeave)

    return () => {
      window.removeEventListener('pointermove', onMove)
      document.documentElement.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('resize', measure)
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      blob.destroy()
      blobRef.current = null
      measureRef.current = () => undefined
    }
  }, [])

  // live prop updates without recreating the simulation
  useEffect(() => {
    blobRef.current?.setOptions(optionsRef.current)
  }, [
    color,
    radius,
    sensitivity,
    points,
    speed,
    smoothing,
    markers,
    showMousePosition,
    viscosity,
    rippleSpeed,
    firmness,
    noise,
    shape,
    seed
  ])

  // changing `wobble` after mount gives the puddle a fresh wobble
  const lastWobble = useRef(wobble)
  useEffect(() => {
    if (wobble !== lastWobble.current) blobRef.current?.kick(wobble)
    lastWobble.current = wobble
  }, [wobble])

  useEffect(() => {
    measureRef.current()
  }, [height])

  return <canvas ref={canvasRef} style={{ display: 'block' }} />
})

Blob.displayName = 'Blob'

export default Blob
