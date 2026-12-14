/**
 * P3.5-W4-S1 (round-2 feedback #3): half and full panes for every module.
 *
 * Morii's words, case by case: Route and Journey keep a side (half) version like Atlas, with
 * a button that opens them full screen, and Atlas switches between half and full as well.
 * Rulings: Atlas, Route, Journey and Profile open half; the footprint big map opens full;
 * Atlas full is the map filling the screen with the label column folded away (option A);
 * the other full panes are pages. The choice lives in the URL (`pane`), so Back and Forward
 * restore it, and a switch keeps what the user typed or picked and the Atlas camera.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { collectPageErrors } from './console-errors.ts';

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };
const STATION_KYOTO = 'sk:station:kansai:jr-west-kyoto';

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

function shell(page: Page): Locator {
  return page.locator('[data-pane]');
}

function paneParam(page: Page): string | null {
  return new URL(page.url()).searchParams.get('pane');
}

async function expectPane(page: Page, pane: 'half' | 'full', layout: 'map' | 'page') {
  await expect(shell(page)).toHaveAttribute('data-pane', pane);
  await expect(shell(page)).toHaveAttribute('data-layout', layout);
}

/** The module drawer of the half pane (a dialog beside the map). */
function drawer(page: Page): Locator {
  return page.getByRole('dialog').filter({ has: page.locator('[data-pane-toggle]') });
}

async function waitForMapReady(page: Page) {
  await expect(page.locator('[data-map-status]')).toHaveAttribute('data-map-status', 'ready', {
    timeout: 45_000,
  });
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

async function readCamera(page: Page) {
  return page.evaluate(() => {
    const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
    const center = map.getCenter();
    return { lng: center.lng, lat: center.lat, zoom: map.getZoom() };
  });
}

function expectSameCamera(
  after: { lng: number; lat: number; zoom: number },
  before: { lng: number; lat: number; zoom: number },
) {
  expect(Math.abs(after.lng - before.lng)).toBeLessThan(0.0001);
  expect(Math.abs(after.lat - before.lat)).toBeLessThan(0.0001);
  expect(Math.abs(after.zoom - before.zoom)).toBeLessThan(0.01);
}

test.describe('every module: half beside the map, full as a page (1440×900)', () => {
  test.use({ viewport: DESKTOP });

  for (const { name, query, column } of [
    { name: 'Route', query: 'module=route', column: 760 },
    { name: 'Journey · ride log', query: 'module=journey', column: 760 },
    { name: 'Journey · collection', query: 'module=journey&view=museum', column: 760 },
    { name: 'Journey · rolling stock', query: 'module=journey&view=vehicles', column: 760 },
    { name: 'Profile', query: 'module=profile', column: 400 },
  ]) {
    test(`${name} opens half, switches full and back, and Back / Forward restore it`, async ({
      page,
    }) => {
      await page.goto(`/?${query}`);
      await expectPane(page, 'half', 'map');
      expect(paneParam(page)).toBeNull();
      await expect(page.locator('[data-map-mount]')).toHaveCount(1);
      // The half pane is the label column: Route and Journey wide, Profile narrow.
      const box = await drawer(page).boundingBox();
      expect(Math.round(box?.width ?? 0)).toBe(column);
      expect(Math.round(box?.x ?? -1)).toBe(0);

      await page.locator('[data-pane-toggle="full"]').click();
      await expectPane(page, 'full', 'page');
      expect(paneParam(page)).toBe('full');
      await expect(page.locator('[data-map-mount]')).toHaveCount(0);
      await expect(page.locator('[data-module-page]')).toBeVisible();
      // Arriving on a page puts focus on its title, as for any page.
      await expect(page.getByRole('heading', { level: 1 })).toBeFocused();

      await page.locator('[data-pane-toggle="half"]').click();
      await expectPane(page, 'half', 'map');
      expect(paneParam(page)).toBe('half');
      await expect(drawer(page)).toBeVisible();
      // Back in the column, the switch keeps focus, ready to go full again.
      await expect(page.locator('[data-pane-toggle="full"]')).toBeFocused();

      await page.goBack();
      await expectPane(page, 'full', 'page');
      await page.goBack();
      await expectPane(page, 'half', 'map');
      expect(paneParam(page)).toBeNull();
      await page.goForward();
      await expectPane(page, 'full', 'page');
      expect(paneParam(page)).toBe('full');
    });
  }

  test('Journey · footprint opens full, and leaving it keeps the pane', async ({ page }) => {
    await page.goto('/?module=journey&view=footprint');
    await expectPane(page, 'full', 'page');
    expect(paneParam(page)).toBeNull();
    await expect(page.locator('[data-map-mount]')).toHaveCount(0);
    // Until W5 the footprint takes the whole viewport with its own section links in place of
    // the Journey tabs (P3.5-W4-S5's interim full screen); W5 gives it W4-S1's half / full
    // panes, and the footprint's own half column is checked there.
    await expect(page.locator('[data-footprint-fullscreen]')).toBeVisible();

    // R1: those section links follow the Journey pane rule too. Leaving the big map for the
    // museum stays a full page instead of mounting the map and the column at once.
    await page.locator('[data-footprint-section="museum"]').click();
    await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('museum');
    await expectPane(page, 'full', 'page');
    expect(paneParam(page)).toBe('full');
    await expect(page.locator('[data-map-mount]')).toHaveCount(0);
    await expect(page.locator('[data-footprint-fullscreen]')).toHaveCount(0);
    // Journey tabs keep the pane too; coming back to the footprint opens it full (D5).
    await page.locator('[data-journey-tab="footprint"]').click();
    await expectPane(page, 'full', 'page');
    expect(paneParam(page)).toBeNull();
    await expect(page.locator('[data-footprint-fullscreen]')).toBeVisible();
    await page.locator('[data-footprint-section="museum"]').click();
    await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('museum');
    await expectPane(page, 'full', 'page');

    // The wide half column, from the museum.
    await page.locator('[data-pane-toggle="half"]').click();
    await expectPane(page, 'half', 'map');
    expect(paneParam(page)).toBe('half');
    const box = await drawer(page).boundingBox();
    expect(Math.round(box?.width ?? 0)).toBe(760);

    // The chosen half pane stays on another tab; the footprint still opens full (D5), and
    // another module starts from its own default.
    await page.locator('[data-journey-tab="vehicles"]').click();
    await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('vehicles');
    await expectPane(page, 'half', 'map');
    await page.locator('[data-journey-tab="footprint"]').click();
    await expectPane(page, 'full', 'page');
    expect(paneParam(page)).toBeNull();
    await page.locator('[data-footprint-section="museum"]').click();
    await expect.poll(() => new URL(page.url()).searchParams.get('view')).toBe('museum');
    await expectPane(page, 'full', 'page');
    await page
      .getByRole('navigation')
      .getByRole('link', { name: /SENKIRO Route/ })
      .click();
    await expectPane(page, 'half', 'map');
    expect(paneParam(page)).toBeNull();
  });

  test('switching panes keeps typed text and picked places in Route', async ({ page }) => {
    await page.goto('/?module=route');
    const origin = page.getByRole('combobox').first();
    await origin.fill('京都');
    const option = page.getByRole('option').first();
    await expect(option).toBeVisible();
    await option.click();
    const picked = await origin.getAttribute('data-place-id');
    expect(picked).not.toBe('');
    const destination = page.getByRole('combobox').nth(1);
    await destination.fill('梅');

    await page.locator('[data-pane-toggle="full"]').click();
    await expectPane(page, 'full', 'page');
    await expect(page.getByRole('combobox').first()).toHaveAttribute('data-place-id', picked ?? '');
    await expect(page.getByRole('combobox').nth(1)).toHaveValue('梅');

    await page.locator('[data-pane-toggle="half"]').click();
    await expectPane(page, 'half', 'map');
    await expect(page.getByRole('combobox').first()).toHaveAttribute('data-place-id', picked ?? '');
    await expect(page.getByRole('combobox').nth(1)).toHaveValue('梅');
  });

  test('switching panes keeps the rolling-stock search text in Journey', async ({ page }) => {
    await page.goto('/?module=journey&view=vehicles');
    const searchBox = page.locator('[data-vehicle-search]');
    await searchBox.fill('281');
    await page.locator('[data-pane-toggle="full"]').click();
    await expectPane(page, 'full', 'page');
    await expect(page.locator('[data-vehicle-search]')).toHaveValue('281');
    await page.locator('[data-pane-toggle="half"]').click();
    await expectPane(page, 'half', 'map');
    await expect(page.locator('[data-vehicle-search]')).toHaveValue('281');
  });
});

test.describe('Atlas full: the map fills the screen and the column folds (1440×900)', () => {
  test.use({ viewport: DESKTOP });

  test('folds and unfolds the column over the same map, keeping the camera and the entry', async ({
    page,
  }) => {
    await page.goto(`/?station=${STATION_KYOTO}`);
    await waitForMapReady(page);
    await expectPane(page, 'half', 'map');
    const entry = page.locator(`[data-atlas-entry="station"][data-entry-id="${STATION_KYOTO}"]`);
    await expect(entry).toBeVisible();
    const before = await readCamera(page);

    await page.locator('[data-pane-toggle="full"]').click();
    await expectPane(page, 'full', 'map');
    expect(paneParam(page)).toBe('full');
    await expect(shell(page)).toHaveAttribute('data-column', 'folded');
    // The map is still there and fills the screen; dock, drawer and hub entry fold away.
    await expect(page.locator('[data-map-mount]')).toHaveCount(1);
    const map = await page.locator('[data-map-mount]').boundingBox();
    expect(Math.round(map?.width ?? 0)).toBe(DESKTOP.width);
    await expect(page.getByRole('region', { name: /SENKIRO/ })).toBeHidden();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('[data-hub-quick-entry]')).toHaveCount(0);
    const showColumn = page.locator('[data-column-toggle="show"]');
    await expect(showColumn).toBeFocused();
    expectSameCamera(await readCamera(page), before);

    await showColumn.click();
    await expect(shell(page)).toHaveAttribute('data-column', 'shown');
    await expect(page.getByRole('region', { name: /SENKIRO/ })).toBeVisible();
    await expect(entry).toBeVisible();
    await page.locator('[data-column-toggle="hide"]').click();
    await expect(shell(page)).toHaveAttribute('data-column', 'folded');
    await expect(entry).toBeHidden();

    await page.goBack();
    await expectPane(page, 'half', 'map');
    await expect(shell(page)).not.toHaveAttribute('data-column', /./);
    await expect(entry).toBeVisible();
    expectSameCamera(await readCamera(page), before);
    expect(new URL(page.url()).searchParams.get('station')).toBe(STATION_KYOTO);
  });

  test('keeps the Atlas search text across a fold', async ({ page }) => {
    await page.goto('/');
    await page
      .getByRole('navigation')
      .getByRole('link', { name: /SENKIRO Atlas/ })
      .click();
    const searchBox = page.locator('[data-atlas-search] input[type="search"]');
    await searchBox.fill('京都');
    await page.locator('[data-pane-toggle="full"]').click();
    await expect(shell(page)).toHaveAttribute('data-column', 'folded');
    await page.locator('[data-column-toggle="show"]').click();
    await expect(page.locator('[data-atlas-search] input[type="search"]')).toHaveValue('京都');
    // The column's own switch leads back to the half pane.
    await page.locator('[data-pane-toggle="half"]').click();
    await expectPane(page, 'half', 'map');
    await expect(page.locator('[data-atlas-search] input[type="search"]')).toHaveValue('京都');
  });

  test('keeps the camera when Route opens half beside the map and Back returns', async ({
    page,
  }) => {
    await page.goto(`/?station=${STATION_KYOTO}`);
    await waitForMapReady(page);
    const before = await readCamera(page);
    await page
      .getByRole('navigation')
      .getByRole('link', { name: /SENKIRO Route/ })
      .click();
    await expectPane(page, 'half', 'map');
    await expect(page.locator('[data-map-mount]')).toHaveCount(1);
    await page.goBack();
    await expectPane(page, 'half', 'map');
    await waitForMapReady(page);
    expectSameCamera(await readCamera(page), before);
  });
});

test.describe('narrow screen (390×844)', () => {
  test.use({ viewport: PHONE });

  async function expectNoSideways(page: Page) {
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(sideways).toBe(false);
  }

  test('half is a bottom sheet over the map, full is a page', async ({ page }) => {
    await page.goto('/?module=journey');
    await expectPane(page, 'half', 'map');
    const sheet = await drawer(page).boundingBox();
    expect(Math.round(sheet?.width ?? 0)).toBe(PHONE.width);
    expect(Math.round((sheet?.y ?? 0) + (sheet?.height ?? 0))).toBe(PHONE.height);
    const toggle = await page.locator('[data-pane-toggle="full"]').boundingBox();
    expect((toggle?.x ?? 0) + (toggle?.width ?? 0)).toBeLessThanOrEqual(PHONE.width);
    await expectNoSideways(page);

    await page.locator('[data-pane-toggle="full"]').click();
    await expectPane(page, 'full', 'page');
    await expect(page.locator('[data-map-mount]')).toHaveCount(0);
    await expectNoSideways(page);
  });

  test('Atlas full folds the top bar and sheet away and brings them back', async ({ page }) => {
    await page.goto(`/?station=${STATION_KYOTO}`);
    await expectPane(page, 'half', 'map');
    await page.locator('[data-pane-toggle="full"]').click();
    await expect(shell(page)).toHaveAttribute('data-column', 'folded');
    await expect(page.getByRole('region', { name: /SENKIRO/ })).toBeHidden();
    // With no top bar, the map's own controls move up to the screen edge.
    const controls = page.locator('.maplibregl-ctrl-top-right');
    await expect(controls).toBeVisible({ timeout: 45_000 });
    expect((await controls.boundingBox())?.y ?? Number.POSITIVE_INFINITY).toBeLessThan(40);
    await expectNoSideways(page);
    await page.locator('[data-column-toggle="show"]').click();
    await expect(page.getByRole('region', { name: /SENKIRO/ })).toBeVisible();
    // F3's jump to the station actions is still there in the sheet.
    await expect(page.locator('[data-station-actions-jump]')).toBeVisible();
    await expectNoSideways(page);
  });
});
