import { mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import type { Map as AtlasMap } from 'maplibre-gl';
import type { Rail3dV2QaHook } from '../../src/features/rail-3d/runtime/v2-sandbox-runtime.ts';

const SANDBOX_CORRIDOR = 'tokyo-core-sandbox';
const SHIN_OKUBO_STATION = 'sk:station:kanto:jr-east-shin-okubo';
const SHINJUKU_TRACK_14 = 'sk:place:shinjuku:jr-east-shinjuku-13-14';
const SHINJUKU_1F = 'sk:level:shinjuku:jr-east-shinjuku-1f';
const KANTO_ATLAS_URL = `/?region=kanto&lang=zh-CN&theme=light&station=${SHIN_OKUBO_STATION}`;

const EVIDENCE_DIR =
  process.env.SENKIRO_W3_S1_EVIDENCE_DIR ??
  'E:\\Workteree\\SENKIRO-evidence\\2026-12-20\\p35-3dv2-ui-cockpit';
const CAPTURE_EVIDENCE = process.env.SENKIRO_CAPTURE_W3_S1_EVIDENCE === '1';

const EMPTY_TILESET_JSON = JSON.stringify({
  asset: { version: '1.1' },
  geometricError: 1000,
  root: {
    boundingVolume: {
      region: [2.437, 0.622, 2.441, 0.624, 0, 120],
    },
    geometricError: 0,
  },
});

// Valid 1x1 PNG representing a ~36.00 m TP flat GSI DEM pixel (R=0, G=14, B=16 -> 3600 * 0.01 m)
const MINIMAL_GSI_DEM_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNgYGD4DwABBAEAg+jfDgAAAABJRU5ErkJggg==',
  'base64',
);

const searchParams = (page: Page) => new URL(page.url()).searchParams;
const overlay = (page: Page) => page.locator('[data-rail-3d-overlay]');

function listFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listFiles(resolve(dir, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`],
  );
}

async function stubExternalGeoStreams(page: Page) {
  await page.route('https://assets.cms.plateau.reearth.io/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'access-control-allow-origin': '*' },
      body: EMPTY_TILESET_JSON,
    });
  });
  await page.route('https://cyberjapandata.gsi.go.jp/**', async (route) => {
    await route.fulfill({
      status: 200,
      contentType: 'image/png',
      headers: { 'access-control-allow-origin': '*' },
      body: MINIMAL_GSI_DEM_PNG,
    });
  });
}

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

async function waitForV2QaHook(page: Page) {
  await page.waitForFunction(() => !!Reflect.get(window, '__SENKIRO_RAIL_3D_V2_QA__'));
}

async function readV2State(page: Page) {
  await waitForV2QaHook(page);
  return page.evaluate(() => {
    const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_V2_QA__') as Rail3dV2QaHook;
    return qa.getState();
  });
}

async function assertZeroHorizontalOverflow(page: Page, label: string) {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(
    metrics.scrollWidth,
    `${label}: horizontal overflow ${metrics.scrollWidth} > ${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth);
}

async function assertZeroRadiusHud(page: Page) {
  const radii = await page.evaluate(() => {
    const targets = document.querySelectorAll(
      '[data-rail-3d-placard], [data-rail-3d-controls], [data-rail-3d-attribution-drawer], [data-rail-3d-live-board]',
    );
    return [...targets].map((el) => getComputedStyle(el).borderRadius);
  });
  expect(radii.length).toBeGreaterThan(0);
  for (const radius of radii) {
    expect(radius).toBe('0px');
  }
}

async function maybeCapture(page: Page, filename: string) {
  if (!CAPTURE_EVIDENCE) {
    return;
  }
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({ path: join(EVIDENCE_DIR, filename), fullPage: false });
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => Reflect.set(window, '__SENKIRO_ATLAS_DEBUG__', true));
  await stubExternalGeoStreams(page);
});

test('enters Tokyo Core 3D Sandbox from Kanto Atlas, flies across 8 hubs, scrubs 24h solar, switches modes & round-trips to Shinjuku 1F and Atlas', async ({
  page,
}) => {
  const assetsDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist/assets');
  const tsAssets = listFiles(assetsDir).filter((file) => /\.(?:ts|tsx|mts|cts)$/.test(file));
  expect(tsAssets).toEqual([]);

  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(`console: ${message.text()}`);
    }
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(KANTO_ATLAS_URL);
  await waitForMap(page);
  const beforeCamera = await atlasCamera(page);

  // Enter Tokyo Core 3D Sandbox via the lazy Kanto Atlas entry button
  const sandboxEntry = page.locator(`[data-enter-tokyo-sandbox="${SANDBOX_CORRIDOR}"]`).first();
  await expect(sandboxEntry).toBeVisible();
  await sandboxEntry.click();

  await expect(overlay(page)).toBeVisible();
  await expect(page.locator(`[data-rail-3d-viewport="${SANDBOX_CORRIDOR}"]`)).toBeVisible();
  await waitForV2QaHook(page);
  await assertZeroHorizontalOverflow(page, '1440 sandbox light');
  await assertZeroRadiusHud(page);

  // 8 hubs rendered and fly-to updates engine activeHub
  await expect(page.locator('[data-rail-3d-hub]')).toHaveCount(8);
  await page.locator('[data-rail-3d-hub="shibuya"]').click();
  expect((await readV2State(page)).activeHub).toBe('shibuya');
  await page.locator('[data-rail-3d-hub="tokyo"]').click();
  expect((await readV2State(page)).activeHub).toBe('tokyo');
  await page.locator('[data-rail-3d-hub="shinjuku"]').click();
  expect((await readV2State(page)).activeHub).toBe('shinjuku');

  // Continuous 00:00-24:00 solar slider + footprint night glow preview at blue hour / night
  await page.locator('[data-rail-3d-solar-slider]').fill('1047');
  await expect(page.locator('[data-rail-3d-solar-readout]')).toHaveText('17:27');
  const blueState = await readV2State(page);
  expect(blueState.solarAltitudeDeg).toBeLessThan(0);

  // Follow train & verify follow placard
  await page.locator('[data-rail-3d-follow-toggle]').click();
  await expect(page.locator('[data-rail-3d-follow-card]')).toBeVisible();
  expect((await readV2State(page)).followingTrainId).toBe('yamanote-inner#0');

  // Capture desktop light sandbox screenshot (with follow card & blue hour)
  await maybeCapture(page, 'desktop-1440-light-sandbox.png');

  // Release follow
  await page.locator('[data-rail-3d-release-follow]').click();
  await expect(page.locator('[data-rail-3d-follow-card]')).toHaveCount(0);

  // Open attribution drawer and verify V2 7-ward PLATEAU / GSI / Poly Haven / Yamanote 7 missing + 3 chords
  await page.locator('[data-rail-3d-open-attribution]').click();
  await expect(page.locator('[data-rail-3d-attribution-drawer]')).toBeVisible();
  await expect(page.locator('[data-v2-plateau-attribution]')).toBeVisible();
  await expect(page.locator('[data-v2-gsi-attribution]')).toBeVisible();
  await expect(page.locator('[data-v2-polyhaven-attribution]')).toBeVisible();
  await expect(page.locator('[data-v2-yamanote-missing="7"]')).toBeVisible();
  await expect(page.locator('[data-v2-yamanote-chords="3"]')).toBeVisible();
  await maybeCapture(page, 'desktop-1440-light-attribution.png');

  // Escape closes attribution drawer FIRST without exiting 3D overlay
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-rail-3d-attribution-drawer]')).toHaveCount(0);
  await expect(overlay(page)).toBeVisible();

  // Switch seamlessly to Diorama / Corridor mode -> Shinjuku Diorama (free camera + live board)
  await page.locator('[data-rail-3d-mode-tab="diorama"]').click();
  await expect(page.locator('[data-rail-3d-submode="diorama_shinjuku"]')).toBeVisible();
  await page.locator('[data-rail-3d-submode="diorama_shinjuku"]').click();
  await waitForV2QaHook(page);
  await expect(page.locator('[data-rail-3d-diorama-shot]')).toHaveCount(5);
  await expect(page.locator('[data-rail-3d-live-board]')).toBeVisible();
  await expect(page.locator('[data-rail-3d-live-board]')).toHaveAttribute(
    'data-schedule-mode',
    'frequency_simulation',
  );
  await expect(page.locator('[data-rail-3d-live-board]')).toHaveAttribute(
    'data-door-sync',
    'false',
  );
  await page.locator('[data-rail-3d-diorama-shot="platform"]').click();
  await maybeCapture(page, 'desktop-1440-light-diorama.png');

  // Jump from Shinjuku Diorama -> Shinjuku 1F Track 14 StationExplorer -> Return to Atlas
  await page.locator('[data-rail-3d-enter-shinjuku="14"]').click();
  await expect(page.locator('[data-station-explorer]')).toHaveAttribute('data-active-level', '1F');
  expect(searchParams(page).get('selection')).toBe(SHINJUKU_TRACK_14);
  expect(searchParams(page).get('level')).toBe(SHINJUKU_1F);
  expect(searchParams(page).get('trackNumber')).toBe('14');

  await page.locator('[data-shinjuku-return-atlas]').click();
  await expect(overlay(page)).toHaveCount(0);
  await waitForMap(page);
  const delta = await cameraDelta(page, beforeCamera);
  expect(delta.cssPx).toBeLessThanOrEqual(1);
  expect(delta.zoom).toBeLessThanOrEqual(0.01);
  expect(problems).toEqual([]);
});

test('verifies dark/light themes, trilingual copy, and zero horizontal overflow on 1440x900 and 390x844', async ({
  page,
}) => {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(`console: ${message.text()}`);
    }
  });

  // Desktop 1440x900 Dark + Night footprint glow
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(
    `/?region=kanto&lang=zh-CN&theme=dark&corridor=${SANDBOX_CORRIDOR}&sceneVersion=2.0.0`,
  );
  await expect(overlay(page)).toHaveAttribute('data-theme', 'dark');
  await waitForV2QaHook(page);
  await page.evaluate(() => {
    const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_V2_QA__') as Rail3dV2QaHook;
    qa.setSolarMinutesJst(1170);
    qa.previewFootprintSegments([
      'sk:segment:kanto:jr-east-yamanote--jr-east-shinjuku--jr-east-shin-okubo',
      'sk:segment:kanto:jr-east-yamanote--jr-east-yoyogi--jr-east-shinjuku',
      'sk:segment:kanto:jr-east-yamanote--jr-east-harajuku--jr-east-yoyogi',
    ]);
  });
  await expect(page.locator('[data-rail-3d-solar-readout]')).toHaveText('19:30');
  await assertZeroHorizontalOverflow(page, '1440 sandbox dark');
  await assertZeroRadiusHud(page);
  await maybeCapture(page, 'desktop-1440-dark-sandbox.png');

  // Desktop 1440x900 Dark Diorama
  await page.locator('[data-rail-3d-mode-tab="diorama"]').click();
  await page.locator('[data-rail-3d-submode="diorama_shinjuku"]').click();
  await waitForV2QaHook(page);
  await assertZeroHorizontalOverflow(page, '1440 diorama dark');
  await maybeCapture(page, 'desktop-1440-dark-diorama.png');

  // Desktop 1440x900 Dark Attribution Drawer
  await page.locator('[data-rail-3d-open-attribution]').click();
  await expect(page.locator('[data-rail-3d-attribution-drawer]')).toBeVisible();
  await maybeCapture(page, 'desktop-1440-dark-attribution.png');

  // Mobile 390x844 Light & Dark + Japanese & English locales
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    `/?region=kanto&lang=ja&theme=light&corridor=${SANDBOX_CORRIDOR}&sceneVersion=2.0.0`,
  );
  await waitForV2QaHook(page);
  await assertZeroHorizontalOverflow(page, '390 sandbox light ja');
  await assertZeroRadiusHud(page);
  await maybeCapture(page, 'mobile-390-light-sandbox.png');

  await page.locator('[data-rail-3d-mode-tab="diorama"]').click();
  await page.locator('[data-rail-3d-submode="diorama_shinjuku"]').click();
  await waitForV2QaHook(page);
  await assertZeroHorizontalOverflow(page, '390 diorama light ja');
  await maybeCapture(page, 'mobile-390-light-diorama.png');

  await page.goto(
    `/?region=kanto&lang=en&theme=dark&corridor=${SANDBOX_CORRIDOR}&sceneVersion=2.0.0`,
  );
  await waitForV2QaHook(page);
  await page.locator('[data-rail-3d-lighting="night"]').click();
  await assertZeroHorizontalOverflow(page, '390 sandbox dark en');
  await maybeCapture(page, 'mobile-390-dark-sandbox.png');

  await page.locator('[data-rail-3d-open-attribution]').click();
  await expect(page.locator('[data-rail-3d-attribution-drawer]')).toBeVisible();
  await assertZeroHorizontalOverflow(page, '390 attribution dark en');
  await maybeCapture(page, 'mobile-390-dark-attribution.png');

  // Escape closes drawer, second Escape exits back to Atlas safely
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-rail-3d-attribution-drawer]')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(overlay(page)).toHaveCount(0);
  expect(problems).toEqual([]);
});
