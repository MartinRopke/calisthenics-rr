import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import { comments } from '../../scripts/eslint/comments.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } });

const err = (messageId) => ({ messageId });

tester.run('comments', comments, {
  valid: [
    'const a = 1; // WHY: the API counts from 1.',
    '// WHY: the API counts from 1.\nconst a = 1;',
    '/* WHY: the API counts from 1. */\nconst a = 1;',
    '/*\n * WHY: a reason that needs\n * more than one line.\n */\nconst a = 1;',
    '// WHY: a reason that needs\n// more than one line.\nconst a = 1;',
    '// eslint-disable-next-line no-console -- WHY: the CLI prints to the terminal.\nconsole.log(1);',
    'console.log(1); // eslint-disable-line no-console -- prints to the terminal',
    '/* eslint-disable no-console -- the CLI prints to the terminal */\nconsole.log(1);\n/* eslint-enable no-console */',
    '// @ts-expect-error the library types miss this overload\nconst a = 1;',
  ],
  invalid: [
    { code: '// Add one to the count.\nconst a = 1;', errors: [err('needsWhy')] },
    { code: 'const a = 1; // the count', errors: [err('needsWhy')] },
    { code: '/* plain block */\nconst a = 1;', errors: [err('needsWhy')] },
    { code: '// why: lower case does not count\nconst a = 1;', errors: [err('needsWhy')] },
    { code: '/** Adds one. */\nconst add = (n) => n + 1;', errors: [err('jsdoc')] },
    { code: '/** WHY: still JSDoc. */\nconst a = 1;', errors: [err('jsdoc')] },
    { code: '// TODO: handle zero\nconst a = 1;', errors: [err('todo')] },
    { code: '// WHY: zero breaks it. FIXME later\nconst a = 1;', errors: [err('todo')] },
    { code: '// WHY: a reason\n// TODO: follow up\nconst a = 1;', errors: [err('todo')] },
    { code: '// WHY: a reason\n// const b = 2;\nconst a = 1;', errors: [err('code')] },
    { code: '// WHY: a reason\n\n// a second paragraph\nconst a = 1;', errors: [err('needsWhy')] },
    { code: '// const b = 2;\nconst a = 1;', errors: [err('needsWhy')] },
    {
      code: '// eslint-disable-next-line no-console\nconsole.log(1);',
      errors: [err('directiveReason')],
    },
    {
      code: '/* eslint-disable no-console -- */\nconsole.log(1);',
      errors: [err('directiveReason')],
    },
    { code: '/* global foo */\nfoo();', errors: [err('directiveReason')] },
    { code: '// @ts-expect-error\nconst a = 1;', errors: [err('directiveReason')] },
    { code: '// @ts-ignore the types are wrong\nconst a = 1;', errors: [err('tsIgnore')] },
    { code: '// @ts-nocheck\nconst a = 1;', errors: [err('tsIgnore')] },
  ],
});
