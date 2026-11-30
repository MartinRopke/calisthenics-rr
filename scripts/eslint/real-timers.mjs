const TIMERS = new Set(['setTimeout', 'setInterval', 'setImmediate']);
const TIMER_MODULES = new Set(['timers', 'node:timers', 'timers/promises', 'node:timers/promises']);
const GLOBALS = new Set(['globalThis', 'window', 'global']);

const timerName = (callee) => {
  if (callee.type === 'Identifier') return callee.name;
  const onGlobal =
    callee.type === 'MemberExpression' && !callee.computed && GLOBALS.has(callee.object.name);
  return onGlobal ? callee.property.name : null;
};

const isFakeTimersCall = (callee) =>
  callee.type === 'MemberExpression' &&
  callee.object.name === 'vi' &&
  callee.property.name === 'useFakeTimers';

// WHY: a file that turns on fake timers anywhere is trusted to run its timers under them; tracking
// the exact scope of vi.useFakeTimers would cost more than it catches.
export const realTimers = {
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
    const realTimerUses = [];
    let usesFakeTimers = false;
    return {
      ImportDeclaration: (node) => {
        if (TIMER_MODULES.has(node.source.value)) realTimerUses.push({ node, messageId: 'sleep' });
      },
      CallExpression: (node) => {
        if (isFakeTimersCall(node.callee)) usesFakeTimers = true;
        if (TIMERS.has(timerName(node.callee))) realTimerUses.push({ node, messageId: 'timer' });
      },
      'Program:exit': () => {
        if (!usesFakeTimers) for (const report of realTimerUses) context.report(report);
      },
    };
  },
};
