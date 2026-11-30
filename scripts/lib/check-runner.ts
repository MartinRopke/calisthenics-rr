import { spawn } from 'node:child_process';

export type Step = Readonly<{ name: string; command: string; fast?: boolean }>;
export type StepResult = Readonly<{ code: number; output: string }>;
type Report = Readonly<{ ok: true } | { ok: false; report: string }>;

export const execStep = (step: Step): Promise<StepResult> =>
  new Promise((resolve) => {
    const child = spawn(step.command, { shell: true, env: { ...process.env, FORCE_COLOR: '0' } });
    let output = '';
    const collect = (chunk: Buffer): void => {
      output += chunk.toString();
    };
    child.stdout.on('data', collect);
    child.stderr.on('data', collect);
    child.on('error', (err) => {
      resolve({ code: 1, output: `${output}${err.message}` });
    });
    child.on('close', (code) => {
      resolve({ code: code ?? 1, output });
    });
  });

// eslint-disable-next-line no-control-regex -- WHY: matching the ESC character is the point.
const ANSI = /\u001b\[[0-9;]*m/g;
const PROGRESS = /^[.X]+$/;

const firstLines = (output: string, maxLines: number): string[] => {
  const lines = output
    .replace(ANSI, '')
    .split('\n')
    .filter((line) => line.trim() !== '' && !PROGRESS.test(line.trim()));
  const shown = lines.slice(0, maxLines).map((line) => `  ${line}`);
  const hidden = lines.length - maxLines;
  return hidden > 0 ? [...shown, `  ... ${String(hidden)} more lines`] : shown;
};

// WHY: locally the first lines are enough, but a CI log is the only place to see a failure that
// happens only on CI, so there the whole output is shown.
export const maxLinesFor = (env: Readonly<Record<string, string | undefined>>): number =>
  env.CI ? Number.POSITIVE_INFINITY : 20;

const SUITES: Readonly<Record<string, (step: Step) => boolean>> = {
  fast: (step) => step.fast === true,
  full: () => true,
};

export const selectSteps = (steps: readonly Step[], suite: string): Step[] => {
  const keep = SUITES[suite];
  if (!keep) throw new Error(`Unknown suite "${suite}". Use: ${Object.keys(SUITES).join(', ')}.`);
  return steps.filter(keep);
};

// WHY: check:fast runs at every commit and every Stop, so it fails when it grows past 15 s
// (ADR 0017).
const BUDGETS_MS: Readonly<Record<string, number>> = { fast: 15_000 };

export const budgetFor = (suite: string): number | undefined => BUDGETS_MS[suite];

const overBudget = (elapsedMs: number, budgetMs: number): string => {
  const seconds = (ms: number): number => Number((ms / 1000).toFixed(1));
  return `check failed: took ${String(seconds(elapsedMs))} s, over the ${String(seconds(budgetMs))} s budget. Make the slow step faster.`;
};

export const runChecks = async (
  steps: readonly Step[],
  {
    exec,
    maxLines = 20,
    budgetMs,
    now = Date.now,
  }: Readonly<{
    exec: (step: Step) => Promise<StepResult>;
    maxLines?: number;
    budgetMs?: number | undefined;
    now?: () => number;
  }>
): Promise<Report> => {
  const started = now();
  const results = await Promise.all(steps.map(exec));
  const elapsedMs = now() - started;
  const failed = steps
    .map((step, i) => ({
      name: step.name,
      code: results[i]?.code ?? 1,
      output: results[i]?.output ?? '',
    }))
    .filter((r) => r.code !== 0);
  if (failed.length === 0) {
    if (budgetMs !== undefined && elapsedMs > budgetMs)
      return { ok: false, report: overBudget(elapsedMs, budgetMs) };
    return { ok: true };
  }
  const blocks = failed.flatMap((f) => [`FAIL ${f.name}`, ...firstLines(f.output, maxLines), '']);
  const names = failed.map((f) => f.name).join(', ');
  const summary = `check failed: ${names} (${String(failed.length)} of ${String(steps.length)} steps)`;
  return { ok: false, report: [...blocks, summary].join('\n') };
};
