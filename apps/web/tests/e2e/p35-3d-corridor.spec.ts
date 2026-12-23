import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import type { Map as AtlasMap } from 'maplibre-gl';
import type { World3dQaHook } from '../../src/modules/rail-3d/qa-hook.ts';
import { snapshot, waitForReady, waitForWorld } from './world-3d-cases.ts';

const corridor = 'shin-okubo-to-shinjuku-yamanote-inner';
const departure = 'sk:station:kanto:jr-east-shin-okubo';
const track14 = 'sk:place:shinjuku:jr-east-shinjuku-13-14';
const atlasUrl = `/?region=kanto&lang=en&theme=light&station=${departure}`;
const entry = `[data-enter-rail-3d="${corridor}"]`;
const search = (page: Page) => new URL(page.url()).searchParams;
const overlay = (page: Page) => page.locator('[data-rail-3d-overlay]');
const enterWorld = (page: Page) => page.locator(`[data-station-enter-world="${track14}"]`);
/** Closing the station panel goes back to the map as it was before the world was opened. */
const closeStation = (page: Page) =>
  page
    .getByRole('dialog', { name: /^(Shinjuku|新宿)$/ })
    .getByRole('button', { name: /^(Close|閉じる)$/ })
    .click();

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Reflect.set(window, '__SENKIRO_ATLAS_DEBUG__', true));
});

async function waitForMap(page: Page) {
  await expect(page.locator('[data-map-status]')).toHaveAttribute('data-map-status', 'ready');
  await page.waitForFunction(() => {
    const map = Reflect.get(window, '__SENKIRO_ATLAS_MAP__') as AtlasMap | undefined;
    return map?.loaded() && map.areTilesLoaded() && !map.isMoving();
  });
}

async function atlasCamera(page: Page) {
  return page.evaluate(() => {
    const map = Reflect.get(window, '__SENKIRO_ATLAS_MAP__') as AtlasMap;
    return { center: map.getCenter().toArray(), zoom: map.getZoom() };
  });
}

async function cameraDelta(page: Page, before: Awaited<ReturnType<typeof atlasCamera>>) {
  return page.evaluate(({ center, zoom }) => {
    const map = Reflect.get(window, '__SENKIRO_ATLAS_MAP__') as AtlasMap;
    return {
      cssPx: map.project(center).dist(map.project(map.getCenter())),
      zoom: Math.abs(map.getZoom() - zoom),
    };
  }, before);
}

async function openTrack14(page: Page) {
  await expect(page.locator('[data-rail-3d-enter-shinjuku="14"]')).toBeVisible();
  await page.locator('[data-rail-3d-enter-shinjuku="14"]').click();
  await expect(enterWorld(page)).toBeVisible();
  // All floors: the platform is highlighted, not cut out of the station.
  await expect(page.locator('[data-station-explorer]')).toHaveAttribute('data-active-level', '');
  expect(search(page).get('selection')).toBe(track14);
  expect(search(page).get('level')).toBeNull();
  expect(search(page).get('trackNumber')).toBe('14');
}

/** What the person left in the world, read from the running scene. */
async function readPlayback(page: Page) {
  await waitForWorld(page);
  const { viewMode, quality, nearestHubId, telemetry, localHour } = await snapshot(page);
  const hasAtlasReturnSnapshot = await page.evaluate(
    () => (Reflect.get(window, '__SENKIRO_3D_V3_QA__') as World3dQaHook).hasAtlasReturnSnapshot,
  );
  return {
    viewMode,
    quality,
    nearestHubId,
    hasAtlasReturnSnapshot,
    clock: `${Math.floor(localHour)}h`,
    phase: telemetry.phase,
    speedKmh: telemetry.speedKmh,
    doorSyncAllowed: telemetry.doorSyncAllowed,
  };
}

/** Stand on the Shinjuku platform beside the stopped train, in the evening, at compat quality. */
async function arrive(page: Page) {
  await waitForWorld(page);
  await page.evaluate(() => {
    const qa = Reflect.get(window, '__SENKIRO_3D_V3_QA__') as World3dQaHook;
    qa.setQuality('compat');
    qa.flyToHub('shinjuku');
    qa.setViewMode('platform_walk');
    qa.setLocalHour(18.5);
  });
}
const ARRIVED = {
  viewMode: 'platform_walk',
  quality: 'compat',
  nearestHubId: 'shinjuku',
  clock: '18h',
  phase: 'dwell',
  speedKmh: 0,
  doorSyncAllowed: false,
  hasAtlasReturnSnapshot: true,
};

for (let batch = 0; batch < 4; batch += 1) {
  test(`preserves Track 14 and displaced Atlas camera, round trips ${batch * 5 + 1}–${batch * 5 + 5}`, async ({
    page,
  }, info) => {
    await page.goto(atlasUrl);
    await waitForMap(page);
    const initial = await atlasCamera(page);
    await page.evaluate(
      (offset) => {
        const map = Reflect.get(window, '__SENKIRO_ATLAS_MAP__') as AtlasMap;
        const { lng, lat } = map.getCenter();
        map.jumpTo({ center: [lng + offset, lat + 0.001], zoom: map.getZoom() + 0.42 });
      },
      0.001 * (batch + 1),
    );
    await waitForMap(page);
    const before = await atlasCamera(page);
    expect(before).not.toEqual(initial);
    const deltas: Awaited<ReturnType<typeof cameraDelta>>[] = [];

    for (let trip = 0; trip < 5; trip += 1) {
      await test.step(`round trip ${1 + batch * 5 + trip}`, async () => {
        await page.locator(entry).click();
        await arrive(page);
        await openTrack14(page);
        await enterWorld(page).click();
        expect(await readPlayback(page)).toEqual(ARRIVED);
        await expect(page.locator('[data-rail-3d-live-board]')).toContainText('Demonstration');
        await openTrack14(page);
        await closeStation(page);
        await expect(overlay(page)).toHaveCount(0);
        await expect(enterWorld(page)).toHaveCount(0);
        await expect(page.locator(entry)).toBeFocused();
        await waitForMap(page);
        expect(search(page).get('station')).toBe(departure);
        expect(search(page).get('trackNumber')).toBeNull();
        const delta = await cameraDelta(page, before);
        expect(delta.cssPx).toBeLessThanOrEqual(1);
        expect(delta.zoom).toBeLessThanOrEqual(0.01);
        deltas.push(delta);
      });
    }
    await info.attach('atlas-round-trip-deltas', {
      body: JSON.stringify(deltas),
      contentType: 'application/json',
    });
  });
}

test('language and theme keep corridor dwell and Atlas camera', async ({ page }) => {
  await page.goto(atlasUrl);
  await waitForMap(page);
  const before = await atlasCamera(page);
  await page.locator(entry).click();
  await arrive(page);
  // A full-screen scene covers shell settings. Use the live application's URL preferences,
  // without a navigation or remount, to exercise the same router update.
  await page.evaluate(() => {
    const url = new URL(location.href);
    url.searchParams.set('lang', 'ja');
    url.searchParams.set('theme', 'dark');
    history.replaceState(history.state, '', url);
  });
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(overlay(page)).toHaveAttribute('data-theme', 'dark');
  expect(await readPlayback(page)).toEqual(ARRIVED);
  await openTrack14(page);
  await expect(page.locator('[data-station-explorer]')).toHaveAttribute('lang', 'ja');
  await expect(page.locator('[data-station-explorer]')).toHaveAttribute('data-theme', 'dark');
  await closeStation(page);
  await waitForMap(page);
  const delta = await cameraDelta(page, before);
  expect(delta.cssPx).toBeLessThanOrEqual(1);
  expect(delta.zoom).toBeLessThanOrEqual(0.01);
  await expect(page.locator('html')).toHaveAttribute('lang', 'ja');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});

test('direct corridor link exits safely and browser Back/Forward stays bounded', async ({
  page,
}) => {
  await page.goto(atlasUrl);
  await expect(page.locator(entry)).toBeVisible();
  await page.locator(entry).click();
  const deepLink = page.url();
  expect(search(page).get('corridor')).toBe(corridor);
  await page.goBack();
  await expect(overlay(page)).toHaveCount(0);
  await expect(page.locator(entry)).toBeVisible();
  await page.goForward();
  await expect(overlay(page)).toBeVisible();
  await page.goto(deepLink);
  const playback = await readPlayback(page);
  expect(playback.hasAtlasReturnSnapshot).toBe(false);
  await page.keyboard.press('Escape');
  await expect(overlay(page)).toHaveCount(0);
  await expect(page.locator(entry)).toBeVisible();
  expect(search(page).get('station')).toBe(departure);
  expect(search(page).get('corridor')).toBeNull();
});

/** Every file under a directory, relative to it, walking subdirectories. */
function listFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listFiles(resolve(dir, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`],
  );
}

test('production decode worker ships as JavaScript and decodes on its own thread', async ({
  page,
  request,
}) => {
  // P3.5-3D-V2-W0-S2: the build used to copy decode.worker.ts verbatim into dist/assets, so
  // `vite preview` answered it as video/mp2t and the corridor's worker never started.
  const assets = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist/assets');
  const typescriptAssets = listFiles(assets).filter((file) => /\.(?:ts|tsx|mts|cts)$/.test(file));
  expect(typescriptAssets).toEqual([]);

  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(`console: ${message.text()}`);
    }
  });
  const workerResponses: { url: string; contentType: string }[] = [];
  page.on('response', (response) => {
    if (/(?:decode|city-tile)\.worker/.test(response.url())) {
      workerResponses.push({
        url: response.url(),
        contentType: response.headers()['content-type'] ?? '',
      });
    }
  });
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const spawned: { url: string; errors: string[] }[] = [];
    Reflect.set(window, '__SENKIRO_QA_DECODE_WORKERS__', spawned);
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (/city-tile\.worker/.test(String(url))) {
          const record = { url: new URL(url, location.href).href, errors: [] as string[] };
          spawned.push(record);
          this.addEventListener('error', (event) => {
            record.errors.push(event.message || 'worker error event');
          });
          this.addEventListener('messageerror', () => record.errors.push('messageerror'));
        }
      }
    };
  });

  await page.goto(atlasUrl);
  await waitForMap(page);
  await page.locator(entry).click();
  // Ready means this worker decoded every tile of the city and handed the buffers over.
  await waitForReady(page);
  expect((await snapshot(page)).tilesResident).toBe(53);
  await expect(overlay(page)).toBeVisible();
  await expect(page.locator('[data-rail-3d-fallback]')).toHaveCount(0);

  const spawned = await page.evaluate(
    () =>
      Reflect.get(window, '__SENKIRO_QA_DECODE_WORKERS__') as { url: string; errors: string[] }[],
  );
  expect(spawned.length).toBeGreaterThanOrEqual(1);
  for (const worker of spawned) {
    expect(worker.url).toMatch(/\/assets\/city-tile\.worker-[\w-]+\.js$/);
    expect(worker.errors).toEqual([]);
    const served = await request.get(worker.url);
    expect(served.ok()).toBe(true);
    expect(served.headers()['content-type'] ?? '').toMatch(/javascript/);
  }
  for (const response of workerResponses) {
    expect(response.url).not.toMatch(/\.ts(?:\?|$)/);
    expect(response.contentType).not.toMatch(/mp2t/);
    expect(response.contentType).toMatch(/javascript/);
  }

  // The V1 decode worker still ships with the V1/V2 viewport code. Probe that script on a fresh
  // thread with one real tile chunk.
  const decodeWorker = listFiles(assets).find((file) => /^decode\.worker-[\w-]+\.js$/.test(file));
  if (decodeWorker === undefined) {
    throw new Error('The build has no decode worker.');
  }
  const decodeWorkerUrl = new URL(`/assets/${decodeWorker}`, page.url()).href;
  const decodeServed = await request.get(decodeWorkerUrl);
  expect(decodeServed.ok()).toBe(true);
  expect(decodeServed.headers()['content-type'] ?? '').toMatch(/javascript/);
  const probe = await page.evaluate(async (url) => {
    const vertexCount = 3;
    const indexCount = 3;
    const buffer = new ArrayBuffer(16 + vertexCount * (3 + 3 + 2) * 4 + indexCount * 4);
    const view = new DataView(buffer);
    view.setUint32(0, 0x534b3344, true);
    view.setUint32(4, vertexCount, true);
    view.setUint32(8, indexCount, true);
    let offset = 16;
    for (const value of [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]) {
      view.setFloat32(offset, value, true);
      offset += 4;
    }
    for (const index of [0, 1, 2]) {
      view.setUint32(offset, index, true);
      offset += 4;
    }
    const worker = new Worker(url, { type: 'module', name: 'senkiro-qa-decode-probe' });
    try {
      return await new Promise<{ ok: boolean; vertexCount?: number; triangleCount?: number }>(
        (resolvePromise, reject) => {
          const timer = setTimeout(
            () => reject(new Error('decode worker probe timed out')),
            10_000,
          );
          worker.addEventListener('error', (event) => {
            clearTimeout(timer);
            reject(new Error(event.message || 'decode worker probe failed to start'));
          });
          worker.addEventListener('message', ({ data }) => {
            clearTimeout(timer);
            resolvePromise({
              ok: data.ok,
              vertexCount: data.tile?.vertexCount,
              triangleCount: data.tile?.triangleCount,
            });
          });
          worker.postMessage(
            {
              id: 1,
              generation: 1,
              kind: 'tile_chunk',
              assetId: 'w0-s2-probe',
              contentHash: 'w0-s2-probe',
              payload: buffer,
            },
            [buffer],
          );
        },
      );
    } finally {
      worker.terminate();
    }
  }, decodeWorkerUrl);
  expect(probe).toEqual({ ok: true, vertexCount: 3, triangleCount: 1 });

  await expect(page.locator('[data-rail-3d-fallback]')).toHaveCount(0);
  expect(problems).toEqual([]);
});
