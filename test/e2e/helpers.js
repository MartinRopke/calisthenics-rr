import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

export { startServer } from '../../scripts/lib/app-server.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SHOTS = join(ROOT, 'shots');

// WHY: these console errors are noise: blocked network calls in sandboxes and Chromium internals.
const IGNORED_CONSOLE = ['ERR_TUNNEL', 'ERR_NAME', 'ERR_INTERNET', 'compute-pressure'];

export const launchBrowser = () => {
  return chromium.launch();
};

export const newMobileContext = (browser, options = {}) => {
  return browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    ...options,
  });
};

export const newDesktopContext = (browser, options = {}) => {
  return browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
};

export const collectErrors = (page, errors, extraIgnore = []) => {
  const ignored = [...IGNORED_CONSOLE, ...extraIgnore];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e));
  page.on('console', (m) => {
    if (m.type() === 'error' && !ignored.some((s) => m.text().includes(s))) {
      errors.push('console.' + m.type() + ': ' + m.text());
    }
  });
};

// WHY: waits for the screen to stop moving instead of for a fixed time. Two frames let a render that
// is still on its way start its animations. The loading shimmer never ends and the video fallback
// waits 8 s on purpose, so both are left out.
export const settle = (page) =>
  page.evaluate(async () => {
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const moving = document
      .getAnimations()
      .filter(
        (a) =>
          a.effect?.getComputedTiming().endTime !== Infinity &&
          a.animationName !== 'vid-fallback-show'
      );
    await Promise.all(moving.map((a) => a.finished.catch(() => {})));
  });

// WHY: the app renders once at start and again when /api/state answers, so a test that taps before
// that answer could act on the empty first screen.
const afterLoad = async (page, navigate) => {
  const loaded = page.waitForResponse((r) => r.url().endsWith('/api/state'));
  await navigate();
  await loaded;
  await settle(page);
};

export const openApp = (page, url) => afterLoad(page, () => page.goto(url));

export const reloadApp = (page) => afterLoad(page, () => page.reload());

export const shot = (page, name, options = {}) => {
  mkdirSync(SHOTS, { recursive: true });
  return page.screenshot({ path: join(SHOTS, name + '.png'), ...options });
};

// WHY: opens a section from the tab bar by its name, as a person would.
export const openTab = (page, name) =>
  page
    .getByRole('navigation', { name: 'Sections' })
    .getByRole('button', { name, exact: true })
    .click();

// WHY: the workout buttons, found by role and exact name. A set is logged by "Hit target",
// "Missed" or, on a running hold, "Stop, missed".
export const HIT = 'role=button[name="Hit target"s]';
export const LOG_SET = 'role=button[name=/^(Hit target|Missed|Stop, missed)$/]';
export const REST_SKIP = 'role=button[name="Skip"s]';
