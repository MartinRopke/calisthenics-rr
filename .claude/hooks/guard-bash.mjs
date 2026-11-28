import { guardCommand } from './lib/guard-bash.mjs';
import { feedBack, projectDir, readInput } from './lib/hook-io.mjs';

const input = await readInput();
const verdict = guardCommand(input.tool_input?.command, projectDir(input));
if (verdict.blocked) feedBack(`Blocked by .claude/hooks/guard-bash.mjs. ${verdict.reason}`);
