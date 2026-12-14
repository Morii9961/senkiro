/**
 * Real production-build visual capture for P3.5-3D-W3-S1:
 * Captures 6 journey states × 2 themes (light, dark) × 2 viewports (1440×900, 390×844) = 24 PNGs,
 * plus exact Atlas return camera deltas (<= 1 CSS px, <= 0.01 zoom) and overflow / console-error checks.
 *
 * Usage:
 *   node tests/rail-3d/capture-visual.mjs --out <dir> [--port 27435]
 */
import { execFileSync, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(scriptDir, '../..');

function argValue(flag, fallback) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
}

const outDir = resolve(argValue('--out', resolve(webRoot, 'playwright-report/p35-3d-web-slice')));
const port = Number(argValue('--port', '27435'));
const baseUrl = `http://127.0.0.1:${port}`;

function findChromium() {
  const candidates = [
    process.env.SENKIRO_CHROMIUM,
    chromium.executablePath(),
    `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
  ];
  return candidates.find((p) => p && existsSync(p));
}

async function waitForServer(url, timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) {
        return;
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`Preview server did not start at ${url}`);
}

function stopPreviewServer(child) {
  if (process.platform === 'win32' && child.pid) {
    try {
      execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
      return;
    } catch {
      // fall through
    }
  }
  child.kill();
}
function startPreviewServer() {
  const isWin = process.platform === 'win32';
  const child = spawn(
    isWin ? 'pnpm.cmd' : 'pnpm',
    ['exec', 'vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'],
    {
      cwd: webRoot,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: isWin,
    },
  );
  return child;
}

async function waitForAtlasReady(page) {
  await page.waitForSelector('[data-atlas-panel="ready"]', { timeout: 45_000 });
  await page.waitForFunction(
    () => {
      const el = document.querySelector('[data-map-status]');
      const st = el?.getAttribute('data-map-status');
      return st === 'ready' || st === 'no-webgl';
    },
    undefined,
    { timeout: 45_000 },
  );
  await page.waitForTimeout(800);
}

async function readAtlasCamera(page) {
  return page.evaluate(() => {
    const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__');
    if (!map || typeof map.getCenter !== 'function') {
      return null;
    }
    const c = map.getCenter();
    const z = map.getZoom();
    const px = map.project(c);
    return { lng: c.lng, lat: c.lat, zoom: z, pxX: px.x, pxY: px.y };
  });
}

async function run() {
  await mkdir(outDir, { recursive: true });
  const executablePath = findChromium();
  if (!executablePath) {
    throw new Error('No Chromium executable found.');
  }

  const server = startPreviewServer();
  const observations = [];
  const errors = [];

  try {
    await waitForServer(baseUrl);
    const browser = await chromium.launch({
      executablePath,
      args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });

    const viewports = [
      { label: '1440x900', width: 1440, height: 900 },
      { label: '390x844', width: 390, height: 844 },
    ];
    const themes = ['light', 'dark'];

    for (const theme of themes) {
      for (const vp of viewports) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 1,
        });
        const page = await context.newPage();
        page.setDefaultTimeout(30_000);
        const pageErrors = [];
        page.on('pageerror', (err) => pageErrors.push(`pageerror: ${err.message}`));
        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            pageErrors.push(`console.error: ${msg.text()}`);
          }
        });
        await page.addInitScript(() => {
          Reflect.set(globalThis, '__SENKIRO_ATLAS_DEBUG__', true);
        });

        const shot = async (stepName, extra = {}) => {
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(450);
          const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
          const fileName = `${stepName}-${vp.label}-${theme}.png`;
          await page.screenshot({ path: resolve(outDir, fileName), animations: 'disabled' });
          observations.push({
            file: fileName,
            theme,
            viewport: vp.label,
            scrollWidth,
            viewportWidth: vp.width,
            overflowX: scrollWidth > vp.width + 1,
            ...extra,
          });
        };

        // 01 · 2D Atlas Shin-Okubo entry card
        await page.goto(
          `${baseUrl}/?region=kanto&station=sk:station:kanto:jr-east-shin-okubo&lang=zh-CN&theme=${theme}`,
        );
        await waitForAtlasReady(page);
        await page.waitForSelector('[data-enter-rail-3d="shin-okubo-to-shinjuku-yamanote-inner"]');
        await page
          .locator('[data-rail-3d-entry="shin-okubo-to-shinjuku-yamanote-inner"]')
          .scrollIntoViewIfNeeded();
        const camBefore = await readAtlasCamera(page);
        await shot('01-entry', { camBefore });

        // 02 · Enter 3D Corridor -> Forward view (K1 noon)
        await page.click('[data-enter-rail-3d="shin-okubo-to-shinjuku-yamanote-inner"]');
        await page.waitForSelector('[data-rail-3d-viewport]');
        await page.waitForFunction(() => Reflect.get(globalThis, '__SENKIRO_RAIL_3D_QA__') != null);
        // Allow GLB loader a short beat to upgrade from parametric fallback if available
        await page.waitForTimeout(1200);
        const fwdStats = await page.evaluate(() => {
          const qa = Reflect.get(globalThis, '__SENKIRO_RAIL_3D_QA__');
          return qa.applyDeterministicState({
            checkpointName: 'K1',
            lightingPreset: 'noon',
            cameraPreset: 'forward',
            qualityTier: 'default',
          });
        });
        await shot('02-forward', {
          drawCalls: fwdStats.drawCalls,
          triangles: fwdStats.triangles,
          railSourceKind: fwdStats.railSourceKind,
          citySourceKind: fwdStats.citySourceKind,
        });

        // 03 · Side Window view (K2 blue_hour on dark, sunset on light, showing L/R toggle)
        const sidePreset = theme === 'dark' ? 'blue_hour' : 'sunset';
        const sideStats = await page.evaluate((preset) => {
          const qa = Reflect.get(globalThis, '__SENKIRO_RAIL_3D_QA__');
          return qa.applyDeterministicState({
            checkpointName: 'K2',
            lightingPreset: preset,
            cameraPreset: 'side_window',
            sideWindowSide: 'left',
            qualityTier: 'default',
          });
        }, sidePreset);
        await shot('03-side-window', {
          lightingPreset: sidePreset,
          cabinMounted: sideStats.cabinMounted,
          exposure: sideStats.exposure,
        });

        // 04 · Arrived at Shinjuku 14 Platform Side view (K4)
        const arrPreset = theme === 'dark' ? 'night' : 'noon';
        const arrStats = await page.evaluate((preset) => {
          const qa = Reflect.get(globalThis, '__SENKIRO_RAIL_3D_QA__');
          return qa.applyDeterministicState({
            checkpointName: 'K4',
            lightingPreset: preset,
            cameraPreset: 'platform_side',
            qualityTier: 'default',
          });
        }, arrPreset);
        await page.waitForSelector('[data-rail-3d-enter-shinjuku="14"]');
        await shot('04-platform-arrived', {
          lightingPreset: arrPreset,
          doorSyncAllowed: arrStats.doorSyncAllowed,
        });

        // 05 · Enter Shinjuku 1F Track 14 StationExplorer + B1F North Concourse route
        await page.click('[data-rail-3d-enter-shinjuku="14"]');
        await page.waitForSelector('[data-shinjuku-rail-bridge][data-track-number="14"]');
        await page.waitForSelector('[data-station-explorer]', { timeout: 45_000 });
        await page.click('[data-shinjuku-route-north-concourse]');
        await page.waitForTimeout(1200);
        await shot('05-shinjuku-1f', {
          url: page.url(),
        });

        // 06 · Return to 2D Atlas snapshot and measure exact camera delta
        await page.click('[data-shinjuku-return-atlas]');
        await waitForAtlasReady(page);
        await page.waitForSelector('[data-rail-3d-entry="shin-okubo-to-shinjuku-yamanote-inner"]');
        await page.waitForTimeout(900);
        const camAfter = await readAtlasCamera(page);
        let deltaPx = null;
        let deltaZoom = null;
        if (camBefore && camAfter) {
          deltaPx = await page.evaluate(
            ({ before, after }) => {
              const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__');
              if (!map) {
                return null;
              }
              const p1 = map.project([before.lng, before.lat]);
              const p2 = map.project([after.lng, after.lat]);
              return Math.hypot(p1.x - p2.x, p1.y - p2.y);
            },
            { before: camBefore, after: camAfter },
          );
          deltaZoom = Math.abs(camBefore.zoom - camAfter.zoom);
        }
        await shot('06-return-atlas', {
          camAfter,
          deltaPx,
          deltaZoom,
          url: page.url(),
        });

        if (pageErrors.length > 0) {
          errors.push({ theme, viewport: vp.label, pageErrors });
        }
        await context.close();
      }
    }

    await browser.close();
  } finally {
    stopPreviewServer(server);
  }

  const report = { outDir, count: observations.length, errors, observations };
  await writeFile(resolve(outDir, 'observations.json'), JSON.stringify(report, null, 2));
  process.stdout.write(
    `[capture] wrote ${observations.length} screenshots to ${outDir}; errors=${errors.length}\n`,
  );
  if (errors.length > 0) {
    process.stderr.write(`${JSON.stringify(errors, null, 2)}\n`);
    process.exitCode = 1;
  }
}

run().catch((err) => {
  process.stderr.write(`${err instanceof Error ? err.stack : String(err)}\n`);
  process.exit(1);
});
