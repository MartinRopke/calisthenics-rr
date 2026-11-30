import type { Rule } from 'eslint';

type CallExpression = Parameters<NonNullable<Rule.RuleListener['CallExpression']>>[0];
type Callee = CallExpression['callee'];
type Report = Readonly<{ node: Rule.Node; messageId: 'timer' | 'sleep' }>;

const TIMERS = new Set(['setTimeout', 'setInterval', 'setImmediate']);
const TIMER_MODULES = new Set(['timers', 'node:timers', 'timers/promises', 'node:timers/promises']);
const GLOBALS = new Set(['globalThis', 'window', 'global']);

const identifierName = (node: { type: string; name?: string }): string | null =>
  node.type === 'Identifier' ? (node.name ?? null) : null;

const timerName = (callee: Callee): string | null => {
  if (callee.type === 'Identifier') return callee.name;
  const onGlobal =
    callee.type === 'MemberExpression' &&
    !callee.computed &&
    GLOBALS.has(identifierName(callee.object) ?? '');
  return onGlobal ? identifierName(callee.property) : null;
};

const isFakeTimersCall = (callee: Callee): boolean =>
  callee.type === 'MemberExpression' &&
  identifierName(callee.object) === 'vi' &&
  identifierName(callee.property) === 'useFakeTimers';

// WHY: a file that turns on fake timers anywhere is trusted to run its timers under them; tracking
// the exact scope of vi.useFakeTimers would cost more than it catches.
export const realTimers: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Forbid real timers in tests unless the file uses fake timers.' },
    schema: [],
    messages: {
      timer:
        'Real timers make tests slow and flaky. Call vi.useFakeTimers() and advance the clock.',
      sleep: 'Do not sleep in tests. Call vi.useFakeTimers() and advance the clock.',
    },
  },
  create: (context) => {
    const realTimerUses: Report[] = [];
    let usesFakeTimers = false;
    return {
      ImportDeclaration: (node) => {
        const source = node.source.value;
        if (typeof source === 'string' && TIMER_MODULES.has(source))
          realTimerUses.push({ node, messageId: 'sleep' });
      },
      CallExpression: (node) => {
        if (isFakeTimersCall(node.callee)) usesFakeTimers = true;
        if (TIMERS.has(timerName(node.callee) ?? ''))
          realTimerUses.push({ node, messageId: 'timer' });
      },
      'Program:exit': () => {
        if (!usesFakeTimers) for (const report of realTimerUses) context.report(report);
      },
    };
  },
};
