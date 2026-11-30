import { text } from 'node:stream/consumers';

export type HookInput = Readonly<{
  sessionId: string | undefined;
  cwd: string | undefined;
  stopHookActive: boolean;
  filePath: string | undefined;
  command: string | undefined;
}>;

const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null && key in value
    ? Object.getOwnPropertyDescriptor(value, key)?.value
    : undefined;

const stringField = (value: unknown, key: string): string | undefined => {
  const found = field(value, key);
  return typeof found === 'string' ? found : undefined;
};

// WHY: Claude Code sends the hook input as JSON. Only the fields the hooks read are kept,
// each checked for its type, so a missing or odd field never crashes a hook.
export const parseInput = (raw: string): HookInput => {
  const json: unknown = raw.trim() ? JSON.parse(raw) : {};
  const toolInput = field(json, 'tool_input');
  return {
    sessionId: stringField(json, 'session_id'),
    cwd: stringField(json, 'cwd'),
    stopHookActive: field(json, 'stop_hook_active') === true,
    filePath: stringField(toolInput, 'file_path'),
    command: stringField(toolInput, 'command'),
  };
};

export const readInput = async (): Promise<HookInput> => parseInput(await text(process.stdin));

export const projectDir = (input: HookInput): string =>
  process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

// WHY: exit code 2 is the one signal every hook event reads the same way: stderr goes to Claude,
// and the tool call (PreToolUse) or the end of the turn (Stop) is blocked.
export const feedBack = (message: string): never => {
  process.stderr.write(`${message}\n`);
  process.exit(2);
};
