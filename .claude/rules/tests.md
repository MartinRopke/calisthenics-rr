---
paths:
  - 'test/**'
---

# Tests

- Every test lives in `test/`, none in `src/` (ADR 0010). `test/unit/` mirrors `src/`: the test for `src/progression/targets.ts` is `test/unit/progression/targets.test.ts`. Unit tests of the modules are TypeScript, under `test/unit/tsconfig.json`, and helpers shared by several tests sit beside them without `.test` in the name. `test/scripts/` tests `scripts/` and `.claude/hooks/`, `test/server/` tests `server/main.ts`.
- Unit, script and server tests run on Vitest (`vitest.config.mjs`, ADR 0016) with no browser. Test the pure modules through their public functions.
- A module that converts to TypeScript brings its unit tests up to the coverage gate of `vitest.config.mjs` in the same change.
- A React component has behavior tests in React Testing Library beside the unit tests (`test/unit/app/Settings.test.tsx` for `src/app/Settings.tsx`). They run in jsdom (the `components` project of `vitest.config.mjs`), render the component inside `AppStoreProvider` with a real store, and pass a stand in for the shell it asks for. A component of a domain module takes the store's values as props, so its test passes them directly (`test/unit/history/Progress.test.tsx`). Query by role and visible text.
- The flows are covered by the `@playwright/test` specs in `test/e2e/*.e2e.js` (`playwright.config.mjs`). `npm run test:e2e` builds `dist/` first, and they start `server/main.ts` on a free port with a temporary `DATA_DIR`, so they run against the build.
- The characterization specs (`characterization-*.e2e.js`) pin today's behavior for the rearchitecture: their assertions and selectors do not change, except on purpose: a deliberate change, such as a text fix, says why and lands in the same commit as the behavior it follows (ADR 0015).
- `test/e2e/visual.e2e.js` compares each screen with the baselines in `test/e2e/baselines/`. A screen change that is meant to look different updates them with `npm run e2e:update` on macOS, and the new pictures are reviewed in the diff.
- `test/e2e/layout.e2e.js` guards the layout at 390 px wide and the 44 px touch targets. Extend it when a screen changes.

## Judgment

ESLint, the time budgets and Stryker check the rest (ADR 0017). These need judgment:

- Test behavior through the module's public interface, never its internals. A test that breaks when the code is refactored without a change in behavior tests the wrong thing.
- One reason to fail per test. A test that checks two behaviors becomes two tests.
- The title describes the behavior in plain words ("repeats the targets after a missed set"), not the function or the case number.
- Pure rules go in unit tests. The e2e covers flows only and stays small: a rule that an e2e checks moves down into a unit test of the module that owns it.
- A surviving mutant in the Stryker report means no test cares about that line. Write the test that would catch it, or delete the test that never catches anything.
