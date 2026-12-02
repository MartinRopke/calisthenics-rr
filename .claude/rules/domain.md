---
paths:
  - 'src/{shared,exercises,progression,programs,workout,history}/**'
  - 'test/unit/{shared,exercises,progression,programs,workout,history}/**'
---

# Domain

- Each module in `src/` is named after a domain concept (ADR 0018). ESLint checks the module order, the index files and the pure files, so this file holds only what needs judgment.
- A new rule goes in the leftmost module that has everything it needs, never in `app/`. Progression rules live in `progression/targets.ts`. `workout/workout.ts` owns every change to the workout in progress: `start(state, now)` and `advance(workout, event, now)` returning `{ workout, sounds, finished }`, where the event is the `WorkoutEvent` union in `workout/types.ts` and a `switch` checked for exhaustiveness handles each one. `workout/readout.ts` has `readout(workout, now)` (ADR 0012).
- Pure files read no DOM, storage, timers or audio. Time comes in as the `now` argument, so tests pass a fixed clock.
- `exercises/catalog.ts` holds the exercises (`SLOTS`) and the ladders (`LADDERS`, with alternative paths). `programs/rr.ts` holds the workout order (`PAIRS`, `CORE`), `START_LEVELS` and the warmup (`WARMUP`, `WARMUP_EXTRAS`).
- Before changing ladders or rules, read `docs/personal/rr-guide.md` if it exists: Martin's notes on the RR guide in our own words, generated from the data files and ignored by git. Do not edit it by hand. The original pages Martin saved stay in `reference/`, which git ignores. You may read them to check a rule, but never edit them, and never copy their text, GIFs or images into the repository, a commit or a pull request.
- After changing ladders or starting levels, tell Martin to update the document "Plano de treino RR" in Claude Docs.
