import { test, expect, Page } from '@playwright/test'

const storyUrl = (id = 'playground') => `/iframe.html?id=blob--${id}&viewMode=story`

type Snapshot = {
  width: number
  height: number
  center: [number, number, number, number]
  radii: number[]
  filled: number
}

/** Samples the canvas: centre pixel colour, edge radius along 16 rays, filled pixel count. */
async function snapshot(page: Page): Promise<Snapshot> {
  return page.evaluate(() => {
    const c = document.querySelector('canvas') as HTMLCanvasElement
    const ctx = c.getContext('2d') as CanvasRenderingContext2D
    const cx = c.width / 2
    const cy = c.height / 2
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    const radii: number[] = []
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8
      let r = 0
      for (; r < 2000; r++) {
        const x = Math.round(cx + Math.cos(a) * r)
        const y = Math.round(cy + Math.sin(a) * r)
        if (x < 0 || y < 0 || x >= c.width || y >= c.height) break
        if (d[(y * c.width + x) * 4 + 3] < 128) break
      }
      radii.push(r)
    }
    let filled = 0
    for (let i = 3; i < d.length; i += 4) if (d[i] > 128) filled++
    const ci = (Math.round(cy) * c.width + Math.round(cx)) * 4
    return {
      width: c.width,
      height: c.height,
      center: [d[ci], d[ci + 1], d[ci + 2], d[ci + 3]],
      radii,
      filled
    } as Snapshot
  })
}

const spread = (xs: number[]) => Math.max(...xs) - Math.min(...xs)

async function open(page: Page, args = '', story = 'playground') {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  const url = storyUrl(story)
  await page.goto(args ? `${url}&args=${args}` : url)
  await page.waitForSelector('canvas')
  // let a few animation frames paint
  await page.waitForTimeout(300)
  return errors
}

test('renders the blob without runtime errors', async ({ page }) => {
  const errors = await open(page)
  const s = await snapshot(page)
  expect(s.width).toBeGreaterThan(0)
  expect(s.height).toBeGreaterThan(0)
  // default colour #2f4acf at the centre
  expect(s.center).toEqual([0x2f, 0x4a, 0xcf, 255])
  expect(s.filled).toBeGreaterThan(1000)
  expect(errors).toEqual([])
})


const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length

/** Counts requestAnimationFrame calls so we can tell when the loop sleeps. */
async function countRafs(page: Page, ms: number): Promise<number> {
  return page.evaluate(async (wait) => {
    const w = window as any
    const start = w.__rafs as number
    await new Promise((r) => setTimeout(r, wait))
    return (w.__rafs as number) - start
  }, ms)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as any
    const raf = window.requestAnimationFrame.bind(window)
    w.__rafs = 0
    window.requestAnimationFrame = (cb) => {
      w.__rafs++
      return raf(cb)
    }
  })
})

/** Drags the pointer horizontally through the canvas centre line. */
async function dragAcross(page: Page, fromDx: number, toDx: number) {
  const box = (await page.locator('canvas').boundingBox())!
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  const steps = 20
  for (let i = 0; i <= steps; i++) {
    await page.mouse.move(cx + fromDx + ((toDx - fromDx) * i) / steps, cy)
    await page.waitForTimeout(8)
  }
}

test('puddle rests as a circle at the configured radius', async ({ page }) => {
  await open(page, 'radius:128')
  const s = await snapshot(page)
  expect(spread(s.radii)).toBeLessThanOrEqual(2)
  expect(Math.abs(mean(s.radii) - 128)).toBeLessThanOrEqual(2)
})

test('animation loop sleeps while the puddle is at rest', async ({ page }) => {
  await open(page)
  expect(await countRafs(page, 500)).toBe(0)
})

test('dragging outward through the edge pulls the surface with it', async ({ page }) => {
  await open(page, 'radius:128')
  await dragAcross(page, 60, 220) // through the right-hand edge
  const s = await snapshot(page)
  // ray 0 points right, ray 8 points left
  expect(s.radii[0]).toBeGreaterThan(128 + 10)
  expect(s.radii[0]).toBeGreaterThan(s.radii[8] + 10)
})

test('dragging inward through the edge pushes the surface in', async ({ page }) => {
  await open(page, 'radius:128')
  await dragAcross(page, 220, 60)
  const s = await snapshot(page)
  expect(s.radii[0]).toBeLessThan(128 - 10)
  expect(s.radii[0]).toBeLessThan(s.radii[8] - 10)
})

test('puddle conserves area while disturbed', async ({ page }) => {
  await open(page, 'radius:128')
  const rest = (await snapshot(page)).filled
  await dragAcross(page, 60, 220)
  const disturbed = (await snapshot(page)).filled
  expect(Math.abs(disturbed - rest) / rest).toBeLessThan(0.1)
})

test('ripples travel around and settle back to rest', async ({ page }) => {
  await open(page, 'radius:128')
  await dragAcross(page, 60, 220)
  await page.mouse.move(5, 5) // move away from the puddle
  // the far side moves after the disturbance (wave propagation)
  const farSide: number[] = []
  for (let i = 0; i < 8; i++) {
    farSide.push((await snapshot(page)).radii[8])
    await page.waitForTimeout(60)
  }
  expect(spread(farSide)).toBeGreaterThan(3)
  // ...then the surface settles and the loop goes back to sleep
  await expect
    .poll(async () => countRafs(page, 250), { timeout: 8000, intervals: [250] })
    .toBe(0)
  const s = await snapshot(page)
  expect(spread(s.radii)).toBeLessThanOrEqual(2)
  expect(Math.abs(mean(s.radii) - 128)).toBeLessThanOrEqual(2)
})

test('pointer far away from the puddle does not wake it', async ({ page }) => {
  await open(page)
  const box = (await page.locator('canvas').boundingBox())!
  for (let i = 0; i < 20; i++) await page.mouse.move(box.x + 2 + i, box.y + 2)
  expect(await countRafs(page, 300)).toBe(0)
})

test('honours the color arg', async ({ page }) => {
  const errors = await open(page, 'color:!hex(ff0000)')
  const s = await snapshot(page)
  expect(s.center).toEqual([255, 0, 0, 255])
  expect(errors).toEqual([])
})

test('canvas height is derived from the radius', async ({ page }) => {
  // 2 * radius * (1 + MAX_BULGE 0.5) + 2 * 8px padding
  await open(page, 'radius:128')
  expect((await snapshot(page)).height).toBe(400)
  await open(page, 'radius:50')
  expect((await snapshot(page)).height).toBe(166)
})

test('blob never clips the canvas while dragged hard', async ({ page }) => {
  await open(page, 'radius:128;sensitivity:10')
  for (let i = 0; i < 3; i++) await dragAcross(page, 0, 300)
  const s = await snapshot(page)
  // rays 4 and 12 point down and up; the edge must stay inside the canvas
  expect(s.radii[4]).toBeLessThan(s.height / 2)
  expect(s.radii[12]).toBeLessThan(s.height / 2)
})

test('canvas fills its parent width and follows window resize', async ({ page }) => {
  await open(page)
  const parentWidth = () =>
    page.evaluate(() => {
      const p = document.querySelector('canvas')!.parentElement!
      const cs = getComputedStyle(p)
      return Math.round(p.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight))
    })
  expect((await snapshot(page)).width).toBe(await parentWidth())
  await page.setViewportSize({ width: 800, height: 900 })
  await page.waitForTimeout(200)
  expect((await snapshot(page)).width).toBe(await parentWidth())
})

for (const args of ['smoothing:!false', 'markers:!true', 'showMousePosition:!true', 'points:3', 'points:300']) {
  test(`renders with ${args}`, async ({ page }) => {
    const errors = await open(page, args)
    let maxFilled = 0
    for (let i = 0; i < 8; i++) {
      maxFilled = Math.max(maxFilled, (await snapshot(page)).filled)
      await page.waitForTimeout(150)
    }
    expect(maxFilled).toBeGreaterThan(1000)
    expect(errors).toEqual([])
  })
}

test.describe('1–10 physics scale', () => {
  /** ms until the loop goes back to sleep after a standard outward drag. */
  async function settleTime(page: Page): Promise<number> {
    await dragAcross(page, 60, 220)
    await page.mouse.move(5, 5)
    const start = Date.now()
    await expect
      .poll(async () => countRafs(page, 100), { timeout: 20_000, intervals: [50] })
      .toBe(0)
    return Date.now() - start
  }

  test('every physics prop at 1 stays stable', async ({ page }) => {
    // at 1 everything is slow and watery, so ripples ring for a long time;
    // assert the surface stays bounded rather than waiting for it to settle
    const args = ['sensitivity', 'viscosity', 'rippleSpeed', 'firmness', 'speed'].map((k) => `${k}:1`).join(';')
    const errors = await open(page, `${args};radius:128`)
    await dragAcross(page, 60, 220)
    await page.mouse.move(5, 5)
    for (let i = 0; i < 6; i++) {
      const s = await snapshot(page)
      expect(Math.min(...s.radii)).toBeGreaterThan(10)
      expect(Math.max(...s.radii)).toBeLessThan(128 * 2)
      await page.waitForTimeout(250)
    }
    expect(errors).toEqual([])
  })

  test('every physics prop at 10 stays stable and settles', async ({ page }) => {
    const args = ['sensitivity', 'viscosity', 'rippleSpeed', 'firmness', 'speed'].map((k) => `${k}:10`).join(';')
    const errors = await open(page, `${args};radius:128`)
    await settleTime(page)
    const s = await snapshot(page)
    expect(spread(s.radii)).toBeLessThanOrEqual(2)
    expect(Math.abs(mean(s.radii) - 128)).toBeLessThanOrEqual(2)
    expect(errors).toEqual([])
  })

  test('higher viscosity settles faster', async ({ page }) => {
    await open(page, 'viscosity:2')
    const watery = await settleTime(page)
    await open(page, 'viscosity:9')
    const syrupy = await settleTime(page)
    expect(syrupy).toBeLessThan(watery)
  })

  test('higher sensitivity drags the surface further', async ({ page }) => {
    await open(page, 'sensitivity:2;radius:128')
    await dragAcross(page, 60, 220)
    const low = (await snapshot(page)).radii[0]
    await open(page, 'sensitivity:9;radius:128')
    await dragAcross(page, 60, 220)
    const high = (await snapshot(page)).radii[0]
    expect(high).toBeGreaterThan(low)
  })

  test('wobble wobbles the blob on mount, 0 keeps it still', async ({ page }) => {
    await open(page, 'wobble:6;radius:128')
    expect(spread((await snapshot(page)).radii)).toBeGreaterThan(8)
    await open(page, 'wobble:0;radius:128')
    expect(spread((await snapshot(page)).radii)).toBeLessThanOrEqual(2)
  })
})

test.describe('shapes', () => {
  const R = 128
  // ray k points at angle k * 22.5deg (0 = right, 4 = down, 8 = left, 12 = up)

  test('square has corners at the radius and flat sides', async ({ page }) => {
    await open(page, `shape:square;radius:${R};points:48`)
    const s = await snapshot(page)
    const corners = [s.radii[2], s.radii[6], s.radii[10], s.radii[14]]
    const sides = [s.radii[0], s.radii[4], s.radii[8], s.radii[12]]
    for (const c of corners) expect(Math.abs(c - R)).toBeLessThanOrEqual(6) // corners are slightly rounded
    for (const side of sides) expect(Math.abs(side - R / Math.SQRT2)).toBeLessThanOrEqual(3)
  })

  test('triangle points up with its apex at the radius', async ({ page }) => {
    await open(page, `shape:triangle;radius:${R};points:48`)
    const s = await snapshot(page)
    expect(Math.abs(s.radii[12] - R)).toBeLessThanOrEqual(8) // apex
    expect(Math.abs(s.radii[4] - R / 2)).toBeLessThanOrEqual(3) // middle of the bottom edge
    // left/right symmetric
    expect(Math.abs(s.radii[0] - s.radii[8])).toBeLessThanOrEqual(2)
  })

  test('random puddle stays within the radius and is reproducible by seed', async ({ page }) => {
    await open(page, `shape:random;radius:${R};seed:42`)
    const a = await snapshot(page)
    expect(Math.max(...a.radii)).toBeLessThanOrEqual(R + 2)
    expect(Math.min(...a.radii)).toBeGreaterThanOrEqual(R * 0.6 - 3)
    expect(spread(a.radii)).toBeGreaterThan(10) // not a circle
    await open(page, `shape:random;radius:${R};seed:42`)
    expect((await snapshot(page)).radii).toEqual(a.radii)
    await open(page, `shape:random;radius:${R};seed:43`)
    expect((await snapshot(page)).radii).not.toEqual(a.radii)
  })

  test('shape stories render', async ({ page }) => {
    for (const story of ['circle', 'square', 'triangle', 'random-puddle', 'background-noise']) {
      const errors = await open(page, '', story)
      expect((await snapshot(page)).filled).toBeGreaterThan(1000)
      expect(errors).toEqual([])
    }
  })

  test('changing shape morphs the blob into the new shape', async ({ page }) => {
    await open(page, `shape:circle;radius:${R}`)
    await page.evaluate(() => {
      const w = window as any
      w.__STORYBOOK_ADDONS_CHANNEL__.emit('updateStoryArgs', {
        storyId: 'blob--playground',
        updatedArgs: { shape: 'square' }
      })
    })
    // right after the change it is still mid-morph (not yet a square)...
    await page.waitForTimeout(50)
    expect(Math.abs((await snapshot(page)).radii[0] - R / Math.SQRT2)).toBeGreaterThan(5)
    // ...then it settles into the square and the loop sleeps
    await expect.poll(async () => countRafs(page, 250), { timeout: 8000, intervals: [250] }).toBe(0)
    const s = await snapshot(page)
    expect(Math.abs(s.radii[0] - R / Math.SQRT2)).toBeLessThanOrEqual(3)
  })
})

test.describe('background noise', () => {
  test('noise keeps the blob moving gently with no pointer', async ({ page }) => {
    const R = 128
    await open(page, `noise:5;radius:${R}`)
    expect(await countRafs(page, 1000)).toBeGreaterThan(10) // loop keeps running (and noise builds up)
    const samples: number[][] = []
    for (let i = 0; i < 8; i++) {
      samples.push((await snapshot(page)).radii)
      await page.waitForTimeout(150)
    }
    // it moves: total change of the outline between first and later samples...
    const moved = samples
      .slice(1)
      .map((r) => r.reduce((sum, x, k) => sum + Math.abs(x - samples[0][k]), 0))
    expect(Math.max(...moved)).toBeGreaterThan(4)
    // ...but only a little
    for (const r of samples) {
      expect(Math.max(...r)).toBeLessThan(R * 1.2)
      expect(Math.min(...r)).toBeGreaterThan(R * 0.8)
    }
  })

  test('higher noise moves the blob more', async ({ page }) => {
    const motion = async (noise: number) => {
      await open(page, `noise:${noise};radius:128`)
      await page.waitForTimeout(1500)
      let maxSpread = 0
      for (let i = 0; i < 8; i++) {
        maxSpread = Math.max(maxSpread, spread((await snapshot(page)).radii))
        await page.waitForTimeout(150)
      }
      return maxSpread
    }
    expect(await motion(9)).toBeGreaterThan(await motion(2))
  })
})
