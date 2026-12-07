/**
 * P3.5-F3 PowerShell visual capture for:
 * 1) 1440x900 light: Atlas map after panning/zooming, visiting Route, and going Back.
 * 2) 390x844 light: narrow-screen station entry showing the jump-to-actions control at the top.
 *
 * Output directory (git-ignored): apps/web/playwright-report/mvpr-atlas-camera/
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../../', import.meta.url);
const webDir = fileURLToPath(new URL('apps/web', root));
const outDir = fileURLToPath(new URL('apps/web/playwright-report/mvpr-atlas-camera/', root));
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { chromium } = requireFromWeb('@playwright/test');

const port = Number(process.env.SENKIRO_CAPTURE_PORT ?? 27464);
const base = `http://127.0.0.1:${port}`;

await mkdir(outDir, { recursive: true });

function findChromium() {
  return [
    process.env.SENKIRO_CHROMIUM,
    chromium.executablePath(),
    `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
  ].find((p) => p !== undefined && existsSync(p));
}

async function waitForServer(url) {
  for (let i = 0; i < 60; i += 1) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

const preview = spawn(
  process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm',
  ['exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
  { cwd: webDir, stdio: 'ignore', shell: process.platform === 'win32' },
);

async function settleMap(page) {
  await page.waitForFunction(
    () =>
      document.querySelector('[data-map-status]')?.getAttribute('data-map-status') === 'ready' &&
      document.querySelector('[data-atlas-panel="ready"]') !== null &&
      globalThis.__SENKIRO_ATLAS_MAP__ !== undefined,
    null,
    { timeout: 45_000 },
  );
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const map = globalThis.__SENKIRO_ATLAS_MAP__;
        const done = () => {
          if (map.loaded() && !map.isMoving() && map.areTilesLoaded()) {
            setTimeout(resolve, 250);
          } else {
            map.once('idle', done);
          }
        };
        done();
      }),
  );
}

try {
  await waitForServer(base);
  const browser = await chromium.launch({
    executablePath: findChromium(),
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });

  try {
    const report = { base, shots: [] };

    // Shot 1: 1440x900 light — pan/zoom line entry -> Route -> Back
    {
      const context = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => {
        if (m.type() === 'error') {
          errors.push(m.text());
        }
      });
      await page.addInitScript(() => {
        globalThis.__SENKIRO_ATLAS_DEBUG__ = true;
      });
      await page.goto(`${base}/?line=sk:line:kansai:jr-west-kyoto&lang=zh-CN&theme=light`);
      await settleMap(page);
      await page.locator('[data-atlas-entry="line"]').waitFor({ state: 'visible' });

      const box = await page.locator('[data-atlas-map] canvas.maplibregl-canvas').boundingBox();
      await page.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.5);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.72 - 140, box.y + box.height * 0.5 + 90, {
        steps: 10,
      });
      await page.mouse.up();
      await page.mouse.wheel(0, -320);
      await page.waitForTimeout(350);
      await settleMap(page);

      const before = await page.evaluate(() => {
        const m = globalThis.__SENKIRO_ATLAS_MAP__;
        const c = m.getCenter();
        return { lng: c.lng, lat: c.lat, zoom: m.getZoom() };
      });

      await page
        .getByRole('navigation')
        .getByRole('link', { name: /SENKIRO Route/ })
        .click();
      await page.getByRole('main', { name: 'SENKIRO Route' }).waitFor({ state: 'visible' });
      const routeMapMountCount = await page.locator('[data-map-mount]').count();

      await page.goBack();
      await settleMap(page);
      await page.waitForTimeout(1000);

      const after = await page.evaluate(() => {
        const m = globalThis.__SENKIRO_ATLAS_MAP__;
        const c = m.getCenter();
        return { lng: c.lng, lat: c.lat, zoom: m.getZoom(), isMoving: m.isMoving() };
      });

      const file = 'atlas-back-1440x900-light.png';
      await page.screenshot({ path: `${outDir}${file}` });
      report.shots.push({
        file,
        viewport: '1440x900',
        theme: 'light',
        routeMapMountCount,
        before,
        after,
        delta: {
          lng: Math.abs(after.lng - before.lng),
          lat: Math.abs(after.lat - before.lat),
          zoom: Math.abs(after.zoom - before.zoom),
        },
        errors,
      });
      await context.close();
      process.stdout.write(`${file}\n`);
    }

    // Shot 2: 390x844 light — narrow station entry with jump button at top, plus click verification
    {
      const context = await browser.newContext({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 1,
      });
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror', (e) => errors.push(String(e)));
      page.on('console', (m) => {
        if (m.type() === 'error') {
          errors.push(m.text());
        }
      });
      await page.addInitScript(() => {
        globalThis.__SENKIRO_ATLAS_DEBUG__ = true;
      });
      await page.goto(`${base}/?station=sk:station:kansai:jr-west-osaka&lang=zh-CN&theme=light`);
      await settleMap(page);

      const jumpLocator = page.locator('[data-station-actions-jump]');
      await jumpLocator.waitFor({ state: 'visible' });

      const file = 'station-jump-390x844-light.png';
      await page.screenshot({ path: `${outDir}${file}` });

      await jumpLocator.click();
      const jumpOutcome = await page.evaluate(() => {
        const heading = document.querySelector(
          '[data-station-actions="sk:station:kansai:jr-west-osaka"] h3',
        );
        const dialog = heading?.closest('[role="dialog"]');
        const rect = heading?.getBoundingClientRect();
        const dialogRect = dialog?.getBoundingClientRect();
        return {
          focused: document.activeElement === heading,
          inDialogViewport:
            rect !== undefined &&
            dialogRect !== undefined &&
            rect.top >= dialogRect.top - 1 &&
            rect.bottom <= dialogRect.bottom + 1,
        };
      });

      report.shots.push({
        file,
        viewport: '390x844',
        theme: 'light',
        jumpVisible: await jumpLocator.isVisible(),
        jumpOutcome,
        errors,
      });
      await context.close();
      process.stdout.write(`${file}\n`);
    }

    await writeFile(`${outDir}observations.json`, JSON.stringify(report, null, 2));
  } finally {
    await browser.close();
  }
} finally {
  preview.kill();
}
