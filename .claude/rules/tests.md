---
paths:
  - 'test/**'
---

# Tests

- Every test lives in `test/`, none in `src/` (ADR 0010). `test/unit/` mirrors `src/`: the test for `src/domain/logic.js` is `test/unit/domain/logic.test.js`. `test/scripts/` tests `scripts/` and `.claude/hooks/`, `test/server/` tests `server.mjs`.
- Unit tests use `node:test` and `node:assert` with no test dependencies and no browser (ADR 0003). Test the pure modules through their public functions.
- The UI is covered only by the Playwright scripts in `test/e2e/*.e2e.js` (ADR 0009). `npm run test:e2e` builds `dist/` first, and they start `server.mjs` on a free port with a temporary `DATA_DIR`, so they run against the build. Keep them few; push behavior down into a unit test of `src/domain/` when you can.
- `test/e2e/layout.e2e.js` guards the layout at 390 px wide and the 44 px touch targets. Extend it when a screen changes.
