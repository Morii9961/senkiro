/**
 * Exit Gate 2 uses the production Route Worker, its published Kansai graph and fare packs.
 * Browser automation diagnostics are treated separately from app and Worker errors.
 */
import { expect, type Locator, type Page } from '@playwright/test';
import { surchargeLabel } from '../../src/features/route/route-messages.ts';
import { collectPageErrors } from './console-errors.ts';
import {
  copy,
  directCards,
  fareTotals,
  guideCases,
  keihan,
  kyotoStation,
  openDetail,
  openGuide,
  planRoute,
  routeCards,
  routeDialog,
  routeUrl,
  search,
  shijo,
  shinkansen,
  station,
  throughCases,
  umeda,
} from './exit-gate-2-cases.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

const errorsByPage = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  errorsByPage.set(page, collectPageErrors(page));
});

test.afterEach(({ page }) => {
  expect(errorsByPage.get(page)).toEqual([]);
});

const clockTime = /\b\d{1,2}:\d{2}\b/;
const money = /(?:[¥￥]\s*\d|\d[\d,]*\s*(?:日元|円))/;
const estimate = /换乘预留约 \d+ 分（估算，非实测步行时间）/;
const shinkansenCategory = /のぞみ|ひかり|こだま/;

async function expandFareTree(view: Locator): Promise<Locator> {
  const tree = view.locator('[data-fare-tree]');
  await tree.getByRole('button', { name: copy.fare.expandAll }).click();
  const rule = tree.locator('[data-rule-id]').first();
  await expect(rule).toBeVisible();
  await expect(rule.getByText(/^条文\s+\S/)).toBeVisible();
  await expect(rule.getByRole('link', { name: copy.fare.official })).toHaveAttribute(
    'href',
    /^https:\/\//,
  );
  return tree;
}

function expectSorted(values: number[]) {
  expect(values).toEqual([...values].sort((a, b) => a - b));
}

for (const [destination, label] of [
  [shijo, 'Kyoto Shijo'],
  [kyotoStation, 'Kyoto Station'],
] as const) {
  test(`compares four service families to ${label} and applies all sorts @cross`, async ({
    page,
  }) => {
    const dialog = await planRoute(page, umeda, destination);
    const cards = routeCards(dialog);
    await expect(cards).toHaveCount(12);
    await expect(cards.locator('[data-endpoint-differs="true"]').first()).toContainText(/从.+出发/);
    const comparison = dialog.locator('[data-area-comparison]');
    const families = [
      ['jr', /JR西日本.*新快速/],
      ['hankyu', /阪急电铁.*特急/],
      ['keihan', /京阪电气铁道.*特急/],
      ['shinkansen', shinkansenCategory],
    ] as const;
    await expect(comparison.locator('[data-service-family]')).toHaveCount(families.length);
    for (const [family, label] of families) {
      await expect(comparison.locator(`[data-service-family="${family}"]`)).toHaveText(label);
    }
    await expect(comparison).not.toContainText(clockTime);

    for (const sort of ['fastest', 'cheapest', 'fewest_transfers', 'step_free'] as const) {
      const tab = dialog.getByRole('button', { name: copy.sort.options[sort], exact: true });
      await tab.click();
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
      if (sort !== 'fastest') {
        await expect.poll(() => search(page).get('sort')).toBe(sort);
      }
      await expect(cards.first()).toBeVisible();
      const metrics = await cards.evaluateAll((items) =>
        items.map((card) => ({
          time: card.textContent?.includes('按发车间隔估算')
            ? Number(card.querySelector('[data-duration]')?.textContent?.match(/\d+/)?.[0])
            : null,
          fare: card.querySelector('[data-fare-total]')?.getAttribute('data-fare-total') ?? null,
          transfers: Number(
            card.querySelector('[aria-label="运营商"] > li')?.textContent?.match(/\d+/)?.[0] ?? 0,
          ),
          stepFree: card.getAttribute('data-step-free'),
        })),
      );
      expect(metrics.length).toBeGreaterThan(0);
      if (sort === 'fastest') {
        expectSorted(metrics.map(({ time }) => time ?? Infinity));
      } else if (sort === 'cheapest') {
        expectSorted(metrics.map(({ fare }) => (fare === null ? Infinity : Number(fare))));
      } else if (sort === 'fewest_transfers') {
        expectSorted(metrics.map(({ transfers }) => transfers));
      } else {
        expect(metrics.every(({ stepFree }) => stepFree === 'true' || stepFree === 'null')).toBe(
          true,
        );
        expectSorted(
          metrics.map(({ stepFree, transfers }) => (stepFree === 'true' ? 0 : 10) + transfers),
        );
      }
    }
  });
}

for (const scenario of throughCases) {
  test(`${scenario.key} runs through with itemized operator fares @cross`, async ({ page }) => {
    const dialog = await planRoute(page, scenario.from, scenario.to, { ticket: scenario.ticket });
    const card = directCards(dialog).first();
    await expect(card.locator('[data-operator-id]')).toHaveCount(2);
    const total = scenario.amounts.reduce((sum: number, amount) => sum + amount, 0);
    await expect(fareTotals(card)).toHaveAttribute('data-fare-total', String(total));
    const detail = await openDetail(page, card);
    await expect(detail.locator('[data-leg-kind="ride"]')).toHaveCount(1);
    await expect(detail.locator('[data-leg-kind="transfer"]')).toHaveCount(0);
    await expect(detail.locator('[data-through]')).toBeVisible();
    const tree = await expandFareTree(detail);
    const base = tree.locator(':scope > ul > [data-node-id^="base:"]');
    await expect(base).toHaveCount(2);
    await expect(tree.getByText(/^生效日 \d{4}-\d{2}-\d{2}$/).first()).toBeVisible();
    await expect(base.locator(':scope > div:first-child > span > [data-amount]')).toHaveText(
      scenario.amounts.map((amount) => `${amount} 日元`),
    );
  });
}

for (const [label, route, option, initial, selected] of [
  ['Keihan Premium Car', keihan, 'premium_car', 490, 990],
  ['Tokaido Shinkansen reserved seat', shinkansen, 'limited_express_reserved', 1450, 3080],
] as const) {
  test(`${label} reprices the card and fare tree @cross`, async ({ page }) => {
    const dialog = await planRoute(page, route.from, route.to);
    const card = directCards(dialog).first();
    const detail = await openDetail(page, card);
    if (option === 'limited_express_reserved') {
      await expect(
        detail.getByRole('radio', {
          name: surchargeLabel(copy, 'limited_express_non_reserved'),
        }),
      ).toBeChecked();
    }
    const tree = await expandFareTree(detail);
    await expect(fareTotals(card)).toHaveAttribute('data-fare-total', String(initial));
    await expect(fareTotals(detail)).toHaveAttribute('data-fare-total', String(initial));
    const seat = detail.getByRole(option === 'premium_car' ? 'checkbox' : 'radio', {
      name: surchargeLabel(copy, option),
    });
    await seat.check();
    await expect(fareTotals(card)).toHaveAttribute('data-fare-total', String(selected));
    await expect(fareTotals(detail)).toHaveAttribute('data-fare-total', String(selected));
    await expect(tree.locator(`[data-node-id$=":${option}"]`)).toBeVisible();
    const previousSeat =
      option === 'premium_car'
        ? seat.uncheck()
        : detail
            .getByRole('radio', { name: surchargeLabel(copy, 'limited_express_non_reserved') })
            .check();
    await previousSeat;
    await expect(fareTotals(card)).toHaveAttribute('data-fare-total', String(initial));
    await expect(fareTotals(detail)).toHaveAttribute('data-fare-total', String(initial));
    await expect(tree.locator(`[data-node-id$=":${option}"]`)).toHaveCount(0);
  });
}

const ordinaryFrom = station('hankyu-osaka-umeda');
const ordinaryTo = station('hankyu-kyoto-kawaramachi');

test('plans from the shared fields with the ticket type and complete fare breakdown @cross @render', async ({
  page,
}) => {
  await page.goto(routeUrl('', ''));
  const dialog = routeDialog(page);
  const inputs = dialog.getByRole('combobox');
  await expect(inputs).toHaveCount(2);
  await inputs.nth(0).fill('大阪梅田');
  await dialog
    .getByRole('option')
    .and(dialog.locator(`[data-place-id="${ordinaryFrom}"]`))
    .click();
  await inputs.nth(1).fill('京都河原町');
  await dialog
    .getByRole('option')
    .and(dialog.locator(`[data-place-id="${ordinaryTo}"]`))
    .click();
  await expect.poll(() => search(page).get('from')).toBe(ordinaryFrom);
  await expect.poll(() => search(page).get('to')).toBe(ordinaryTo);
  const card = directCards(dialog).filter({ hasText: copy.form.tickets.paper }).first();
  await expect(card).toBeVisible({ timeout: 45_000 });
  await expect(fareTotals(card)).toHaveAttribute('data-fare-total', '410');
  const detail = await openDetail(page, card);
  await expandFareTree(detail);
  await dialog.getByRole('radio', { name: copy.tickets.heading }).click();
  await expect(inputs).toHaveCount(2);
  await expect(inputs.nth(0)).toHaveAttribute('data-place-id', ordinaryFrom);
  await expect(inputs.nth(1)).toHaveAttribute('data-place-id', ordinaryTo);
  await expect(fareTotals(dialog.locator('[data-ordinary-fare]'))).toHaveAttribute(
    'data-fare-total',
    '410',
  );
  await expect(routeCards(dialog)).toHaveCount(0);
});

test('an old Tickets link quotes two published stations in Route with fare sources @cross @render', async ({
  page,
}) => {
  await page.goto(routeUrl(ordinaryFrom, ordinaryTo, { module: 'tickets' }));
  await expect.poll(() => search(page).get('module')).toBe('route');
  expect(search(page).get('from')).toBe(ordinaryFrom);
  expect(search(page).get('to')).toBe(ordinaryTo);
  const dialog = routeDialog(page);
  await expect(dialog.getByRole('combobox')).toHaveCount(2);
  const tickets = dialog.locator('[data-ordinary-fare][data-legacy-fares]');
  const quote = tickets.locator('[data-quote-status="OK"]');
  await expect(quote).toBeVisible({ timeout: 45_000 });
  await expect(fareTotals(quote)).toHaveAttribute('data-fare-total', '410');
  await expect(tickets.locator('[data-demo-data]')).toHaveCount(0);
  const tree = await expandFareTree(quote);
  await expect(tree.getByRole('note', { name: /生效日未登记/ }).first()).toBeVisible();
});

for (const scenario of guideCases) {
  test(`opens the real ${scenario.hub} transfer guide and returns to the same plan @render`, async ({
    page,
  }) => {
    const { guide, detail } = await openGuide(
      page,
      scenario,
      scenario.stepFree ? { sort: 'step_free' } : {},
    );
    const plan = search(page).get('plan');
    expect(plan).toMatch(/^itin-/);
    expect(search(page).get('hub')).toBe(scenario.hub);
    expect(search(page).get('hubFrom')).toMatch(/^sk:place:/);
    expect(search(page).get('hubTo')).toMatch(/^sk:place:/);
    const route = guide.locator('[data-station-route-mode]');
    await expect(route).toHaveAttribute('data-reachable', 'true');
    if (scenario.stepFree) {
      await expect(route).toHaveAttribute('data-station-route-mode', 'step_free');
    }
    await guide.getByRole('button', { name: '关闭', exact: true }).first().click();
    await expect(guide).toBeHidden();
    expect(search(page).get('plan')).toBe(plan);
    expect(search(page).get('hub')).toBeNull();
    await expect(detail.locator('[data-allowance]').first()).toContainText(estimate);
    expect(await detail.textContent()).not.toMatch(clockTime);
  });
}

test('keeps unknown headways and fares honest and rejects Kanto @cross', async ({ page }) => {
  const dialog = await planRoute(page, shinkansen.from, shinkansen.to, {
    ticket: 'ic',
    time: '23:00',
  });
  const card = routeCards(dialog).first();
  await expect(card).toContainText(copy.card.headwayUnknown);
  await expect(card.locator('[data-fare-status="UNSUPPORTED"]')).toContainText(
    copy.card.fareUnknown,
  );
  await expect(fareTotals(card)).toHaveCount(0);
  expect(await card.textContent()).not.toMatch(money);
  const detail = await openDetail(page, card);
  expect(await detail.textContent()).not.toMatch(clockTime);

  await planRoute(page, station('kintetsu-kintetsu-nara'), station('hanshin-ksj-006981'));
  const missing = directCards(dialog)
    .filter({
      has: page.locator('[data-fare-status="MISSING_DATA"]'),
    })
    .first();
  await expect(missing).toContainText(copy.card.fareUnknown);
  await expect(fareTotals(missing)).toHaveCount(0);
  expect(await missing.textContent()).not.toMatch(money);

  await page.goto(routeUrl(umeda, kyotoStation, { region: 'kanto' }));
  await expect(routeDialog(page)).toContainText(/关东预览区暂不支持路线规划/);
  await expect(routeCards(dialog)).toHaveCount(0);
});
