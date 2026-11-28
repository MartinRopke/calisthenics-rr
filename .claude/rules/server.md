---
paths:
  - 'server.mjs'
  - 'src/storage/**'
  - 'test/server/**'
  - 'test/unit/storage/**'
---

# Server and storage

- `server.mjs` has zero dependencies. It serves only `src/` (a new file there needs no server change) and `/api/state`.
- The history lives in `data/treino.json`, with a copy in `treino.bak.json`. `DATA_DIR` moves the folder, which is how tests and e2e get a temporary one.
- `src/storage/storage.js` is the history store (`load`, `save`, `status`, `onStatus`, draft calls, `mergeBackup`), versioned by `schemaVersion`. A change to the stored shape bumps `SCHEMA_VERSION` and teaches `migrate` to read the old shape.
- The server file is the source of truth whenever it answers (ADR 0013). The browser copy in `localStorage` (key `treinoRR.v1`, draft in `treinoRR.draft`) wins only while `treinoRR.unsynced` is set, meaning its last save to the file failed, and it is then sent to the file.
