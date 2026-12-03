import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { expect, type Locator, test } from '@playwright/test';
import { COMMEMORATIVE_TEMPLATE_IDS } from '@senkiro/contracts';
import {
  applyBackfill,
  atlas,
  collectTicket,
  confirmRide,
  metric,
  museum,
  nav,
  openMissingRouteReview,
  openSingleRoute,
  recordRoute,
  renderer,
  reportPath,
  startBackfill,
  storage,
  watchErrors,
} from './exit-gate-3-cases.ts';

const round = process.env.SENKIRO_CAPTURE_ROUND ?? 'round-1';
const shotDirectory = resolve(reportPath, round);

for (const theme of ['light', 'dark'] as const) {
  test(`14 production viewpoints in ${theme}`, async ({ page }) => {
    test.setTimeout(180_000);
    await mkdir(shotDirectory, { recursive: true });
    const errors = watchErrors(page);
    const observations: unknown[] = [];
    const url = (module: string, params: Record<string, string> = {}) =>
      `/${module}?${new URLSearchParams({ lang: 'zh-CN', theme, ...params })}`;

    async function capture(name: string, target: Locator, view = page) {
      await expect(target).toBeVisible();
      await target.evaluate((node) => node.scrollIntoView({ block: 'center', inline: 'nearest' }));
      await view.evaluate(() => document.fonts.ready);
      const viewport = view.viewportSize();
      const label = `${name}-${viewport?.width}x${viewport?.height}-${theme}.png`;
      const dimensions = await target.evaluate((node) => ({
        viewport: [innerWidth, innerHeight],
        documentScrollWidth: document.documentElement.scrollWidth,
        containerScrollWidth: node.scrollWidth,
        containerClientWidth: node.clientWidth,
        target: node.getBoundingClientRect().toJSON(),
      }));
      await view.screenshot({ path: resolve(shotDirectory, label), animations: 'disabled' });
      observations.push({ label, dimensions });
    }

    await openSingleRoute(page, theme);
    await recordRoute(page);
    await capture('01-route-review', page.locator('[data-review-leg]').first());
    await confirmRide(page);

    await page.goto(url('atlas', { view: 'footprint', line: 'sk:line:kansai:keihan-main' }));
    await expect(page.locator('[data-segment-id][data-lit="true"]').first()).toBeVisible();
    await capture('02-atlas-partial', page.locator('[data-atlas-journey-map]'));
    await page.getByRole('button', { name: atlas.modeMunicipality, exact: true }).click();
    await expect(page.locator('[data-muni-lit="true"]').first()).toBeVisible();
    await capture('04-atlas-municipalities', page.locator('[data-atlas-journey-map]'));

    await page.goto(url('journey'));
    await capture('03-dual-coverage', metric(page, 'segments'));
    await page.getByRole('button', { name: nav.vehicles, exact: true }).click();
    await page.locator('[data-series-card="sk:vehicle:jp:jr-west-225"]').click();
    const vehicle = page.locator('[data-rolling-stock-stage]');
    await expect(vehicle).toHaveAttribute('data-webgl', 'true');
    await expect(vehicle).not.toHaveAttribute('data-renderer', 'static-svg');
    await capture('05-rolling-stock', vehicle);
    const backend = await vehicle.getAttribute('data-renderer');

    await page.goto(url('ticket-museum'));
    for (const [index, template] of COMMEMORATIVE_TEMPLATE_IDS.entries()) {
      await collectTicket(page, template);
      await capture(`0${index + 6}-ticket-${template}`, page.getByTestId('detail-specimen'));
    }
    await page.getByRole('button', { name: museum.navAlbum, exact: true }).click();
    await expect(page.locator('[data-ticket-card]')).toHaveCount(3);
    await capture('09-album', page.locator('[data-ticket-card]').nth(1));
    await page
      .locator('[data-ticket-card*="-jnr-seiji-"]')
      .getByRole('button', { name: museum.openDetail })
      .click();
    await page.getByRole('button', { name: museum.openPoster, exact: true }).click();
    await capture('10-poster', page.getByTestId('poster-specimen'));

    await page.setViewportSize({ width: 390, height: 844 });
    await openMissingRouteReview(page, theme);
    const composer = await startBackfill(page);
    await composer.getByRole('checkbox').first().check();
    await capture('11-mobile-manual', page.locator('[data-entry-echo]'));
    await applyBackfill(page);
    await confirmRide(page);
    await page.getByRole('button', { name: nav.footprint, exact: true }).click();
    await page
      .getByLabel(atlas.modeLine, { exact: true })
      .selectOption('sk:line:kansai:kintetsu-nara');
    await expect(page.locator('[data-segment-id][data-lit="true"]').first()).toBeVisible();
    await capture('12-mobile-footprint', page.locator('[data-atlas-journey-map]'));
    await page.getByRole('button', { name: nav.museum, exact: true }).click();
    await page
      .locator('[data-ticket-card*="-kansai-maroon-"]')
      .getByRole('button', { name: museum.openDetail })
      .click();
    await capture('13-mobile-ticket', page.getByTestId('detail-specimen'));

    const other = await page.context().newPage();
    await other.setViewportSize({ width: 390, height: 844 });
    const otherErrors = watchErrors(other);
    await other.goto(url('journey'));
    await expect(storage(other)).toHaveAttribute('data-journey-storage', 'memory-fallback');
    await expect(other.locator('[data-journey-fallback]')).toHaveAttribute(
      'data-journey-fallback',
      'pool-busy',
    );
    await capture('14-mobile-fallback', other.locator('[data-journey-fallback]'), other);
    await other.close();

    expect(observations).toHaveLength(14);
    expect([...errors, ...otherErrors]).toEqual([]);
    const data = {
      theme,
      backend,
      renderer: await renderer(page),
      observations,
      errors: [...errors, ...otherErrors],
    };
    await writeFile(
      resolve(shotDirectory, `observations-${theme}.json`),
      JSON.stringify(data, null, 2),
    );
  });
}
