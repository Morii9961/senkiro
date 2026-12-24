/**
 * P4-S4 · Rail passes in the built app: the list and its terms, the break-even comparison,
 * the coverage map and the two route preferences. Every page has an address of its own, so
 * Back and a reload have to lead to the same place. `SENKIRO_P4_SHOTS=<dir>` also captures
 * each page on a desktop and a phone, light and dark.
 */
import { expect, type Page } from '@playwright/test';
import type { Map as MaplibreMap } from 'maplibre-gl';
import { PASS_COPY } from '../../src/features/passes/pass-messages.ts';
import { collectPageErrors } from './console-errors.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);
const shots = process.env.SENKIRO_P4_SHOTS;
const copy = PASS_COPY['zh-CN'];

const LITE = 'sk:pass:jp:kansai-railway-pass-lite-2';
const JRP = 'sk:pass:jp:japan-rail-pass-ordinary-7';
const station = (name: string) => `sk:station:kansai:${name}`;
const OSAKA_NARA = `date=2026-12-24&from=${station('jr-west-osaka')}&to=${station('kintetsu-kintetsu-nara')}`;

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

const param = (page: Page, name: string) => new URL(page.url()).searchParams.get(name);

/** Every size and theme of the page as it is now; `target` is scrolled to the top. */
async function shot(page: Page, name: string, ready: string, target?: string) {
  if (shots === undefined) {
    return;
  }
  const url = new URL(page.url());
  for (const [size, width, height] of [
    ['desktop', 1440, 900],
    ['mobile', 390, 844],
  ] as const) {
    await page.setViewportSize({ width, height });
    for (const theme of ['light', 'dark']) {
      url.searchParams.set('theme', theme);
      await page.goto(url.href);
      await expect(page.locator(ready).first()).toBeVisible({ timeout: 45_000 });
      await expect(page.locator('[data-map-status]')).toHaveAttribute('data-map-status', 'ready', {
        timeout: 45_000,
      });
      if (target !== undefined) {
        await page
          .locator(target)
          .first()
          .evaluate((element) => {
            let panel = element.parentElement;
            while (panel !== null && !/auto|scroll/.test(getComputedStyle(panel).overflowY)) {
              panel = panel.parentElement;
            }
            const top = element.getBoundingClientRect().top - 16;
            panel?.scrollBy(0, top - panel.getBoundingClientRect().top);
          });
      }
      await page.waitForTimeout(1_500);
      await page.screenshot({ path: `${shots}/${name}-${size}-${theme}.png` });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

test('lists the passes and keeps the terms of one behind an address', async ({ page }) => {
  await page.goto('/?module=journey&lang=zh-CN');
  await page.getByRole('navigation', { name: '通票' }).getByRole('link').click();
  await expect(page).toHaveURL(/view=passes/);
  const rows = page.locator('li[data-pass-id]');
  await expect(rows.first()).toBeVisible();
  // One of the last rows, so that the list is scrolled when the terms take its place.
  const last = rows.last().getByRole('link').first();
  await last.scrollIntoViewIfNeeded();
  await last.press('Enter');
  const heading = page.locator('article[data-pass-id]').getByRole('heading').first();
  await expect(heading).toBeInViewport();
  await expect(heading).toBeFocused();
  await page.goBack();
  await expect(rows.first()).toBeVisible();
  await page.goForward();
  await expect(page.locator('[data-pass-clauses]')).toBeVisible();
  const pass = param(page, 'pass');
  await page.reload();
  await expect(page.locator(`article[data-pass-id="${pass}"]`)).toBeVisible();

  await page.goto('/?module=journey&view=passes&lang=zh-CN');
  await shot(page, 'passes', 'li[data-pass-id]', '[data-pass-view]');
  await page.goto(`/?module=journey&view=passes&pass=${JRP}&lang=zh-CN`);
  await shot(page, 'pass-terms', '[data-pass-clauses]', 'article[data-pass-id]');
});

test('compares a trip with the passes and never turns an unknown amount into 0', async ({
  page,
}) => {
  await page.goto('/?module=journey&view=payback&lang=zh-CN');
  await page.getByRole('button', { name: copy.trip.addRoute }).click();
  const form = page.locator('[data-add-route]');
  const add = async (from: string, to: string, date: string, ticket: string, train: string) => {
    for (const [label, name] of [
      [copy.trip.from, from],
      [copy.trip.to, to],
    ] as const) {
      const input = form.getByRole('combobox', { name: label, exact: true });
      await input.fill(name);
      // The station itself, not the area or the complex it belongs to.
      await page
        .locator(`[role="option"][data-kind="station"]`)
        .filter({ hasText: name })
        .first()
        .click();
    }
    await form.locator('[type="date"]').fill(date);
    await form.locator('[data-ticket-type]').selectOption(ticket);
    await form.locator('[type="submit"]').click();
    const route = form.locator('[data-found-route]').filter({ hasText: train }).first();
    await expect(route).toBeVisible({ timeout: 45_000 });
    const before = await page.locator('[data-trip-entry]').count();
    await route.getByRole('button').click();
    await expect(page.locator('[data-trip-entry]')).toHaveCount(before + 1);
  };
  await add('新大阪（东海道', '京都站（东海道', '2026-12-24', 'ordinary_paper', 'のぞみ');
  // Neither the channel nor the price of the Nozomi ticket is known, so there is no verdict.
  const jrp = page.locator(`[data-option="${JRP}"]`);
  await expect(jrp.locator('[data-saving]')).toHaveAttribute('data-saving', '');
  await expect(jrp).not.toContainText(/(^|\D)0\s*日元/);

  await add('京都河原町', '大阪梅田（阪急', '2026-12-25', 'ic_card', '特急');
  await add('大阪', '京都站（JR', '2026-12-26', 'ic_card', '新快速');
  await expect(page.locator('[data-option="single"]')).toContainText(/[\d,]+\s*日元/);
  const lite = page.locator(`[data-option="${LITE}"]`);
  await expect(lite.locator('[data-saving]')).toHaveAttribute('data-saving', /^-\d+$/);

  // The trip is kept on this device.
  await page.reload();
  await expect(page.locator('[data-trip-entry]')).toHaveCount(3);
  await shot(page, 'payback-trip', '[data-comparison]', '[data-payback="trip"]');
  await shot(page, 'payback-result', '[data-comparison]', '[data-payback="result"]');
  await shot(page, 'payback-unknown', '[data-comparison]', `[data-option="${JRP}"]`);
});

test('keeps the station list open after a quick look at the other field', async ({ page }) => {
  await page.goto('/?module=journey&view=payback&lang=zh-CN');
  await page.getByRole('button', { name: copy.trip.addRoute }).click();
  const form = page.locator('[data-add-route]');
  const from = form.getByRole('combobox', { name: copy.trip.from, exact: true });
  const options = page.locator('[role="option"][data-kind="station"]');
  await from.fill('大阪');
  await expect(options.first()).toBeVisible();
  // In one step, so that the return always comes before the list of the first visit would close.
  await from.evaluate((input: HTMLInputElement) => {
    input.blur();
    input.focus();
  });
  await from.fill('京都');
  await page.waitForTimeout(500);
  await expect(options.filter({ hasText: '京都' }).first()).toBeVisible();
});

test('colours the map by the chosen pass @render', async ({ page }) => {
  await page.goto(`/?view=pass-map&pass=${LITE}&lang=zh-CN`);
  const panel = page.locator('[data-pass-map]');
  await expect(panel).toHaveAttribute('data-pass-map', 'ready');
  await expect(page.locator('[data-map-status]')).toHaveAttribute('data-map-status', 'ready', {
    timeout: 45_000,
  });
  for (const name of ['covered', 'supplement', 'separate', 'unverified'] as const) {
    await expect(panel.locator(`[data-coverage="${name}"]`)).toContainText(copy.map.classes[name]);
  }
  // Drawn, not only listed.
  const drawn = (name: string) =>
    page.evaluate(async (id) => {
      const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
      return map.getLayer(id) === undefined
        ? 0
        : map.queryRenderedFeatures({ layers: [id] }).length;
    }, `sk-pass-${name}`);
  await expect.poll(() => drawn('covered'), { timeout: 45_000 }).toBeGreaterThan(20);
  await expect.poll(() => drawn('supplement')).toBeGreaterThan(5);

  await panel.locator('[data-pass-select]').selectOption(JRP);
  await expect.poll(() => param(page, 'pass')).toBe(JRP);
  await page.goBack();
  await expect(panel.locator('[data-pass-select]')).toHaveValue(LITE);
  await shot(page, 'pass-map', '[data-pass-map="ready"]');
  await page.getByRole('button', { name: copy.map.close }).click();
  await expect(panel).toHaveCount(0);
  expect(param(page, 'pass')).toBeNull();
  await expect.poll(() => drawn('covered')).toBe(0);
});

test('orders routes for luggage and for a pass, and takes one into the comparison', async ({
  page,
}) => {
  await page.goto(`/?module=route&lang=zh-CN&${OSAKA_NARA}`);
  await expect(page.locator('[data-itinerary-id]').first()).toBeVisible({ timeout: 45_000 });
  await page.locator('[data-prefer="luggage"]').focus();
  await page.keyboard.press('Enter');
  const notes = page.locator('[data-luggage]');
  await expect(notes.first()).toContainText(copy.route.luggageWalking);
  const transfers = await notes.evaluateAll((all) =>
    all.map((note) => Number((note as HTMLElement).dataset.luggage)),
  );
  expect(transfers).toEqual([...transfers].sort((a, b) => a - b));
  await shot(page, 'route-luggage', '[data-luggage]', '[data-prefer]');

  await page.locator('[data-prefer="pass"]').click();
  await expect(page.locator('[data-sort-note="pass"]')).toHaveText(copy.route.needPass);
  await page.locator('[data-pass-select]').selectOption(LITE);
  const verdicts = page.locator('[data-pass-verdict]');
  await expect(verdicts.first()).toBeVisible({ timeout: 45_000 });
  // The way to Shin-Osaka is JR, which this pass does not cover.
  await expect(verdicts.first()).toContainText('大阪 → 新大阪');
  await page.reload();
  await expect(verdicts.first()).toBeVisible({ timeout: 45_000 });
  await shot(page, 'route-pass', '[data-pass-verdict]', '[data-prefer]');

  await page.locator('[id$="-toggle"]').first().click();
  await page.locator('[data-add-to-trip]').click();
  await page.getByRole('link', { name: copy.route.openTrip }).click();
  await expect(page).toHaveURL(/view=payback/);
  await expect(page.locator('[data-trip-entry]')).toHaveCount(1);
  await expect(page.locator('[data-comparison]')).toBeVisible({ timeout: 45_000 });
  await page.goBack();
  await expect(verdicts.first()).toBeVisible({ timeout: 45_000 });
});

test('fits a phone in every language', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const lang of ['zh-CN', 'ja', 'en']) {
    for (const [query, ready] of [
      ['module=journey&view=passes', 'li[data-pass-id]'],
      [`module=journey&view=passes&pass=${JRP}`, '[data-pass-clauses]'],
      ['module=journey&view=payback', '[data-payback="result"]'],
      [`view=pass-map&pass=${LITE}`, '[data-pass-map="ready"]'],
      [`module=route&prefer=pass&pass=${LITE}&${OSAKA_NARA}`, '[data-pass-verdict]'],
    ] as const) {
      await page.goto(`/?${query}&lang=${lang}`);
      await expect(page.locator(ready).first()).toBeVisible({ timeout: 45_000 });
      const wide = await page.evaluate(() =>
        [document.documentElement, ...document.querySelectorAll('[role="dialog"], [data-pass-map]')]
          .filter((element) => element.scrollWidth > element.clientWidth + 1)
          .map((element) => element.outerHTML.slice(0, 120)),
      );
      expect(wide, `${lang} ${query}`).toEqual([]);
    }
  }
});
