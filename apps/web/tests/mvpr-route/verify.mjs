import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { expect as baseExpect, chromium } from '@playwright/test';
import { DEMO_ROUTE_SCENARIO, STATIONS } from '../fixtures/route-scenario.ts';

const url = process.env.SENKIRO_ROUTE_URL ?? 'http://127.0.0.1:27653/';
const out = process.env.SENKIRO_ROUTE_SHOTS;
if (out !== undefined) {
  await mkdir(out, { recursive: true });
}

const expect = baseExpect.configure({ timeout: 15_000 });
const selected = { from: 'sk:station:kansai:jr-west-osaka', to: 'sk:station:kansai:jr-west-kyoto' };
const shinkansen = {
  from: 'sk:station:kansai:jr-central-shinosaka',
  to: 'sk:station:kansai:jr-central-kyoto',
  ticket: 'paper',
};
const areas = {
  from: 'sk:area:kansai:osaka-umeda',
  to: 'sk:area:kansai:kyoto-station',
  ticket: 'paper',
};
const coordinates = { from: [135.49725, 34.70158], to: [135.75876, 34.98562] };
const search = (page, key) => new URL(page.url()).searchParams.get(key);
const detail = (page) => page.locator('[data-itinerary-detail]');
const card = (page) => page.locator('[data-itinerary-id]').first();
const openButton = (page) => card(page).getByRole('button', { name: '展开方案详情' });
const startButton = (page, end) => page.locator(`[data-map-start="${end}"]`);
const pane = (page, end) => page.locator(`[data-map-pick="${end}"]`);
const field = (page, end) =>
  page.locator(`[data-route-planner] form [data-end="${end}"] input`).first();

async function go(page, theme, params = {}) {
  await page.goto(
    new URL(
      '?' +
        new URLSearchParams({
          module: 'route',
          lang: 'zh-CN',
          theme,
          date: '2026-12-05',
          ...params,
        }),
      url,
    ).href,
  );
}

async function take(page, key, theme) {
  const viewport = page.viewportSize();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    viewport.width,
  );
  const state = await page.evaluate(() => ({
    focus: document.activeElement?.textContent?.trim().slice(0, 45) ?? null,
    plan: new URLSearchParams(location.search).get('plan'),
  }));
  process.stdout.write(`${key} ${theme} ${JSON.stringify(state)}\n`);
  if (out !== undefined) {
    await page.screenshot({ path: join(out, `${key}-${theme}.png`) });
  }
}

async function clickCandidate(page, end, touch) {
  const box = pane(page, end);
  await startButton(page, end).click();
  await expect(box.getByRole('heading')).toBeFocused();
  const canvas = box.locator('canvas.maplibregl-canvas');
  await canvas.waitFor();
  await canvas.scrollIntoViewIfNeeded();
  const point = await page.evaluate(async (center) => {
    // The public Atlas E2E seam positions the map. The pick itself is a physical canvas click.
    const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__');
    map.jumpTo({ center, zoom: 14 });
    await new Promise((resolve) => {
      map.once('idle', resolve);
      map.triggerRepaint();
    });
    const target = map.project(center);
    const rect = map.getCanvas().getBoundingClientRect();
    const x = rect.left + target.x;
    const y = rect.top + target.y;
    return { x, y, unobstructed: document.elementFromPoint(x, y) === map.getCanvas() };
  }, coordinates[end]);
  expect(point.unobstructed).toBe(true);
  if (touch) {
    await page.touchscreen.tap(point.x, point.y);
  } else {
    await page.mouse.click(point.x, point.y);
  }
  const station = box.locator(`input[value="${selected[end]}"]`);
  await expect(box.getByRole('radio').first()).toBeVisible();
  await expect(box.locator('[data-map-confirm]')).toBeDisabled();
  await station.check();
  await expect(box.locator('[data-map-confirm]')).toBeEnabled();
  return box;
}

async function openFirst(page, keyboard = false) {
  const button = openButton(page);
  if (keyboard) {
    await button.focus();
    await page.keyboard.press('Enter');
  } else {
    await button.click();
  }
  await expect(detail(page).getByRole('heading', { level: 3 })).toBeFocused();
  await expect(detail(page).getByRole('heading', { level: 3 })).toBeInViewport();
  const id = await card(page).getAttribute('data-itinerary-id');
  await expect(detail(page)).toHaveAttribute('data-itinerary-detail', id);
  expect(search(page, 'plan')).toBe(id);
}

async function realScenarios(page, theme, touch) {
  const prefix = touch ? 'mobile' : 'desktop';
  await go(page, theme);
  await field(page, 'to').fill('京都');
  let box = await clickCandidate(page, 'from', touch);
  expect(search(page, 'from')).toBeNull();
  await box.locator('[data-map-confirm]').scrollIntoViewIfNeeded();
  await take(page, `${prefix}-01-map-origin`, theme);
  await box.locator('[data-map-confirm]').click();
  await expect.poll(() => search(page, 'from')).toBe(selected.from);
  await expect(field(page, 'from')).toBeFocused();
  await expect(field(page, 'to')).toHaveValue('京都');

  box = await clickCandidate(page, 'to', touch);
  if (!touch) {
    await box.locator('[data-map-cancel]').scrollIntoViewIfNeeded();
    await take(page, 'desktop-02-destination-before-cancel', theme);
    await page.keyboard.press('Escape');
  } else {
    await box.locator('[data-map-cancel]').tap();
  }
  await expect(box).toHaveCount(0);
  await expect(startButton(page, 'to')).toBeFocused();
  await expect(field(page, 'to')).toHaveValue('京都');
  expect(search(page, 'to')).toBeNull();
  expect(search(page, 'from')).toBe(selected.from);
  expect(search(page, 'date')).toBe('2026-12-05');

  box = await clickCandidate(page, 'to', touch);
  await box.locator('[data-map-confirm]').click();
  await expect.poll(() => search(page, 'to')).toBe(selected.to);
  await expect(field(page, 'to')).toBeFocused();
  await openFirst(page, !touch);
  await expect(detail(page).locator('[data-leg-kind="ride"]')).toHaveCount(1);
  await expect(detail(page).getByRole('radio', { name: /绿色|Green|Gran\s?Class/i })).toHaveCount(
    0,
  );
  const same = detail(page).locator('[data-ticket-comparison="same"]');
  await expect(same.locator('[data-fare-total]')).toHaveAttribute('data-fare-total', '580');
  if (!touch) {
    await same.scrollIntoViewIfNeeded();
    await take(page, 'desktop-05-same-fare', theme);
  }
  await detail(page).getByRole('button', { name: '收起方案详情' }).click();
  await expect(openButton(page)).toBeFocused();
  await expect(detail(page)).toHaveCount(0);
  expect(search(page, 'plan')).toBeNull();

  box = await clickCandidate(page, 'to', touch);
  await box.locator('[data-map-confirm]').click();
  await expect.poll(() => search(page, 'to')).toBe(selected.to);
  const swap = page
    .locator('[data-route-planner] form > div')
    .first()
    .locator('button[title]')
    .first();
  await swap.click();
  await expect.poll(() => search(page, 'from')).toBe(selected.to);
  expect(search(page, 'to')).toBe(selected.from);

  await go(page, theme, areas);
  await openButton(page).scrollIntoViewIfNeeded();
  if (!touch) {
    await take(page, 'desktop-03-detail-before', theme);
  }
  await openFirst(page, !touch);
  await expect(detail(page).locator('[data-leg-kind="ride"]').first()).toBeVisible();
  await take(page, touch ? 'mobile-02-detail-after' : 'desktop-04-detail-after', theme);

  if (!touch) {
    const paper = detail(page).locator('[data-ticket-method="ordinary_paper"]');
    await expect(paper.locator('[data-fare-total]')).toHaveAttribute('data-fare-total', '1450');
    await expect(
      detail(page).locator('[data-ticket-method="ic_card"] [data-fare-total]'),
    ).toHaveCount(0);
    await detail(page).getByRole('radio', { name: '特急 · 指定席' }).check();
    await expect(paper.locator('[data-fare-total]')).toHaveAttribute('data-fare-total', '3080');
    await expect(detail(page).locator('[data-fare-tree]')).toContainText('已含指定席');
    await detail(page).getByRole('radio', { name: '绿色车厢' }).check();
    await expect(paper.locator('[data-fare-total]')).toHaveAttribute('data-fare-total', '3850');
    await expect(detail(page).getByRole('radio', { name: '特急 · 指定席' })).not.toBeChecked();
    await detail(page).getByRole('button', { name: '费用拆解' }).click();
    await expect(detail(page).getByRole('heading', { name: '费用拆解' })).toBeFocused();
    await take(page, 'desktop-07a-green-total', theme);
    await detail(page).getByRole('button', { name: '全部展开' }).click();
    await expect(detail(page).locator('[data-fare-tree]')).toContainText('另计 Green Car 费用');
    const green = detail(page)
      .locator('[data-fare-tree]')
      .getByText('另计 Green Car 费用', { exact: true });
    await green.scrollIntoViewIfNeeded();
    await take(page, 'desktop-07-green-add-on', theme);
    await expect(detail(page).getByRole('radio', { name: /Gran\s?Class/i })).toHaveCount(0);

    await go(page, theme, { ...shinkansen, date: '2026-12-25' });
    await openFirst(page);
    await expect(detail(page).getByRole('radio', { name: '特急 · 自由席' })).toHaveCount(0);
    await expect(detail(page).getByRole('radio', { name: '特急 · 指定席' })).toBeChecked();
  }

  await go(page, theme, { ...shinkansen, date: '2027-04-01' });
  await openFirst(page);
  const section = detail(page).locator('[data-fare-section]');
  await expect(section.locator('[data-fare-total]')).toHaveCount(0);
  await expect(section.locator('[data-node-status="MISSING_DATA"]')).toBeVisible();
  await expect(section.locator('[data-node-status="OK"]').first()).toContainText('580 日元');
  await expect(section.locator('[data-node-status="MISSING_DATA"] [data-amount]')).toHaveCount(0);
  const failure = section.locator('[data-node-status="MISSING_DATA"]').first();
  await failure.scrollIntoViewIfNeeded();
  await take(page, `${prefix}-08-partial-fare`, theme);

  if (!touch) {
    await go(page, theme, { module: 'tickets', ...selected, ticket: 'paper' });
    await expect(page.locator('[data-tickets-calc] [data-fare-total]')).toHaveAttribute(
      'data-fare-total',
      '580',
    );
    await expect(page.locator('[data-tickets-calc] [data-ticket-comparison]')).toHaveAttribute(
      'data-ticket-comparison',
      'same',
    );
  }
}

async function syntheticDifference(browser, theme) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const scenario = structuredClone(DEMO_ROUTE_SCENARIO);
    const quote = scenario.quotes.find(
      (entry) =>
        entry.originStationId === STATIONS.hankyuUmeda &&
        entry.destinationStationId === STATIONS.kawaramachi &&
        entry.surchargeType === 'none',
    );
    if (quote?.quote.status !== 'OK' || quote.quote.breakdown[0]?.amountYen == null) {
      throw new Error('Expected a priced synthetic fixture');
    }
    const paper = structuredClone(quote);
    paper.ticketType = 'ordinary_paper';
    paper.quote.totalAmountYen += 10;
    paper.quote.breakdown[0].amountYen += 10;
    scenario.quotes.push(paper);
    await page.addInitScript((data) => {
      Reflect.set(globalThis, '__SENKIRO_ROUTE_PREVIEW__', data);
    }, scenario);
    await go(page, theme, {
      module: 'tickets',
      from: STATIONS.hankyuUmeda,
      to: STATIONS.kawaramachi,
    });
    const calculator = page.locator('[data-tickets-calc]');
    await expect(calculator.locator('[data-demo-data]')).toBeVisible();
    await expect(
      calculator.locator('[data-ticket-method="ic_card"] [data-fare-total]'),
    ).toHaveAttribute('data-fare-total', '410');
    await expect(
      calculator.locator('[data-ticket-method="ordinary_paper"] [data-fare-total]'),
    ).toHaveAttribute('data-fare-total', '420');
    const paperRadio = calculator.locator('[data-ticket-method="ordinary_paper"] input');
    await paperRadio.check();
    await expect(paperRadio).toBeChecked();
    await take(page, 'desktop-06-different-fares-synthetic', theme);
  } finally {
    await page.close();
  }
}

const browser = await chromium.launch({
  headless: false,
  args: ['--window-size=1470,1020', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  for (const theme of ['light', 'dark']) {
    for (const touch of [false, true]) {
      const page = await browser.newPage({
        viewport: touch ? { width: 390, height: 844 } : { width: 1440, height: 900 },
        isMobile: touch,
        hasTouch: touch,
        deviceScaleFactor: 1,
      });
      const errors = [];
      page.on('pageerror', (error) => errors.push(error.message));
      try {
        await page.addInitScript(() => Reflect.set(globalThis, '__SENKIRO_ATLAS_DEBUG__', true));
        await realScenarios(page, theme, touch);
        expect(errors).toEqual([]);
      } catch (error) {
        if (out !== undefined) {
          await page.screenshot({
            path: join(out, `failure-${touch ? 'mobile' : 'desktop'}-${theme}.png`),
          });
        }
        throw error;
      } finally {
        await page.close();
      }
    }
    await syntheticDifference(browser, theme);
  }
} finally {
  await browser.close();
}
