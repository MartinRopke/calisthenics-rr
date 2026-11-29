import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export { startServer } from '../../scripts/lib/app-server.mjs';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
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

export const shot = (page, name, options = {}) => {
  mkdirSync(SHOTS, { recursive: true });
  return page.screenshot({ path: join(SHOTS, name + '.png'), ...options });
};
