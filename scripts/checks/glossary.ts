import { readFileSync } from 'node:fs';
import { parseAvoid, synonymFinder } from '../lib/glossary.ts';
import { runTextCheckCli } from './lib/text-check.ts';

runTextCheckCli(synonymFinder(parseAvoid(readFileSync('GLOSSARY.md', 'utf8'))));
