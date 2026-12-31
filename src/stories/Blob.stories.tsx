import React from 'react'
import { ComponentStory, ComponentMeta } from '@storybook/react'
import Readme from '../../README.md'
import Blob from '../components/blob/blob.component'
import { BlobInterface } from '../components/blob/blob.types'

import {
  DEFAULT_COLOR,
  DEFAULT_RIPPLE_SPEED,
  DEFAULT_VISCOSITY,
  DEFAULT_WOBBLE,
  DEFAULT_NUMBER_POINTS,
  DEFAULT_FIRMNESS,
  DEFAULT_RADIUS,
  DEFAULT_SENSITIVITY,
  DEFAULT_SPEED
} from '../components/blob/blob.config'

export default {
  title: 'Blob',
  component: Blob,
  parameters: {
    docs: {
      description: { component: Readme }
    }
  },
  argTypes: {
    color: {
      name: 'color',
      control: 'color',
      defaultValue: DEFAULT_COLOR,
      description: 'Color of the blob component',
      type: 'string'
    },
    radius: {
      name: 'radius',
      control: { type: 'range', min: 1, max: 400, step: 1 },
      defaultValue: DEFAULT_RADIUS,
      description: 'Radius of the blob component',
      type: 'number'
    },
    sensitivity: {
      name: 'sensitivity',
      control: { type: 'range', min: 1, max: 10, step: 0.5 },
      defaultValue: DEFAULT_SENSITIVITY,
      description: '1–10: how strongly the pointer drags the surface, like a finger through water',
      type: 'number'
    },
    viscosity: {
      name: 'viscosity',
      control: { type: 'range', min: 1, max: 10, step: 0.5 },
      defaultValue: DEFAULT_VISCOSITY,
      description: '1–10: viscosity. 1 = watery, ripples ring for a long time; 10 = syrupy',
      type: 'number'
    },
    rippleSpeed: {
      name: 'rippleSpeed',
      control: { type: 'range', min: 1, max: 10, step: 0.5 },
      defaultValue: DEFAULT_RIPPLE_SPEED,
      description: '1–10: surface tension. Higher = ripples travel round the edge faster',
      type: 'number'
    },
    wobble: {
      name: 'wobble',
      control: { type: 'range', min: 0, max: 10, step: 0.5 },
      defaultValue: DEFAULT_WOBBLE,
      description: '0–10: wobble on mount (0 = starts still). Changing it re-wobbles the blob',
      type: 'number'
    },
    firmness: {
      name: 'firmness',
      control: { type: 'range', min: 1, max: 10, step: 0.5 },
      defaultValue: DEFAULT_FIRMNESS,
      description: '1–10: how firmly the bowl pulls the blob back into a circle',
      type: 'number'
    },
    points: {
      name: 'points',
      control: { type: 'range', min: 3, max: 300, step: 1 },
      defaultValue: DEFAULT_NUMBER_POINTS,
      description: 'The number of points used to construct the blob',
      type: 'number'
    },
    speed: {
      name: 'speed',
      control: { type: 'range', min: 1, max: 10, step: 0.5 },
      defaultValue: DEFAULT_SPEED,
      description: '1–10: simulation speed. 5 = real time',
      type: 'number'
    },
    smoothing: {
      name: 'smoothing',
      control: 'boolean',
      defaultValue: true,
      description: 'Smoothing between points',
      type: 'boolean'
    },
    markers: {
      name: 'markers',
      control: 'boolean',
      defaultValue: false,
      description: 'Show markers at each point',
      type: 'boolean'
    },
    showMousePosition: {
      name: 'showMousePosition',
      control: 'boolean',
      defaultValue: false,
      description: 'Show the position of the mouse relative to the blob',
      type: 'boolean'
    }
  }
} as ComponentMeta<typeof Blob>
//  @ts-ignore
const Template: ComponentStory<typeof Blob> = (args: BlobInterface) => (
  // @ts-ignore
  <Blob {...args} />
)

export const blob = Template.bind({})
