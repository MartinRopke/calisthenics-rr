# 0018 Modules named after the domain, each behind an index file

Status: accepted

Supersedes [0008](0008-source-layout.md). Amends [0001](0001-functional-core-and-storage-adapter.md) and [0010](0010-tests-in-test-folder.md).

## Context

ADR 0008 split `src/` by technical layer: `domain/`, `storage/`, `ui/`, `audio/`. Every rule lived in one `logic.js` and all the data in one `data.js`, so a reader had to open both to find where targets, the warmup or the week calendar came from. The folders said "this is a web app", not "this is a workout app". The rearchitecture adds React screens, profiles and a second program, and each needs a clear home. The rule that dependencies point inward (ADR 0001) was only a sentence in the README. The alternatives were to keep the layers and add folders inside `domain/`, or a feature folder per screen. Screens combine several concepts (Today shows the program, the progression and the history), so neither gave one obvious place per rule.

## Decision

- `src/` has one folder per domain concept, in this order: `shared/` (dates, sounds), `exercises/` (`SLOTS`, `LADDERS`, videos, `ladderOf`, `currentLevel`), `progression/` (`targetsFor`, `setResult`, `prescribe`), `programs/` (the RR program in `rr.js`, `isActive`, `buildSteps`, `restSeconds`, `warmupItems`, `scheduleHint`, `weekCalendar`), `workout/` (`start`, `advance`, `readout`, `finishWorkout`), `history/` (the store in `storage.js`, `defaultState`, `applyFinish`, `seriesFor`, `weeklyCounts`, `weekStreak`, `projectWorkouts`), then `profiles/` (not created yet) and `app/` (the shell `app.js` and `views.js`).
- A module imports only from the modules on its left, and only through their `index.js` (later `index.ts`). Files inside one module import each other freely.
- Inside a module every file except `index` and the storage adapter `history/storage.js` is pure: it never imports React, the storage adapter, or the index of its own module (which may re-export the adapter). Components will be `.tsx` files and are exempt.
- `eslint-plugin-boundaries` in `eslint.config.mjs` enforces both rules on `src/`. `test/scripts/eslint-boundaries.test.js` pins them.
- `projectWorkouts` lives in `history/`, not `programs/`: it finishes simulated workouts and applies them to a copy of the state, so it needs `workout/` and `history/`.
- `test/unit/` mirrors the modules (`test/unit/progression/targets.test.ts` tests `src/progression/targets.ts`). Tests import through the index files too, but the lint rule does not check them.

## Consequences

- The folder names say what the app does, and a new rule has one obvious module: the leftmost one that has everything it needs.
- A wrong way import is a lint error, not a review comment. Moving a function to another module means exporting it from that module's index.
- `shared/` stays generic: anything that knows about exercises or workouts belongs further right. ADR 0021 makes the one exception, the dictionary of texts.
- `history/index.js` re-exports the storage adapter, so only `app/` and `profiles/` reach it. A module on the left that needs data from the history receives it as an argument.
- ADR 0023 gives each module with components a second entry, `ui.ts`, so the index stays pure.
- Each module converts to TypeScript on its own: the index is its public API, so the files behind it can change without touching the callers.
