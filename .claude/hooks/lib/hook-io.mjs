import { text } from 'node:stream/consumers';

export const readInput = async () => {
  const raw = await text(process.stdin);
  return raw.trim() ? JSON.parse(raw) : {};
};

export const projectDir = (input) => process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

// WHY: exit code 2 is the one signal every hook event reads the same way: stderr goes to Claude,
// and the tool call (PreToolUse) or the end of the turn (Stop) is blocked.
export const feedBack = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(2);
};
