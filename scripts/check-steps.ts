// WHY: one line per step keeps additions from different branches free of merge conflicts.
// `fast: true` puts a step in `npm run check:fast`. Every step runs in `npm run check`.
// Steps run in parallel, so a step must not depend on another one.
export const STEPS = [
  { name: 'format', fast: true, command: 'prettier --check --log-level warn .' },
  { name: 'lint', fast: true, command: 'eslint .' },
  { name: 'typecheck', fast: true, command: 'npm run -s typecheck' },
  { name: 'unit tests', fast: true, command: 'vitest run --coverage test/unit test/scripts' },
  { name: 'glossary', fast: true, command: 'node scripts/checks/glossary.ts' },
  { name: 'knip', command: 'knip --no-progress' },
  { name: 'dashes', fast: true, command: 'node scripts/checks/dashes.ts' },
  { name: 'English', fast: true, command: 'node scripts/checks/english.ts' },
  { name: 'UI text', fast: true, command: 'node scripts/checks/ui-text.ts' },
  { name: 'dependencies', fast: true, command: 'node scripts/checks/dependencies.ts' },
  { name: 'server tests', command: 'vitest run test/server' },
];
