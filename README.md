# React-Interactive Blob

React Interactive Blob is an interactive and customizable blob component for react applications. It is built in TypeScript. It can be used just like any other React `JSX` Component.

- ✅ Dependency-Free
- ✅ TypeScript Supported
- ✅ Simple API
- ✅ No Physics knowledge required

<a href="https://www.npmjs.com/package/react-interactive-blob">
  <img src="https://img.shields.io/npm/v/react-interactive-blob?style=for-the-badge">
</a>

---

- [Getting Started](#getting-started)
- [API](#API)
- [Interactive Example](#interactive-example)

## Getting Started

### Install `react-interactive-blob`

```bash

npm install react-interactive-blob

```

```bash

yarn add react-interactive-blob

```

### Add to your project

```tsx
import { Blob } from 'react-interactive-blob'

function MyComponent() {
  return <Blob radius={150} />
}
```

## API

The blob behaves like a puddle of water at the bottom of a bowl: it rests as a circle, the pointer drags the surface like a finger through water, and ripples travel around the edge before settling. While it is at rest the animation loop sleeps.

### Physics props (1–10 scale)

Every physics prop uses the same scale: **1** is the gentlest sensible value, **5** is the tuned default and **10** is the strongest. Steps are even, so going from 5 to 6 changes the behaviour about as much as going from 8 to 9.

| Name | What it controls | 1 | 10 | Default |
| --- | --- | --- | --- | --- |
| `sensitivity` | How strongly the pointer drags the surface | barely reacts | surface follows the pointer closely | 5 |
| `viscosity` | How quickly ripples die out | watery, rings for a long time | syrupy, no bounce | 5 |
| `rippleSpeed` | How fast ripples travel round the edge | slow, lazy ripples | fast, tight ripples | 5 |
| `firmness` | How firmly the bowl pulls the blob back into a circle | loose, floppy | firm, snaps back | 5 |
| `speed` | Simulation speed (5 = real time) | slow motion (¼×) | fast (3×) | 5 |
| `wobble` | Wobble on mount, **0–10** (0 = starts still) | small wobble | big wobble | 0 |

Values outside the range are clamped.

### Other props

| Name | Description | Type | Default Value |
| --- | --- | --- | --- |
| `color` | Color of the blob. Right now only solid colors are supported | string | `"#2f4acf"` |
| `radius` | Radius of the blob at rest, in CSS pixels | number | 128 |
| `points` | Number of points used to construct the outline (minimum 3) | number | 32 |
| `smoothing` | Draw quadratic curves between points | boolean | `true` |
| `markers` | Show square markers at each point | boolean | `false` |
| `showMousePosition` | Show the pointer's direction projected onto the blob | boolean | `false` |

The canvas fills the width of its parent, and its height is derived from `radius` (just tall enough for the blob at its largest bulge: `3 × radius + 16px`). The component forwards its `ref` to the underlying `<canvas>`.

## Interactive Example

[View Interactive Example](https://sammyrobensparadise.github.io/react-interactive-blob/?path=/story/blob--blob)
