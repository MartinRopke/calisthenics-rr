---
paths:
  - 'src/domain/**'
  - 'test/unit/domain/**'
---

# Domain

- `src/domain/` is the functional core: pure functions and plain data, with no DOM, storage, timers or audio. `ui/`, `storage/` and `app.js` may import it; it imports only itself (README "Layers", ADR 0001).
- `logic.js` holds every progression rule. `workout.js` owns every change to the workout in progress: `start(state, now)`, `advance(workout, event, now)` returning `{ workout, sounds, finished }`, and `readout(workout, now)` (ADR 0012). A new rule goes in one of these two, never in `app.js`.
- Time comes in as the `now` argument, so tests pass a fixed clock.
- `data.js` holds the exercises (`SLOTS`), the ladders (`LADDERS`, with alternative paths), the workout order (`PAIRS`, `CORE`), `START_LEVELS` and the warmup (`WARMUP`, `WARMUP_EXTRAS`).
- Martin's own guide notes live in `reference/rr-guide.md`, outside your reach (permission deny). When a ladder or rule change depends on the guide, ask him to check it.
- After changing ladders or starting levels, tell Martin to update the document "Plano de treino RR" in Claude Docs.
