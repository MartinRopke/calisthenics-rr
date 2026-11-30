import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { guardCommand } from './lib/guard-bash.ts';
import { feedBack, projectDir, readInput } from './lib/hook-io.ts';

const input = await readInput();
const project = projectDir(input);
const readFile = (path: string): string | null => {
  try {
    return readFileSync(resolve(project, path), 'utf8');
  } catch {
    return null;
  }
};
const verdict = guardCommand(input.command, project, { readFile });
if (verdict.blocked) feedBack(`Blocked by .claude/hooks/guard-bash.ts. ${verdict.reason}`);
