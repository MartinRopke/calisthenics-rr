import { PORTUGUESE_WORDS } from './portuguese-words.ts';
import { COMMIT_MESSAGE, numberedLines, proseLines, type NumberedLine } from './prose.ts';
import type { Finding } from './text-check.ts';

// WHY: the word list and the samples in its test are Portuguese on purpose, and
// so are the tickets in .scratch/ and the future pt dictionary.
const EXCLUDED_FILES = ['scripts/checks/lib/portuguese-words.ts', 'test/scripts/english.test.js'];
const EXCLUDED_PATHS = [/^\.scratch\//, /(^|\/)pt\.[a-z]+$/, /(^|\/)pt\//];

const isExcluded = (path: string): boolean =>
  EXCLUDED_FILES.includes(path) || EXCLUDED_PATHS.some((pattern) => pattern.test(path));

// WHY: proper names and file names that are Portuguese on purpose, or that carry
// an accent (add a YouTube channel name here if it has one). They are cut out of
// a line before the checks, so the rest of the line is still checked.
const ALLOWED_PHRASES = ['Plano de treino RR', 'treino.json', 'treino.bak.json', 'treinoRR'];

const ACCENTED_LETTER = /(?![a-zA-Z])\p{Script=Latin}/u;
const PORTUGUESE_WORD = new RegExp(`\\b(${PORTUGUESE_WORDS.join('|')})\\b`, 'i');

const withoutAllowed = (line: string): string =>
  ALLOWED_PHRASES.reduce((rest, phrase) => rest.split(phrase).join(' '), line);

const findingFor = (line: string): string | null => {
  const rest = withoutAllowed(line);
  const accented = rest.match(ACCENTED_LETTER);
  if (accented) return `accented letter "${accented[0]}"`;
  const word = rest.match(PORTUGUESE_WORD);
  return word ? `Portuguese word "${word[0]}"` : null;
};

const linesOf = (text: string, path: string): NumberedLine[] =>
  path === COMMIT_MESSAGE ? proseLines(text, path) : numberedLines(text);

export const findPortuguese = (text: string, path: string): Finding[] =>
  isExcluded(path)
    ? []
    : linesOf(text, path).flatMap(({ line, text: content }) => {
        const message = findingFor(content);
        return message ? [{ line, message }] : [];
      });
