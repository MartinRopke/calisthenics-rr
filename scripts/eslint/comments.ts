import type { Rule } from 'eslint';

type Comment = ReturnType<Rule.RuleContext['sourceCode']['getAllComments']>[number];
type Verdict = 'ok' | 'jsdoc' | 'todo' | 'code' | 'needsWhy' | 'directiveReason' | 'tsIgnore';
type Previous = Readonly<{ comment: Comment; accepted: boolean }> | null;

const ESLINT_DIRECTIVE =
  /^(eslint-disable(-next-line|-line)?|eslint-enable|eslint|globals?|exported)(\s|$)/;
const DIRECTIVE_REASON = /\s--\s*\S/;
const TS_BANNED = /^@ts-(ignore|nocheck)\b/;
const TS_EXPECT = /^@ts-expect-error\b[\s:]*(.*)/s;
const TODO = /\b(TODO|FIXME|XXX|HACK)\b/;
const CODE = [
  /[;{}]\s*$/,
  /^(const|let|var|if|else|for|while|return|import|export|await|function|class)\b/,
  /^[\w$.]+\(.*\)$/,
];

const textOf = (comment: Comment): string =>
  comment.type === 'Block'
    ? comment.value
        .split('\n')
        .map((line) => line.replace(/^\s*\*?/, ''))
        .join('\n')
        .trim()
    : comment.value.trim();

const checkDirective = (text: string): Verdict | null => {
  if (TS_BANNED.test(text)) return 'tsIgnore';
  const expect = TS_EXPECT.exec(text);
  if (expect) return expect[1]?.trim() ? 'ok' : 'directiveReason';
  if (!ESLINT_DIRECTIVE.test(text)) return null;
  if (text.startsWith('eslint-enable')) return 'ok';
  return DIRECTIVE_REASON.test(text) ? 'ok' : 'directiveReason';
};

const continues = (comment: Comment, previous: Previous): boolean =>
  previous !== null &&
  previous.accepted &&
  comment.type === 'Line' &&
  previous.comment.type === 'Line' &&
  previous.comment.loc?.end.line === (comment.loc?.start.line ?? 0) - 1;

const verdict = (comment: Comment, previous: Previous): Verdict => {
  if (comment.type === 'Block' && comment.value.startsWith('*')) return 'jsdoc';
  const text = textOf(comment);
  const directive = checkDirective(text);
  if (directive) return directive;
  if (TODO.test(text)) return 'todo';
  if (text.startsWith('WHY:')) return 'ok';
  if (continues(comment, previous)) return CODE.some((re) => re.test(text)) ? 'code' : 'ok';
  return 'needsWhy';
};

export const comments: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Allow only `WHY:` comments and directives that give a reason.' },
    schema: [],
    messages: {
      needsWhy:
        'Comments must start with "WHY:" and give a reason the code cannot show. Delete it otherwise.',
      jsdoc:
        'JSDoc is not used here. Name things so they need no doc, or write a "// WHY:" comment.',
      todo: 'TODO and FIXME comments are not allowed. Do it now or open a ticket.',
      code: 'Commented-out code is not allowed. Delete it; git keeps the history.',
      directiveReason:
        'Directives need a reason: "eslint-disable-next-line rule -- reason" or "@ts-expect-error reason".',
      tsIgnore: 'Use "@ts-expect-error reason" instead of @ts-ignore or @ts-nocheck.',
    },
  },
  create: (context) => ({
    Program: () => {
      let previous: Previous = null;
      for (const comment of context.sourceCode.getAllComments()) {
        const result = verdict(comment, previous);
        if (result !== 'ok' && comment.loc) context.report({ loc: comment.loc, messageId: result });
        previous = { comment, accepted: result === 'ok' };
      }
    },
  }),
};
