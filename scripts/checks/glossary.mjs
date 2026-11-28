import { readFileSync } from 'node:fs';
import { parseAvoid, synonymFinder } from '../lib/glossary.mjs';
import { runTextCheckCli } from './lib/text-check.mjs';

runTextCheckCli(synonymFinder(parseAvoid(readFileSync('GLOSSARY.md', 'utf8'))));
