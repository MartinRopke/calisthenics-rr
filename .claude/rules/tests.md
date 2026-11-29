---
paths:
  - 'test/**'
---

# Tests

- Every test lives in `test/`, none in `src/` (ADR 0010). `test/unit/` mirrors `src/`: the test for `src/domain/logic.js` is `test/unit/domain/logic.test.js`. `test/scripts/` tests `scripts/` and `.claude/hooks/`, `test/server/` tests `server.mjs`.
- Unit, script and server tests run on Vitest (`vitest.config.mjs`, ADR 0016) with no browser. Import `test`, `describe` and the hooks from `vitest`. Test the pure modules through their public functions.
- The pure `.ts` files under `src/` must keep 90% of lines and branches covered: `npm run check:fast` runs the unit tests with `--coverage` and fails below that. A module that converts to TypeScript brings its tests up to the gate in the same change.
- The UI is covered only by the `@playwright/test` specs in `test/e2e/*.e2e.js` (`playwright.config.mjs`). `npm run test:e2e` builds `dist/` first, and they start `server.mjs` on a free port with a temporary `DATA_DIR`, so they run against the build. Keep them few; push behavior down into a unit test of `src/domain/` when you can.
- The characterization specs (`characterization-*.e2e.js`) pin today's behavior for the rearchitecture: their assertions and selectors do not change.
- `test/e2e/visual.e2e.js` compares each screen with the baselines in `test/e2e/baselines/`. A screen change that is meant to look different updates them with `npm run e2e:update` on macOS, and the new pictures are reviewed in the diff.
- `test/e2e/layout.e2e.js` guards the layout at 390 px wide and the 44 px touch targets. Extend it when a screen changes.
