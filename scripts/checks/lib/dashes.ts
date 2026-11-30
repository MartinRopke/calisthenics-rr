import { COMMIT_MESSAGE, numberedLines, proseLines, type NumberedLine } from './prose.ts';
import type { Finding } from './text-check.ts';

const DASH_CHARS = /[\u2013\u2014]/;
const SPACED_DOUBLE_HYPHEN = / -- /;

const linesToScan = (text: string, path: string): NumberedLine[] =>
  path === COMMIT_MESSAGE ? proseLines(text, path) : numberedLines(text);

export const findDashes = (text: string, path: string): Finding[] => {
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
