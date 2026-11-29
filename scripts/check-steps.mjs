// WHY: one line per step keeps additions from different branches free of merge conflicts.
// `fast: true` puts a step in `npm run check:fast`. Every step runs in `npm run check`.
// Steps run in parallel, so a step must not depend on another one.
export const STEPS = [
  { name: 'format', fast: true, command: 'prettier --check --log-level warn .' },
  { name: 'lint', fast: true, command: 'eslint .' },
  { name: 'typecheck', fast: true, command: 'tsc -p tsconfig.json' },
  {
    name: 'unit tests',
    fast: true,
    command: 'node --test --test-reporter=dot "test/unit/**/*.test.js" "test/scripts/*.test.js"',
  },
  { name: 'glossary', fast: true, command: 'node scripts/checks/glossary.mjs' },
  { name: 'knip', command: 'knip --no-progress' },
  { name: 'dashes', fast: true, command: 'node scripts/checks/dashes.mjs' },
  { name: 'English', fast: true, command: 'node scripts/checks/english.mjs' },
  { name: 'dependencies', fast: true, command: 'node scripts/checks/dependencies.mjs' },
  { name: 'server tests', command: 'node --test --test-reporter=dot "test/server/*.test.js"' },
];
