import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { guardCommand } from './lib/guard-bash.mjs';
import { feedBack, projectDir, readInput } from './lib/hook-io.mjs';

const input = await readInput();
const project = projectDir(input);
const readFile = (path) => {
  try {
    return readFileSync(resolve(project, path), 'utf8');
  } catch {
    return null;
  }
};
const verdict = guardCommand(input.tool_input?.command, project, { readFile });
if (verdict.blocked) feedBack(`Blocked by .claude/hooks/guard-bash.mjs. ${verdict.reason}`);
