/**
 * P3.5-F3 E2E acceptance:
 * - Leaving Atlas (line entry & station entry) for a full-page module unmounts the map and
 *   going Back restores exact zoom (< 0.01) and center (< 0.0001 deg) without initial
 *   selection centering overwriting it.
 * - Narrow viewport (390x844) station entry renders a jump control at the top that scrolls
 *   the station-actions heading into view and focuses it; hidden on desktop (1440x900).
 */
import { expect, type Page, test } from '@playwright/test';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { collectPageErrors } from './console-errors.ts';

interface CameraReading {
  lng: number;
  lat: number;
  zoom: number;
}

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

async function goToRouteAndBack(page: Page): Promise<void> {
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

  // Back over the pane switch (Route half), then back to Atlas.
  await page.goBack();
  await page.goBack();
  await waitForAtlasSettled(page);
  // Allow enough time for any stray 800-900ms selection easeTo/fitBounds to reveal itself.
  await page.waitForTimeout(1000);
  const moving = await page.evaluate(() =>
    (Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap).isMoving(),
  );
  expect(moving).toBe(false);
}

test.describe('Atlas camera restoration and narrow-screen station jump', () => {
  test('restores panned/zoomed camera on Back for a line entry without fitBounds override', async ({
    page,
  }) => {
    await page.goto('/?line=sk:line:kansai:jr-west-kyoto');
    await waitForAtlasSettled(page);
    await expect(page.locator('[data-atlas-entry="line"]')).toBeVisible();
    const initial = await readCamera(page);

    await panAndZoomMap(page, -140, 90, -320);
    const before = await readCamera(page);
    expect(Math.abs(before.lng - initial.lng) + Math.abs(before.lat - initial.lat)).toBeGreaterThan(
      0.005,
    );
    expect(Math.abs(before.zoom - initial.zoom)).toBeGreaterThan(0.2);

    await goToRouteAndBack(page);
    const after = await readCamera(page);
    expect(new URL(page.url()).searchParams.get('line')).toBe('sk:line:kansai:jr-west-kyoto');
    await expect(page.locator('[data-atlas-entry="line"]')).toBeVisible();
    expect(Math.abs(after.lng - before.lng)).toBeLessThan(0.0001);
    expect(Math.abs(after.lat - before.lat)).toBeLessThan(0.0001);
    expect(Math.abs(after.zoom - before.zoom)).toBeLessThan(0.01);
  });

  test('restores panned/zoomed camera on Back for a station entry without easeTo override', async ({
    page,
  }) => {
    await page.goto('/?station=sk:station:kansai:jr-west-osaka');
    await waitForAtlasSettled(page);
    const initial = await readCamera(page);

    await panAndZoomMap(page, -180, -110, 420);
    const before = await readCamera(page);
    expect(Math.abs(before.lng - initial.lng) + Math.abs(before.lat - initial.lat)).toBeGreaterThan(
      0.005,
    );
    expect(Math.abs(before.zoom - initial.zoom)).toBeGreaterThan(0.2);

    await goToRouteAndBack(page);
    const after = await readCamera(page);
    expect(new URL(page.url()).searchParams.get('station')).toBe('sk:station:kansai:jr-west-osaka');
    expect(Math.abs(after.lng - before.lng)).toBeLessThan(0.0001);
    expect(Math.abs(after.lat - before.lat)).toBeLessThan(0.0001);
    expect(Math.abs(after.zoom - before.zoom)).toBeLessThan(0.01);
  });

  test('narrow viewport station entry jump scrolls action heading into view and focuses it', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/?station=sk:station:kansai:jr-west-osaka');
    await expect(page.locator('[data-atlas-panel="ready"]')).toBeVisible({ timeout: 30_000 });

    const jumpBtn = page.locator('[data-station-actions-jump]');
    await expect(jumpBtn).toBeVisible();
    const heading = page.locator('[data-station-actions="sk:station:kansai:jr-west-osaka"] h3');
    await expect(heading).toBeAttached();

    await jumpBtn.click();
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport();

    const boxes = await page.evaluate(() => {
      const target = document.querySelector(
        '[data-station-actions="sk:station:kansai:jr-west-osaka"] h3',
      );
      const dialog = target === null ? null : target.closest('[role="dialog"]');
      if (target === null || dialog === null) {
        return null;
      }
      const t = target.getBoundingClientRect();
      const d = dialog.getBoundingClientRect();
      return {
        targetTop: t.top,
        targetBottom: t.bottom,
        dialogTop: d.top,
        dialogBottom: d.bottom,
      };
    });
    expect(boxes).not.toBeNull();
    expect(boxes?.targetTop).toBeGreaterThanOrEqual((boxes?.dialogTop ?? 0) - 1);
    expect(boxes?.targetBottom).toBeLessThanOrEqual((boxes?.dialogBottom ?? 0) + 1);

    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(jumpBtn).toBeHidden();
  });
});
