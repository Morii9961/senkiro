/**
 * P3.5-R2 E2E acceptance:
 * - Leaving Atlas with station A selected, panning/zooming, entering full-page Route, and
 *   returning via browser history to a different station B Atlas URL centers station B into
 *   view with zoom >= 13 instead of unconditionally skipping initial selection centering.
 * - Returning via browser history to the same station A Atlas URL preserves the leaving
 *   camera (< 0.0001 deg center, < 0.01 zoom).
 */
import { expect, type Page, test } from '@playwright/test';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { collectPageErrors } from './console-errors.ts';

interface CameraReading {
  lng: number;
  lat: number;
  zoom: number;
}

const STATION_A_OSAKA = 'sk:station:kansai:jr-west-osaka';
const STATION_B_KYOTO = 'sk:station:kansai:jr-west-kyoto';
const STATION_B_COORDS: [number, number] = [135.75748, 34.98513];

const errorsByPage = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  errorsByPage.set(page, collectPageErrors(page));
  await page.addInitScript(() => {
    Reflect.set(globalThis, '__SENKIRO_ATLAS_DEBUG__', true);
  });
});

test.afterEach(({ page }) => {
  expect(errorsByPage.get(page) ?? []).toEqual([]);
});

async function waitForAtlasSettled(page: Page): Promise<void> {
  await expect(page.locator('[data-map-status]')).toHaveAttribute('data-map-status', 'ready', {
    timeout: 45_000,
  });
  await expect(page.locator('[data-atlas-panel="ready"]')).toBeVisible({ timeout: 30_000 });
  await page.waitForFunction(() => Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') !== undefined);
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
        const finish = () => {
          if (map.loaded() && !map.isMoving() && map.areTilesLoaded()) {
            resolve();
            return;
          }
          map.once('idle', finish);
        };
        finish();
      }),
  );
}

async function readCamera(page: Page): Promise<CameraReading> {
  return page.evaluate(() => {
    const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
    const center = map.getCenter();
    return { lng: center.lng, lat: center.lat, zoom: map.getZoom() };
  });
}

async function isPointFramed(page: Page, coords: [number, number], minZoom = 13): Promise<boolean> {
  return page.evaluate(
    ({ point, requiredZoom }) => {
      const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
      return map.getBounds().contains(point) && map.getZoom() >= requiredZoom;
    },
    { point: coords, requiredZoom: minZoom },
  );
}

async function panAndZoomMap(page: Page, deltaX: number, deltaY: number, wheelY: number) {
  const canvas = page.locator('[data-atlas-map] canvas.maplibregl-canvas');
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error('Map canvas boundingBox missing');
  }
  const startX = box.x + box.width * 0.72;
  const startY = box.y + box.height * 0.5;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + deltaX, startY + deltaY, { steps: 10 });
  await page.mouse.up();
  await page.mouse.wheel(0, wheelY);
  await page.waitForTimeout(350);
  await waitForAtlasSettled(page);
}

async function enterRoutePage(page: Page): Promise<void> {
  await page
    .getByRole('navigation')
    .getByRole('link', { name: /SENKIRO Route/ })
    .click();
  // Route opens in its half pane beside the live map (P3.5-W4-S1); its full page is the one
  // that unmounts the map, which is what these camera checks need.
  await page.locator('[data-pane-toggle="full"]').click();
  await expect(page.getByRole('main', { name: 'SENKIRO Route' })).toBeVisible();
  await expect(page.locator('[data-map-mount]')).toHaveCount(0);
  await expect
    .poll(() => page.evaluate(() => Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') === undefined))
    .toBe(true);
}

test.describe('Atlas camera restoration re-selection boundary', () => {
  test('centers station B with zoom >= 13 when history returns to station B after leaving from station A', async ({
    page,
  }) => {
    await page.goto(`/?station=${STATION_B_KYOTO}`);
    await waitForAtlasSettled(page);
    await expect(
      page.locator(`[data-atlas-entry="station"][data-entry-id="${STATION_B_KYOTO}"]`),
    ).toBeVisible();
    const historyAtB = await page.evaluate(() => window.history.length);

    // Navigate within the SPA to station A so in-memory camera state stays alive.
    await page.locator('[data-atlas-entry="station"] > button').first().click();
    const searchInput = page.locator('[data-atlas-search] input[type="search"]');
    await expect(searchInput).toBeVisible();
    await searchInput.fill('大阪');
    const osakaResult = page.locator(`[data-result-id="${STATION_A_OSAKA}"]`);
    await expect(osakaResult).toBeVisible();
    await osakaResult.click();

    await expect.poll(() => new URL(page.url()).searchParams.get('station')).toBe(STATION_A_OSAKA);
    await expect(
      page.locator(`[data-atlas-entry="station"][data-entry-id="${STATION_A_OSAKA}"]`),
    ).toBeVisible();
    await waitForAtlasSettled(page);
    await page.waitForTimeout(1000);
    await waitForAtlasSettled(page);

    // Pan/zoom away so station B is definitely NOT framed at zoom >= 13 on leave.
    await panAndZoomMap(page, -180, -110, 420);
    expect(await isPointFramed(page, STATION_B_COORDS, 13)).toBe(false);

    await enterRoutePage(page);
    const historyAtRoute = await page.evaluate(() => window.history.length);
    const stepsBack = historyAtRoute - historyAtB;
    expect(stepsBack).toBeGreaterThanOrEqual(2);

    await page.evaluate((steps) => window.history.go(-steps), stepsBack);
    await expect.poll(() => new URL(page.url()).searchParams.get('station')).toBe(STATION_B_KYOTO);
    await expect(
      page.locator(`[data-atlas-entry="station"][data-entry-id="${STATION_B_KYOTO}"]`),
    ).toBeVisible();
    await waitForAtlasSettled(page);
    await page.waitForTimeout(1000);
    await waitForAtlasSettled(page);

    const moving = await page.evaluate(() =>
      (Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap).isMoving(),
    );
    expect(moving).toBe(false);
    expect(await isPointFramed(page, STATION_B_COORDS, 13)).toBe(true);
  });

  test('preserves exact camera when history returns to the same station A', async ({ page }) => {
    await page.goto(`/?station=${STATION_A_OSAKA}`);
    await waitForAtlasSettled(page);
    const initial = await readCamera(page);

    await panAndZoomMap(page, -180, -110, 420);
    const before = await readCamera(page);
    expect(Math.abs(before.lng - initial.lng) + Math.abs(before.lat - initial.lat)).toBeGreaterThan(
      0.005,
    );
    expect(Math.abs(before.zoom - initial.zoom)).toBeGreaterThan(0.2);

    await enterRoutePage(page);
    // Back over the pane switch (Route half), then back to Atlas.
    await page.goBack();
    await page.goBack();
    await waitForAtlasSettled(page);
    await page.waitForTimeout(1000);

    const moving = await page.evaluate(() =>
      (Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap).isMoving(),
    );
    expect(moving).toBe(false);
    expect(new URL(page.url()).searchParams.get('station')).toBe(STATION_A_OSAKA);

    const after = await readCamera(page);
    expect(Math.abs(after.lng - before.lng)).toBeLessThan(0.0001);
    expect(Math.abs(after.lat - before.lat)).toBeLessThan(0.0001);
    expect(Math.abs(after.zoom - before.zoom)).toBeLessThan(0.01);
  });
});
