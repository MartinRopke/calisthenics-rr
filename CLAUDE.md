# calisthenics-rr

Workout web app for the Recommended Routine (RR) of r/bodyweightfitness. It guides the day's workout, applies progression automatically and keeps the history. A single user (Martin). For now it runs on the Mac, in the browser at any window size; iPhone support is a future effort.

## Commands

- `npm run check:fast` while working and before committing (about a second, the pre-commit hook runs it). `npm run check` before opening a pull request (CI runs it): it is the full definition of "ok", and its steps are in `scripts/check-steps.ts`.
- `npm run test:e2e` after touching `src/` (run `npm run e2e:install` once first). Screenshots land in `shots/`, traces of failures in `playwright-report/`.
- `npm start` builds the app with Vite into `dist/` and serves it at http://localhost:8000. `npm run dev` runs Vite with hot reload at http://localhost:5173, with `/api` proxied to the home server. Opening an `index.html` from disk fails.
- `npm run typecheck` runs `tsc` (also a step of `check:fast`).
- `npm run format` rewrites files with Prettier. The other scripts are in `package.json`.
- Git hooks in `.githooks/` (enabled by `npm install`) run `check:fast` on commit and the dash, English and internal reference checks on the message. Nothing runs on push: CI is the only full gate.

## Where things are

- `src/` is what Vite bundles for the browser (ADR 0016). It has one module per domain concept, in this order: `shared/`, `exercises/`, `progression/`, `programs/`, `workout/`, `history/`, then `app/`, the imperative shell (ADR 0018). A module imports only the modules on its left, through their `index.ts`, or their `ui.ts` for components (ADR 0023). README "Architecture and conventions" has the module table.
- `src/app/main.tsx` builds the app store (`src/app/store.ts`, ADR 0019) and the shell (`src/app/shell.ts`) and mounts the React root (`ScreenRoot.tsx`). The shell turns what the screens ask for into store actions, passes workout events to `src/workout/workout.ts`, saves the draft and plays the sounds they return. The hooks in `src/app/browser.ts` run the 250 ms tick, the wake lock and the browser events. Rules live in the modules, never in `app/`.
- `server/main.ts` serves the build in `dist/` and `/api/state`.
- `server/`, `scripts/` and `.claude/hooks/` are TypeScript that Node 24 runs as written, with no build: imports name the `.ts` file. Each folder's `tsconfig.json` extends `tsconfig.node.json` (Node types), and `npm run typecheck` checks all of them.
- `test/` holds every test. `scripts/checks/` holds the custom checks, `.claude/hooks/` the Claude Code hooks, `.claude/skills/` the project skills (`new-adr`, `verify-ui`).
- Path rules in `.claude/rules/` load when you open matching files: `domain.md`, `server.md`, `tests.md`, `content.md`, `react.md`.
- Domain terms: `GLOSSARY.md`. Decisions: `docs/decisions/`. Read README "Architecture and conventions" and the ADRs before a structural change, and record the decision as a new ADR.
- Docs (CLAUDE.md, README, GLOSSARY, ADRs) change in the same commit as the behavior they describe.

## Rules and automation

Before adding a rule or convention, read `docs/agents/automation.md`. It says where each kind of rule lives and why (ADR 0014). A rule a tool checks stays out of this file and `.claude/rules/`. Memory holds preferences, never project rules.

- New logic and every bug fix start with a failing test (TDD). `.claude/rules/tests.md` says where the test goes.
- No runtime requests to third party hosts besides the Archivo font and the YouTube videos. Runtime packages come only from the allowlist that `scripts/checks/dependencies.ts` checks, and adding one needs Martin's approval.

## Product rules (do not change without asking)

- Full body 3 times a week (Monday, Wednesday and Friday), with at least one day between workouts.
- Workout order: warmup, three strength pairs (pull-up and squat, dip and hinge, row and push-up) with 3 sets and 90 s of rest, and the core trio (anti-extension, anti-rotation, extension) with 3 sets and 60 s.
- Strength progression: starts at 3x5, adds 1 rep per set each workout up to 3x8, and then moves to the next level at 3x5. Core goes from 8 to 12 reps.
- Isometrics go from 10 to 30 s, in steps of 5 s, and move up a level on reaching 30 s on all 3 sets. The dip page asks for 1 min, and we use 30 s.
- Unilateral exercise: one side plus the other count as one set. In reps, one screen and one Hit or Missed cover both sides, like the warmup. A hold times each side, with 15 s to switch.
- Target rule (`targetsFor` and `prescribe`, ADR 0011): the first time at a level, all sets start at the minimum. If all sets hit the target, each target goes up one step, capped at the maximum. Otherwise the same targets repeat. What was done above or below a target never changes it. The workout screen only asks "Hit target" or "Missed" (`setResult`), with no stepper.
- Pull-up only enters the workout with `settings.hasBar` on ("I have a pull-up bar" in Settings). Martin does not have the bar yet.
- Without `settings.hasRings` ("I have gymnastic rings" in Settings), the anti-extension stays on the plank: at 30 s on all 3 sets it does not move up to the ring ab rollouts (`Level.needsRings`, checked in `finishWorkout`). Martin does not have rings yet.
- Without `settings.hasAnchor` ("I have a band and a place to anchor my feet" in Settings), the hinge stays on the single leg deadlift: at 3x8 it does not move up to the nordic curls (`Level.needsAnchor`, checked in `finishWorkout`). Martin has neither yet.
- The warmup has one screen per item, with no choices. The extras come in on their own according to level.
- The starting levels are in `START_LEVELS` and came from Martin's training plan. Changing them changes his workout, so agree first.

## Git flow

- One branch and one pull request per ticket, or one per `/mattpocock-skills:implement-spec` run, opened from its integration branch. Never commit to `main` directly.
- CI (`.github/workflows/ci.yml`, job `check`) runs `npm run check` and the e2e on every pull request. It must be green before merging, and branch protection on `main` requires it.
- Claude opens the pull request. Martin reviews and merges. Dependabot pull requests follow the same rule.

## Known pending items

- Visual redesign (colors), requested by Martin.
- No offline mode or PWA install (missing manifest and service worker).
- No backup or export of the history.
- The rest beeps may not play with the screen locked. Time is computed by clock time, so the timer is not lost.
- Never tested on a real iPhone.

## Agent skills

- Issue tracker: local markdown files under `.scratch/<feature>/`, which git ignores. See `docs/agents/issue-tracker.md`.
- Triage labels: a `Status:` line (To do, In progress, Done) plus a `Triage:` line. See `docs/agents/triage-labels.md`.
- Domain docs: single context, ADRs in `docs/decisions/`. See `docs/agents/domain.md`.
