# 0023 Each module keeps its components behind a UI entry, so its index loads no React

Status: accepted

Amends [0018](0018-modules-named-after-the-domain-each-behind-an-index-file.md) and [0021](0021-react-screens-replace-the-old-shell-one-at-a-time-and-take-their-texts-from-a-typed-dictionary.md).

## Context

ADR 0018 gives each module one public entry, its index file. When the screens moved into their modules (ADR 0021), the index files exported the components too: `LevelBars` and `Video` from `exercises/`, `WarmupSheet` from `programs/`, `useText` from `shared/`. A pure file that imports another module through its index then loads React and every `.tsx` file of that module, even though it never calls them. `src/programs/rr.ts` imports `exercises/`, so a Node script that loads it fails, since Node runs `.ts` files as written but cannot load `.tsx`. The lint rule banned React only in the pure file itself, not behind the index it imports. The alternatives were to accept it, as ADR 0021 did for `useText`, or to move every component to `app/`, which would take the screens out of the modules they belong to.

## Decision

- Each module with components has a second public entry, `ui.ts`, next to `index.ts`. `ui.ts` exports the components, hooks and the types they take (`ExerciseSheetShell`, `WorkoutShell`, `TodayShell`, `ProgressSection`). `index.ts` exports only the pure files and the storage adapter.
- A component or `app/` reaches a module on its left through either entry. A pure file reaches only the index.
- In `eslint.config.mjs`, `ui.ts` and the `.tsx` files are their own file categories, and a pure file that imports either is a lint error. `test/scripts/eslint-boundaries.test.js` pins both rules.

## Consequences

- `node -e "import('./src/programs/rr.ts')"` loads the program with no React, so scripts and Node tests can import any pure file.
- A new component is exported from the module's `ui.ts`, never its index. A pure file that needs something a component file holds moves that part into a pure file.
- The consequence of ADR 0021 that a pure file reaches React through the index of `shared/` no longer holds: `useText` is in `shared/ui.ts`.
