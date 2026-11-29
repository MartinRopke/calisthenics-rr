import { describe, it } from 'vitest';
import { RuleTester } from 'eslint';
import { realTimers } from '../../scripts/eslint/real-timers.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } });

const timer = { messageId: 'timer' };
const sleep = { messageId: 'sleep' };

tester.run('real-timers', realTimers, {
  valid: [
    'const later = (f) => f();',
    'vi.useFakeTimers();\nsetTimeout(done, 3000);\nvi.advanceTimersByTime(3000);',
    "beforeEach(() => { vi.useFakeTimers(); });\ntest('waits', () => { setInterval(tick, 250); });",
    'store.setTimeout(5);',
    "import { readFile } from 'node:fs/promises';",
  ],
  invalid: [
    { code: 'await new Promise((r) => setTimeout(r, 5));', errors: [timer] },
    { code: 'setInterval(tick, 250);', errors: [timer] },
    { code: 'setImmediate(done);', errors: [timer] },
    { code: 'globalThis.setTimeout(done, 10);', errors: [timer] },
    { code: "import { setTimeout as sleep } from 'node:timers/promises';", errors: [sleep] },
    { code: "import timers from 'timers/promises';", errors: [sleep] },
    { code: "import { setTimeout } from 'node:timers';", errors: [sleep] },
  ],
});
