import type { Meta, StoryObj } from '@storybook/react-vite'
import Blob from '../components/blob/blob.component'
import {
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
  DEFAULT_WOBBLE
} from '../components/blob/blob.config'

const scale = (description: string) => ({
  control: { type: 'range' as const, min: 1, max: 10, step: 0.5 },
  description,
  table: { category: 'Physics (1–10, default 5)' }
})

const meta = {
  title: 'Blob',
  component: Blob,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A puddle at the bottom of a bowl. Drag the pointer through it like a finger through water. ' +
          'Physics props use a 1–10 scale where 5 is the tuned default.'
      }
    }
  },
  args: {
    color: DEFAULT_COLOR,
    radius: DEFAULT_RADIUS,
    shape: DEFAULT_SHAPE,
    sensitivity: DEFAULT_SENSITIVITY,
    viscosity: DEFAULT_VISCOSITY,
    rippleSpeed: DEFAULT_RIPPLE_SPEED,
    firmness: DEFAULT_FIRMNESS,
    speed: DEFAULT_SPEED,
    wobble: DEFAULT_WOBBLE,
    noise: DEFAULT_NOISE,
    points: DEFAULT_NUMBER_POINTS,
    smoothing: true,
    markers: false,
    showMousePosition: false
  },
  argTypes: {
    color: { control: 'color', table: { category: 'Appearance' } },
    radius: {
      control: { type: 'range', min: 10, max: 400, step: 1 },
      description: 'Furthest distance from the centre at rest (px). Also sets the canvas height.',
      table: { category: 'Appearance' }
    },
    shape: {
      control: 'inline-radio',
      options: ['circle', 'square', 'triangle', 'random'],
      description: 'Rest shape the blob settles back into. `random` is an organic puddle.',
      table: { category: 'Appearance' }
    },
    seed: {
      control: { type: 'number', min: 0, step: 1 },
      description: 'Seed for the `random` shape. Leave empty for a new puddle each mount.',
      table: { category: 'Appearance' }
    },
    sensitivity: scale('How strongly the pointer drags the surface, like a finger through water'),
    viscosity: scale('How quickly ripples die out. 1 = watery, 10 = syrupy'),
    rippleSpeed: scale('How fast ripples travel around the edge'),
    firmness: scale('How firmly the blob is pulled back into its rest shape'),
    speed: scale('Simulation speed. 5 = real time'),
    wobble: {
      control: { type: 'range', min: 0, max: 10, step: 0.5 },
      description: 'Wobble on mount (0 = starts still). Changing it re-wobbles the blob.',
      table: { category: 'Motion (0–10, default 0)' }
    },
    noise: {
      control: { type: 'range', min: 0, max: 10, step: 0.5 },
      description: 'Background motion so the blob keeps moving gently on its own (0 = off).',
      table: { category: 'Motion (0–10, default 0)' }
    },
    points: {
      control: { type: 'range', min: 3, max: 300, step: 1 },
      description: 'Number of points used to build the outline',
      table: { category: 'Rendering' }
    },
    smoothing: { control: 'boolean', table: { category: 'Rendering' } },
    markers: { control: 'boolean', table: { category: 'Rendering' } },
    showMousePosition: { control: 'boolean', table: { category: 'Rendering' } }
  }
} satisfies Meta<typeof Blob>

export default meta
type Story = StoryObj<typeof meta>

/** Every prop is adjustable from the Controls panel. */
export const Playground: Story = {}

export const Circle: Story = { args: { shape: 'circle' } }

export const Square: Story = { args: { shape: 'square', points: 48 } }

export const Triangle: Story = { args: { shape: 'triangle', points: 48 } }

/** An organic puddle whose furthest point is `radius`. Change `seed` for a different puddle. */
export const RandomPuddle: Story = { args: { shape: 'random', seed: 7 } }

/** `noise` keeps the surface moving gently even when nothing touches it. */
export const BackgroundNoise: Story = { args: { noise: 5, shape: 'random', seed: 3 } }
