# 0016 React, Vite and strict TypeScript

Status: accepted

Supersedes [0005](0005-native-es-modules-no-build.md) and [0009](0009-e2e-with-playwright-node.md), and [0003](0003-tdd-with-node-test.md) for the test runner (TDD itself stays). Amends [0004](0004-eslint-and-prettier.md) and [0008](0008-source-layout.md) on runtime packages and on what the server serves.

## Context

`src/app.js` builds HTML by string concatenation, keeps 8 mutable globals and maps every click in one object. Components solve that, and types catch the mistakes Claude makes most often when it edits code it did not write. Both need a build: JSX and TypeScript do not run in the browser as written. Native ES modules with no build (ADR 0005) kept the toolchain small, but they rule out both.

The alternatives were typed JavaScript with JSDoc (the comment rule forbids JSDoc), a framework without a build (no types, no JSX), and a heavier framework with its own server (the home server is enough). React, Vite and TypeScript are the most common pairing, so Claude knows them well.

## Decision

- Vite builds the app: `vite.config.mjs` takes `src/index.html` as the entry and writes `dist/`. `npm run build` runs it in about a second. `dist/` is ignored by git, Prettier and ESLint.
- `server/main.ts` serves only `dist/` (or `DIST_DIR`) and `/api/state`. `npm start`, `npm run home`, `npm run test:e2e` and `npm run verify-ui` build first. `npm run dev` (`scripts/dev.ts`) starts the home server on port 8001 for `/api` and Vite with hot reload, which proxies `/api` to it.
- TypeScript checks the code with `tsconfig.json`: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUnusedLocals`, `noUnusedParameters`, `verbatimModuleSyntax` and `erasableSyntaxOnly`, plus `allowJs` so the JavaScript modules convert one at a time. Imports in `src/` name the `.ts` file (`allowImportingTsExtensions`), as on the Node side, because the resolver of the module order rule (ADR 0018) does not map `.js` to `.ts`. `npm run typecheck` runs `tsc` with no output files, and it is a step of `check:fast`.
- The home server (`server/main.ts`), `scripts/` and `.claude/hooks/` are TypeScript as well, because the comment rule forbids JSDoc and so typed JavaScript is not an option. Node 24 runs them as written by stripping the types, so they need no build, and `erasableSyntaxOnly` keeps out syntax it cannot strip. `tsconfig.node.json` extends `tsconfig.json` with the Node types (`@types/node` on the 24 line) and nodenext resolution, and each of the three folders has a `tsconfig.json` that extends it, so ESLint's project service finds it. The server keeps zero runtime dependencies, so it checks the request body by hand instead of with Zod.
- `.ts` and `.tsx` files get typescript-eslint `strictTypeChecked` plus these errors: `no-explicit-any`, no type assertion except `as const`, no non-null assertion, no `@ts-ignore` or `@ts-nocheck`, `@ts-expect-error` only with a description, `no-floating-promises`, `switch-exhaustiveness-check` and `consistent-type-imports`. The project rules (arrow functions, named exports, `WHY:` comments) apply to them too.
- Runtime packages come only from the allowlist in `scripts/checks/lib/dependencies.ts`: `react`, `react-dom` and `zod`. Vite bundles them and the home server serves them, so the browser asks no third party host except Google Fonts (Archivo) and YouTube. Adding a package needs Martin's approval.
- Vitest (`vitest.config.mjs`) replaces `node:test` for unit, script and server tests, with the same `node:assert` assertions. `npm run check:fast` runs the unit and script tests with coverage, and the pure `.ts` files under `src/` must keep 90% of lines and branches. The gate starts with no files and bites as each module converts.
- `@playwright/test` (`playwright.config.mjs`) replaces the `node:test` runner of the e2e, with the same assertions and selectors. It keeps a trace of each failed test in the HTML report (`playwright-report/`), which CI uploads.
- `test/e2e/visual.e2e.js` holds visual baselines (`toHaveScreenshot`) of every screen at 390 px and desktop width, light and dark, with the YouTube player masked and the web font left out. Each screen that becomes React must match them, and they go away with the redesign. Fonts render differently on macOS and on the Linux CI, and the baselines are taken on Martin's Mac, so only macOS compares them: the pre-push hook runs only that comparison (`npm run test:visual`), and CI runs `check` and the rest of the e2e without it. `npm run e2e:update` took them again. Once the workout screen, the last one, matched them on the React shell, the comparison, its baselines, `e2e:update`, `test:visual` and the pre-push hook were removed, ahead of the redesign.

## Consequences

- Editing `src/` no longer shows up on reload of `npm start`: use `npm run dev`, or build again.
- Opening `src/index.html` from disk still fails. The built `dist/index.html` needs the home server too, for `/api`.
- The e2e runs against the built app, the same files Martin's phone loads.
- A broken build breaks `npm start` and the e2e, so a build error shows up before a push.
- The toolchain gains three devDependencies (Vite, TypeScript, typescript-eslint). `@types/node` joins them, approved by Martin, for the Node side TypeScript. TypeScript stays on the 6.x line until typescript-eslint supports TypeScript 7.
