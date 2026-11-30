# 0017 Lint, time budgets and mutation testing keep the tests honest

Status: accepted

Builds on [0014](0014-deterministic-first.md) and [0016](0016-react-vite-and-strict-typescript.md).

## Context

The rearchitecture rewrites most of the app, and Claude writes most of its tests. A test that runs code without checking it, waits a fixed time for the screen, or mocks the module it claims to test passes today and protects nothing. Coverage cannot see this: it says a line ran, not that an assertion cares about it. Slow tests hurt in another way: `check:fast` runs at every commit and every Stop of Claude, so it must stay quick. The alternatives were review alone (it misses the same things every time) or a text rule in `.claude/rules/tests.md` (ADR 0014 puts a rule a tool can check in the tool).

## Decision

- ESLint checks the tests in `eslint.config.mjs`. Vitest tests (`@vitest/eslint-plugin`): an assertion in every test (`expect` or `node:assert`), no duplicate titles, no `expect` inside a condition or outside a test, the exact matcher where a weaker one is used, and no stored output matchers such as `toMatchSnapshot`. Two local rules in `scripts/eslint/`: `mock-boundaries` lets `vi.mock` mock only packages, never a project path, and `real-timers` forbids `setTimeout`, `setInterval`, `setImmediate` and `node:timers` in a file that does not call `vi.useFakeTimers()`.
- e2e (`eslint-plugin-playwright`): no `waitForTimeout`, no `force: true`, no `networkidle`, every Playwright call awaited, and web first assertions. `test/e2e/helpers.js` gives `openApp` (waits for `/api/state`) and `settle` (waits for the running animations to end).
- Component tests (`test/**/*.test.tsx`, `eslint-plugin-testing-library`): no `container`, no direct node access, no test id queries, queries through `screen`.
- Time budgets that fail: a unit test fails after 200 ms (the `unit` project in `vitest.config.mjs`), and script and server tests after 5 s, since they spawn processes. On CI these per test budgets are 5 times looser: the runner is slower and cold, and the first test of a file there also pays for loading modules. The strict budgets hold locally, where the git hooks run them. `npm run check:fast` fails above 15 s in total (`scripts/lib/check-runner.ts`). An e2e test fails after 30 s, and the e2e suite after 4 min in CI (`playwright.config.mjs`). Nothing is retried, and Playwright counts a flaky test as a failure (`failOnFlakyTests`).
- Stryker (`stryker.config.mjs`, Vitest runner) mutates the pure `.ts` files under `src/` and fails below a mutation score of 80%. `npm run test:mutation` runs it through `scripts/mutation.ts`, which skips the run while there are no such files. It is too slow for `check:fast`, so the `mutation` job in `.github/workflows/mutation.yml` runs it on every pull request, incremental from the cached results of the last run, and on main with every mutant.

## Consequences

- A surviving mutant needs a better test, or the test that never catches anything is deleted.
- An e2e that needs time to pass moves Playwright's clock (`page.clock`) or waits for what the screen shows, never for a fixed time.
- The `vitest/*` assertion rules only see `expect`. Tests that assert with `node:assert` get the assertion check, but not the conditional or weak matcher checks, and the Playwright rules see only `expect` too.
- Branch protection on `main` requires `check`. Requiring `mutation` as well is Martin's call once it has run on a pull request.
