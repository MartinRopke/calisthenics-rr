import type { Finding } from '../checks/lib/text-check.ts';

type Entry = Readonly<{ term: string; avoid: readonly string[] }>;
type Synonym = Readonly<{ line: number; word: string; term: string }>;

const TERM = /^\s*-\s+\*\*(.+?)\*\*/;
const AVOID = /^\s*_Avoid_:\s*(.+)$/;

export const parseAvoid = (glossary: string): Entry[] => {
  const entries: Entry[] = [];
  let term: string | null = null;
  for (const line of glossary.split('\n')) {
    const t = TERM.exec(line);
    if (t?.[1]) term = t[1];
    const a = AVOID.exec(line);
    if (a?.[1] && term) {
      const avoid = a[1]
        .replace(/\.\s*$/, '')
        .split(',')
        .map((w) => w.trim().toLowerCase())
        .filter(Boolean);
      entries.push({ term, avoid });
    }
  }
  return entries;
};

// WHY: the glossary and this check's own test name the synonyms on purpose. `.scratch/` holds unversioned notes.
const SKIPPED = ['GLOSSARY.md', 'test/scripts/glossary.test.js'];
export const isScanned = (path: string): boolean =>
  !SKIPPED.includes(path) && !path.startsWith('.scratch/');

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// WHY: a phrase also matches with a hyphen or underscore between its words, so snake_case and kebab-case names in code are caught too.
const pattern = (phrase: string): string =>
  phrase.split(/\s+/).map(escape).join('[\\s_-]+') + '(?:e?s)?';

export const findSynonyms = (text: string, entries: readonly Entry[]): Synonym[] => {
  const rules = entries.flatMap(({ term, avoid }) =>
    avoid.map((phrase) => ({
      term,
      re: new RegExp(`(?<![\\p{L}\\p{N}_])${pattern(phrase)}(?![\\p{L}\\p{N}_])`, 'giu'),
    }))
  );
  const found: Synonym[] = [];
  text.split('\n').forEach((content, i) => {
    const hits = rules.flatMap(({ term, re }) =>
      [...content.matchAll(re)].map((m) => ({ at: m.index, line: i + 1, word: m[0], term }))
    );
    hits.sort((a, b) => a.at - b.at);
    for (const { line, word, term } of hits) found.push({ line, word, term });
  });
  return found;
};

export const synonymFinder =
  (entries: readonly Entry[]) =>
  (text: string, path: string): Finding[] =>
    isScanned(path)
      ? findSynonyms(text, entries).map(({ line, word, term }) => ({
          line,
          message: `"${word}" is a synonym to avoid, use "${term}" (GLOSSARY.md)`,
        }))
      : [];
