import { mkdirSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import {
  atlasCamera,
  cameraDelta,
  expectNoOverflow,
  expectSquareHud,
  overlay,
  SANDBOX,
  searchParams,
  snapshot,
  waitForMap,
  waitForReady,
  watch,
} from './world-3d-cases.ts';

/**
 * The sandbox entry of P3.5-3D-V2-W3-S1, now answered by the V3 world (P3.5-3D-V3-W2-S1). Its
 * sandbox / diorama / corridor tabs are gone: the hubs, the sun, the train view, the live board,
 * the sources and both ways back are checked on the one continuous scene.
 */
const SHIN_OKUBO_STATION = 'sk:station:kanto:jr-east-shin-okubo';
const SHINJUKU_TRACK_14 = 'sk:place:shinjuku:jr-east-shinjuku-13-14';
const SHINJUKU_1F = 'sk:level:shinjuku:jr-east-shinjuku-1f';
const KANTO_ATLAS_URL = `/?region=kanto&lang=zh-CN&theme=light&station=${SHIN_OKUBO_STATION}`;

const EVIDENCE_DIR = process.env.SENKIRO_W3_S1_EVIDENCE_DIR;

function listFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory()
      ? listFiles(resolve(dir, entry.name), `${prefix}${entry.name}/`)
      : [`${prefix}${entry.name}`],
  );
}

async function maybeCapture(page: Page, filename: string) {
  if (EVIDENCE_DIR === undefined) {
    return;
  }
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({ path: join(EVIDENCE_DIR, filename), fullPage: false });
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(150_000);
  await page.addInitScript(() => Reflect.set(window, '__SENKIRO_ATLAS_DEBUG__', true));
});

test('enters Tokyo Core 3D from Kanto Atlas, flies across its hubs, scrubs 24h solar, follows the train & round-trips to Shinjuku 1F and Atlas', async ({
  page,
}) => {
  const assetsDir = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist/assets');
  expect(listFiles(assetsDir).filter((file) => /\.(?:ts|tsx|mts|cts)$/.test(file))).toEqual([]);
  const seen = watch(page);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(KANTO_ATLAS_URL);
  await waitForMap(page);
  const beforeCamera = await atlasCamera(page);

  const sandboxEntry = page.locator(`[data-enter-tokyo-sandbox="${SANDBOX}"]`).first();
  await expect(sandboxEntry).toBeVisible();
  await sandboxEntry.click();
  await expect(overlay(page)).toBeVisible();
  await expect(page.locator(`[data-rail-3d-viewport="${SANDBOX}"]`)).toBeVisible();
  await waitForReady(page);
  await expectNoOverflow(page, '1440 light');
  await expectSquareHud(page);

  // One world: none of the old page tabs is left.
  await expect(page.locator('[data-rail-3d-mode-tab], [data-rail-3d-submode]')).toHaveCount(0);

  // Every hub of this city pack has a button, and pressing it moves the camera there.
  await expect(page.locator('[data-rail-3d-hub]')).toHaveCount(4);
  let previous = (await snapshot(page)).eye;
  for (const hub of ['shibuya', 'harajuku', 'shinjuku']) {
    await page.locator(`[data-rail-3d-hub="${hub}"]`).click();
    await expect.poll(async () => (await snapshot(page)).nearestHubId).toBe(hub);
    const { eye } = await snapshot(page);
    expect(Math.hypot(eye[0] - previous[0], eye[2] - previous[2])).toBeGreaterThan(300);
    previous = eye;
  }

  // Continuous 00:00-24:00 solar slider
  await page.locator('[data-rail-3d-solar-slider]').fill('1047');
  await expect(page.locator('[data-rail-3d-solar-readout]')).toHaveText('17:27');
  expect((await snapshot(page)).sunAltitudeDeg).toBeLessThan(0);

  // Follow the train, then let it go
  await page.locator('[data-world-3d-view="chase_360"]').click();
  await expect(page.locator('[data-world-3d-car="11"]')).toHaveAttribute('aria-pressed', 'true');
  expect((await snapshot(page)).viewMode).toBe('chase_360');
  await maybeCapture(page, 'desktop-1440-light-chase.png');
  await page.locator('[data-world-3d-view="free_fly"]').click();
  await expect(page.locator('[data-world-3d-car]')).toHaveCount(0);

  // Sources: both PLATEAU wards, OSM, GSI and Poly Haven, each with its licence
  await page.locator('[data-rail-3d-open-attribution]').click();
  const drawer = page.locator('[data-rail-3d-attribution-drawer]');
  await expect(drawer).toBeVisible();
  for (const text of ['新宿区', '渋谷区', 'OpenStreetMap', '国土地理院', 'Poly Haven', 'ODbL']) {
    await expect(drawer).toContainText(text);
  }
  await maybeCapture(page, 'desktop-1440-light-attribution.png');

  // Escape closes attribution drawer FIRST without exiting 3D overlay
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(overlay(page)).toBeVisible();

  // The board belongs to a demonstration run and claims no door measurement.
  await page.locator('[data-world-3d-view="platform_walk"]').click();
  await expect(page.locator('[data-rail-3d-live-board]')).toContainText('演示运行');
  expect((await snapshot(page)).telemetry.doorSyncAllowed).toBe(false);
  await maybeCapture(page, 'desktop-1440-light-platform.png');

  // Shinjuku platform -> Shinjuku 1F Track 14 StationExplorer -> Return to Atlas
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
  // The V2 page streamed PLATEAU and GSI from the network; the V3 world needs nobody else.
  expect(seen.outside).toEqual([]);
  expect(seen.problems).toEqual([]);
});

test('verifies dark/light themes, trilingual copy, and zero horizontal overflow on 1440x900 and 390x844', async ({
  page,
}) => {
  const seen = watch(page);
  const open = async (lang: string, theme: string, width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await page.goto(
      `/?region=kanto&lang=${lang}&theme=${theme}&corridor=${SANDBOX}&sceneVersion=2.0.0`,
    );
    await expect(overlay(page)).toHaveAttribute('data-theme', theme);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await waitForReady(page);
    await expectNoOverflow(page, `${width} ${theme} ${lang}`);
    await expectSquareHud(page);
  };
  const drawer = page.locator('[data-rail-3d-attribution-drawer]');

  await open('zh-CN', 'dark', 1440, 900);
  await page.locator('[data-rail-3d-solar-slider]').fill('1170');
  await expect(page.locator('[data-rail-3d-solar-readout]')).toHaveText('19:30');
  await maybeCapture(page, 'desktop-1440-dark-night.png');
  await page.locator('[data-world-3d-view="platform_walk"]').click();
  await expectNoOverflow(page, '1440 platform dark');
  await maybeCapture(page, 'desktop-1440-dark-platform.png');
  await page.locator('[data-rail-3d-open-attribution]').click();
  await expect(drawer).toBeVisible();
  await maybeCapture(page, 'desktop-1440-dark-attribution.png');

  await open('ja', 'light', 390, 844);
  await maybeCapture(page, 'mobile-390-light-fly.png');
  await page.locator('[data-world-3d-view="interior_roam"]').click();
  await expectNoOverflow(page, '390 saloon light ja');
  await maybeCapture(page, 'mobile-390-light-saloon.png');

  await open('en', 'dark', 390, 844);
  await page.locator('[data-world-3d-sun="night"]').click();
  await expectNoOverflow(page, '390 night dark en');
  await maybeCapture(page, 'mobile-390-dark-night.png');
  await page.locator('[data-rail-3d-open-attribution]').click();
  await expect(drawer).toBeVisible();
  await expectNoOverflow(page, '390 attribution dark en');
  await maybeCapture(page, 'mobile-390-dark-attribution.png');

  // Escape closes drawer, second Escape exits back to Atlas safely
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(overlay(page)).toHaveCount(0);
  expect(seen.problems).toEqual([]);
});
