# 0022 Every screen is React, so the visual comparison and the pre-push hook go and CI is the only full gate

Status: accepted

Amends [0014](0014-deterministic-first.md) and [0016](0016-react-vite-and-strict-typescript.md): no hook runs on push, and the visual baselines are gone.

## Context

ADR 0016 kept visual baselines of every screen so each screen that moved to React had to look the same as before. Fonts render differently on macOS and on the Linux CI, so only Martin's Mac compared them, and a pre-push hook ran that comparison because CI could not. The workout was the last screen to move, and it matched the baselines on the React shell. The redesign comes next, and it will change every screen on purpose, so the baselines would fail on each change and need taking again each time. The alternatives were to keep them until the redesign ends, or to run them in CI on a macOS runner, which costs more and still breaks on every redesign change.

## Decision

- `test/e2e/visual.e2e.js`, `test/e2e/baselines/` and the `e2e:update` and `test:visual` scripts are removed.
- `.githooks/` holds only `pre-commit` and `commit-msg`. Nothing runs on push.
- CI (`.github/workflows/ci.yml`, job `check`) is the only full gate: `npm run check` and the whole e2e.
- The layout of a screen is checked by `test/e2e/layout.e2e.js` and by looking at it with the `verify-ui` skill.

## Consequences

- A push is fast, and a screen change no longer needs new pictures.
- A change in how a screen looks is caught only by the layout tests, by `verify-ui` and by review, not by a pixel comparison.
- A layout rule worth keeping becomes a test in `test/e2e/layout.e2e.js`.
