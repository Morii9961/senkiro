/**
 * P3.5-3D-V3-W2-S1: Shinjuku ↔ Harajuku ↔ Shibuya as one 1:1 world in the production build.
 * Real tiles, PBR, HDRI, GLB and Draco with no 404; six views; the way back to the map.
 */
import { readdirSync, statSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test } from '@playwright/test';
import type { Map as AtlasMap } from 'maplibre-gl';
import type { World3dQaHook } from '../../src/modules/rail-3d/qa-hook.ts';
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
  waitForWorld,
  watch,
} from './world-3d-cases.ts';

const ATLAS = '/?region=kanto&lang=zh-CN&theme=light';
const ENTRY = `[data-enter-tokyo-sandbox="${SANDBOX}"]`;
const VIEWS = [
  'free_fly',
  'chase_360',
  'cab_look',
  'interior_roam',
  'door_window',
  'platform_walk',
] as const;
const HUBS = ['shinjuku', 'yoyogi', 'harajuku', 'shibuya'] as const;

/** Controls of these groups that lie outside the window or under something else. */
const cutOff = (page: Page, groups: string): Promise<number> =>
  page.locator(`${groups} :is(button, input)`).evaluateAll(
    (all) =>
      all.filter((el) => {
        const r = el.getBoundingClientRect();
        const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return r.left < 0 || r.right > innerWidth || r.bottom > innerHeight || !el.contains(top);
      }).length,
  );

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => Reflect.set(window, '__SENKIRO_ATLAS_DEBUG__', true));
});

test('dist holds every world file and preview answers all of them with 200', async ({
  request,
}) => {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist/world-3d');
  const files = readdirSync(root, { withFileTypes: true, recursive: true }).filter((e) =>
    e.isFile(),
  );
  const names = files.map((f) =>
    resolve(f.parentPath, f.name)
      .slice(root.length + 1)
      .replaceAll('\\', '/'),
  );
  expect(names.filter((n) => n.endsWith('.senk3d'))).toHaveLength(53);
  expect(names.filter((n) => n.endsWith('.hdr'))).toHaveLength(3);
  expect(names).toContain('draco/draco_decoder.wasm');
  for (const name of names) {
    const response = await request.head(`/world-3d/${name}`);
    expect(response.status(), name).toBe(200);
    expect(Number(response.headers()['content-length']), name).toBe(
      statSync(resolve(root, name)).size,
    );
  }
  expect((await request.get('/world-3d/packs/tokyo-yamanote-west/missing.senk3d')).status()).toBe(
    404,
  );
});

test('loads the real city and train, switches six views and returns to the exact map', async ({
  page,
}, info) => {
  const seen = watch(page);
  await page.goto(ATLAS);
  await waitForMap(page);
  // Leave from a place the app did not choose, so "the same map" cannot be luck.
  await page.evaluate(() => {
    const map = Reflect.get(window, '__SENKIRO_ATLAS_MAP__') as AtlasMap;
    const { lng, lat } = map.getCenter();
    map.jumpTo({ center: [lng + 0.0137, lat - 0.0071], zoom: map.getZoom() + 0.37 });
  });
  await waitForMap(page);
  const before = await atlasCamera(page);

  await page.locator(ENTRY).first().click();
  await expect(overlay(page)).toBeVisible();
  await waitForReady(page);
  const first = await snapshot(page);
  expect(first).toMatchObject({ tilesResident: 53, tilesTotal: 53, buildings: 5040 });
  expect(first.assets).toMatchObject({ notFound: 0, failures: [] });
  expect(first.assets.loaded.tile).toBeGreaterThanOrEqual(53);
  expect(first.assets.loaded.hdri).toBe(3);
  expect(first.assets.loaded.pbr).toBeGreaterThanOrEqual(10);
  expect(first.assets.loaded.glb).toBeGreaterThan(0);
  expect(first.assets.loaded.draco).toBeGreaterThan(0);
  const fetched = (pattern: RegExp) => seen.world.filter((r) => pattern.test(r.path)).length;
  expect(fetched(/\.senk3d$/)).toBe(53);
  expect(fetched(/\/r_-?\d+_-?\d+\.jpg$/)).toBeGreaterThanOrEqual(53);
  expect(fetched(/\.hdr$/)).toBe(3);
  expect(fetched(/\/models\/v3-fleet\/.*\.glb$/)).toBeGreaterThan(0);
  expect(fetched(/\/models\/v3-station\/.*\.glb$/)).toBeGreaterThan(0);
  expect(fetched(/\/draco\/draco_decoder\.wasm$/)).toBeGreaterThan(0);

  await expect(page.locator('[data-rail-3d-mode-tab]')).toHaveCount(0);
  await expectSquareHud(page);
  await expectNoOverflow(page, '1440');

  // The one world: a view change is a camera change, not a page change.
  for (const view of VIEWS) {
    await page.locator(`[data-world-3d-view="${view}"]`).click();
    await expect(page.locator(`[data-view-mode="${view}"]`)).toBeVisible();
    await expect(page.locator(`[data-world-3d-view="${view}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect.poll(async () => (await snapshot(page)).drawCalls).toBeGreaterThan(50);
    expect((await snapshot(page)).triangles).toBeGreaterThan(10_000);
  }

  await page.locator('[data-world-3d-view="interior_roam"]').click();
  for (const car of [1, 6, 11]) {
    await page.locator(`[data-world-3d-car="${car}"]`).click();
    expect((await snapshot(page)).carNumber).toBe(car);
  }
  await page.locator('[data-world-3d-seat="sit"]').click();
  await expect(page.locator('[data-world-3d-seat="stand"]')).toBeVisible();
  expect((await snapshot(page)).seated).toBe(true);
  await page.locator('[data-world-3d-seat="stand"]').click();
  await expect(page.locator('[data-world-3d-seat="sit"]')).toBeVisible();
  await page.locator('[data-world-3d-view="door_window"]').click();
  for (const side of ['L', 'R'] as const) {
    await page.locator(`[data-world-3d-window="${side}"]`).click();
    expect((await snapshot(page)).doorSide).toBe(side);
  }
  await page.locator('[data-world-3d-reset]').click();

  for (const [preset, readout] of [
    ['noon', '12:00'],
    ['sunset', '16:36'],
    ['blue', '17:27'],
    ['night', '19:30'],
  ] as const) {
    await page.locator(`[data-world-3d-sun="${preset}"]`).click();
    await expect(page.locator('[data-rail-3d-solar-readout]')).toHaveText(readout);
  }
  expect((await snapshot(page)).sunAltitudeDeg).toBeLessThan(-12);
  await page.locator('[data-rail-3d-solar-slider]').fill('720');
  expect((await snapshot(page)).sunAltitudeDeg).toBeGreaterThan(40);

  await expect(page.locator('[data-rail-3d-hub]')).toHaveCount(HUBS.length);
  await page.locator('[data-world-3d-view="free_fly"]').click();
  for (const hub of [...HUBS].reverse()) {
    await page.locator(`[data-rail-3d-hub="${hub}"]`).click();
    await expect.poll(async () => (await snapshot(page)).nearestHubId).toBe(hub);
  }

  for (const rate of [2, 4, 1]) {
    await page.locator(`[data-world-3d-rate="${rate}"]`).click();
    expect((await snapshot(page)).runRate).toBe(rate);
  }
  await page.locator('[data-world-3d-pause]').click();
  expect((await snapshot(page)).paused).toBe(true);
  await page.locator('[data-world-3d-pause]').click();
  // No ride was ever saved here: the world says so and draws no light.
  await expect(page.locator('[data-world-3d-footprint-state="local_sqlite"]')).toBeVisible();
  await expect(page.locator('[data-world-3d-footprints]')).toBeDisabled();
  expect(await snapshot(page)).toMatchObject({ footprintSpans: 0, footprintsVisible: false });
  // A demonstration run: no door claim, no price.
  await expect(page.locator('[data-rail-3d-live-board]')).toContainText('演示');
  expect((await snapshot(page)).telemetry.doorSyncAllowed).toBe(false);
  expect((await overlay(page).textContent()) ?? '').not.toMatch(/[¥￥]|\d+\s*[円元]/);
  for (const tier of ['compat', 'high', 'default']) {
    await page.locator(`[data-world-3d-quality="${tier}"]`).click();
    expect((await snapshot(page)).quality).toBe(tier);
  }

  const last = await page.evaluate(() => {
    const qa = Reflect.get(window, '__SENKIRO_3D_V3_QA__') as World3dQaHook;
    return {
      tilesLoaded: qa.tilesLoaded,
      buildings: qa.buildings,
      fps: qa.fps,
      frameMs: qa.frameMs,
      drawCalls: qa.drawCalls,
      triangles: qa.triangles,
      viewMode: qa.viewMode,
      gpuObjects: qa.gpuObjects,
      notFound: qa.notFound,
    };
  });
  expect(last).toMatchObject({ tilesLoaded: 53, buildings: 5040, notFound: 0 });
  expect(last.gpuObjects).toBeGreaterThan(100);
  expect(last.fps).toBeGreaterThan(0);
  await info.attach('world-3d-numbers', {
    body: JSON.stringify(last, null, 2),
    contentType: 'application/json',
  });

  // Esc: first the drawer, then the world.
  await page.locator('[data-rail-3d-open-attribution]').click();
  const drawer = page.locator('[data-rail-3d-attribution-drawer]');
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText('PLATEAU');
  await expect(drawer).toContainText('OpenStreetMap');
  await expect(drawer).toContainText('国土地理院');
  await expect(drawer).toContainText('Poly Haven');
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(overlay(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(overlay(page)).toHaveCount(0);
  await waitForMap(page);
  expect(await atlasCamera(page)).toEqual(before);
  expect(await cameraDelta(page, before)).toEqual({ cssPx: 0, zoom: 0 });
  expect(searchParams(page).get('corridor')).toBeNull();

  expect(seen.world.filter((r) => r.status !== 200 && r.status !== 304)).toEqual([]);
  expect(seen.world.filter((r) => r.type.includes('text/html'))).toEqual([]);
  expect(seen.outside).toEqual([]);
  expect(seen.problems).toEqual([]);
});

test('ten visits free every GPU object and worker', async ({ page }) => {
  await page.addInitScript(() => {
    const Native = window.Worker;
    const live = { open: new Set<Worker>(), started: 0 };
    Reflect.set(window, '__SENKIRO_QA_TILE_WORKERS__', live);
    // No private field here: this function is sent to the page without its compiled helpers.
    window.Worker = class extends Native {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        if (String(url).includes('city-tile.worker')) {
          live.open.add(this);
          live.started += 1;
          const stop = this.terminate.bind(this);
          this.terminate = () => {
            live.open.delete(this);
            stop();
          };
        }
      }
    };
  });
  const seen = watch(page);
  await page.goto(ATLAS);
  await waitForMap(page);
  for (let visit = 1; visit <= 10; visit += 1) {
    await page.locator(ENTRY).first().click();
    // Leave at different moments: complete on the first and last, mid-stream in between.
    if (visit === 1 || visit === 10) {
      await waitForReady(page);
    } else {
      await waitForWorld(page);
    }
    await page.keyboard.press('Escape');
    await expect(overlay(page)).toHaveCount(0);
    const qa = await page.evaluate(() => {
      const hook = Reflect.get(window, '__SENKIRO_3D_V3_QA__') as World3dQaHook;
      return { mounted: hook.mounted, mounts: hook.mounts, last: hook.lastDispose };
    });
    expect(qa).toMatchObject({ mounted: false, mounts: visit, last: { clean: true } });
    expect(Object.values(qa.last?.counts ?? { none: 1 }).every((n) => n === 0)).toBe(true);
    const workers = await page.evaluate(() => {
      const live = Reflect.get(window, '__SENKIRO_QA_TILE_WORKERS__');
      return { open: live.open.size, started: live.started };
    });
    expect(workers).toEqual({ open: 0, started: visit });
  }
  await expect(page.locator('canvas[data-rail-3d-canvas]')).toHaveCount(0);
  expect(seen.problems).toEqual([]);
});

test('enters Shinjuku station from the world, comes back to the train, then to the map', async ({
  page,
}) => {
  const seen = watch(page);
  await page.goto(ATLAS);
  await waitForMap(page);
  const before = await atlasCamera(page);
  await page.locator(ENTRY).first().click();
  await waitForReady(page);
  await page.locator('[data-world-3d-sun="night"]').click();
  await page.locator('[data-rail-3d-enter-shinjuku="14"]').click();
  await expect(page.locator('[data-station-exit-fullscreen]')).toBeVisible();
  await expect(page.locator('[data-station-explorer]')).toHaveAttribute('data-active-level', '');
  await expect(page.locator('[data-station-details] h3')).toContainText('13');
  await expect(page.locator('canvas[data-rail-3d-canvas]')).toHaveCount(0);
  await page.locator('[data-station-enter-world]').click();
  await waitForWorld(page);
  const back = await snapshot(page);
  expect(back).toMatchObject({ viewMode: 'platform_walk', nearestHubId: 'shinjuku' });
  expect(back.localHour).toBeCloseTo(19.5, 0);

  // Two-stage stair approach: approaching Shinjuku stairs shows a restrained prompt without kicking
  // the user out; pressing E enters fullscreen Shinjuku station 3D.
  const approached = await page.evaluate(() => {
    const qa = Reflect.get(window, '__SENKIRO_3D_V3_QA__') as World3dQaHook;
    return qa.approachStair('shinjuku');
  });
  expect(approached).toBe(true);
  await expect(page.locator('[data-world-3d-stair-prompt="shinjuku"]')).toBeVisible();
  await expect(overlay(page)).toBeVisible();
  await page.keyboard.press('e');
  await expect(page.locator('[data-station-exit-fullscreen]')).toBeVisible();
  await page.locator('[data-station-enter-world]').click();
  await waitForWorld(page);

  await page.locator('[data-rail-3d-exit="atlas"]').click();
  await expect(overlay(page)).toHaveCount(0);
  await waitForMap(page);
  expect(await cameraDelta(page, before)).toEqual({ cssPx: 0, zoom: 0 });
  expect(seen.problems).toEqual([]);
});

test('three languages, both themes, desktop and phone: square and without sideways scroll', async ({
  page,
}) => {
  const seen = watch(page);
  for (const [lang, theme, width, height] of [
    ['ja', 'dark', 1440, 900],
    ['en', 'light', 390, 844],
    ['zh-CN', 'dark', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    await page.goto(`/?region=kanto&lang=${lang}&theme=${theme}&corridor=${SANDBOX}`);
    await waitForReady(page);
    await expect(overlay(page)).toHaveAttribute('data-theme', theme);
    await expectSquareHud(page);
    await expectNoOverflow(page, `${lang} ${width}`);
    if (width < 768) {
      const small = await page
        .locator('[data-world-3d] button:visible')
        .evaluateAll((all) =>
          all
            .filter((b) => b.getBoundingClientRect().height < 40)
            .map((b) => b.outerHTML.slice(0, 100)),
        );
      expect(small).toEqual([]);
    }
    if (width < 768) {
      for (const group of ['hub', 'sun', 'run', 'quality', 'view']) {
        await page.locator(`[data-world-3d-jump="${group}"]`).click();
        await expect
          .poll(() => cutOff(page, `fieldset[data-group="${group}"]`), {
            message: `${lang} ${group}`,
          })
          .toBe(0);
      }
    }
    await page.locator('[data-rail-3d-open-attribution]').click();
    await expect(page.locator('[data-rail-3d-attribution-drawer]')).toBeVisible();
    await expectNoOverflow(page, `${lang} ${width} drawer`);
    if (width >= 1024) {
      // The open drawer pushes the deck aside instead of covering its last groups.
      expect(await cutOff(page, 'fieldset[data-group]')).toBe(0);
    }
    await expectSquareHud(page);
    await page.locator('[data-rail-3d-attribution-close]').click();
    await expect(page.locator('[data-rail-3d-attribution-drawer]')).toHaveCount(0);
  }
  expect(seen.problems).toEqual([]);
});
