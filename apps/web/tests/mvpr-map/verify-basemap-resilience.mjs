/**
 * S2 & S3-b real-Chromium verification script:
 * 1. Basemap 3 network conditions (online, offline-public/same-origin, missing-basemap 404).
 * 2. Keyboard Enter center-picking at Kudanshita + Esc cancel preserves URL.
 * 3. Complex -> member drill-down -> back preserves camera center/zoom and restores complex.
 *
 * Run with `vite preview` serving on SENKIRO_MAP_BASE (default http://127.0.0.1:27461).
 */
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { chromium } = requireFromWeb('@playwright/test');

const base = process.env.SENKIRO_MAP_BASE ?? 'http://127.0.0.1:27461';
const outPath = fileURLToPath(
  new URL('apps/web/playwright-report/mvpr-map/resilience-and-interactions.json', root),
);

function executable() {
  return [
    process.env.SENKIRO_CHROMIUM,
    chromium.executablePath(),
    `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
  ].find((p) => p !== undefined && existsSync(p));
}

async function settle(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const map = globalThis.__SENKIRO_ATLAS_MAP__;
        const done = () => setTimeout(resolve, 350);
        if (map.loaded() && !map.isMoving() && map.areTilesLoaded()) {
          done();
        } else {
          map.once('idle', done);
        }
      }),
  );
}

const browser = await chromium.launch({
  executablePath: executable(),
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const report = { basemapModes: {}, keyboardKudanshita: null, drilldownRoundTrip: null };

// 1. Basemap three network modes
for (const mode of ['online', 'same-origin-only', 'missing-basemap']) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  await page.addInitScript(() => {
    globalThis.__SENKIRO_ATLAS_DEBUG__ = true;
  });

  if (mode === 'same-origin-only') {
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (url.startsWith(base) || url.startsWith('data:') || url.startsWith('blob:')) {
        return route.continue();
      }
      return route.abort('internetdisconnected');
    });
  } else if (mode === 'missing-basemap') {
    await page.route(/basemap\.odbl.*\.pmtiles/, (route) =>
      route.fulfill({ status: 404, body: '' }),
    );
  }

  await page.goto(`${base}/?module=atlas&region=kansai&lang=zh-CN&theme=light`);
  await page.waitForFunction(() => globalThis.__SENKIRO_ATLAS_MAP__ !== undefined, null, {
    timeout: 60_000,
  });
  await page.waitForFunction(
    () =>
      document.querySelector('[data-map-status]')?.getAttribute('data-map-status') === 'ready' ||
      document.querySelector('[data-map-status]')?.getAttribute('data-map-status') === 'error',
    null,
    { timeout: 60_000 },
  );
  await page.evaluate(() =>
    globalThis.__SENKIRO_ATLAS_MAP__.jumpTo({ center: [135.5005, 34.6655], zoom: 13 }),
  );
  await page.waitForTimeout(800);
  const status = await page.locator('[data-map-status]').getAttribute('data-map-status');
  const checks = await page.evaluate(() => {
    const map = globalThis.__SENKIRO_ATLAS_MAP__;
    return {
      hasBasemapSource: map.getSource('sk-basemap') !== undefined,
      railRendered: map.queryRenderedFeatures({ layers: ['sk-rail'] }).length,
      basemapWaterRendered:
        map.getLayer('sk-basemap-water-poly') !== undefined
          ? map.queryRenderedFeatures({ layers: ['sk-basemap-water-poly'] }).length
          : 0,
      basemapRoadRendered:
        map.getLayer('sk-basemap-road-primary') !== undefined
          ? map.queryRenderedFeatures({ layers: ['sk-basemap-road-primary'] }).length
          : 0,
    };
  });
  report.basemapModes[mode] = { status, ...checks, pageErrors };
  await context.close();
}

// 2. Keyboard Kudanshita center-pick + Esc cancel preserves URL
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    globalThis.__SENKIRO_ATLAS_DEBUG__ = true;
  });
  await page.goto(`${base}/?module=atlas&region=kanto&lang=zh-CN&theme=light`);
  await page.waitForFunction(() => globalThis.__SENKIRO_ATLAS_MAP__?.loaded(), null, {
    timeout: 60_000,
  });
  const coords = await page.evaluate(() => {
    const map = globalThis.__SENKIRO_ATLAS_MAP__;
    const st = map
      .querySourceFeatures('sk-rail', { sourceLayer: 'rail_stations' })
      .find((f) => f.properties.id === 'sk:station:kanto:tokyo-metro-003650');
    return st?.geometry.coordinates ?? [139.7514, 35.69554];
  });
  await page.evaluate(
    (center) => globalThis.__SENKIRO_ATLAS_MAP__.jumpTo({ center, zoom: 15.5 }),
    coords,
  );
  await settle(page);
  const urlBefore = new URL(page.url()).search;
  // Focus canvas via Tab and press Enter
  await page.locator('[data-atlas-map] canvas.maplibregl-canvas').focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-atlas-candidates]', { timeout: 10_000 });
  const candidates = await page
    .locator('[data-atlas-candidates] [data-candidate-id]')
    .evaluateAll((els) =>
      els.map((e) => ({
        id: e.getAttribute('data-candidate-id'),
        kind: e.getAttribute('data-candidate-kind'),
      })),
    );
  // Esc closes chooser without changing URL
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  const chooserAfterEsc = await page.locator('[data-atlas-candidates]').count();
  const urlAfterEsc = new URL(page.url()).search;

  // Re-open with Enter and pick Toei Kudanshita via keyboard
  await page.locator('[data-atlas-map] canvas.maplibregl-canvas').focus();
  await page.keyboard.press('Enter');
  await page.waitForSelector('[data-atlas-candidates]', { timeout: 10_000 });
  const toeiBtn = page.locator(
    '[data-atlas-candidates] [data-candidate-id="sk:station:kanto:toei-003657"]',
  );
  await toeiBtn.focus();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  const urlAfterPick = new URL(page.url()).search;
  report.keyboardKudanshita = {
    urlBefore,
    candidates,
    chooserAfterEsc,
    urlAfterEsc,
    urlAfterPick,
  };
  await context.close();
}

// 3. Complex -> member -> back camera & URL round-trip
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  await page.addInitScript(() => {
    globalThis.__SENKIRO_ATLAS_DEBUG__ = true;
  });
  await page.goto(`${base}/?module=atlas&region=kansai&lang=zh-CN&theme=light`);
  await page.waitForFunction(() => globalThis.__SENKIRO_ATLAS_MAP__?.loaded(), null, {
    timeout: 60_000,
  });
  await page.evaluate(() =>
    globalThis.__SENKIRO_ATLAS_MAP__.jumpTo({ center: [135.5005, 34.6655], zoom: 14 }),
  );
  await settle(page);
  const pos = await page.evaluate(() => {
    const map = globalThis.__SENKIRO_ATLAS_MAP__;
    const cx = map
      .querySourceFeatures('sk-rail', { sourceLayer: 'station_complexes' })
      .find((f) => f.properties.id === 'sk:complex:kansai:osaka-namba');
    const p = map.project(cx.geometry.coordinates);
    return { x: p.x, y: p.y };
  });
  const box = await page.locator('[data-atlas-map]').boundingBox();
  await page.mouse.click(box.x + pos.x, box.y + pos.y);
  await page.waitForSelector('[data-atlas-entry="complex"]', { timeout: 10_000 });
  const camAtComplex = await page.evaluate(() => ({
    center: globalThis.__SENKIRO_ATLAS_MAP__.getCenter().toArray(),
    zoom: globalThis.__SENKIRO_ATLAS_MAP__.getZoom(),
  }));
  await page.locator('[data-station-link="sk:station:kansai:kintetsu-osaka-namba"]').click();
  await page.waitForSelector('[data-atlas-entry="station"]', { timeout: 10_000 });
  const stationUrl = new URL(page.url()).search;
  await page.locator('[data-back-to-complex="sk:complex:kansai:osaka-namba"]').click();
  await page.waitForSelector('[data-atlas-entry="complex"]', { timeout: 10_000 });
  await page.waitForTimeout(300);
  const camAfterBack = await page.evaluate(() => ({
    center: globalThis.__SENKIRO_ATLAS_MAP__.getCenter().toArray(),
    zoom: globalThis.__SENKIRO_ATLAS_MAP__.getZoom(),
  }));
  const backUrl = new URL(page.url()).search;
  report.drilldownRoundTrip = { camAtComplex, stationUrl, camAfterBack, backUrl };
  await context.close();
}

await browser.close();
await writeFile(outPath, JSON.stringify(report, null, 2));
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
