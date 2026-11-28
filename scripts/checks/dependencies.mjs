import { readFileSync } from 'node:fs';
import { findUnallowedDependencies } from './lib/dependencies.mjs';

// WHY: the app runs with no runtime packages (ADR 0004, CLAUDE.md "No external dependencies").
// Adding a name here is a decision to agree with Martin first, not a way to silence the check.
const ALLOWED = [];

const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const unallowed = findUnallowedDependencies(pkg, ALLOWED);
for (const name of unallowed) {
  console.error(
    `package.json: runtime dependency "${name}" is not on the allowlist in scripts/checks/dependencies.mjs`
  );
}
process.exitCode = unallowed.length > 0 ? 1 : 0;
