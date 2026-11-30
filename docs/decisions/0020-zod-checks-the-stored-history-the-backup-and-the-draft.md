# 0020 Zod checks the stored history, the backup and the draft

Status: accepted

## Context

With `workout/` and `history/` in TypeScript, the types describe the history and the workout, but four inputs arrive untyped: the browser copy in `localStorage`, the server's answer to `GET /api/state`, the backup pasted in Settings and the draft of the workout in progress. Until now the history store checked very little: a state had to be an object, a session needed an id, a backup needed `sessions` and `levels`, and a draft needed the current version, a start time under 8 hours old and steps. Martin's history is real data, so a check must never drop more of it than a broken part.

## Decision

- `src/history/schemas.ts` holds the Zod schemas (Zod is on the runtime allowlist, ADR 0016). The server keeps checking the request body by hand, with no dependencies.
- The history is checked at the smallest part, and a check never loses what the history kept before the schemas. Only a session without an id is dropped, as it always was. Numbers saved as text and ids saved as numbers are read as numbers and text. A session the app still cannot read (no date, for example), or an entry of a readable session that fails (an unknown kind), stays out of the screens and is kept exactly as stored in the state's `unreadable` part, and the next save writes it back where it was. In settings and levels the part is one field: a field of the wrong type leaves the default and the good fields beside it still count. A state that is not an object is ignored, so the store falls back to the other copy.
- Every object schema keeps the keys it does not name, so loading and saving again loses nothing.
- A stored level merges over the default level of its exercise, so a level saved without a path takes the default path.
- A set left empty by a level change during the workout is saved as `null`. The types say so (`number | null`), and the rules read it as 0, as JavaScript did, so such a session is kept.
- `mergeBackup` takes the pasted value as `unknown` and throws when it has no `levels` or `sessions`, which the Settings screen reports as an invalid backup.
- The draft is checked against the whole workout type (`DraftSchema satisfies z.ZodType<Workout>`), so a draft saved by older code or a corrupt one is not offered.

## Consequences

- A new field in the history needs its schema in `schemas.ts`, or it passes through unchecked. A new field in the workout fails the typecheck until the draft schema has it.
- `test/unit/history/schemas.test.ts` pins each rejection and the null set, and loads and saves hand-shaped legacy history to show none of it is lost.
