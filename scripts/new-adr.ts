import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { planAdr } from './lib/new-adr.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DECISIONS = join(ROOT, 'docs', 'decisions');
const INDEX = join(DECISIONS, 'README.md');
const README = join(ROOT, 'README.md');

try {
  const plan = planAdr({
    title: process.argv.slice(2).join(' '),
    fileNames: readdirSync(DECISIONS),
    decisionsIndex: readFileSync(INDEX, 'utf8'),
    readme: readFileSync(README, 'utf8'),
  });
  const adr = join(DECISIONS, plan.fileName);
  writeFileSync(adr, plan.content, { flag: 'wx' });
  writeFileSync(INDEX, plan.decisionsIndex);
  writeFileSync(README, plan.readme);
  console.log(relative(ROOT, adr));
} catch (e) {
  console.error(`new-adr: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
}
