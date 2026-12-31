/**
 * P4-S6-B: the 3D world outside Tokyo. One browser visit per city, the way between a station and
 * its platform, and the honest answer where the tiles of a city are not installed.
 *
 * The packs of these cities live outside the repository (`SENKIRO_PACKS_DIR`). Without them every
 * test that needs one is skipped and says so; the missing-pack test runs everywhere.
 */
import { type APIRequestContext, expect, type Page, test } from '@playwright/test';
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

const enter = (corridor: string, rest = 'lang=zh-CN') =>
  `/?region=kanto&corridor=${corridor}&${rest}`;
const city = (page: Page, corridor: string) => page.locator(`[data-world-3d-city="${corridor}"]`);

async function needsPacks(request: APIRequestContext, ...cityIds: string[]) {
  for (const id of cityIds) {
    const { ok } = await request
      .head(`/world-3d/packs/${id}/pack-manifest.json`)
      .then((r) => ({ ok: r.ok() }));
    test.skip(!ok, `City pack ${id} is not installed (SENKIRO_PACKS_DIR).`);
  }
}

/** Chooses a city from the list of all of them and waits until its world stands. */
async function travel(page: Page, corridor: string) {
  await page.locator('[data-world-3d-open-cities]').click();
  await page.locator('[data-world-3d-cities-scope="all"]').click();
  await city(page, corridor).click();
  await expect.poll(() => searchParams(page).get('corridor')).toBe(corridor);
  await waitForReady(page);
}

const released = (page: Page) =>
  page.evaluate(() => {
    const hook = Reflect.get(window, '__SENKIRO_3D_V3_QA__') as World3dQaHook;
    const { clean, counts } = hook.lastDispose ?? { clean: false, counts: {} };
    return { mounts: hook.mounts, clean, left: Object.values(counts).reduce((a, b) => a + b, 0) };
  });

test.beforeEach(async ({ page }) => {
  test.setTimeout(180_000);
  await page.addInitScript(() => Reflect.set(window, '__SENKIRO_ATLAS_DEBUG__', true));
});

test('travels from Tokyo through three cities and back to the exact map', async ({
  page,
  request,
}) => {
  await needsPacks(request, 'osaka-umeda-loop', 'kyoto-station-shijo', 'sapporo-chuo');
  const seen = watch(page);
  await page.goto('/?region=kanto&lang=zh-CN&theme=dark');
  await waitForMap(page);
  const before = await atlasCamera(page);
  await page.locator(`[data-enter-tokyo-sandbox="${SANDBOX}"]`).first().click();
  await waitForReady(page);

  // The region first, then every city.
  await page.locator('[data-world-3d-open-cities]').click();
  await expect(page.locator('[data-world-3d-city]')).toHaveCount(2);
  await expect(city(page, SANDBOX)).toBeDisabled();
  await page.locator('[data-world-3d-cities-scope="all"]').click();
  await expect(page.locator('[data-world-3d-city]')).toHaveCount(9);
  await page.locator('[data-world-3d-open-cities]').click();

  const visits = [
    ['osaka-umeda-loop', ['temma', 'osaka', 'fukushima'], true],
    ['kyoto-hankyu-karasuma', ['kyoto-kawaramachi', 'karasuma'], true],
    ['sapporo-chuo', ['sapporo-subway', 'odori'], false],
  ] as const;
  for (const [i, [corridor, stations, train]] of visits.entries()) {
    await travel(page, corridor);
    // The world before this one is gone, down to its last texture.
    expect(await released(page)).toEqual({ mounts: i + 2, clean: true, left: 0 });
    await expect(page.locator('canvas[data-rail-3d-canvas]')).toHaveCount(1);
    const now = await snapshot(page);
    expect(now.trainModelled).toBe(train);
    expect(now.assets).toMatchObject({ notFound: 0, failures: [] });
    expect(now.buildings).toBeGreaterThan(500);
    await expect(page.locator('[data-world-3d-no-train]')).toHaveCount(train ? 0 : 1);
    await expect(page.locator('[data-world-3d-view]')).toHaveCount(train ? 6 : 2);

    await page.locator('[data-world-3d-view="platform_walk"]').click();
    expect(await hubs(page)).toEqual([...stations]);
    for (const hub of stations) {
      await page.locator(`[data-rail-3d-hub="${hub}"]`).click();
      await expect.poll(async () => (await snapshot(page)).nearestHubId).toBe(hub);
      expect((await snapshot(page)).viewMode).toBe('platform_walk');
    }
    if (train) {
      // Cars beside the eye at full detail, the far end of the train coarser. The cars start at the
      // middle level and change one by one, so the small files of the far end are there first.
      await expect
        .poll(
          async () => {
            const levels = new Set((await snapshot(page)).trainLevels);
            return levels.has('near') && levels.size > 1;
          },
          { timeout: 45_000 },
        )
        .toBe(true);
    } else {
      expect(now.trainLevels).toBeNull();
    }
    await expectSquareHud(page);
    await expectNoOverflow(page, corridor);
  }

  await page.keyboard.press('Escape');
  await expect(overlay(page)).toHaveCount(0);
  await waitForMap(page);
  expect(searchParams(page).get('corridor')).toBeNull();
  const delta = await cameraDelta(page, before);
  expect(delta.cssPx).toBeLessThanOrEqual(1);
  expect(delta.zoom).toBeLessThanOrEqual(0.01);
  expect(await released(page)).toMatchObject({ clean: true, left: 0 });
  expect(seen.problems).toEqual([]);
  expect(seen.outside).toEqual([]);
});

const hubs = (page: Page) =>
  page
    .locator('[data-rail-3d-hub]')
    .evaluateAll((all) => all.map((el) => el.getAttribute('data-rail-3d-hub') ?? ''));

for (const [hub, place, corridor, anchor, pack] of [
  ['umeda', 'jr-1-2', 'osaka-umeda-loop', 'osaka', 'osaka-umeda-loop'],
  ['namba', 'sennichimae-platform-1-2', 'osaka-namba', 'namba', 'osaka-namba'],
  ['kyoto', 'subway-platform', 'kyoto-station-shijo', 'kyoto-subway', 'kyoto-station-shijo'],
  [
    'yokohama',
    'tokyu-minatomirai-platform-1-2',
    'yokohama-minatomirai',
    'yokohama-minatomirai-line',
    'yokohama-minatomirai',
  ],
  [
    'nagoya',
    'subway-higashiyama-platform-1-2',
    'nagoya-meieki-sakae',
    'nagoya-subway',
    'nagoya-meieki-sakae',
  ],
  ['sapporo', 'subway-odori-namboku-platform-1', 'sapporo-chuo', 'odori', 'sapporo-chuo'],
] as const) {
  test(`${hub}: from the platform in the station onto the same one in the world, and back`, async ({
    page,
    request,
  }) => {
    await needsPacks(request, pack);
    const seen = watch(page);
    const region = hub === 'yokohama' ? 'kanto' : 'kansai';
    const selection = `sk:place:${hub}:${place}`;
    await page.goto(`/?region=${region}&lang=zh-CN&hub=${hub}&selection=${selection}`);
    await page.locator('[data-station-enter-world]').first().click();
    await waitForReady(page);
    expect(searchParams(page).get('corridor')).toBe(corridor);
    const now = await snapshot(page);
    expect(now).toMatchObject({ viewMode: 'platform_walk', nearestHubId: anchor });
    expect(now.assets).toMatchObject({ notFound: 0, failures: [] });

    await page.locator('[data-world-3d-enter-station]').click();
    await expect(overlay(page)).toHaveCount(0);
    await expect(page.locator('[data-station-explorer]')).toBeVisible();
    await expect.poll(() => searchParams(page).get('hub')).toBe(hub);
    expect(searchParams(page).get('selection')).toMatch(new RegExp(`^sk:place:${hub}:`));
    expect(await released(page)).toMatchObject({ clean: true, left: 0 });
    expect(seen.problems).toEqual([]);
  });
}

test('missing Osaka loop tiles leave the Umeda link separate', async ({ page }) => {
  await page.route('**/world-3d/packs/osaka-loop-line/pack-manifest.json', (route) =>
    route.fulfill({ status: 404, body: '' }),
  );
  await page.goto(enter('osaka-loop-line'));
  await expect(page.locator('[data-rail-3d-fallback="missing_pack"]')).toBeVisible();
  await expect(city(page, 'osaka-loop-line')).toBeDisabled();
  await expect(city(page, 'osaka-umeda-loop')).toContainText('福岛 ⇄ 天满');
  await expect(page.locator('canvas[data-rail-3d-canvas]')).toHaveCount(0);
});

test('Osaka full loop reloads and changes direction at the same station', async ({
  page,
  request,
}) => {
  await needsPacks(request, 'osaka-loop-line');
  const seen = watch(page);
  await page.goto(enter('osaka-loop-line'));
  await waitForReady(page);
  await page.reload();
  await waitForReady(page);
  expect(await hubs(page)).toHaveLength(19);
  await expect(page.locator('[data-rail-3d-hub="temma"]')).toHaveText('天满');
  expect((await snapshot(page)).telemetry.nextStationId).toBe('fukushima');
  await page.locator('[data-rail-3d-hub="taisho"]').click();
  await expect.poll(async () => (await snapshot(page)).telemetry.currentStationId).toBe('taisho');
  for (const direction of ['outer', 'inner']) {
    await page.locator(`[data-world-3d-loop="${direction}"]`).click();
    await waitForReady(page);
    const now = await snapshot(page);
    expect(now.trainLevels).toHaveLength(8);
    expect(now.assets).toMatchObject({ notFound: 0, failures: [] });
    expect(now.telemetry).toMatchObject({
      currentStationId: 'taisho',
      nextStationId: direction === 'outer' ? 'bentencho' : 'ashiharabashi',
    });
    expect(await released(page)).toMatchObject({ clean: true, left: 0 });
  }
  await page.keyboard.press('Escape');
  await waitForMap(page);
  expect(searchParams(page).get('corridor')).toBeNull();
  // The canonical Atlas URL omits the default region. Verify the actual map as well.
  expect(searchParams(page).get('region')).toBeNull();
  await expect(page.locator('[data-atlas-map]')).toHaveAttribute('data-atlas-region', 'kansai');
  expect(seen.problems).toEqual([]);
});

test('ten visits to an underground city free every GPU object', async ({ page, request }) => {
  await needsPacks(request, 'osaka-namba');
  const seen = watch(page);
  await page.goto(enter('osaka-namba'));
  for (let visit = 1; visit <= 10; visit += 1) {
    // Leave at different moments: complete on the first and last, mid-stream in between.
    await (visit === 1 || visit === 10 ? waitForReady(page) : waitForWorld(page));
    await page.keyboard.press('Escape');
    await expect(overlay(page)).toHaveCount(0);
    expect(await released(page)).toEqual({ mounts: visit, clean: true, left: 0 });
    // Leaving a link ends at the map of the region the city is in.
    expect(searchParams(page).get('region') ?? 'kansai').toBe('kansai');
    if (visit < 10) {
      await page.goBack();
      await expect(overlay(page)).toBeVisible();
    }
  }
  await expect(page.locator('canvas[data-rail-3d-canvas]')).toHaveCount(0);
  expect(seen.problems).toEqual([]);
});

test('says which city is not installed and offers the others instead of an empty scene', async ({
  page,
}) => {
  await page.route(
    (url) => url.pathname.startsWith('/world-3d/packs/osaka-namba/'),
    (route) => route.fulfill({ status: 404, body: '' }),
  );
  await page.goto(enter('osaka-namba'));
  const panel = page.locator('[data-rail-3d-fallback="missing_pack"]');
  await expect(panel).toBeVisible();
  await expect(panel).toContainText('缺少这座城市的 3D 数据包');
  await expect(page.locator('canvas[data-rail-3d-canvas]')).toHaveCount(0);
  await expect(city(page, 'osaka-namba')).toHaveAttribute('data-installed', 'false');
  await expect(city(page, 'osaka-namba')).toBeDisabled();

  // Tokyo ships with the site, so this way out always works.
  await page.locator('[data-world-3d-cities-scope="all"]').click();
  await city(page, SANDBOX).click();
  await waitForReady(page);
  await page.keyboard.press('Escape');
  await expect(overlay(page)).toHaveCount(0);
});

test('phone width: the list of cities and a station fit in three languages', async ({
  page,
  request,
}) => {
  await needsPacks(request, 'osaka-namba');
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [lang, theme] of [
    ['zh-CN', 'light'],
    ['ja', 'dark'],
    ['en', 'light'],
  ] as const) {
    await page.goto(enter('osaka-namba', `lang=${lang}&theme=${theme}`));
    await waitForReady(page);
    await expectNoOverflow(page, `${lang} world`);
    await page.locator('[data-world-3d-open-cities]').click();
    await page.locator('[data-world-3d-cities-scope="all"]').click();
    await expect(city(page, 'sapporo-chuo')).toHaveAttribute('data-installed', /true|false/);
    await expect(city(page, 'osaka-loop-line')).toContainText(
      {
        'zh-CN': '全环 · 19 站',
        ja: '全周 · 19 駅',
        en: 'Full loop · 19 stops',
      }[lang],
    );
    await expectNoOverflow(page, `${lang} cities`);
    await expectSquareHud(page);
  }
});
