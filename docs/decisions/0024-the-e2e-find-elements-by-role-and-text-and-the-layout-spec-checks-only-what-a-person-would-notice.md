# 0024 The e2e find elements by role and text, and the layout spec checks only what a person would notice

Status: accepted

Builds on [0017](0017-lint-time-budgets-and-mutation-testing-keep-the-tests-honest.md) and [0022](0022-every-screen-is-react-so-the-visual-comparison-and-the-pre-push-hook-go-and-ci-is-the-only-full-gate.md). Closes the note on `layout.e2e.js` in [0015](0015-characterization-e2e-pins-the-flows-before-the-rearchitecture.md).

## Context

The characterization specs found elements only by role and visible text, and they passed unchanged through the move to React. The other e2e specs still found some elements by class or id (`.w-name`, `#restTime`, `.w-links`). `layout.e2e.js` was the test file that changed most often: a class rename broke it with no change a person could see. It also pinned cosmetic details, such as a label centered within 2 px or a chip shadow that is not cut. `pause.e2e.js` and most of `settings-draft.e2e.js` repeated what the characterization specs and the unit tests already checked. The alternatives were a text rule in `.claude/rules/tests.md` (ADR 0014 puts a rule a tool can check in the tool) or keeping the class selectors and fixing them at each redesign.

## Decision

- ESLint rejects a class or id selector (`.name`, `#name`) passed as a string to the calls that take a CSS selector (`locator`, `querySelector`, `hover` and the like) in `test/e2e/`, also inside `page.evaluate`. A tag such as `iframe` is allowed. `test/scripts/eslint-test-rules.test.js` keeps the rule.
- `layout.e2e.js` checks what a person would notice: the video covers no button and no swap chip, and the warm-up, set and rest screens fit in the window without scrolling. It finds the video, its caption and the buttons by role and text, and compares where they sit.
- How a screen looks (spacing, alignment, shadows, a label that breaks across lines) is checked by eye with the `verify-ui` skill, not by a test.
- `pause.e2e.js` and `settings-draft.e2e.js` are gone. `browser-only.e2e.js` keeps the one flow nothing else covered: an imported history stays in the browser across a reload when the server has no file.

## Consequences

- A redesign that renames classes or changes markup leaves the e2e alone, as long as roles, names and texts stay.
- A layout bug that moves nothing a person uses, such as a shadow cut by 1 px, is no longer caught by a test.
- A new layout check measures elements a person sees, found by role or text. If a control has no role or name to find it by, it gets one in the component (`.claude/rules/react.md`), not a class in the test.
