# calisthenics-rr

A workout app I built for my own training because I didn't like the workout apps I tried. It follows the Recommended Routine (RR) of r/bodyweightfitness, the plan I chose: it guides each workout step by step, with timers and sound cues, raises the targets as I progress and keeps the history.

It runs in the browser on my Mac for now. It has not been tested on an iPhone yet. Next, I want to add a second, different workout program for my girlfriend.

## How it was built

I built it with Claude Code as the coding agent. I decide what the app does and set the limits, the agent writes the code, and tools check the work instead of trusting it. Every rule goes to the most deterministic place that can hold it ([automation guide](docs/agents/automation.md), ADR 0014).

- **Claude Code hooks** (`.claude/hooks/`). Before a shell command runs, a guard blocks force pushes, `git reset --hard`, skipped git hooks and writes into the data folder. After each edit, Prettier and ESLint run and what they cannot fix goes back to the agent. When the agent ends a turn that changed files, the fast check runs, and a failure sends it back to fix it.
- **Permissions** in `.claude/settings.json` say what the agent may run, read or edit, and a test keeps them.
- **Tests.** New logic and every bug fix start with a failing test. Unit and component tests run on Vitest and React Testing Library, Playwright covers the main flows, the pure modules keep 90% coverage, and Stryker mutation testing fails a pull request below a score of 80%.
- **Pull requests.** One branch and one pull request per change. CI runs the full check, the e2e and the mutation tests, and branch protection on `main` requires them. The agent opens the pull request, and I review and merge it.
- **Context for the agent.** `CLAUDE.md`, path rules in `.claude/rules/`, project skills (`new-adr`, `verify-ui`), a [glossary](GLOSSARY.md) and 24 [architecture decisions](docs/decisions/README.md).

Stack: TypeScript, React, Vite, Zod, Node 24 (a zero dependency server), Vitest, Playwright, Stryker, ESLint, Prettier, GitHub Actions.

## Commands

The project needs Node 24 (`.nvmrc`, `engines` in `package.json`). Run `nvm use` if you use nvm. `.npmrc` sets `save-exact`, so `npm install <pkg>` pins the exact version.

```
npm install        # once, for the dev tools (Vite, TypeScript, ESLint, Prettier, Vitest, Playwright)
npm run check:fast # format check, lint, typecheck, unit tests, custom checks, before committing
npm run check      # check:fast plus Knip and server tests, before pushing
npm start          # builds into dist/, then serves it at http://localhost:8000
npm run home       # same, reachable from the iPhone, Mac stays awake
npm run dev        # Vite with hot reload at http://localhost:5173, /api proxied to the home server
npm run build      # Vite build into dist/
npm run typecheck  # TypeScript (tsc) on src/, server/, scripts/ and .claude/hooks/, no output files
npm test           # unit, script and server tests (Vitest)
npm run lint       # ESLint
npm run format     # Prettier, rewrites files
npm run format:check
npm run e2e:install # once, downloads Chromium for Playwright (user cache, not the repo)
npm run test:e2e   # builds, then @playwright/test in test/e2e/ against the build
npm run test:mutation # Stryker on the pure .ts files under src/ (CI runs it on every pull request)
```

Opening `src/index.html` or `dist/index.html` from disk does not work: the source needs Vite and the build needs the server for `/api`. Use `npm start` or `npm run dev`.

## Git hooks

The hooks live in `.githooks/`, and `npm install` enables them (the `prepare` script sets `core.hooksPath`). They also work in a `git worktree`. `pre-commit` runs `npm run check:fast`, and `commit-msg` runs the dash, English and internal reference checks on the message. Nothing runs on push: `npm run check` and the whole e2e run in CI, the only full gate. Each hook names the step that failed. Skip one once with `--no-verify`.

## Credits

The training plan comes from the [Recommended Routine](https://www.reddit.com/r/bodyweightfitness/wiki/kb/recommended_routine/) of the
r/bodyweightfitness wiki. I built this app to help me follow it
because it matches my goals. This project is unofficial and not affiliated
with r/bodyweightfitness or its authors.

## Progression rule

Starts at 3x5, adds 1 rep per set each workout up to 3x8, then moves to the next level at 3x5. Isometrics go from 10 to 30 s.

## Home use

Not tested on an iPhone yet. `npm run home` already serves the app to other devices on the same Wi-Fi.

Use the app on your iPhone while the Mac serves it over the home Wi-Fi.

1. On the Mac, run `npm run home`. The server prints the local URL and the network URLs.
2. On the iPhone, on the same Wi-Fi, open `http://<ip>:8000` (or `http://<mac-name>.local:8000`) in Safari.
3. Tap Share, then Add to Home Screen.

Notes:

- Anyone on the same Wi-Fi can reach the app and read or change the history. Use it only on a network you trust. Set `HOST=127.0.0.1` to go back to local-only access.
- Reserve the Mac's IP address in the router, so the URL does not change.
- The Mac must stay awake. `npm run home` uses `caffeinate` to prevent idle sleep while the server runs.
- YouTube videos over plain http by IP address are untested and may fail with error 153.

## Architecture and conventions

### Modules

`src/` has one module per domain concept (ADR 0018). The table lists them in order from left to right, top to bottom here: a module imports only the ones on its left, and only through their index file (`index.ts`) or, from a component, their UI entry (`ui.ts`, ADR 0023).

| Module             | Role                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/shared/`      | Generic helpers: dates (`isoDate`, week starts), sounds (`createSounds`: keeps the `AudioContext` alive after screen locks, queues chimes, plays countdown beeps on time, vibrates) and the typed dictionary of every text on screen (`dictionary.ts`, ADR 0021). Its UI entry has `useText`, the bar chart (`BarChart.tsx`) and the frame of a sheet (`Sheet.tsx`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/exercises/`   | The exercise catalog and ladders (`catalog.ts`), the videos (`videos.ts`) and the YouTube player URLs and messages (`youtube.ts`), the level of an exercise (`ladderOf`, `currentLevel`) and `namesItsExercise`. Its UI entry has the level bars (`LevelBars.tsx`), the "Needs: ..." line of an exercise with equipment (`Equipment.tsx`), the video box (`Video.tsx`) and the exercise sheet (`ExerciseSheet.tsx`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/progression/` | The target rule (ADR 0011): `targetsFor`, `setResult` and `prescribe`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `src/programs/`    | The RR program (`rr.ts`: pairs, core, starting levels, warmup, the weekly goal), the steps and rest of a workout, the warmup items, the schedule hint and the week calendar. Its UI entry has the warm-up sheet (`WarmupSheet.tsx`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `src/workout/`     | The guided workout: `start`, `advance` (events in, next workout and sound cues out) and `readout` (ADR 0012), `finishWorkout`, the level rules of a workout in progress (`levels.ts`: `levelLocked`, `changeLevelEvent`) and what its screen shows (`screen.ts`). Its UI entry has the workout screen (`WorkoutScreen.tsx`, its parts in `WorkoutParts.tsx` and the summary in `WorkoutSummary.tsx`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `src/history/`     | Sessions and stats (`applyFinish`, `seriesFor`, `levelUps`, `weeklyCounts`, `weekStreak`, `projectWorkouts`, `todayProjection`), the changes the shell makes to the history (`changes.ts`, ADR 0019), the Zod schemas of the stored history, the backup and the draft (`schemas.ts`, ADR 0020) and the history store (`storage.ts`): the server file wins over the browser copy (ADR 0013). Its UI entry has the Today screen (`Today.tsx`, its list of exercises in `Plan.tsx`) and the Progress screen (`Progress.tsx`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `src/app/`         | Imperative shell: `main.tsx` is the entry point, `store.ts` holds the shell state (ADR 0019) and `shell.ts` turns what the screens ask for into store actions, saves the history and the draft and plays the sounds. Every screen is React (ADR 0021): one root that `ScreenRoot.tsx` mounts on `#app` draws the three tabs (Today and Progress of `history/`, `Settings.tsx`) and the tab bar (`TabBar.tsx`), and through portals the workout of `workout/` into `#overlay`, the open sheet into `#sheet` (`Sheets.tsx` picks the exercise sheet of `exercises/`, the warm-up sheet of `programs/` or a confirmation) and the toast into `#toast`. Screens read the store through `AppStore.tsx`, the screens of the modules by way of thin components such as `TodayScreen.tsx`. The hooks in `browser.ts` run the workout tick, the wake lock, the page scroll lock, the browser events and the captions of the video players, which the video box of `exercises/` takes through `PlayerCaptions`. With `src/index.html` and `src/style.css`. |

| Path                                      | Role                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| `server/main.ts`                          | Serves the Vite build in `dist/` and `/api/state`. Zero dependencies.      |
| `test/unit/`, `test/server/`, `test/e2e/` | All tests: unit (mirrors the modules), server and Playwright (`*.e2e.js`). |

`src/` holds only what ships to the browser. Tests live in `test/`, and `test/unit/` mirrors the `src/` folders (`*.test.ts`, `*.test.js` for the parts still in JavaScript).

Runtime packages come only from the allowlist in `scripts/checks/lib/dependencies.ts`, and the browser asks no third party host besides Google Fonts (Archivo) and YouTube (ADR 0016).

Dependency rule: a module imports only the modules on its left, through their index file or their UI entry, and inside a module every `.js` and `.ts` file but the index, the UI entry and `history/storage.ts` is pure: no React, no component, no UI entry, no storage adapter, and not the index of its own module. The `.tsx` components of a module (ADR 0021) may use React, and the module exports them from its `ui.ts` (ADR 0023), so its `index.ts` loads no React and Node can import any pure file. `eslint-plugin-boundaries` enforces both (ADR 0018). `profiles/` will sit between `history/` and `app/`.

Domain terms (workout, session, level, step, draft, sound cue, prescription) are defined in [GLOSSARY.md](GLOSSARY.md).

### Code style

- Modern JavaScript: `const` and `let`, arrow functions only, named exports only, native ES modules.
- Comments explain why, never what: each one starts with `WHY:`. JSDoc, TODO and commented-out code are not allowed, and an `eslint-disable` needs `-- reason`. A local ESLint rule in `scripts/eslint/` checks this.
- Vite bundles `src/index.html` and `src/app/main.tsx` into `dist/` (ADR 0016). TypeScript checks with every strict flag in `tsconfig.json` and `allowJs`, so modules convert one at a time. `server/`, `scripts/` and `.claude/hooks/` are TypeScript too, run by Node 24 with no build (it strips the types, and `erasableSyntaxOnly` keeps out syntax it cannot strip). Each of them has a `tsconfig.json` that extends `tsconfig.node.json`, which adds the Node types, and `npm run typecheck` runs `tsc` on the app and on each of them. `.ts` and `.tsx` files get typescript-eslint `strictTypeChecked` and the bans in `eslint.config.mjs` (no `any`, no `as` except `as const`, no non-null assertion). Imports name the `.ts` file (`allowImportingTsExtensions`), because the resolver of the module order rule does not map `.js` to `.ts`. Domain data is `as const satisfies Type`, and the state a pure function reads is a `Readonly` type.
- English only: code, comments, docs, commits and app text. `scripts/checks/english.ts` and `scripts/checks/dashes.ts` enforce it.
- Formatted by Prettier, checked by ESLint and TypeScript. All are devDependencies only.

### TDD

New logic and every bug fix start with a failing test. Unit, script and server tests run on Vitest and live in `test/`, mirroring `src/` (for example `test/unit/progression/targets.test.ts`). React components have behavior tests in React Testing Library (`test/unit/**/*.test.tsx`, in jsdom), and the flows are covered by the Playwright e2e. `test/e2e/characterization-*.e2e.js` (with the shared setup in `characterize.js`) pin today's main flows at 390 px and at desktop width, so the rearchitecture can prove it changes nothing. It finds elements only by role and visible text and runs timers on Playwright's fake clock (`page.clock`). A failed e2e leaves a trace in `playwright-report/` (`npx playwright show-report`). The pure `.ts` files under `src/` keep 90% of lines and branches covered. Stryker mutates them and fails below a mutation score of 80%. ESLint keeps the tests honest (an assertion in each, no fixed waits in the e2e, no mocks of project modules), and time budgets fail a slow test or a slow `check:fast` (ADR 0017).

### Decisions

Each structural decision has an ADR in [docs/decisions](docs/decisions/README.md):

- [0001 Functional core and storage adapter](docs/decisions/0001-functional-core-and-storage-adapter.md)
- [0002 Modern JavaScript replaces ES5](docs/decisions/0002-modern-javascript.md)
- [0003 TDD with node:test](docs/decisions/0003-tdd-with-node-test.md)
- [0004 ESLint and Prettier as devDependencies only](docs/decisions/0004-eslint-and-prettier.md)
- [0005 Native ES modules without a build](docs/decisions/0005-native-es-modules-no-build.md)
- [0006 English-only repository](docs/decisions/0006-english-only.md)
- [0007 Home server on the LAN](docs/decisions/0007-home-server-on-the-lan.md)
- [0008 Source layout under src/](docs/decisions/0008-source-layout.md)
- [0009 End-to-end tests with Playwright for Node](docs/decisions/0009-e2e-with-playwright-node.md)
- [0010 Tests in a top-level test/ folder](docs/decisions/0010-tests-in-test-folder.md)
- [0011 Targets depend only on hitting them](docs/decisions/0011-targets-depend-only-on-hitting-them.md)
- [0012 The guided workout is a pure module driven by events](docs/decisions/0012-workout-is-a-pure-module-driven-by-events.md)
- [0013 The server file is the source of truth for the history](docs/decisions/0013-server-file-is-the-source-of-truth.md)
- [0014 Deterministic first: where each rule lives](docs/decisions/0014-deterministic-first.md)
- [0015 Characterization e2e pins the flows before the rearchitecture](docs/decisions/0015-characterization-e2e-pins-the-flows-before-the-rearchitecture.md)
- [0016 React, Vite and strict TypeScript](docs/decisions/0016-react-vite-and-strict-typescript.md)
- [0017 Lint, time budgets and mutation testing keep the tests honest](docs/decisions/0017-lint-time-budgets-and-mutation-testing-keep-the-tests-honest.md)
- [0018 Modules named after the domain, each behind an index file](docs/decisions/0018-modules-named-after-the-domain-each-behind-an-index-file.md)
- [0019 One app store holds the shell state and the workout delegates to advance](docs/decisions/0019-one-app-store-holds-the-shell-state-and-the-workout-delegates-to-advance.md)
- [0020 Zod checks the stored history, the backup and the draft](docs/decisions/0020-zod-checks-the-stored-history-the-backup-and-the-draft.md)
- [0021 React screens replace the old shell one at a time and take their texts from a typed dictionary](docs/decisions/0021-react-screens-replace-the-old-shell-one-at-a-time-and-take-their-texts-from-a-typed-dictionary.md)
- [0022 Every screen is React, so the visual comparison and the pre-push hook go and CI is the only full gate](docs/decisions/0022-every-screen-is-react-so-the-visual-comparison-and-the-pre-push-hook-go-and-ci-is-the-only-full-gate.md)
- [0023 Each module keeps its components behind a UI entry, so its index loads no React](docs/decisions/0023-each-module-keeps-its-components-behind-a-ui-entry-so-its-index-loads-no-react.md)
- [0024 The e2e find elements by role and text, and the layout spec checks only what a person would notice](docs/decisions/0024-the-e2e-find-elements-by-role-and-text-and-the-layout-spec-checks-only-what-a-person-would-notice.md)

## Future ideas

The layers are meant to allow these without rewrites:

- JSON backup and export to iCloud Drive through the share sheet.
- PWA install and offline use.
- Sync between devices.
- Tailscale access from outside home.
