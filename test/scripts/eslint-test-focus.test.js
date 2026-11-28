import { describe, it } from 'node:test';
import { RuleTester } from 'eslint';
import { testFocus } from '../../scripts/eslint/test-focus.mjs';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { ecmaVersion: 'latest', sourceType: 'module' } });

tester.run('test-focus', testFocus, {
  valid: [
    "test('runs', () => {});",
    "test('waits for the bar', { skip: 'needs the pull-up bar fixture' }, () => {});",
    "test('runs', (t) => { t.skip('no audio device in CI'); });",
    "test('runs', { timeout: 1000 }, () => {});",
    'const skip = true;',
  ],
  invalid: [
    { code: "test.only('runs', () => {});", errors: [{ messageId: 'only' }] },
    { code: "describe.only('group', () => {});", errors: [{ messageId: 'only' }] },
    { code: "test('runs', { only: true }, () => {});", errors: [{ messageId: 'only' }] },
    { code: "test.skip('runs', () => {});", errors: [{ messageId: 'skipReason' }] },
    { code: "it.skip('runs', () => {});", errors: [{ messageId: 'skipReason' }] },
    { code: "test('runs', { skip: true }, () => {});", errors: [{ messageId: 'skipReason' }] },
    { code: "test('runs', { skip: '' }, () => {});", errors: [{ messageId: 'skipReason' }] },
    { code: "test('runs', (t) => { t.skip(); });", errors: [{ messageId: 'skipReason' }] },
  ],
});
