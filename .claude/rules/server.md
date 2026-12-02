---
paths:
  - 'server/**'
  - 'src/history/storage.ts'
  - 'src/history/schemas.ts'
  - 'test/server/**'
  - 'test/unit/history/storage.test.ts'
  - 'test/unit/history/schemas.test.ts'
---

# Server and storage

- `server/main.ts` has zero dependencies. It serves only the Vite build in `dist/` (`DIST_DIR` in tests) and `/api/state`.
- `server/` is TypeScript that Node 24 runs as written, with no build: imports name the `.ts` file, and only syntax Node can strip is allowed (`erasableSyntaxOnly`, so no `enum` or parameter properties). `server/tsconfig.json` adds the Node types, and `npm run typecheck` covers it.
- The request body is `unknown` until checked by hand (`isHistory`). Zod stays out, so the server keeps no dependencies.
- The history lives in `data/treino.json`, with a copy in `treino.bak.json`. `DATA_DIR` moves the folder, which is how tests and e2e get a temporary one. To fix the history after a bug, Claude may read and edit `data/treino.json` with the edit tool (the `guard-bash.ts` hook still blocks shell writes into `data/`). Copy the file first, show Martin what changes, and ask him to reload the app afterwards.
- `src/history/storage.ts` is the history store (`load`, `save`, `status`, `onStatus`, draft calls, `mergeBackup`), versioned by `schemaVersion`. A change to the stored shape bumps `SCHEMA_VERSION`, teaches `migrate` to read the old shape and updates the Zod schemas in `src/history/schemas.ts`, which judge each stored part at the smallest part and never lose what the history kept before them: a session or entry the app cannot read is kept as stored in `unreadable` and saved back (ADR 0020).
- The server file is the source of truth whenever it answers (ADR 0013). The browser copy in `localStorage` (key `treinoRR.v1`, draft in `treinoRR.draft`) wins only while `treinoRR.unsynced` is set, meaning its last save to the file failed, and it is then sent to the file.
