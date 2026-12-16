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
