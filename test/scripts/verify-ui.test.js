import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { parseArgs, shotPlan } from '../../scripts/lib/verify-ui.mjs';

describe('parseArgs', () => {
  it('defaults to the home screen with no clicks', () => {
    assert.deepEqual(parseArgs([]), { name: 'home', clicks: [] });
  });

  it('reads the name and every click in order', () => {
    assert.deepEqual(
      parseArgs(['--name', 'settings', '--click', '[data-tab=settings]', '--click', '.btn']),
      { name: 'settings', clicks: ['[data-tab=settings]', '.btn'] }
    );
  });

  it('rejects an unknown option or a missing value', () => {
    assert.throws(() => parseArgs(['--width', '400']), /unknown option --width/);
    assert.throws(() => parseArgs(['--click']), /--click needs a value/);
  });

  it('rejects a name that is not safe as a file name', () => {
    assert.throws(() => parseArgs(['--name', '../x']), /name/);
  });
});

describe('shotPlan', () => {
  it('shoots 390 px and desktop width, each in light and dark', () => {
    const plan = shotPlan('home');
    assert.deepEqual(
      plan.map((s) => [s.file, s.viewport.width, s.colorScheme]),
      [
        ['verify-home-390-light.png', 390, 'light'],
        ['verify-home-390-dark.png', 390, 'dark'],
        ['verify-home-1280-light.png', 1280, 'light'],
        ['verify-home-1280-dark.png', 1280, 'dark'],
      ]
    );
  });

  it('emulates a touch phone only at 390 px', () => {
    const plan = shotPlan('home');
    assert.equal(plan[0].isMobile, true);
    assert.equal(plan[0].hasTouch, true);
    assert.equal(plan[2].isMobile, false);
  });
});
