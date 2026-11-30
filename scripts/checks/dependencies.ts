import { readFileSync } from 'node:fs';
import { ALLOWED_RUNTIME_PACKAGES, findUnallowedDependencies } from './lib/dependencies.ts';

const pkg: unknown = JSON.parse(readFileSync('package.json', 'utf8'));
const unallowed = findUnallowedDependencies(pkg, ALLOWED_RUNTIME_PACKAGES);
for (const name of unallowed) {
  console.error(
    `package.json: runtime dependency "${name}" is not on the allowlist in scripts/checks/lib/dependencies.ts`
  );
}
process.exitCode = unallowed.length > 0 ? 1 : 0;
