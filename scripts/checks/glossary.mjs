import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { findSynonyms, isScanned, parseAvoid } from '../lib/glossary.mjs';

const entries = parseAvoid(readFileSync('GLOSSARY.md', 'utf8'));
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
  .split('\0')
  .filter(Boolean);

let count = 0;
for (const path of files.filter(isScanned)) {
  let text;
  try {
    text = readFileSync(path, 'utf8');
  } catch {
    continue;
  }
  if (text.includes('\0')) continue;
  for (const { line, word, term } of findSynonyms(text, entries)) {
    console.log(`${path}:${line} "${word}" is a synonym to avoid, use "${term}" (GLOSSARY.md)`);
    count++;
  }
}
process.exit(count ? 1 : 0);
