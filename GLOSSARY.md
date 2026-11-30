# Glossary

Words used the same way in the code, the docs and conversations. A word on an `_Avoid_:` line is a synonym that caused confusion. `scripts/checks/glossary.ts` (in `npm run check:fast`) rejects it, as a whole word in any case, in every versioned file except this one and `.scratch/`.

- **Workout**: the one in progress, from Start until it finishes. Built by `start` in `src/workout/workout.js` and changed only by `advance`.

  _Avoid_: training session, workout session, current session, active session, session in progress

- **Session**: a saved workout in the history (`state.sessions`), with its date, duration and one entry per exercise done.

  _Avoid_: past workout, saved workout, logged workout, workout log, history entry

- **Level**: one exercise variation on a ladder (`LADDERS` in `src/exercises/catalog.js`), from easiest to hardest. Each exercise is at one level at a time (`state.levels`).

  _Avoid_: rung, tier, ladder step, progression step

- **Step**: one set of one exercise in the workout order (`{ slot, set, group }`). The warmup items are not steps, and a step is never a level.

- **App store**: the one store of the shell state (`src/app/store.ts`): the history, the tab, the open sheet and the workout in progress. Not the history store, which saves the history to the server and the browser.

- **Draft**: a workout in progress saved in the browser (`treinoRR.draft`) so it can be resumed after leaving.

  _Avoid_: autosave, snapshot

- **Sound cue**: the name of a sound the workout asks for: `tick` (countdown second), `go` (a start) or `chime` (an item or set done).

  _Avoid_: sound effect, audio cue, sfx

- **Prescription**: a level plus its targets for the next workout, as `prescribe` returns it.

  _Avoid_: recommendation
