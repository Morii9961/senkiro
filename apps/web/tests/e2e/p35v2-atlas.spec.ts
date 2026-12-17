/**
 * P3.5-W4-S2 stage 2 (Morii round 2, item 2): the operators' official line symbols on the
 * production build. Chromium only.
 *
 * - The map draws the official Kintetsu symbol on Kintetsu line labels: the image is
 *   registered, holds real pixels (not the transparent placeholder) and is placed.
 * - A station with a verified number shows the official symbol + number beside its title;
 *   the file is served from `/official-symbols/` with HTTP 200 and decodes.
 * - A station without a verified number shows no badge, and lines without an official file
 *   fall back without a "?" placeholder.
 */
import { expect, type Page } from '@playwright/test';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { collectPageErrors } from './console-errors.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

const KINTETSU_D = 'sk-sym:kintetsu/icon_line_d.svg';
/** Tsuruhashi, on the Kintetsu Osaka Line east of Osaka-Uehommachi. */
const TSURUHASHI: [number, number] = [135.5305, 34.6655];
const KINTETSU_NAMBA = 'sk:station:kansai:kintetsu-osaka-namba';
const JR_OSAKA = 'sk:station:kansai:jr-west-osaka';

let errors: string[] = [];

test.beforeEach(async ({ page }) => {
  errors = collectPageErrors(page);
  await page.addInitScript(() => {
    Reflect.set(globalThis, '__SENKIRO_ATLAS_DEBUG__', true);
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
});

async function mapReady(page: Page): Promise<void> {
  await expect(page.locator('[data-map-status]')).toHaveAttribute('data-map-status', 'ready', {
    timeout: 45_000,
  });
  await page.waitForFunction(() => Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') !== undefined);
}

async function jumpToIdle(page: Page, center: [number, number], zoom: number): Promise<void> {
  await page.evaluate(
    ([lon, lat, z]) =>
      new Promise<void>((resolve) => {
        const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
        map.once('idle', () => resolve());
        map.jumpTo({ center: [lon, lat], zoom: z });
      }),
    [center[0], center[1], zoom] as const,
  );
}

test('the map draws the official Kintetsu symbol on its line labels @cross @render', async ({
  page,
}) => {
  await page.goto('/?lang=zh-CN&region=kansai');
  await mapReady(page);
  await jumpToIdle(page, TSURUHASHI, 13.5);

  // Registered, and swapped from the transparent placeholder to the drawn file.
  await expect
    .poll(
      () =>
        page.evaluate((id) => {
          const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
          const image = map.getImage(id);
          if (image === null || image === undefined) {
            return 0;
          }
          const { data } = image.data;
          let opaque = 0;
          for (let i = 3; i < data.length; i += 4) {
            if ((data[i] ?? 0) > 0) {
              opaque += 1;
            }
          }
          return opaque;
        }, KINTETSU_D),
      { timeout: 15_000 },
    )
    .toBeGreaterThan(100);

  // Placed on a Kintetsu Osaka Line label in the current view.
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
          map.triggerRepaint();
          return map
            .queryRenderedFeatures({ layers: ['sk-rail-line-label'] })
            .filter(
              (feature) => feature.properties?.primary_line_id === 'sk:line:kansai:kintetsu-osaka',
            ).length;
        }),
      { timeout: 15_000 },
    )
    .toBeGreaterThan(0);
});

test('round Commons symbols (Tokyo Metro) are drawn on Kanto line labels @cross @render', async ({
  page,
}) => {
  await page.goto('/?lang=zh-CN&region=kanto');
  await mapReady(page);
  await jumpToIdle(page, [139.7005, 35.6905], 13.5);
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
          const ids = (map.listImages() as string[]).filter((id) =>
            id.startsWith('sk-sym:commons/tokyo-metro/'),
          );
          let drawn = 0;
          for (const id of ids) {
            const data = map.getImage(id)?.data.data ?? new Uint8Array();
            let opaque = 0;
            for (let i = 3; i < data.length; i += 4) {
              if ((data[i] ?? 0) > 0) {
                opaque += 1;
              }
            }
            if (opaque > 100) {
              drawn += 1;
            }
          }
          return drawn;
        }),
      { timeout: 15_000 },
    )
    .toBeGreaterThan(0);
});

test('a station with a verified number shows the official symbol beside its title @cross', async ({
  page,
}) => {
  // Keep the HTTP 200 checks on uncached responses when the map and badge fetch the same SVG.
  await page.route('**/official-symbols/**', (route) => route.continue());
  const symbolResponses: { url: string; status: number }[] = [];
  page.on('response', (response) => {
    if (response.url().includes('/official-symbols/')) {
      symbolResponses.push({ url: response.url(), status: response.status() });
    }
  });
  await page.goto(`/?lang=zh-CN&station=${KINTETSU_NAMBA}`);
  const entry = page.locator('[data-atlas-entry="station"]');
  await expect(entry).toBeVisible({ timeout: 45_000 });
  const badge = entry.locator('header [data-station-number="A01"]');
  await expect(badge).toHaveAttribute('data-symbol-source', 'official');
  await expect(badge).toHaveAccessibleName('站号 A01');
  const mark = badge.locator('img');
  await expect(mark).toHaveAttribute('src', /\/official-symbols\/kintetsu\/icon_line_a\.svg$/);
  await expect
    .poll(() => mark.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(badge).toHaveText('01');
  // The line list uses the same official symbol.
  // (The line appears in the line list and again in its through service; check the first.)
  const line = entry
    .locator(
      '[data-entry-section="lines"] [data-line-link="sk:line:kansai:kintetsu-namba"] [role="img"]',
    )
    .first();
  await expect(line).toHaveAttribute('data-symbol-source', 'official');
  expect(symbolResponses.length).toBeGreaterThan(0);
  for (const response of symbolResponses) {
    expect(response.status, response.url).toBe(200);
  }
});

test('no badge without a verified number; Commons symbols and fallbacks show no "?" @cross', async ({
  page,
}) => {
  await page.goto(`/?lang=zh-CN&station=${JR_OSAKA}`);
  const entry = page.locator('[data-atlas-entry="station"]');
  await expect(entry).toBeVisible({ timeout: 45_000 });
  await expect(entry.locator('[data-station-number]')).toHaveCount(0);
  // JR Kobe Line: the Commons redrawing of the JR West "A" mark, decoded.
  const kobe = entry
    .locator(
      '[data-entry-section="lines"] [data-line-link="sk:line:kansai:jr-west-kobe"] [role="img"]',
    )
    .first();
  await expect(kobe).toHaveAttribute('data-symbol-source', 'official');
  const mark = kobe.locator('img');
  await expect(mark).toHaveAttribute(
    'src',
    /\/official-symbols\/commons\/jr-west\/jrw-kinki-a\.svg$/,
  );
  await expect
    .poll(() => mark.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  // The limited-express corridor is a registered fallback: strip and name only.
  const corridor = entry
    .locator(
      '[data-entry-section="lines"] [data-line-link="sk:line:kansai:jr-west-tokaido-express"] [role="img"]',
    )
    .first();
  await expect(corridor).toHaveAttribute('data-symbol-source', 'fallback');
  for (const symbol of await entry.locator('[data-line-link] [data-symbol-source]').all()) {
    await expect(symbol).not.toContainText('?');
  }
  await expect(entry).not.toContainText('未核实');
});

async function atlasIdle(page: Page): Promise<void> {
  await mapReady(page);
  await page.waitForFunction(() => {
    const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
    return map.loaded() && !map.isMoving() && map.areTilesLoaded();
  });
}

test('Kanto overview keeps Ueno and Oshiage labels clear of station dots @cross @render', async ({
  page,
}) => {
  await page.goto('/?lang=zh-CN&region=kanto');
  await atlasIdle(page);
  await expect(page.locator('[data-atlas-map]')).toHaveAttribute('data-atlas-source', 'pmtiles');
  const ids = ['sk:complex:kanto:oshiage', 'sk:complex:kanto:ueno'];
  const overview = await page.evaluate((ids) => {
    const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
    const labelLayers = ['sk-complex-label'];
    const labels = new Set(
      map.queryRenderedFeatures({ layers: labelLayers }).map((feature) => feature.properties.id),
    );
    const obscured = new Set<string>();
    const dots = map.queryRenderedFeatures({
      layers: ['sk-station-r1', 'sk-station-r2', 'sk-station-r3'],
    });
    for (const dot of dots) {
      if (dot.geometry.type !== 'Point') {
        continue;
      }
      const [lng, lat] = dot.geometry.coordinates;
      if (lng === undefined || lat === undefined) {
        continue;
      }
      const { x, y } = map.project([lng, lat]);
      for (const label of map.queryRenderedFeatures(
        [
          [x - 2, y - 2],
          [x + 2, y + 2],
        ],
        { layers: labelLayers },
      )) {
        if (ids.includes(label.properties.id)) {
          obscured.add(label.properties.id);
        }
      }
    }
    return {
      labels: ids.filter((id) => labels.has(id)),
      dots: dots.length,
      obscured: [...obscured],
    };
  }, ids);
  expect(overview.labels).toEqual(ids);
  expect(overview.dots).toBeGreaterThan(0);
  expect(overview.obscured).toEqual([]);

  await page.goto('/?lang=zh-CN&region=kanto&complex=sk:complex:kanto:ueno');
  await expect(page.locator('[data-atlas-entry="complex"] header')).toContainText(
    '上野・京成上野複合体（異名同一複合体）',
    { timeout: 45_000 },
  );
});

test('phone sheet leaves Shinsaibashi visible and respects a later map drag @cross @render', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const id = 'sk:station:kansai:osaka-metro-ksj-007252';
  await page.goto(`/?lang=zh-CN&region=kansai&station=${id}`);
  const drawer = page.locator('[role="dialog"][data-side="left"]');
  await expect(drawer.locator('[data-atlas-entry="station"] header')).toContainText('心斋桥', {
    timeout: 45_000,
  });
  await atlasIdle(page);
  const read = () =>
    page.evaluate((id) => {
      const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
      const point = map.project([135.50033, 34.67338]);
      const drawerTop = document
        .querySelector('[role="dialog"][data-side="left"]')
        ?.getBoundingClientRect().top;
      const center = map.getCenter();
      return {
        x: point.x,
        y: point.y,
        lng: center.lng,
        lat: center.lat,
        zoom: map.getZoom(),
        drawerTop: drawerTop ?? 0,
        padding: map.getPadding(),
        selectedLabel: map
          .queryRenderedFeatures({ layers: ['sk-station-selected-label'] })
          .some((f) => f.properties.id === id),
      };
    }, id);
  const framed = await read();
  expect(framed.x).toBeGreaterThan(0);
  expect(framed.x).toBeLessThan(390);
  expect(framed.y + 32).toBeLessThan(framed.drawerTop);
  expect(framed.selectedLabel).toBe(true);
  expect(framed.padding).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
  expect(await drawer.locator('[data-station-number]').count()).toBe(0);

  await drawer.locator('[data-pane-toggle="full"]').click();
  const showColumn = page.locator('[data-column-toggle="show"]');
  await expect(showColumn).toBeVisible();
  await expect(drawer).toBeHidden();
  const dragStartY = 280;
  const dragEndY = 497;
  const stationYAtDragEnd = framed.y + (dragEndY - dragStartY);
  await page.mouse.move(210, dragStartY);
  await page.mouse.down();
  await page.mouse.move(210, dragEndY, { steps: 25 });
  await expect.poll(async () => (await read()).y).toBeCloseTo(stationYAtDragEnd, 0);
  // MapLibre uses the last 160 ms of movement to compute release inertia.
  // Hold the pointer still past that window after the map reaches the drag endpoint.
  await page.waitForTimeout(250);
  await page.mouse.up();
  await atlasIdle(page);
  const dragged = await read();
  expect(dragged.y - framed.y).toBeGreaterThan(150);
  expect(dragged.y).toBeCloseTo(stationYAtDragEnd, 0);

  await showColumn.click();
  await expect(drawer).toBeVisible();
  await atlasIdle(page);
  const reopened = await read();
  expect(reopened.y).toBeGreaterThan(reopened.drawerTop);
  expect(reopened.lat).toBeCloseTo(dragged.lat, 6);
  expect(reopened.lng).toBeCloseTo(dragged.lng, 6);
  expect(reopened.zoom).toBe(dragged.zoom);

  await page.goBack();
  await expect(drawer.locator('[data-pane-toggle="full"]')).toBeVisible();
  await atlasIdle(page);
  const returned = await read();
  expect(returned.lat).toBeCloseTo(dragged.lat, 6);
  expect(returned.lng).toBeCloseTo(dragged.lng, 6);
  expect(returned.zoom).toBe(dragged.zoom);

  await drawer.locator(':scope > header button').click();
  await expect(drawer).toBeHidden();
  expect(returned.y).toBeLessThan(844);
  await page.mouse.click(returned.x, returned.y);
  await expect(drawer.locator('[data-atlas-entry="station"] header')).toContainText('心斋桥');
  await atlasIdle(page);
  const reselected = await read();
  expect(reselected.lat).toBeCloseTo(dragged.lat, 6);
  expect(reselected.lng).toBeCloseTo(dragged.lng, 6);
  expect(reselected.zoom).toBe(dragged.zoom);
});
