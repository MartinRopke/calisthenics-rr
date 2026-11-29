# 0004 ESLint and Prettier as devDependencies only

Status: accepted

## Context

Consistent style and basic bug checks help, especially when several agents edit the code. The shipped app must still have no external dependencies.

## Decision

Use ESLint (flat config in `eslint.config.mjs`) and Prettier (`.prettierrc`) as `devDependencies` only. Knip (`knip.json`) joins them as a devDependency, because unused files, exports and packages pile up unnoticed when several agents edit the code. Project rules that no published ESLint rule covers (only `WHY:` comments, no focused or skipped tests without a reason) live as local ESLint rules in `scripts/eslint/`, so they need no extra package. Nothing from `node_modules` is served or imported by the app or by the tests. (Amended by [0016](0016-react-vite-and-strict-typescript.md): Vite, TypeScript and typescript-eslint join as devDependencies, and the app may bundle the runtime packages on its allowlist.) `npm run lint` checks, `npm run format` rewrites, `npm run format:check` verifies.

## Consequences

- The app and `server.mjs` keep zero runtime dependencies.
- Running lint and format needs `npm install` once.
- ESLint handles correctness and Prettier handles formatting, with `eslint-config-prettier` to avoid conflicts. Knip runs in `npm run check`.
