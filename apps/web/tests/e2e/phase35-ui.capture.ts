/**
 * Phase 3.5 UI capture (P3.5-R3 / A4): real-data production capture across every P3.5 Web MVP
 * screen at 1440×900 (desktop) and 390×844 (mobile) in light and dark themes.
 *
 *   SENKIRO_CAPTURE_P35=1 SENKIRO_SHOT_DIR=<abs dir> pnpm --filter @senkiro/web test:e2e
 *
 * Optional: SENKIRO_P35_THEMES=light,dark (default both).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { COMMEMORATIVE_TEMPLATE_IDS } from '@senkiro/contracts';
import { ROUTE_COPY } from '../../src/features/route/route-messages.ts';
import {
  area,
  directCards,
  openDetail,
  planRoute,
  routeCards,
  routeDialog,
} from './exit-gate-2-cases.ts';
import {
  applyBackfill,
  atlas,
  collectTicket,
  confirmRide,
  museum,
  nav,
  openMissingRouteReview,
  openSingleRoute,
  recordRoute,
  renderer,
  startBackfill,
  storage,
  watchErrors,
} from './exit-gate-3-cases.ts';

const shotDirectory = resolve(process.env.SENKIRO_SHOT_DIR ?? 'playwright-report/phase35');
const themes = (process.env.SENKIRO_P35_THEMES ?? 'light,dark').split(',') as Array<
  'light' | 'dark'
>;
const routeCopy = ROUTE_COPY['zh-CN'];

interface Observation {
  label: string;
  documentScrollWidth: number;
  viewportWidth: number;
  overflowX: boolean;
}

for (const theme of themes) {
  test(`phase 3.5 · every MVP screen · ${theme}`, async ({ page }) => {
    test.setTimeout(600_000);
    page.setDefaultTimeout(20_000);
    await mkdir(shotDirectory, { recursive: true });
    const errors = watchErrors(page);
    const observations: Observation[] = [];
    const failures: string[] = [];
    const url = (params: Record<string, string> = {}) =>
      `/?${new URLSearchParams({ lang: 'zh-CN', theme, ...params })}`;

    async function shot(name: string, view: Page = page, settle = 700) {
      await view.mouse.move(2, 2);
      await view.evaluate(() => document.fonts.ready);
      await view.waitForTimeout(settle);
      const viewport = view.viewportSize();
      const label = `${name}-${viewport?.width}x${viewport?.height}-${theme}.png`;
      const scrollWidth = await view.evaluate(() => document.documentElement.scrollWidth);
      await view.screenshot({ path: resolve(shotDirectory, label), animations: 'disabled' });
      observations.push({
        label,
        documentScrollWidth: scrollWidth,
        viewportWidth: viewport?.width ?? 0,
        overflowX: scrollWidth > (viewport?.width ?? 0) + 1,
      });
    }

    /** One screen failing must not stall the other screens: record it and carry on. */
    async function step(name: string, body: () => Promise<void>) {
      try {
        await body();
      } catch (error) {
        failures.push(`${name}: ${(error as Error).message.split('\n')[0]}`);
        await page
          .screenshot({ path: resolve(shotDirectory, `FAILED-${name}-${theme}.png`) })
          .catch(() => undefined);
      }
    }

    const mapReady = (view: Page = page) =>
      expect(view.locator('[data-map-status]')).toHaveAttribute('data-map-status', 'ready', {
        timeout: 45_000,
      });

    // 01 · Atlas home: full-screen map, command dock, hub quick entry.
    await step('01-atlas-home', async () => {
      await page.goto(url());
      await mapReady();
      await shot('01-atlas-home', page, 1500);
    });

    // 02 · Atlas search, complex entry, and station entry with actions.
    await step('02-atlas-search', async () => {
      await page.getByRole('link', { name: /SENKIRO Atlas/ }).click();
      const panel = page.locator('[data-atlas-panel="ready"]');
      await expect(panel).toBeVisible({ timeout: 45_000 });
      await panel.getByRole('searchbox').fill('京都');
      const complex = panel.locator('[data-result-group="complex"] [data-result-kind="complex"]');
      await expect(complex.first()).toBeVisible();
      await shot('02a-atlas-search');
      await complex.first().click();
      await expect(page.locator('[data-atlas-entry="complex"]')).toBeVisible();
      await shot('02b-atlas-encyclopedia', page, 1500);
      await page.goto(url({ station: 'sk:station:kansai:jr-west-osaka' }));
      await mapReady();
      await expect(page.locator('[data-station-actions]')).toBeVisible();
      await shot('02c-atlas-station', page, 1500);
    });

    // 03–04 · Kyoto / Umeda hubs (3D + 2D step-free route).
    await step('03-hub-kyoto-3d', async () => {
      await page.goto(url({ hub: 'kyoto' }));
      const explorer = page.locator('[data-station-explorer]');
      await expect(explorer).toBeVisible({ timeout: 45_000 });
      await expect(explorer).toHaveAttribute('data-view', '3d');
      await expect(explorer.locator('[data-station-viewport] canvas')).toBeVisible();
      await shot('03-hub-kyoto-3d', page, 2500);
    });
    await step('04-hub-kyoto-2d', async () => {
      const explorer = page.locator('[data-station-explorer]');
      await explorer.getByRole('button', { name: '平面图', exact: true }).click();
      await expect(explorer).toHaveAttribute('data-view', '2d');
      await expect(
        explorer.locator('[data-station-plan-2d] [data-place-id]').first(),
      ).toBeVisible();
      await explorer.getByRole('checkbox', { name: '无台阶' }).check();
      const [from, to] = [explorer.locator('select').nth(0), explorer.locator('select').nth(1)];
      const values = await from
        .locator('option')
        .evaluateAll((options) =>
          options.map((option) => (option as HTMLOptionElement).value).filter(Boolean),
        );
      const result = explorer.locator('[data-station-route-mode]');
      for (let i = values.length - 1; i > 0; i--) {
        await from.selectOption(values[0] as string);
        await to.selectOption(values[i] as string);
        await expect(result).toHaveAttribute('data-station-route-mode', 'step_free');
        if ((await result.getAttribute('data-reachable')) === 'true') {
          break;
        }
      }
      await shot('04-hub-kyoto-2d-route', page, 1200);
    });
    await step('03b-hub-umeda-3d', async () => {
      await page.goto(url({ hub: 'umeda' }));
      const explorer = page.locator('[data-station-explorer]');
      await expect(explorer).toHaveAttribute('data-view', '3d', { timeout: 45_000 });
      await expect(explorer.locator('[data-station-viewport] canvas')).toBeVisible();
      await shot('03b-hub-umeda-3d', page, 2500);
    });

    // 05 · Route full-page: multi-operator comparison, detail fare tree, map picker & calculator.
    await step('05-route-compare', async () => {
      const dialog = await planRoute(page, area('osaka-umeda'), area('kyoto-shijo'), { theme });
      await expect(routeCards(dialog).first()).toBeVisible();
      await shot('05a-route-compare');
      const card = directCards(dialog).first();
      const detail = await openDetail(
        page,
        (await card.count()) > 0 ? card : routeCards(dialog).first(),
      );
      const tree = detail.locator('details').first();
      if (
        (await tree.count()) > 0 &&
        !(await tree.evaluate((node) => (node as HTMLDetailsElement).open))
      ) {
        await tree.locator('summary').click();
      }
      await shot('05b-route-detail-fare');
    });

    await step('05c-route-map-picker', async () => {
      await page.goto(url({ module: 'route' }));
      const route = routeDialog(page);
      await route.locator('[data-map-start="from"]').click();
      await route.locator('[data-map-pick="from"] canvas').waitFor({ timeout: 45_000 });
      await shot('05c-route-map-picker', page, 1500);
      await route.locator('[data-map-cancel]').click();
    });

    await step('05d-route-calculator', async () => {
      await openSingleRoute(page, theme);
      const route = routeDialog(page);
      await route.getByRole('button', { name: routeCopy.tickets.heading, exact: true }).click();
      const calc = route.locator('[data-route-calculator]');
      await expect(calc.locator('[data-tickets-calc] [data-fare-total]').first()).toBeVisible();
      await calc.scrollIntoViewIfNeeded();
      await shot('05d-route-calculator');
      await calc.getByRole('button', { name: routeCopy.state.dismiss, exact: true }).click();
    });

    // 06 · Route → ride draft review (Keihan Yodoyabashi → Gion-Shijo), then save it.
    await step('06-route-review', async () => {
      await openSingleRoute(page, theme);
      await recordRoute(page);
      await page.locator('[data-review-leg]').first().scrollIntoViewIfNeeded();
      await shot('06-route-review');
      await confirmRide(page);
    });

    // 07 · Journey: 4 tabs, 50-tick coverage, and station ride entry composer.
    await step('07-journey-record', async () => {
      await page.goto(url({ module: 'journey', view: 'record' }));
      await expect(page.locator('[data-metric="segments"]')).toBeVisible();
      await expect(page.locator('[data-ride-entry]')).toBeVisible();
      await shot('07-journey-record');
    });

    // 08 · Journey footprint tab: lit line segments, then municipalities.
    await step('08-journey-footprint', async () => {
      await page.getByRole('link', { name: nav.footprint, exact: true }).click();
      await expect(page.locator('[data-segment-id][data-lit="true"]').first()).toBeVisible();
      await shot('08a-journey-footprint', page, 1200);
      await page.getByRole('button', { name: atlas.modeMunicipality, exact: true }).click();
      await expect(page.locator('[data-muni-lit="true"]').first()).toBeVisible();
      await shot('08b-journey-municipalities', page, 1200);
    });

    // 09 · Journey vehicles tab: JR West 225 in WebGL.
    await step('09-journey-vehicles', async () => {
      await page.getByRole('link', { name: nav.vehicles, exact: true }).click();
      await page.locator('[data-series-card="sk:vehicle:jp:jr-west-225"]').click();
      const vehicle = page.locator('[data-rolling-stock-stage]');
      await expect(vehicle).toHaveAttribute('data-webgl', 'true');
      await shot('09-journey-vehicles-225', page, 2500);
    });

    // 10 · Journey museum tab: three collected tickets, album, poster.
    await step('10-journey-museum', async () => {
      await page.getByRole('link', { name: nav.museum, exact: true }).click();
      await expect(page.locator('[data-journey-mode]')).toBeVisible();
      for (const [index, template] of COMMEMORATIVE_TEMPLATE_IDS.entries()) {
        await collectTicket(page, template);
        await expect(page.getByTestId('detail-specimen')).toBeVisible();
        await shot(`10${'abc'[index]}-museum-ticket-${template}`);
      }
      await page.getByRole('button', { name: museum.navAlbum, exact: true }).click();
      await expect(page.locator('[data-ticket-card]')).toHaveCount(3);
      await shot('10d-museum-album');
      await page
        .locator('[data-ticket-card*="-jnr-seiji-"]')
        .getByRole('button', { name: museum.openDetail })
        .click();
      await page.getByRole('button', { name: museum.openPoster, exact: true }).click();
      await expect(page.getByTestId('poster-specimen')).toBeVisible();
      await shot('10e-museum-poster', page, 1200);
    });

    // 11 · Profile: full page, settings and storage diagnostics.
    await step('11-profile', async () => {
      await page.goto(url({ module: 'profile' }));
      await expect(page.locator('[data-slot="local-db-status-probe"]')).toBeAttached();
      await shot('11-profile', page, 1200);
    });

    // Mobile 390 × 844.
    await page.setViewportSize({ width: 390, height: 844 });
    await step('12-mobile-atlas-home', async () => {
      await page.goto(url());
      await mapReady();
      await shot('12-mobile-atlas-home', page, 1500);
    });

    await step('13-mobile-atlas-station', async () => {
      await page.goto(url({ station: 'sk:station:kansai:jr-west-osaka' }));
      await mapReady();
      await expect(page.locator('[data-station-actions]')).toBeVisible();
      await shot('13-mobile-atlas-station', page, 1500);
    });

    await step('14-mobile-route-calculator', async () => {
      await openSingleRoute(page, theme);
      await shot('14a-mobile-route-compare');
      const route = routeDialog(page);
      await route.getByRole('button', { name: routeCopy.tickets.heading, exact: true }).click();
      const calc = route.locator('[data-route-calculator]');
      await expect(calc.locator('[data-tickets-calc] [data-fare-total]').first()).toBeVisible();
      await calc.scrollIntoViewIfNeeded();
      await shot('14b-mobile-route-calculator');
    });

    await step('15-mobile-journey-record', async () => {
      await openMissingRouteReview(page, theme);
      const composer = await startBackfill(page);
      await composer.getByRole('checkbox').first().check();
      await page.locator('[data-entry-echo]').scrollIntoViewIfNeeded();
      await shot('15a-mobile-manual');
      await applyBackfill(page);
      await confirmRide(page);
      await page.goto(url({ module: 'journey', view: 'record' }));
      const entry = page.locator('[data-ride-entry]');
      await expect(entry).toBeVisible();
      await entry.scrollIntoViewIfNeeded();
      await shot('15b-mobile-journey-record');
    });

    await step('16-mobile-footprint-museum', async () => {
      await page.getByRole('link', { name: nav.footprint, exact: true }).click();
      await page
        .getByLabel(atlas.modeLine, { exact: true })
        .selectOption('sk:line:kansai:kintetsu-nara');
      await expect(page.locator('[data-segment-id][data-lit="true"]').first()).toBeVisible();
      await shot('16a-mobile-footprint', page, 1200);
      await page.getByRole('link', { name: nav.museum, exact: true }).click();
      await page
        .locator('[data-ticket-card*="-kansai-maroon-"]')
        .getByRole('button', { name: museum.openDetail })
        .click();
      await expect(page.getByTestId('detail-specimen')).toBeVisible();
      await shot('16b-mobile-ticket');
    });

    let otherErrors: string[] = [];
    await step('17-mobile-fallback', async () => {
      const other = await page.context().newPage();
      await other.setViewportSize({ width: 390, height: 844 });
      otherErrors = watchErrors(other);
      await other.goto(url({ module: 'journey' }));
      await expect(storage(other)).toHaveAttribute('data-journey-storage', 'memory-fallback');
      await other.locator('[data-journey-fallback]').scrollIntoViewIfNeeded();
      await shot('17-mobile-fallback', other);
      await other.close();
    });

    await step('18-mobile-hub-kyoto', async () => {
      await page.goto(url({ hub: 'kyoto' }));
      await expect(page.locator('[data-station-explorer]')).toBeVisible({ timeout: 45_000 });
      await shot('18-mobile-hub-kyoto', page, 2500);
    });

    await writeFile(
      resolve(shotDirectory, `observations-${theme}.json`),
      JSON.stringify(
        {
          theme,
          renderer: await renderer(page).catch(() => 'unknown'),
          failures,
          errors: [...errors, ...otherErrors],
          observations,
        },
        null,
        2,
      ),
    );
    expect.soft(failures, 'every screen captured').toEqual([]);
  });
}
