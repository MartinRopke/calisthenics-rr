import { COMMIT_MESSAGE, proseLines } from './prose.mjs';

const DASH_CHARS = /[\u2013\u2014]/;
const SPACED_DOUBLE_HYPHEN = / -- /;

const linesToScan = (text, path) =>
  path === COMMIT_MESSAGE
    ? proseLines(text, path)
    : text.split('\n').map((line, i) => ({ line: i + 1, text: line }));

export const findDashes = (text, path) => {
  const dashLines = new Set(
    linesToScan(text, path)
      .filter(({ text: line }) => DASH_CHARS.test(line))
      .map(({ line }) => line)
  );
  const spacedLines = new Set(
    proseLines(text, path)
      .filter(({ line, text: chunk }) => SPACED_DOUBLE_HYPHEN.test(chunk) && !dashLines.has(line))
      .map(({ line }) => line)
  );
  return [
    ...[...dashLines].map((line) => ({ line, message: 'em dash or en dash' })),
    ...[...spacedLines].map((line) => ({ line, message: '" -- " used as a dash in prose' })),
  ].sort((a, b) => a.line - b.line);
};
