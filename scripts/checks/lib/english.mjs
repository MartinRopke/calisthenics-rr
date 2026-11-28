import { PORTUGUESE_WORDS } from './portuguese-words.mjs';
import { COMMIT_MESSAGE, proseLines } from './prose.mjs';

// WHY: the word list and the samples in its test are Portuguese on purpose, and
// so are the tickets in .scratch/ and the future pt dictionary.
const EXCLUDED_FILES = ['scripts/checks/lib/portuguese-words.mjs', 'test/scripts/english.test.js'];
const EXCLUDED_PATHS = [/^\.scratch\//, /(^|\/)pt\.[a-z]+$/, /(^|\/)pt\//];

const isExcluded = (path) =>
  EXCLUDED_FILES.includes(path) || EXCLUDED_PATHS.some((pattern) => pattern.test(path));

// WHY: proper names and file names that are Portuguese on purpose, or that carry
// an accent (add a YouTube channel name here if it has one). They are cut out of
// a line before the checks, so the rest of the line is still checked.
const ALLOWED_PHRASES = ['Plano de treino RR', 'treino.json', 'treino.bak.json', 'treinoRR'];

const ACCENTED_LETTER = /(?![a-zA-Z])\p{Script=Latin}/u;
const PORTUGUESE_WORD = new RegExp(`\\b(${PORTUGUESE_WORDS.join('|')})\\b`, 'i');

const withoutAllowed = (line) =>
  ALLOWED_PHRASES.reduce((rest, phrase) => rest.split(phrase).join(' '), line);

const findingFor = (line) => {
  const rest = withoutAllowed(line);
  const accented = rest.match(ACCENTED_LETTER);
  if (accented) return `accented letter "${accented[0]}"`;
  const word = rest.match(PORTUGUESE_WORD);
  return word ? `Portuguese word "${word[0]}"` : null;
};

const linesOf = (text, path) =>
  path === COMMIT_MESSAGE
    ? proseLines(text, path)
    : text.split('\n').map((line, i) => ({ line: i + 1, text: line }));

export const findPortuguese = (text, path) =>
  isExcluded(path)
    ? []
    : linesOf(text, path).flatMap(({ line, text: content }) => {
        const message = findingFor(content);
        return message ? [{ line, message }] : [];
      });
