/**
 * SENKIRO Route / Tickets UI in a real browser with the DEMO route service (P2-S3). The
 * production build runs with the published Atlas data; only the route engine is replaced
 * by the test scenario injected through `window.__SENKIRO_ROUTE_PREVIEW__`, which the app
 * answers in-page over the frozen Worker protocol and labels as demo data. The real-data
 * Exit Gate 2 E2E belongs to P2-W2.
 *
 * Flow per language: plan (keyboard pickers) → compare (sort tabs) → expand the fare tree →
 * switch seats → open the in-station transfer guide → close it back to the itinerary.
 * Honesty checks (spec §6): no clock time on a frequency plan, transfer allowances say
 * «estimate», an unknown total shows no amount. Every test fails on any console error.
 */
import { expect, type Locator, type Page, test } from '@playwright/test';
import { ROUTE_COPY, surchargeLabel } from '../../src/features/route/route-messages.ts';
import { AREAS, DEMO_ROUTE_SCENARIO, IDS, STATIONS } from '../fixtures/route-scenario.ts';

type Lang = 'zh-CN' | 'ja' | 'en';

const CLOSE: Record<Lang, string> = { 'zh-CN': '关闭', ja: '閉じる', en: 'Close' };
const ROUTE_TITLE = 'SENKIRO Route';
const CLOCK_TIME = /\b\d{1,2}:\d{2}\b/;
const ESTIMATE: Record<Lang, RegExp> = {
  'zh-CN': /换乘预留约 \d+ 分（估算，非实测步行时间）/,
  ja: /乗換の余裕 約 \d+ 分（推定・実測の徒歩時間ではありません）/,
  en: /Transfer allowance about \d+ min \(estimate, not a measured walking time\)/,
};
const YEN: Record<Lang, RegExp> = { 'zh-CN': /日元/, ja: /円/, en: /¥/ };

const collected = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('chrome://juggler/')) {
      errors.push(`console: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  collected.set(page, errors);
  await page.addInitScript((scenario) => {
    Reflect.set(globalThis, '__SENKIRO_ROUTE_PREVIEW__', scenario);
  }, DEMO_ROUTE_SCENARIO);
});

test.afterEach(({ page }) => {
  expect(collected.get(page) ?? []).toEqual([]);
});

const search = (page: Page) => new URL(page.url()).searchParams;
// P3.5-W2: Route is a full page (`main`), no longer the map drawer.
const routeDialog = (page: Page) => page.getByRole('main', { name: ROUTE_TITLE });
const card = (page: Page, id: string) => page.locator(`article[data-itinerary-id="${id}"]`);

async function pick(dialog: Locator, label: string, query: string, kind: string): Promise<void> {
  const input = dialog.getByRole('combobox', { name: label, exact: true });
  await input.fill(query);
  const first = dialog.getByRole('option').first();
  await expect(first).toHaveAttribute('data-kind', kind);
  await input.press('Enter');
}

const QUERIES: Record<Lang, { from: string; to: string }> = {
  'zh-CN': { from: '梅田', to: '四条河原町' },
  ja: { from: 'うめだ', to: 'しじょうかわらまち' },
  en: { from: 'Umeda', to: 'Shijo-Kawaramachi' },
};

const FROM_LABEL: Record<Lang, string> = { 'zh-CN': '出发', ja: '出発', en: 'From' };
const TO_LABEL: Record<Lang, string> = { 'zh-CN': '到达', ja: '到着', en: 'To' };

for (const lang of ['zh-CN', 'ja', 'en'] as const) {
  test(`plan, compare, fare tree, seats and transfer guide (${lang})`, async ({ page }) => {
    const copy = ROUTE_COPY[lang];
    await page.goto(`/?module=route&lang=${lang}`);
    const dialog = routeDialog(page);
    await expect(dialog.locator('[data-demo-data]')).toHaveText(copy.state.demoBanner);

    // Plan: keyboard pickers write only SkIds.
    await pick(dialog, FROM_LABEL[lang], QUERIES[lang].from, 'area');
    await expect.poll(() => search(page).get('from')).toBe(AREAS.umeda);
    await pick(dialog, TO_LABEL[lang], QUERIES[lang].to, 'area');
    await expect.poll(() => search(page).get('to')).toBe(AREAS.shijo);
    await expect(dialog.locator('article[data-itinerary-id]')).toHaveCount(4);

    // Compare: frequency plans never show a departure time.
    expect((await page.locator('body').textContent()) ?? '').not.toMatch(CLOCK_TIME);
    await dialog.getByRole('button', { name: copy.sort.options.cheapest, exact: true }).click();
    await expect.poll(() => search(page).get('sort')).toBe('cheapest');
    await expect(dialog.locator('article[data-itinerary-id]').last()).toHaveAttribute(
      'data-itinerary-id',
      IDS.keihan,
    );
    const keihan = card(page, IDS.keihan);
    await expect(keihan).toContainText(copy.card.fareUnknown);
    await expect(keihan.locator('[data-fare-total]')).toHaveCount(0);
    expect((await keihan.textContent()) ?? '').not.toMatch(YEN[lang]);

    // Expand an itinerary and its fare tree.
    const itinerary = lang === 'en' ? IDS.shinkansen : IDS.jrSubway;
    await card(page, itinerary).getByRole('button', { name: copy.card.expand }).click();
    await expect.poll(() => search(page).get('plan')).toBe(itinerary);
    const detail = dialog.locator(`[data-itinerary-detail="${itinerary}"]`);
    await expect(detail).toContainText(ESTIMATE[lang]);
    expect((await detail.textContent()) ?? '').not.toMatch(CLOCK_TIME);
    await detail.getByRole('button', { name: copy.fare.expandAll }).click();
    await expect(detail.locator('[data-rule-id]').first()).toBeVisible();
    await expect(detail.getByRole('link', { name: copy.fare.official }).first()).toBeVisible();

    // Switch seats: the total and the tree re-price.
    const total = card(page, itinerary).locator('[data-fare-total]');
    const before = await total.getAttribute('data-fare-total');
    if (itinerary === IDS.shinkansen) {
      await detail
        .getByRole('radio', { name: surchargeLabel(copy, 'limited_express_reserved') })
        .check();
    } else {
      await detail.getByRole('checkbox', { name: surchargeLabel(copy, 'a_seat') }).check();
    }
    await expect(total).not.toHaveAttribute('data-fare-total', before ?? '');
    const after = Number(await total.getAttribute('data-fare-total'));
    expect(after).toBeGreaterThan(Number(before));

    // Open the in-station transfer guide (spec §7.2), then close back to the itinerary.
    await detail.getByRole('button', { name: copy.leg.openTour }).first().click();
    await expect.poll(() => search(page).get('hub')).toBe('kyoto');
    expect(search(page).get('stepFree')).toBe('true');
    const hub = page.getByRole('dialog', { name: lang === 'en' ? 'Kyoto' : '京都' });
    const explorer = hub.locator('[data-station-explorer]');
    await expect(explorer).toHaveAttribute('data-route-prefill', 'applied', { timeout: 45_000 });
    await expect(hub.locator('[data-station-route-mode]')).toHaveAttribute(
      'data-station-route-mode',
      'step_free',
    );
    await hub.getByRole('button', { name: CLOSE[lang], exact: true }).first().click();
    await expect.poll(() => search(page).get('hub')).toBeNull();
    expect(search(page).get('hubFrom')).toBeNull();
    expect(search(page).get('plan')).toBe(itinerary);
    await expect(dialog.locator(`[data-itinerary-detail="${itinerary}"]`)).toBeVisible();
  });
}

test('opens the Umeda transfer guide prefilled and step-free', async ({ page }) => {
  const copy = ROUTE_COPY.ja;
  await page.goto(
    `/?module=route&lang=ja&from=${STATIONS.jrShinOsaka}&to=${STATIONS.kawaramachi}&plan=${IDS.umedaTransfer}`,
  );
  const detail = routeDialog(page).locator(`[data-itinerary-detail="${IDS.umedaTransfer}"]`);
  await expect(detail).toContainText(ESTIMATE.ja);
  await detail.getByRole('button', { name: copy.leg.openTour }).click();
  await expect.poll(() => search(page).get('hub')).toBe('umeda');
  expect(search(page).get('hubFrom')).toBe('sk:place:umeda:jr-7-8');
  expect(search(page).get('hubTo')).toBe('sk:place:umeda:hk-1');
  const hub = page.getByRole('dialog', { name: '梅田' });
  await expect(hub.locator('[data-station-explorer]')).toHaveAttribute(
    'data-route-prefill',
    'applied',
    { timeout: 45_000 },
  );
  await expect(hub.locator('[data-station-route-mode]')).toHaveAttribute(
    'data-station-route-mode',
    'step_free',
  );
});

test('fare calculator quotes from the itinerary jump', async ({ page }) => {
  const copy = ROUTE_COPY['zh-CN'];
  await page.goto(`/?module=route&from=${AREAS.umeda}&to=${AREAS.shijo}&plan=${IDS.hankyu}`);
  await routeDialog(page).getByRole('button', { name: copy.fare.openCalculator }).click();
  // P3.5-W2: the lookup opens inside Route and keeps the plan.
  const tickets = routeDialog(page).locator('[data-route-calculator]');
  await expect(tickets.locator('[data-tickets-calc] [data-fare-total]')).toHaveAttribute(
    'data-fare-total',
    '410',
  );
  expect(search(page).get('module')).toBe('route');
  expect(search(page).get('plan')).toBe(IDS.hankyu);
});

test('an old Tickets deep link lands in Route with its stations quoted', async ({ page }) => {
  await page.goto(`/?module=tickets&from=${STATIONS.hankyuUmeda}&to=${STATIONS.kawaramachi}`);
  await expect.poll(() => search(page).get('module')).toBe('route');
  expect(search(page).get('from')).toBe(STATIONS.hankyuUmeda);
  expect(search(page).get('to')).toBe(STATIONS.kawaramachi);
  const lookup = routeDialog(page).locator('[data-legacy-fares]');
  await expect(lookup.locator('[data-tickets-calc] [data-fare-total]')).toHaveAttribute(
    'data-fare-total',
    '410',
  );
});

test('without the demo global, Route uses the published Kansai Worker', async ({ browser }) => {
  const page = await browser.newPage();
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  const workerReady = page.waitForEvent('worker', (worker) => /route\.worker/.test(worker.url()));
  await page.goto(
    `/?module=route&from=${AREAS.umeda}&to=${AREAS.shijo}&date=2026-12-05&ticket=paper`,
  );
  await workerReady;
  const dialog = routeDialog(page);
  await expect(dialog.locator('article[data-itinerary-id]').first()).toBeVisible();
  await expect(dialog.locator('[data-demo-data]')).toHaveCount(0);
  expect(errors).toEqual([]);
  await page.close();
});
