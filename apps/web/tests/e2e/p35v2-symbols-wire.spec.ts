/**
 * P3.5-W5-S1 (Morii round 2, item 2, outside Atlas): line symbols and station-number badges in
 * Route and the vehicle catalogue on the production build, and the line-symbol credits in the
 * Atlas data status. Chromium only.
 *
 * - Route, Kintetsu Osaka-Namba → Kintetsu-Nara: the card's line strip shows the operator's own
 *   Kintetsu mark (served with HTTP 200, or 304 from the cache, and decoded); the ride leg badges Osaka-Namba A01.
 * - Route, Hankyu Umeda → Kyoto-Kawaramachi: the Commons HK mark; Shinkansen falls back to the
 *   SENKIRO strip. No "?" anywhere on the cards or legs.
 * - Vehicle detail (Keihan 8000): the assigned Keihan lines as Commons marks.
 * - Station-first ride entry, JR Kyoto → JR Osaka: the candidate and the chosen leg show the
 *   JR Kyoto Line as its Commons mark; the radio keeps the line text as its name.
 * - Atlas data status: one credit per CC BY / BY-SA file, linked to its Commons page.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { collectPageErrors } from './console-errors.ts';
import { openDetail, planRoute, routeCards, shinkansen, station } from './exit-gate-2-cases.ts';
import { entry, openEntry, pickEntry, selectEntryCandidate } from './exit-gate-3-cases.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

const KINTETSU_NAMBA = station('kintetsu-osaka-namba');
const KINTETSU_NARA = station('kintetsu-kintetsu-nara');
const HANKYU_UMEDA = station('hankyu-osaka-umeda');
const KAWARAMACHI = station('hankyu-kyoto-kawaramachi');

let errors: string[] = [];
let symbolResponses: { url: string; status: number }[] = [];

test.beforeEach(({ page }) => {
  errors = collectPageErrors(page);
  symbolResponses = [];
  page.on('response', (response) => {
    if (response.url().includes('/official-symbols/')) {
      symbolResponses.push({ url: response.url(), status: response.status() });
    }
  });
});

test.afterEach(() => {
  expect(errors).toEqual([]);
  for (const response of symbolResponses) {
    // A mark already in the browser cache is confirmed with 304.
    expect([200, 304], response.url).toContain(response.status);
  }
});

async function expectDecoded(symbol: Locator) {
  const mark = symbol.locator('img').first();
  await expect
    .poll(() => mark.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth))
    .toBeGreaterThan(0);
}

async function expectNoQuestionMark(scope: Locator) {
  for (const symbol of await scope.locator('[data-symbol-source]').all()) {
    await expect(symbol).not.toContainText('?');
  }
}

async function firstCardWithLine(page: Page, dialog: Locator, lineId: string) {
  const card = routeCards(dialog)
    .filter({ has: page.locator(`[data-itinerary-lines] [data-line-id="${lineId}"]`) })
    .first();
  await expect(card).toBeVisible();
  return card;
}

test('Route: official Kintetsu mark on the card, A01 badge on the leg @cross', async ({ page }) => {
  const dialog = await planRoute(page, KINTETSU_NAMBA, KINTETSU_NARA);
  const card = await firstCardWithLine(page, dialog, 'sk:line:kansai:kintetsu-namba');
  const symbol = card.locator(
    '[data-itinerary-lines] [data-line-id="sk:line:kansai:kintetsu-namba"]',
  );
  await expect(symbol).toHaveAttribute('data-symbol-source', 'official');
  await expect(symbol.locator('img')).toHaveAttribute(
    'src',
    /\/official-symbols\/kintetsu\/icon_line_a\.svg$/,
  );
  await expectDecoded(symbol);
  const detail = await openDetail(page, card);
  const namba = detail.locator(
    `[data-leg-station="${KINTETSU_NAMBA}"] [data-station-number="A01"]`,
  );
  await expect(namba.first()).toHaveAttribute('data-symbol-source', 'official');
  await expect(namba.first()).toHaveAccessibleName('站号 A01');
  await expectDecoded(namba.first());
  await expectNoQuestionMark(card);
  await expectNoQuestionMark(detail);
});

test('Route: Commons HK mark for Hankyu, fallback strip for the Shinkansen @cross', async ({
  page,
}) => {
  const hankyu = await planRoute(page, HANKYU_UMEDA, KAWARAMACHI);
  const card = await firstCardWithLine(page, hankyu, 'sk:line:kansai:hankyu-kyoto');
  const symbol = card.locator(
    '[data-itinerary-lines] [data-line-id="sk:line:kansai:hankyu-kyoto"]',
  );
  await expect(symbol).toHaveAttribute('data-symbol-source', 'official');
  await expect(symbol.locator('img')).toHaveAttribute(
    'src',
    /\/official-symbols\/commons\/hankyu\/number-prefix-hankyu-kyoto-line\.svg$/,
  );
  await expectDecoded(symbol);
  await expectNoQuestionMark(card);

  const bullet = await planRoute(page, shinkansen.from, shinkansen.to);
  const shinkansenCard = routeCards(bullet)
    .filter({ has: page.locator('[data-itinerary-lines] [data-line-id*="shinkansen"]') })
    .first();
  const strip = shinkansenCard
    .locator('[data-itinerary-lines] [data-line-id*="shinkansen"]')
    .first();
  await expect(strip).toHaveAttribute('data-symbol-source', 'fallback');
  await expect(strip.locator('img')).toHaveCount(0);
  await expectNoQuestionMark(shinkansenCard);
});

test('Vehicle detail lists the assigned lines as Commons marks @cross', async ({ page }) => {
  await page.goto('/?module=journey&view=vehicles&lang=zh-CN&vehicle=sk:vehicle:jp:keihan-8000');
  const symbols = page.locator('[data-symbol-source][data-line-id^="sk:line:kansai:keihan"]');
  await expect(symbols.first()).toBeVisible({ timeout: 45_000 });
  for (const symbol of await symbols.all()) {
    await expect(symbol).toHaveAttribute('data-symbol-source', 'official');
    await expectDecoded(symbol);
    await expect(symbol).not.toContainText('?');
  }
});

test('Atlas data status credits each CC BY / BY-SA line symbol @cross', async ({ page }) => {
  await page.goto('/?lang=zh-CN');
  await page.getByRole('link', { name: /SENKIRO Atlas/ }).click();
  await page.getByText(/^数据状态 ·/).click();
  const block = page.locator('[data-symbol-credits]');
  await expect(block.getByRole('heading', { name: '线路记号署名' })).toBeVisible();
  const links = block.locator('a[data-symbol-credit]');
  await expect(links.first()).toBeVisible();
  expect(await links.count()).toBeGreaterThan(0);
  for (const link of await links.all()) {
    await expect(link).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    await expect(link).toHaveText(/\.svg$/i);
  }
  for (const line of await block.locator('[data-symbol-credit-group]').all()) {
    await expect(line).toContainText(/^线路记号：Wikimedia Commons，.+，CC BY(-SA)? 4\.0 · /);
  }
});

test('Ride entry: candidate paths and the chosen leg show line symbols @cross', async ({
  page,
}) => {
  const kyotoLine = 'sk:line:kansai:jr-west-kyoto';
  const form = await openEntry(page);
  await pickEntry(form, entry.board, station('jr-west-kyoto'));
  await pickEntry(form, entry.alight, station('jr-west-osaka'));
  const choice = form.locator(`[data-entry-line-ids~="${kyotoLine}"]`).first();
  const symbol = choice.locator(`[data-line-id="${kyotoLine}"]`);
  await expect(symbol).toHaveAttribute('data-symbol-source', 'official');
  await expectDecoded(symbol);
  await expect(choice.getByRole('radio')).toHaveAccessibleName(/京都线/);
  await selectEntryCandidate(form, kyotoLine);
  const leg = form.locator('[data-ride-entry-leg] header');
  await expect(leg.locator(`[data-line-id="${kyotoLine}"]`)).toHaveAttribute(
    'data-symbol-source',
    'official',
  );
  await expectNoQuestionMark(form);
});
