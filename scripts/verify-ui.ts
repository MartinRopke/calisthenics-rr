import { mkdirSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser } from '@playwright/test';
import { startServer } from './lib/app-server.ts';
import { parseArgs, shotPlan, type VerifyOptions } from './lib/verify-ui.ts';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = join(ROOT, 'shots');
// WHY: the app slides each screen in, so a shot taken at once catches it mid-move.
const SETTLE_MS = 700;

type Shot = ReturnType<typeof shotPlan>[number];

const shoot = async (
  browser: Browser,
  url: string,
  options: VerifyOptions,
  shot: Shot
): Promise<{ path: string; errors: string[] }> => {
  const { file, ...contextOptions } = shot;
  const ctx = await browser.newContext(contextOptions);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => {
    errors.push(`pageerror: ${e.message}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console.error: ${m.text()}`);
  });
  // WHY: a blank player keeps shots stable and offline; video.e2e.js covers the real embed.
  await page.route(/youtube(-nocookie)?\.com/, (r) =>
    r.fulfill({ contentType: 'text/html', body: '<html><body></body></html>' })
  );
  await page.goto(url);
  await page.waitForTimeout(SETTLE_MS);
  for (const selector of options.clicks) {
    await page.click(selector);
    await page.waitForTimeout(SETTLE_MS);
  }
  const path = join(SHOTS, file);
  // WHY: a full page shot draws the fixed tab bar halfway down the page, which no user ever sees.
  await page.screenshot({ path });
  await ctx.close();
  return { path: relative(ROOT, path), errors };
};

const main = async (): Promise<void> => {
  const options = parseArgs(process.argv.slice(2));
  mkdirSync(SHOTS, { recursive: true });
  const server = await startServer();
  const browser = await chromium.launch();
  try {
    for (const shot of shotPlan(options.name)) {
      const { path, errors } = await shoot(browser, server.url, options, shot);
      console.log(path);
      for (const error of errors) console.log(`  ${error}`);
    }
  } finally {
    await browser.close();
    await server.stop();
  }
};

main().catch((e: unknown) => {
  console.error(`verify-ui: ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
