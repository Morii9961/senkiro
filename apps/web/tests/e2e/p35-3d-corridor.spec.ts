import { expect, type Page, test } from '@playwright/test';
import type { Map as AtlasMap } from 'maplibre-gl';
import type { Rail3dWindowQaHook } from '../../src/features/rail-3d/runtime/corridor-runtime.ts';

const corridor = 'shin-okubo-to-shinjuku-yamanote-inner';
const departure = 'sk:station:kanto:jr-east-shin-okubo';
const track14 = 'sk:place:shinjuku:jr-east-shinjuku-13-14';
const level1f = 'sk:level:shinjuku:jr-east-shinjuku-1f';
const atlasUrl = `/?region=kanto&lang=en&theme=light&station=${departure}`;
const entry = `[data-enter-rail-3d="${corridor}"]`;
const search = (page: Page) => new URL(page.url()).searchParams;
const overlay = (page: Page) => page.locator('[data-rail-3d-overlay]');
const bridge = (page: Page) => page.locator('[data-shinjuku-rail-bridge][data-track-number="14"]');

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
  await expect(bridge(page)).toBeVisible();
  await expect(page.locator('[data-station-explorer]')).toHaveAttribute('data-active-level', '1F');
  expect(search(page).get('selection')).toBe(track14);
  expect(search(page).get('level')).toBe(level1f);
  expect(search(page).get('trackNumber')).toBe('14');
}

async function readPlayback(page: Page) {
  await page.waitForFunction(() => !!Reflect.get(window, '__SENKIRO_RAIL_3D_QA__'));
  return page.evaluate(() => {
    const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_QA__') as Rail3dWindowQaHook;
    return qa.getUiState();
  });
}

async function arrive(page: Page) {
  await readPlayback(page);
  await page.evaluate(() => {
    const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_QA__') as Rail3dWindowQaHook;
    qa.applyDeterministicState({
      checkpointName: 'K4',
      cameraPreset: 'platform_side',
      qualityTier: 'compat',
    });
  });
}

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
        await page.locator('[data-shinjuku-return-train="platform_side"]').click();
        expect(await readPlayback(page)).toMatchObject({
          cameraPreset: 'platform_side',
          scriptTimeMs: 62_000,
          paused: true,
          doorSyncAllowed: false,
          arrivalFidelity: 'schematic',
        });
        await openTrack14(page);
        await page.locator('[data-shinjuku-return-atlas]').click();
        await expect(overlay(page)).toHaveCount(0);
        await expect(bridge(page)).toHaveCount(0);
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
  expect(await readPlayback(page)).toMatchObject({
    cameraPreset: 'platform_side',
    scriptTimeMs: 62_000,
    hasAtlasReturnSnapshot: true,
  });
  await openTrack14(page);
  await expect(page.locator('[data-station-explorer]')).toHaveAttribute('lang', 'ja');
  await expect(page.locator('[data-station-explorer]')).toHaveAttribute('data-theme', 'dark');
  await page.locator('[data-shinjuku-return-atlas]').click();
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
