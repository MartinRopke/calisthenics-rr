# 0019 One app store holds the shell state and the workout delegates to advance

Status: accepted

## Context

The shell kept its state in eight mutable globals in `app.js`: the history (`state`), the tab, the workout in progress, its summary, the Progress view, the picked day, the open sheet and the wake lock. Every click handler changed them in place and then called the right render function by hand. The React screens that replace `app.js` one by one need to read the same state while the old shell still runs. `useReducer` plus Context would live inside React and leave the old shell out. A state library would add a runtime package.

## Decision

- `src/app/store.ts` exposes `createAppStore(rules, initial)` with `getState`, `subscribe` and `dispatch`, and the pure `reduce(state, action, rules)`. React screens will read it with `useSyncExternalStore`.
- The app state holds `data` (the history), `tab`, `progTab`, `dayIdx`, `sheet` (the exercise, warm-up or confirm sheet), `workout`, `summary` and `workoutView`, a counter that goes up when the workout screen needs a redraw. A timer tick that moves nothing on screen leaves it alone.
- Every change returns new objects, never a change in place. `dispatch` notifies the listeners only when the state changed.
- A `workoutEvent` action delegates to `advance` from `workout/` (ADR 0012) and, when the workout finishes, applies `applyFinish` and keeps the summary. `dispatch` returns the sounds and the finished result, so the shell plays the sounds and saves.
- `advance` and `applyFinish` come in as `rules`, typed in `store.ts`, while `workout/` and `history/` are plain JavaScript.
- The wake lock lives in `src/app/wake-lock.ts`. The sync status and the draft stay in the history store, which owns them.
- `app.js` subscribes once and redraws the workout, the sheet and the page from what changed. The page under an open workout redraws when the workout closes.

## Consequences

- The shell state rules (rest time limits, keeping the equipment switches on a reset, warm-up swaps) are tested in Node in `test/unit/app/store.test.js`.
- The old shell and the first React screens share one source of truth during the migration.
- A new piece of screen state goes in the store as an action, not as a global in `app.js`.
- Once `workout/` and `history/` are TypeScript, `store.ts` can import them through their index and drop the `rules` argument.
