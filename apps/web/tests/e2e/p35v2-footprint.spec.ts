/**
 * P3.5-W4-S5 footprint, in the shell's panes since P3.5-W5-S3: it opens in the full pane
 * (a page-wide map under the Journey tabs and the pane switch), jumps between areas, lights
 * segments from confirmed rides, floats the evidence overlay, and keeps its camera when the
 * user switches to the half column and back.
 *
 * Rides are seeded through the opt-in `__SENKIRO_FOOTPRINT_SEED__` seam, which confirms
 * them with the same `JourneyAccess.confirmRides` the composer uses (no composer screens).
 */
import { expect, type Page } from '@playwright/test';
import { getJapanPrefecture } from '@senkiro/data-japan';
import { ATLAS_JOURNEY_MESSAGES } from '../../src/features/atlas/journey/atlas-journey-messages.ts';
import { footprintJumpBounds } from '../../src/features/atlas/journey/footprint-scopes.ts';
import { MESSAGES } from '../../src/i18n/messages.ts';
import { collectPageErrors } from './console-errors.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

const RIDES = [
  { lineId: 'sk:line:kansai:osaka-metro-midosuji', from: 0, count: 6, travelDate: '2026-11-02' },
  { lineId: 'sk:line:kansai:jr-west-kyoto', from: 0, count: 4, travelDate: '2026-11-03' },
];

async function openFootprint(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Reflect.set(globalThis, '__SENKIRO_FOOTPRINT_DEBUG__', true);
  });
  await page.goto('/?module=journey&view=footprint&lang=zh-CN');
  await expect(page.locator('[data-footprint-screen]')).toBeVisible();
  await page.waitForFunction(
    () => typeof Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_SEED__') === 'function',
  );
}

async function seed(page: Page): Promise<number> {
  return page.evaluate(async (rides) => {
    const fn = Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_SEED__') as (
      list: typeof rides,
    ) => Promise<number>;
    return fn(rides);
  }, RIDES);
}

/**
 * The centre of the map the reader sees: the canvas minus the top bar and the panel (beside
 * the map when the footprint is wide, a sheet at its foot when narrow). The camera frames
 * an area there, not at the canvas centre, which the panel's padding shifts.
 */
async function mapCenter(page: Page): Promise<[number, number]> {
  return page.evaluate(() => {
    const map = Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_MAP__') as {
      unproject: (point: [number, number]) => { lng: number; lat: number };
      getCanvas: () => HTMLCanvasElement;
    };
    const canvas = map.getCanvas().getBoundingClientRect();
    let { left, top, right, bottom } = canvas;
    const bar = document.querySelector('[data-footprint-screen] header')?.getBoundingClientRect();
    if (bar !== undefined) {
      top = Math.max(top, bar.bottom);
    }
    const panel = document.querySelector('[data-footprint-panel]')?.getBoundingClientRect();
    const narrow =
      document.querySelector('[data-footprint-screen]')?.getAttribute('data-footprint-layout') ===
      'narrow';
    if (panel !== undefined && panel.height > 0) {
      if (narrow) {
        bottom = Math.min(bottom, panel.top);
      } else {
        left = Math.max(left, panel.right);
      }
    }
    const { lng, lat } = map.unproject([
      (left + right) / 2 - canvas.left,
      (top + bottom) / 2 - canvas.top,
    ]);
    return [lng, lat] as [number, number];
  });
}

async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const map = Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_MAP__') as
      | { isMoving: () => boolean; loaded: () => boolean }
      | undefined;
    return map?.loaded() === true && !map.isMoving();
  });
}

function within([lon, lat]: [number, number], id: Parameters<typeof footprintJumpBounds>[0]) {
  const [[west, south], [east, north]] = footprintJumpBounds(id);
  return lon >= west && lon <= east && lat >= south && lat <= north;
}

/** Whether the element's centre takes the click, rather than something drawn over it. */
async function receivesClicks(page: Page, selector: string): Promise<boolean> {
  return page.locator(selector).evaluate((element) => {
    const rect = element.getBoundingClientRect();
    const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
    return hit !== null && (hit === element || element.contains(hit));
  });
}

test('footprint opens as a full page, jumps areas, lights rides and floats evidence @cross @render', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openFootprint(page);

  // The full pane (D5): a page with the map across it, under the Journey tabs and the pane
  // switch, which nothing covers (P3.5-W5-S3).
  await expect(page.locator('[data-pane]')).toHaveAttribute('data-pane', 'full');
  await expect(page.locator('[data-pane]')).toHaveAttribute('data-layout', 'page');
  const box = await page.locator('[data-footprint-screen]').boundingBox();
  const viewport = page.viewportSize();
  expect(box && viewport).toBeTruthy();
  if (box && viewport) {
    expect(box.width).toBeGreaterThanOrEqual(viewport.width * 0.6);
    expect(box.height).toBeGreaterThanOrEqual(viewport.height * 0.6);
  }
  expect(await receivesClicks(page, '[data-pane-toggle="half"]')).toBe(true);
  expect(await receivesClicks(page, '[data-journey-tab="museum"]')).toBe(true);
  await expect(page.locator('[data-journey-tab="footprint"]')).toHaveAttribute(
    'aria-current',
    'page',
  );
  await expect(page.locator('[data-atlas-journey-map]')).toHaveAttribute(
    'data-map-status',
    'ready',
  );
  // Only line lighting: no company or municipality modes.
  await expect(page.getByRole('button', { name: '按公司点亮' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: '市区町村边界' })).toHaveCount(0);

  expect(await seed(page)).toBe(RIDES.length);
  const lit = page.locator('[data-footprint-lit] [data-segment-id][data-lit="true"]');
  await expect(lit).toHaveCount(10);
  await expect(
    page.locator('[data-footprint-scope="pref-27"] [data-footprint-figures]'),
  ).toContainText(/区段完乘 \d+ \//);
  // Kanto loads with its N03-2026 station prefectures: Tokyo shows figures.
  await expect(
    page.locator('[data-footprint-scope="pref-13"] [data-footprint-figures=""]'),
  ).toContainText('区段完乘 0 /');

  // Area jumps move the camera into each frame.
  for (const id of ['kinki', 'kanto', 'japan'] as const) {
    await page.locator(`[data-footprint-jump="${id}"]`).click();
    await expect(page.locator(`[data-footprint-jump="${id}"]`)).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await settled(page);
    expect(within(await mapCenter(page), id)).toBe(true);
  }
  await page.locator('[data-footprint-scope="pref-27"]').click();
  await settled(page);
  expect(within(await mapCenter(page), 'pref-27')).toBe(true);

  // Lit segments are drawn on the map from the seeded rides.
  const rendered = await page.evaluate(() => {
    const map = Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_MAP__') as {
      querySourceFeatures: (
        source: string,
        options: { filter: unknown },
      ) => { properties: { id: string } }[];
    };
    return new Set(
      map
        .querySourceFeatures('fp-rail', { filter: ['==', ['get', 'lit'], true] })
        .map((feature) => feature.properties.id),
    ).size;
  });
  expect(rendered).toBe(10);

  // Evidence floats over the map and closes.
  await lit.first().click();
  const evidence = page.locator('[data-footprint-evidence]');
  await expect(evidence.locator('[data-segment-evidence]')).toBeVisible();
  await page.getByRole('button', { name: '关闭证据浮层' }).click();
  await expect(evidence).toHaveCount(0);

  // All Japan: grey national lines and prefectures under the catalogued track; a grey
  // prefecture explains that it is not collected.
  await page.locator('[data-footprint-jump="hokkaido"]').click();
  await settled(page);
  expect(within(await mapCenter(page), 'hokkaido')).toBe(true);
  const national = await page.evaluate(() => {
    const map = Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_MAP__') as {
      querySourceFeatures: (source: string, options: { sourceLayer: string }) => unknown[];
    };
    return {
      rail: map.querySourceFeatures('fp-national', { sourceLayer: 'rail' }).length,
      prefectures: map.querySourceFeatures('fp-national', { sourceLayer: 'prefectures' }).length,
    };
  });
  expect(national.rail).toBeGreaterThan(0);
  expect(national.prefectures).toBeGreaterThan(0);
  const sapporoArea = getJapanPrefecture('01')?.labelPoint ?? [142.8, 43.4];
  const [x, y] = await page.evaluate(([lon, lat]) => {
    const map = Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_MAP__') as {
      project: (lngLat: [number, number]) => { x: number; y: number };
      getCanvas: () => HTMLCanvasElement;
    };
    const point = map.project([lon, lat]);
    const rect = map.getCanvas().getBoundingClientRect();
    return [rect.left + point.x, rect.top + point.y];
  }, sapporoArea);
  await page.mouse.click(x, y);
  const area = page.locator('[data-footprint-area="01"]');
  await expect(area).toHaveAttribute('data-collected', 'false');
  await expect(area).toContainText('未收录');
  await page.getByRole('button', { name: '关闭证据浮层' }).click();

  // Kanto stations resolve to prefectures (N03-2026): Tokyo and Kanagawa show figures.
  for (const code of ['13', '14']) {
    await expect(
      page.locator(`[data-footprint-scope="pref-${code}"] [data-footprint-figures=""]`),
    ).toContainText('区段完乘 0 /');
  }
  await expect(
    page.locator('[data-footprint-scope="pref-10"] [data-footprint-figures="none"]'),
  ).toHaveCount(1);

  // The Journey tabs leave it.
  await page.locator('[data-journey-tab="log"]').click();
  await expect(page.locator('[data-footprint-screen]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('switching panes keeps the footprint map and its camera @cross @render', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openFootprint(page);
  await expect(page.locator('[data-atlas-journey-map]')).toHaveAttribute(
    'data-map-status',
    'ready',
  );
  await page.locator('[data-footprint-jump="kinki"]').click();
  await settled(page);
  const camera = () =>
    page.evaluate(() => {
      const map = Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_MAP__') as {
        getCenter: () => { lng: number; lat: number };
        getZoom: () => number;
      };
      const { lng, lat } = map.getCenter();
      return { lng, lat, zoom: map.getZoom() };
    });
  const before = await camera();
  // Mark this map instance: the same map must survive both switches.
  await page.evaluate(() => {
    Reflect.set(Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_MAP__') as object, '__mark', 1);
  });
  const same = () =>
    page.evaluate(
      () =>
        Reflect.get(Reflect.get(globalThis, '__SENKIRO_FOOTPRINT_MAP__') as object, '__mark') === 1,
    );

  await page.locator('[data-pane-toggle="half"]').click();
  await expect(page.locator('[data-pane]')).toHaveAttribute('data-pane', 'half');
  await expect(page.locator('[data-pane]')).toHaveAttribute('data-layout', 'map');
  await expect(page.locator('[data-footprint-screen]')).toHaveAttribute(
    'data-footprint-layout',
    'narrow',
  );
  await settled(page);
  expect(await same()).toBe(true);
  const half = await camera();
  expect(Math.abs(half.lng - before.lng)).toBeLessThan(0.0001);
  expect(Math.abs(half.lat - before.lat)).toBeLessThan(0.0001);
  expect(Math.abs(half.zoom - before.zoom)).toBeLessThan(0.01);
  expect(await receivesClicks(page, '[data-pane-toggle="full"]')).toBe(true);

  await page.locator('[data-pane-toggle="full"]').click();
  await expect(page.locator('[data-pane]')).toHaveAttribute('data-layout', 'page');
  await settled(page);
  expect(await same()).toBe(true);
  const back = await camera();
  expect(Math.abs(back.lng - before.lng)).toBeLessThan(0.0001);
  expect(Math.abs(back.lat - before.lat)).toBeLessThan(0.0001);
  expect(Math.abs(back.zoom - before.zoom)).toBeLessThan(0.01);
  expect(errors).toEqual([]);
});

test('footprint works as a bottom sheet on a phone @cross @render', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openFootprint(page);
  expect(await seed(page)).toBe(RIDES.length);
  // The panel is a sheet at the foot of the map, inside the footprint's own box.
  const screen = await page.locator('[data-footprint-screen]').boundingBox();
  const panel = page.locator('[data-footprint-panel]');
  const box = await panel.boundingBox();
  expect(screen).not.toBeNull();
  expect(box).not.toBeNull();
  if (box && screen) {
    expect(box.y + box.height).toBeLessThanOrEqual(screen.y + screen.height + 1);
    expect(box.y).toBeGreaterThan(screen.y + screen.height * 0.4);
  }
  expect(await receivesClicks(page, '[data-pane-toggle="half"]')).toBe(true);
  await page.locator('[data-footprint-jump="kinki"]').click();
  await settled(page);
  expect(within(await mapCenter(page), 'kinki')).toBe(true);
  await page.locator('[data-footprint-lit] [data-segment-id]').first().click();
  await expect(page.locator('[data-footprint-evidence] [data-segment-evidence]')).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

async function assertFootprintLocaleControls(
  page: Page,
  lang: 'zh-CN' | 'ja' | 'en',
  pane: 'full' | 'half',
) {
  await page.goto(`/?module=journey&view=footprint&lang=${lang}&pane=${pane}`);
  await expect(page.locator('[data-footprint-screen]')).toBeVisible();
  await expect(page.locator('[data-atlas-journey-map]')).toHaveAttribute(
    'data-map-status',
    'ready',
  );
  const select = page.getByRole('combobox', { name: ATLAS_JOURNEY_MESSAGES[lang].modeLine });
  await expect(select).toBeVisible();
  // Wait for the lazy Kanto catalog so the longest English line options are loaded.
  await expect(select.locator('optgroup')).toHaveCount(2, { timeout: 20_000 });
  await select.scrollIntoViewIfNeeded();

  const layout = await select.evaluate((element, prefsLabel) => {
    const panel = element.closest('[data-footprint-panel]');
    const selRect = element.getBoundingClientRect();
    const panelRect = panel?.getBoundingClientRect();
    const hit = document.elementFromPoint(selRect.right - 8, selRect.top + selRect.height / 2);
    const arrowHit = hit !== null && (hit === element || element.contains(hit));

    const prefsBtn = Array.from(document.querySelectorAll('button[aria-controls]')).find(
      (btn) =>
        btn.textContent?.includes(prefsLabel) || btn.getAttribute('aria-label') === prefsLabel,
    );
    const dock = prefsBtn?.closest('section');
    const brand = prefsBtn?.parentElement?.querySelector('p');
    const svg = prefsBtn?.querySelector('svg');
    const prefsRect = prefsBtn?.getBoundingClientRect();
    const dockRect = dock?.getBoundingClientRect();
    const brandRect = brand?.getBoundingClientRect();
    const svgRect = svg?.getBoundingClientRect();

    return {
      selectLeft: selRect.left,
      selectRight: selRect.right,
      panelLeft: panelRect?.left ?? -1,
      panelRight: panelRect?.right ?? -1,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      arrowHit,
      docOverflow: document.documentElement.scrollWidth - window.innerWidth,
      prefsRightOverflow: prefsRect && dockRect ? prefsRect.right - dockRect.right : null,
      prefsOverlapsBrand:
        prefsRect && brandRect
          ? prefsRect.left < brandRect.right - 1 &&
            prefsRect.bottom > brandRect.top + 1 &&
            prefsRect.top < brandRect.bottom - 1
          : false,
      prefsSvgWidth: svgRect?.width ?? null,
    };
  }, MESSAGES[lang].shell.preferences);

  expect(layout.selectLeft).toBeGreaterThanOrEqual(layout.panelLeft - 1);
  expect(layout.selectRight).toBeLessThanOrEqual(layout.panelRight - 2);
  expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth + 1);
  expect(layout.arrowHit).toBe(true);
  expect(layout.docOverflow).toBeLessThanOrEqual(1);
  if (layout.prefsRightOverflow !== null) {
    expect(layout.prefsRightOverflow).toBeLessThanOrEqual(1);
    expect(layout.prefsOverlapsBrand).toBe(false);
    expect(layout.prefsSvgWidth ?? 0).toBeGreaterThanOrEqual(15);
  }
  return select;
}

test('By line select and Display settings fit zh-CN, ja, en in full and half panes @cross', async ({
  page,
}) => {
  const errors = collectPageErrors(page);

  for (const lang of ['zh-CN', 'ja', 'en'] as const) {
    for (const pane of ['full', 'half'] as const) {
      const select = await assertFootprintLocaleControls(page, lang, pane);
      if (lang === 'en' && pane === 'full') {
        await select.focus();
        await expect(select).toBeFocused();
        await select.selectOption('sk:line:kansai:osaka-metro-midosuji');
        await expect(page.locator('[data-footprint-focus]')).toHaveAttribute(
          'data-footprint-focus',
          'line',
        );
        await select.selectOption('');
        await expect(page.locator('[data-footprint-focus]')).toHaveAttribute(
          'data-footprint-focus',
          'area',
        );
      }
    }
  }
  expect(errors).toEqual([]);
});

test('By line select and Display settings hold at 390px mobile and 200% text scaling @cross', async ({
  page,
}) => {
  const errors = collectPageErrors(page);

  await page.setViewportSize({ width: 390, height: 844 });
  for (const lang of ['en', 'ja', 'zh-CN'] as const) {
    await assertFootprintLocaleControls(page, lang, 'full');
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  for (const lang of ['en', 'ja'] as const) {
    await page.goto(`/?module=journey&view=footprint&lang=${lang}&pane=full`);
    await expect(page.locator('[data-footprint-screen]')).toBeVisible();
    await expect(page.locator('[data-atlas-journey-map]')).toHaveAttribute(
      'data-map-status',
      'ready',
    );
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const select = page.getByRole('combobox', { name: ATLAS_JOURNEY_MESSAGES[lang].modeLine });
    await expect(select.locator('optgroup')).toHaveCount(2, { timeout: 20_000 });
    await select.scrollIntoViewIfNeeded();
    const scaled = await select.evaluate((element) => {
      const panel = element.closest('[data-footprint-panel]');
      const selRect = element.getBoundingClientRect();
      const panelRect = panel?.getBoundingClientRect();
      const hit = document.elementFromPoint(selRect.right - 8, selRect.top + selRect.height / 2);
      const prefsBtn = document.querySelector('button[aria-controls]');
      const dock = prefsBtn?.closest('section');
      const brand = prefsBtn?.parentElement?.querySelector('p');
      const svg = prefsBtn?.querySelector('svg');
      const prefsRect = prefsBtn?.getBoundingClientRect();
      const dockRect = dock?.getBoundingClientRect();
      const brandRect = brand?.getBoundingClientRect();
      const svgRect = svg?.getBoundingClientRect();
      return {
        selectRight: selRect.right,
        panelRight: panelRect?.right ?? -1,
        arrowHit: hit !== null && (hit === element || element.contains(hit)),
        docOverflow: document.documentElement.scrollWidth - window.innerWidth,
        prefsRightOverflow: prefsRect && dockRect ? prefsRect.right - dockRect.right : 0,
        prefsOverlapsBrand:
          prefsRect && brandRect
            ? prefsRect.left < brandRect.right - 1 &&
              prefsRect.bottom > brandRect.top + 1 &&
              prefsRect.top < brandRect.bottom - 1
            : false,
        prefsSvgWidth: svgRect?.width ?? 0,
      };
    });
    expect(scaled.selectRight).toBeLessThanOrEqual(scaled.panelRight - 2);
    expect(scaled.arrowHit).toBe(true);
    expect(scaled.docOverflow).toBeLessThanOrEqual(1);
    expect(scaled.prefsRightOverflow).toBeLessThanOrEqual(1);
    expect(scaled.prefsOverlapsBrand).toBe(false);
    expect(scaled.prefsSvgWidth).toBeGreaterThanOrEqual(15);
  }
  expect(errors).toEqual([]);
});
