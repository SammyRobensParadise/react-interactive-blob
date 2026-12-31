import{n}from"./rolldown-runtime-Dxh6kD9_.js";import{A as t,a,b as r,j as i,o,s}from"./blocks-Cb3ii2QV.js";var e;function c(){return(c=n((()=>{e=`# React Interactive Blob

An interactive, customizable blob for React. It behaves like a **puddle of water at the bottom of a bowl**: it rests in its shape, dragging the pointer through it is like dragging a finger through water, and ripples travel around the edge before settling.

- ✅ Dependency-free (React is a peer dependency)
- ✅ TypeScript types included
- ✅ Simple API: every physics prop is a 1–10 slider
- ✅ No physics knowledge required
- ✅ Light on CPU: sleeps when nothing is moving, pauses off screen

<a href="https://www.npmjs.com/package/react-interactive-blob">
  <img src="https://img.shields.io/npm/v/react-interactive-blob?style=for-the-badge">
</a>

**[Try it in the interactive Storybook →](https://sammyrobensparadise.github.io/react-interactive-blob/?path=/story/blob--playground)**

---

- [Getting started](#getting-started)
- [Examples](#examples)
- [API](#api)
- [How it works](#how-it-works)
- [Migrating from 0.0.x](#migrating-from-00x)
- [Development](#development)
- [Releasing](#releasing)

## Getting started

\`\`\`bash
npm install react-interactive-blob
# or
yarn add react-interactive-blob
\`\`\`

Requires React 16.8 or newer.

\`\`\`tsx
import { Blob } from 'react-interactive-blob'

function MyComponent() {
  return <Blob radius={150} />
}
\`\`\`

The canvas fills the width of its parent. Its height is worked out from \`radius\`, so you never need to size it yourself.

## Examples

\`\`\`tsx
// A blob that keeps moving gently on its own
<Blob noise={4} />

// Rest shapes: circle (default), square, triangle, or a random puddle
<Blob shape="square" points={48} />
<Blob shape="triangle" points={48} />
<Blob shape="random" seed={7} />   // same puddle every time
<Blob shape="random" />            // a new puddle on each mount

// Thick and slow, like honey
<Blob viscosity={9} rippleSpeed={3} speed={4} />

// Very responsive water that bounces a lot
<Blob sensitivity={8} viscosity={2} />

// Access the underlying <canvas>
const ref = useRef<HTMLCanvasElement>(null)
<Blob ref={ref} />
\`\`\`

## API

### Physics props (1–10 scale)

Every physics prop uses the same scale: **1** is the gentlest sensible value, **5** is the tuned default and **10** is the strongest. Steps are even, so going from 5 to 6 changes the behaviour about as much as going from 8 to 9. Values outside the range are clamped.

| Prop | What it controls | At 1 | At 10 | Default |
| --- | --- | --- | --- | --- |
| \`sensitivity\` | How strongly the pointer drags the surface | barely reacts | surface follows the pointer closely | 5 |
| \`viscosity\` | How quickly ripples die out | watery, rings for a long time | syrupy, no bounce | 5 |
| \`rippleSpeed\` | How fast ripples travel around the edge | slow, lazy ripples | fast, tight ripples | 5 |
| \`firmness\` | How firmly the blob is pulled back into its rest shape | loose, floppy | firm, snaps back | 5 |
| \`speed\` | Simulation speed (5 = real time) | slow motion (¼×) | fast (3×) | 5 |

### Motion props (0–10, 0 = off)

| Prop | What it does | Default |
| --- | --- | --- |
| \`noise\` | Background motion so the blob keeps moving gently on its own. About ±1% of the radius at 1, ±3.5% at 5, ±10% at 10. | 0 |
| \`wobble\` | A wobble given when the blob mounts. Changing it later gives a fresh wobble. | 0 |

### Shape props

| Prop | Description | Type | Default |
| --- | --- | --- | --- |
| \`shape\` | Rest shape the blob settles back into | \`'circle' \\| 'square' \\| 'triangle' \\| 'random'\` | \`'circle'\` |
| \`radius\` | Furthest distance from the centre to the edge at rest, in CSS px. For a square or triangle this is the distance to the corners; a random puddle reaches it at its widest point. | number | 128 |
| \`seed\` | Seed for the \`random\` shape. The same seed always draws the same puddle. If you leave it out, each mount gets a new puddle. | number | random |

Changing \`shape\` while the blob is on screen morphs it smoothly into the new shape. Square and triangle corners are slightly rounded when \`smoothing\` is on; use more \`points\` (around 48) for crisper sides.

### Appearance props

| Prop | Description | Type | Default |
| --- | --- | --- | --- |
| \`color\` | Fill colour (solid colours only) | string | \`'#2f4acf'\` |
| \`points\` | Number of points used to build the outline (minimum 3) | number | 32 |
| \`smoothing\` | Draw smooth curves between points instead of straight lines | boolean | \`true\` |
| \`markers\` | Show square markers at each point | boolean | \`false\` |
| \`showMousePosition\` | Show the pointer's direction projected onto the blob | boolean | \`false\` |

### Sizing and ref

- **Width** fills the parent element's content box and follows resizes.
- **Height** is \`3 × radius + 16px\`, which is just tall enough for the blob at its largest bulge (the surface never bulges more than half the radius past its rest shape).
- The component forwards its \`ref\` to the underlying \`<canvas>\`.

All props can be changed while the blob is running; there is no need to remount it.

## How it works

The outline is a ring of points. Each point has a **rest radius** (the shape) and an **offset** from it, and on every physics step it feels:

- **surface tension** from its neighbours, which makes ripples travel around the edge (\`rippleSpeed\`),
- the **bowl** pulling it back to its rest shape (\`firmness\`),
- **viscous damping** (\`viscosity\`),
- **drag towards the pointer's motion** when the pointer is close to it (\`sensitivity\`). Moving outwards through the edge pulls the surface out; moving inwards pushes it in,
- optional smooth **background noise**: a few slowly drifting waves (\`noise\`).

The puddle **conserves its area**, like water: pushing one side in makes the rest bulge out.

The simulation uses a fixed time step, so it behaves the same on 60 Hz and 120 Hz screens. When there is no noise and the surface has settled, the animation loop **stops completely** and wakes on the next pointer movement near the blob. It always pauses while the canvas is scrolled off screen and is cleaned up on unmount. With \`noise\` above 0 the loop keeps running while the blob is visible.

## Migrating from 0.0.x

0.1.0 rewrote the physics and changed the API.

| 0.0.x | 0.1.0 |
| --- | --- |
| \`friction\` (≈0.0095) | \`viscosity\` (1–10, default 5) |
| \`elasticity\` (≈0.001) | \`rippleSpeed\` (1–10, default 5) |
| \`radial\` (≈0.1) | \`firmness\` (1–10, default 5) |
| \`acceleration\` | \`wobble\` (0–10, default 0) |
| \`sensitivity\` (≈0.5) | \`sensitivity\` (now 1–10, default 5) |
| \`speed\` (≈0.5) | \`speed\` (now 1–10, default 5) |
| \`height\` | removed; worked out from \`radius\` |
| – | new: \`shape\`, \`seed\`, \`noise\` |

The defaults have changed as well: the blob now starts still instead of breathing randomly, and \`markers\` defaults to \`false\`.

## Development

| Command | What it does |
| --- | --- |
| \`make setup\` | Install dependencies |
| \`make start\` | Start Storybook at http://localhost:6006 |
| \`make test\` | Run the Playwright end-to-end tests against Storybook (starts Storybook if it isn't running) |
| \`make build\` | Build the library into \`dist/\` (CommonJS, ES module and type declarations) |
| \`make storybook\` | Build the static Storybook into \`storybook-static/\` |
| \`make publish\` | Build and deploy Storybook to GitHub Pages |

The first time you run the tests, install the browser with \`npx playwright install chromium\`.

Project layout:

\`\`\`
src/components/blob/blob.component.tsx  React wrapper: lifecycle, props, events
src/components/blob/blob.renderer.ts    Simulation and canvas drawing
src/components/blob/blob.config.ts      Defaults and the 1–10 → physics mappings
src/stories/                             Storybook stories and docs
e2e/                                     Playwright tests
\`\`\`

## Releasing

Releases are published to npm by GitHub Actions when a version tag is pushed. No npm token is stored: the workflow uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers), and each release gets a provenance badge on npm.

1. Add the new version's notes under a \`## x.y.z\` heading in \`CHANGELOG.md\` and commit.
2. Bump the version and tag it, then push:
   \`\`\`bash
   npm version minor        # or patch / major; updates package.json and creates the vX.Y.Z tag
   git push --follow-tags
   \`\`\`
3. The **Release** workflow runs the full CI (typecheck, build, Storybook build, e2e tests), checks that the tag matches \`package.json\`, publishes to npm and creates a GitHub release from the CHANGELOG section.

Pre-release tags such as \`v0.2.0-beta.1\` are published under npm's \`next\` dist-tag, so \`npm install react-interactive-blob\` keeps installing the latest stable release.

Every push to \`main\` and every pull request runs the **CI** workflow.

## License

MIT
`})))()}function l(n){return d.jsxs(d.Fragment,{children:[d.jsx(o,{title:`Introduction`}),`
`,d.jsx(a,{children:e})]})}function u(n={}){let{wrapper:t}={...i(),...n.components};return t?d.jsx(t,{...n,children:d.jsx(l,{...n})}):l(n)}var d;function f(){return(f=n((()=>{d=r(),t(),s(),c()})))()}f();export{u as default};