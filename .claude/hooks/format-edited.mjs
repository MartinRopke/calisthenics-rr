import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { planFormat } from './lib/format-edited.mjs';
import { feedBack, projectDir, readInput } from './lib/hook-io.mjs';

const input = await readInput();
const project = projectDir(input);
const plan = planFormat(input.tool_input?.file_path, project);

const run = (bin, args) => {
  const result = spawnSync(join(project, 'node_modules', '.bin', bin), args, {
    cwd: project,
    encoding: 'utf8',
  });
  return { ok: result.status === 0, output: `${result.stdout ?? ''}${result.stderr ?? ''}`.trim() };
};

if (plan) {
  const problems = [];
  const prettier = run('prettier', [
    '--write',
    '--ignore-unknown',
    '--log-level',
    'warn',
    plan.file,
  ]);
  if (!prettier.ok) problems.push(`Prettier could not format ${plan.file}:\n${prettier.output}`);
  if (plan.eslint) {
    const eslint = run('eslint', ['--fix', '--no-warn-ignored', plan.file]);
    if (!eslint.ok)
      problems.push(`ESLint errors left in ${plan.file} after --fix:\n${eslint.output}`);
  }
  if (problems.length > 0) feedBack(problems.join('\n\n'));
}
