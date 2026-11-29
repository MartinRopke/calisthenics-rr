import { describe, it } from 'vitest';
import { RuleTester } from 'eslint';
import { mockBoundaries } from '../../scripts/eslint/mock-boundaries.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } });

const project = { messageId: 'project' };

tester.run('mock-boundaries', mockBoundaries, {
  valid: [
    "vi.mock('node:fs');",
    "vi.mock('node:child_process', () => ({ spawn: vi.fn() }));",
    "vi.stubGlobal('fetch', fakeFetch);",
    "vi.spyOn(Date, 'now');",
    "mock('../../src/domain/logic.js');",
    'vi.mock(name);',
  ],
  invalid: [
    { code: "vi.mock('../../src/domain/logic.js');", errors: [project] },
    { code: "vi.doMock('./helpers.js', () => ({}));", errors: [project] },
    { code: "vi.mock(import('../../src/storage/storage.js'));", errors: [project] },
    { code: 'vi.mock(`../../src/app.js`);', errors: [project] },
    { code: "vi.mock('/src/ui/views.js');", errors: [project] },
    { code: "vi.mock('src/ui/views.js');", errors: [project] },
  ],
});
