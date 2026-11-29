// WHY: some text rules (such as " -- " used as a dash) only apply to sentences, and code
// or command lines would trip them, so those checks look only at the parts people read as prose.

export const COMMIT_MESSAGE = '<commit message>';

const FENCE = /^\s*(```|~~~)/;
const CODE_SPAN = /`[^`]*`/g;
const STRING_LITERAL = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g;
const HTML_COMMENT = /<!--.*?-->/g;
const SCISSORS = /^# -+ >8 -+$/;

const markdownProse = (text) => {
  let inFence = false;
  return text.split('\n').flatMap((line, i) => {
    if (FENCE.test(line)) {
      inFence = !inFence;
      return [];
    }
    return inFence ? [] : [{ line: i + 1, text: line.replace(CODE_SPAN, '') }];
  });
};

const scriptStrings = (text) =>
  text
    .split('\n')
    .map((line, i) => ({ line: i + 1, text: (line.match(STRING_LITERAL) ?? []).join(' ') }));

const htmlText = (text) =>
  text.split('\n').map((line, i) => ({ line: i + 1, text: line.replace(HTML_COMMENT, '') }));

const commitMessage = (text) => {
  const all = text.split('\n');
  const end = all.findIndex((line) => SCISSORS.test(line));
  return all
    .slice(0, end === -1 ? all.length : end)
    .map((line, i) => ({ line: i + 1, text: line }))
    .filter(({ text: line }) => !line.startsWith('#'));
};

export const proseLines = (text, path) => {
  if (path === COMMIT_MESSAGE) return commitMessage(text);
  if (path.endsWith('.md')) return markdownProse(text);
  if (path.startsWith('src/') && /\.(js|ts|tsx)$/.test(path)) return scriptStrings(text);
  if (path.startsWith('src/') && path.endsWith('.html')) return htmlText(text);
  return [];
};
