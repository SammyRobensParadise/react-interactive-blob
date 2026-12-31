# Changelog

## 0.1.0

This release contains breaking changes. See [Migrating from 0.0.x](README.md#migrating-from-00x).

### New

- The physics is rewritten so the blob behaves like a puddle at the bottom of a bowl. Dragging the pointer through it works like dragging a finger through water, ripples travel around the edge, and the puddle keeps its area.
- `shape` prop: `'circle'`, `'square'`, `'triangle'` or `'random'` (an organic puddle). Changing it morphs the blob into the new shape.
- `seed` prop, so the `random` shape can be reproduced.
- `noise` prop (0–10) for gentle background motion.
- Pointer events, so touch works too.
- Rendering is sharp on high-DPI screens.
- `BlobShape` type export.

### Changed (breaking)

- Physics props use a 1–10 scale with 5 as the default.
- Renamed props: `friction` → `viscosity`, `elasticity` → `rippleSpeed`, `radial` → `firmness`, `acceleration` → `wobble`.
- Removed `height`. The canvas height is now worked out from `radius`.
- The blob starts still; `wobble` is 0 by default.
- `markers` defaults to `false`, matching the documentation.
- `ref` is forwarded to the `<canvas>`.

### Fixed

- The idle blob no longer breathes by a random amount on every page load.
- Pointer position is now measured relative to the canvas. Previously it used viewport coordinates, which broke when the canvas was not at the top-left of the page.
- Simulation speed no longer depends on display refresh rate.
- The animation loop is cancelled on unmount (it used to keep running forever), sleeps at rest and pauses while off screen.
- `package.json` now declares `types`, `exports`, `files` (only `dist/` is published) and React as a peer dependency.

### Tooling

- Storybook 11 (Vite), TypeScript 5.9, Rollup 4.
- Playwright end-to-end tests (`make test`).
- GitHub Actions: CI on pushes and pull requests, and tag-triggered npm publishing with trusted publishing and provenance.
- `npm audit`: 0 vulnerabilities.

## 0.0.1

- Initial release.
