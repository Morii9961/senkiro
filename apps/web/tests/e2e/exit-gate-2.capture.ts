import { join } from 'node:path';
import { expect, type Locator, type Page, test } from '@playwright/test';
import { surchargeLabel } from '../../src/features/route/route-messages.ts';
import {
  copy,
  directCards,
  fareTotals,
  guideCases,
  kyotoStation,
  openDetail,
  openGuide,
  planRoute,
  routeCards,
  routeDialog,
  shijo,
  shinkansen,
  throughCases,
  umeda,
} from './exit-gate-2-cases.ts';

const output = join('playwright-report', 'p2-w2');
const errorsByPage = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  const errors: string[] = [];
  errorsByPage.set(page, errors);
  page.on('console', (message) => {
    if (message.type() === 'error') {
      errors.push(message.text());
    }
  });
  page.on('pageerror', (error) => errors.push(error.message));
});

test.afterEach(({ page }) => {
  expect(errorsByPage.get(page)).toEqual([]);
});

async function frame(anchor: Locator) {
  await anchor.evaluate((element) => element.scrollIntoView({ block: 'start', inline: 'nearest' }));
}

async function capture(page: Page, name: string, theme: 'dark' | 'light') {
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expect(page.locator('[data-map-status="ready"]')).toBeVisible();
  await expect(page.locator('[data-demo-data]')).toHaveCount(0);
  // Use the map's own disclosure to keep its source list folded while framing each view.
  const attribution = page.locator('.maplibregl-compact-show summary');
  if ((await attribution.count()) > 0) {
    await attribution.press('Enter');
    await expect(attribution).toHaveCount(0);
  }
  await page.screenshot({
    path: join(output, `${name}-${theme}.png`),
    animations: 'disabled',
  });
}

async function expandTopLevel(detail: Locator): Promise<Locator> {
  const tree = detail.locator('[data-fare-tree]');
  for (const button of await tree.locator(':scope > ul > li > div:first-child > button').all()) {
    await button.click();
  }
  return tree;
}

for (const theme of ['dark', 'light'] as const) {
  for (const [name, destination] of [
    ['01-compare-shijo', shijo],
    ['02-compare-kyoto-station', kyotoStation],
  ] as const) {
    test(`${name} ${theme}`, async ({ page }) => {
      const dialog = await planRoute(page, umeda, destination, { theme });
      const comparison = dialog.locator('[data-area-comparison]');
      const families = comparison.locator('[data-service-family]');
      await expect(families).toHaveCount(4);
      await frame(dialog.locator('[data-route-state="results"]'));
      for (const family of await families.all()) {
        await expect(family).toBeInViewport({ ratio: 0.98 });
      }
      await capture(page, name, theme);
    });
  }

  test(`03-fare-tree-expanded ${theme}`, async ({ page }) => {
    const dialog = await planRoute(page, shinkansen.from, shinkansen.to, { theme });
    const detail = await openDetail(page, directCards(dialog).first());
    const tree = detail.locator('[data-fare-tree]');
    await tree.getByRole('button', { name: copy.fare.expandAll }).click();
    await frame(detail.locator('[data-fare-section]'));
    const source = tree.locator('[data-rule-id]').first();
    await expect(source).toBeInViewport();
    await expect(source.getByRole('link', { name: copy.fare.official })).toBeInViewport();
    await capture(page, '03-fare-tree-expanded', theme);
  });

  test(`04a / 04b seats ${theme}`, async ({ page }) => {
    const dialog = await planRoute(page, shinkansen.from, shinkansen.to, { theme });
    const card = directCards(dialog).first();
    const detail = await openDetail(page, card);
    const seatControls = detail.locator('[data-seats]');
    await expect(
      seatControls.getByRole('radio', {
        name: surchargeLabel(copy, 'limited_express_non_reserved'),
      }),
    ).toBeChecked();
    await expect(fareTotals(card)).toHaveAttribute('data-fare-total', '1450');
    await expect(fareTotals(detail)).toHaveAttribute('data-fare-total', '1450');
    await expandTopLevel(detail);
    await frame(seatControls);
    await expect(fareTotals(detail)).toBeInViewport();
    await capture(page, '04a-seats-before', theme);

    await seatControls
      .getByRole('radio', {
        name: surchargeLabel(copy, 'limited_express_reserved'),
      })
      .check();
    await expect(fareTotals(card)).toHaveAttribute('data-fare-total', '3080');
    await expect(fareTotals(detail)).toHaveAttribute('data-fare-total', '3080');
    const tree = detail.locator('[data-fare-tree]');
    const reserved = tree.locator('[data-node-id$=":limited_express_reserved"]');
    const rule = reserved.locator('[data-rule-id]').first();
    if ((await rule.count()) === 0) {
      await reserved.getByRole('button').first().click();
    }
    await frame(seatControls);
    await expect(reserved.locator('[data-amount]').first()).toHaveText('2,500 日元');
    await expect(fareTotals(detail)).toBeInViewport();
    await capture(page, '04b-seats-after', theme);
  });

  for (const [scenario, prefix] of [
    [guideCases[0], '05a'],
    [guideCases[1], '05b'],
  ] as const) {
    test(`${prefix}-guide-${scenario.hub} ${theme}`, async ({ page }) => {
      const { guide } = await openGuide(page, scenario, {
        theme,
        ...(scenario.stepFree ? { sort: 'step_free' } : {}),
      });
      const explorer = guide.locator('[data-station-explorer]');
      await expect(explorer).toHaveAttribute('data-view', '3d');
      await expect(explorer.locator('[data-station-viewport] canvas')).toBeInViewport({
        ratio: 0.98,
      });
      const steps = explorer.locator('[data-station-route-mode] ol');
      await expect(steps.locator('li').first()).toBeInViewport();
      const [routeBox, guideBox] = await Promise.all([
        routeDialog(page).boundingBox(),
        guide.boundingBox(),
      ]);
      if (routeBox === null || guideBox === null) {
        throw new Error('Expected both route and guide panels.');
      }
      expect(routeBox.x + routeBox.width).toBeLessThanOrEqual(guideBox.x);
      await capture(page, `${prefix}-guide-${scenario.hub}`, theme);
    });
  }

  for (const [scenario, prefix] of [
    [throughCases[0], '06a'],
    [throughCases[1], '06b'],
    [throughCases[2], '06c'],
    [throughCases[3], '06d'],
  ] as const) {
    test(`${prefix}-through-${scenario.key} ${theme}`, async ({ page }) => {
      const dialog = await planRoute(page, scenario.from, scenario.to, {
        theme,
        ticket: scenario.ticket,
      });
      const card = directCards(dialog).first();
      await expect(card.locator('[data-operator-id]')).toHaveCount(2);
      const detail = await openDetail(page, card);
      const tree = detail.locator('[data-fare-tree]');
      const base = tree.locator(':scope > ul > [data-node-id^="base:"]');
      await expect(base).toHaveCount(2);
      await base.last().locator(':scope > div:first-child > button').click();
      await frame(detail.locator('[data-leg-kind="ride"]'));
      await expect(detail.locator('[data-through]')).toBeInViewport({ ratio: 0.98 });
      await expect(tree.getByRole('link', { name: copy.fare.official }).first()).toBeInViewport({
        ratio: 0.98,
      });
      for (const amount of await base
        .locator(':scope > div:first-child > span > [data-amount]')
        .all()) {
        await expect(amount).toBeInViewport({ ratio: 0.98 });
      }
      await capture(page, `${prefix}-through-${scenario.key}`, theme);
    });
  }

  test(`07-narrow-390 ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const dialog = await planRoute(page, shinkansen.from, shinkansen.to, { theme });
    const card = routeCards(dialog).first();
    const detail = await openDetail(page, card);
    await frame(card);
    await expect(card.locator('[data-duration]')).toBeInViewport();
    await expect(detail.locator('[data-service-category]')).toBeInViewport();
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(width).toBeLessThanOrEqual(390);
    process.stdout.write(`[p2-w2] 390px ${theme}: document scrollWidth ${width}px\n`);
    await capture(page, '07-narrow-390', theme);
  });
}
