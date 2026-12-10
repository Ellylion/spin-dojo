# Spin Dojo

A Tetris spin trainer: lessons for T, S/Z, L/J and I spins with demos, guided and timed practice, opener practice (TKI, DT Cannon, Perfect Clear Opener), and a setup coach for free play.

## Layout

- `src/app.html`: the page (layout, styles, UI). The engine is inlined at the `/*ENGINE*/` placeholder.
- `src/engine.js`: SRS rotation, kicks, spin detection and the input solver.
- `src/coach.js`: slot detection and placement suggestions for the setup coach.
- `src/openers.js`: opener shapes, and the search that deals buildable queues and plans each placement.
- `scripts/check.mjs`: checks that every lesson board and every opener (and their mirrors) can be solved.
- `scripts/build.mjs`: writes `dist/index.html`.

## Run locally

```
node scripts/check.mjs
node scripts/build.mjs
open dist/index.html
```

No dependencies: just Node 18 or later.

## Deploying

Every push to `main` runs the checks, builds the page and publishes it to GitHub Pages. Pull requests run the checks only.
One-time setup: in the repo, open Settings → Pages and set Source to "GitHub Actions".
