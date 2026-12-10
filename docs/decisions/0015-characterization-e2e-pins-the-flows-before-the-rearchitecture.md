# 0015 Characterization e2e pins the flows before the rearchitecture

Status: accepted

## Context

The rearchitecture replaces the UI and its markup. To prove it changes no behavior, the main flows need tests that pass today and must pass unchanged afterwards. The existing e2e find elements by CSS class and `data-act`, which the new UI will not keep, and they wait on real timers, so a full rest of 90 s is too slow to cover.

## Decision

- `test/e2e/characterization-*.e2e.js` cover the flows listed in the rearchitecture spec: start, resume, leave and discard a workout, a set and rest cycle, holds, warm-up navigation, the exercise sheet and level change, settings toggles and rest times, backup copy and import, session delete and reset.
- Each test runs at 390 px and at desktop width, through `characterize()` in `test/e2e/characterize.js`, with its own server (an empty history) and browser context.
- They find elements only by role, accessible name and visible text, never by class or data attribute.
- Time comes from Playwright's fake clock (`page.clock`): a fixed Monday, paused after load, moved only by `page.clock.runFor`. This narrows the "waits on real timers" consequence of ADR 0009 for these files.

## Consequences

- Step 2 must keep the roles, accessible names and visible texts these tests use, or change a test on purpose and say why.
- The two rest steppers had no accessible name at first, so the tests found them by order: the buttons named `Increase` and `Decrease`, the first pair for the strength rest and the second for the core rest. The React Settings screen (ADR 0021) names each button after its rest ("Increase rest for strength", "Decrease rest for core"), and the test now finds them by those names.
- The other e2e specs (`settings-draft`, `workout`, `layout`, `pause`, `countdown`, `video`) are not characterization specs, but they found elements by `data-act` and ids that the React screens drop. As each screen moved to React, they moved to role and accessible name with the same assertions. A few checks of `layout.e2e.js` still measure elements by class, since they test the layout of those classes. ADR 0024 moved them to role and text too, and removed `settings-draft` and `pause`.
- The tests also pin today's wording as it is, such as "1 exercises" and "1 workouts imported". Fixing that text means updating the test in the same commit.
- The e2e suite grows by about 45 s, beyond the "kept small" note of ADR 0009, for as long as the rearchitecture needs it.
