#!/usr/bin/env bash
set -euo pipefail

cd "$(/usr/bin/time -p dirname "$0")"

: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to the capture output directory}"

/usr/bin/time -p mkdir -p "$CAPTURE_DIR"

export CAPTURE_URL CAPTURE_DIR
/usr/bin/time -p node --input-type=module <<'JS'
import { createRequire } from 'node:module';
import { mkdir, stat } from 'node:fs/promises';
import { join } from 'node:path';

const url = process.env.CAPTURE_URL;
const output = process.env.CAPTURE_DIR;
const runtime = join(process.env.HOME, '.local/share/omgithub-playwright');
const require = createRequire(join(runtime, 'package.json'));
let chromium;
try {
  ({ chromium } = require('playwright'));
} catch (error) {
  console.error(`Browser infrastructure unavailable: ${error.message}`);
  process.exit(75);
}

let config;
try {
  config = JSON.parse(await (await import('node:fs/promises')).readFile(join(runtime, 'linux.json'), 'utf8'));
  if (process.platform === 'linux') {
    const display = await (await import('node:fs/promises')).readFile(join(runtime, 'display'), 'utf8');
    process.env.DISPLAY ||= ':' + display.trim();
  }
} catch (error) {
  console.error(`Browser configuration unavailable: ${error.message}`);
  process.exit(75);
}

await mkdir(output, { recursive: true });
let browser;
try {
  browser = await chromium.launch({ ...config.browser.launchOptions, timeout: 30000 });
  for (const [name, width, height] of [['desktop', 1440, 1000], ['mobile', 390, 844]]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.setDefaultTimeout(30000);
    const defects = [];
    page.on('pageerror', error => defects.push(error.message));
    let response;
    try {
      response = await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
    } catch (error) {
      console.error(`Navigation failed: ${error.message}`);
      await context.close().catch(() => {});
      process.exit(75);
    }
    if (!response || !response.ok()) {
      const status = response?.status() ?? 0;
      console.error(`Preview returned HTTP ${status}`);
      await context.close().catch(() => {});
      process.exit([408, 429, 500, 502, 503, 504].includes(status) ? 75 : 1);
    }
    await page.locator('body').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForFunction(() => document.fonts.status === 'loaded', null, { timeout: 30000 });

    const play = page.locator('#play-button');
    await play.waitFor({ state: 'visible', timeout: 30000 });
    await play.click({ timeout: 10000 });
    await page.locator('#game-screen:not(.hidden)').waitFor({ state: 'visible', timeout: 30000 });
    await page.waitForTimeout(1200);

    if (defects.length) throw new Error(`Rendering defects: ${defects.join('; ')}`);
    const shot = join(output, `final-${name}.png`);
    await page.screenshot({ path: shot, fullPage: true, timeout: 30000 });
    const info = await stat(shot);
    if (info.size < 10000) throw new Error(`Screenshot is unexpectedly small: ${shot} (${info.size} bytes)`);
    console.log(`Captured ${name}: ${shot} (${info.size} bytes)`);
    await context.close();
  }
} catch (error) {
  const infrastructure = /BrowserType|Target closed|net::|timeout|Timeout|navigation/i.test(error.message);
  console.error(error.message);
  process.exitCode = infrastructure ? 75 : 1;
} finally {
  await browser?.close().catch(error => {
    console.error(`Failed to close browser: ${error.message}`);
    process.exitCode ||= 75;
  });
}
JS
