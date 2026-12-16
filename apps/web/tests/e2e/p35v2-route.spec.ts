import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import {
  copy,
  fareTotals,
  keihan,
  openDetail,
  planRoute,
  routeCards,
  routeDialog,
  routeUrl,
  search,
  station,
} from './exit-gate-2-cases.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

const hankyuFrom = station('hankyu-osaka-umeda');
const hankyuTo = station('hankyu-kyoto-kawaramachi');

for (const alias of ['/tickets', '/fares']) {
  test(`old ${alias} address keeps the selected stations and quotes in Route @cross`, async ({
    page,
  }) => {
    const params = new URLSearchParams(routeUrl(hankyuFrom, hankyuTo).slice(2));
    params.delete('module');
    await page.goto(`${alias}?${params}`);
    await expect.poll(() => new URL(page.url()).pathname).toBe('/');
    expect(search(page).get('module')).toBe('route');
    expect(search(page).get('from')).toBe(hankyuFrom);
    expect(search(page).get('to')).toBe(hankyuTo);
    const dialog = routeDialog(page);
    const mode = dialog.getByRole('radio', { name: copy.tickets.heading });
    await expect(mode).toBeVisible();
    if (alias === '/fares') {
      await mode.click();
    }
    await expect(mode).toBeChecked();
    await expect(dialog.getByRole('combobox')).toHaveCount(2);
    await expect(fareTotals(dialog.locator('[data-ordinary-fare]'))).toHaveAttribute(
      'data-fare-total',
      '410',
    );
  });
}

test('clears Kansai endpoints when switching to Kanto @cross', async ({ page }) => {
  const dialog = await planRoute(page, hankyuFrom, hankyuTo);
  await page.getByRole('radio', { name: '关东预览区' }).click();
  await expect.poll(() => search(page).get('from')).toBeNull();
  expect(search(page).get('to')).toBeNull();
  await expect(dialog).toContainText(copy.picker.regionCleared);
  await expect(dialog).not.toContainText('sk:');
  for (const input of await dialog.getByRole('combobox').all()) {
    await expect(input).toHaveValue('');
  }
});

test('shows the five Hankyu sources and replaces direction-specific references on swap @cross', async ({
  page,
}) => {
  const dialog = await planRoute(page, hankyuFrom, hankyuTo, { theme: 'light' });
  const card = routeCards(dialog).first();
  const trigger = card.getByRole('button', { name: '数据性质：推导。查看溯源' });
  const provenance = page.getByRole('dialog', { name: '数据溯源' });
  const rows = provenance.getByRole('listitem');
  const sources = [
    ['阪急京都線 停車駅のご案内', 'https://www.hankyu.co.jp/station/pdf/map_railway_kyoto.pdf'],
    ['PRiVACE 時刻表・料金', 'https://www.hankyu.co.jp/privace/info/index.html'],
    ['大阪梅田駅 京都線 平日時刻表', 'https://www.hankyu.co.jp/station/html/HK-01_ky_2_w.html'],
    [
      '大阪梅田駅 京都線 土曜・休日時刻表',
      'https://www.hankyu.co.jp/station/html/HK-01_ky_2_h.html',
    ],
    [
      '国民の祝日について（令和8年・令和9年）',
      'https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html',
    ],
  ] as const;

  const expectFareAndNature = async () => {
    await expect(fareTotals(card)).toHaveAttribute('data-fare-total', '410');
    await expect(card.locator('[data-schedule-precision="frequency"]')).toHaveText(
      copy.card.nature.frequency,
    );
    await expect(provenance.locator('dd[data-tone]')).toHaveText('推导');
    await expect(provenance.getByRole('alert')).toHaveText(
      '此数据为合成或推算数据，不代表官方实时或逐班精确信息。',
    );
  };

  await trigger.click();
  await expectFareAndNature();
  await expect(rows).toHaveCount(sources.length);
  for (const [i, [title, url]] of sources.entries()) {
    await expect(rows.nth(i).getByText(title, { exact: true })).toBeVisible();
    await expect(rows.nth(i).getByRole('link', { name: '打开来源页面' })).toHaveAttribute(
      'href',
      url,
    );
  }

  const forwardId = await card.getAttribute('data-itinerary-id');
  await page.keyboard.press('Escape');
  await dialog.getByRole('button', { name: '交换出发与到达' }).click();
  await expect.poll(() => search(page).get('from')).toBe(hankyuTo);
  await expect(card).not.toHaveAttribute('data-itinerary-id', forwardId ?? '');
  await trigger.click();
  await expectFareAndNature();
  await expect(rows).toHaveCount(sources.length);
  await expect(provenance).not.toContainText('大阪梅田駅 京都線');
  await expect(provenance.getByText('京都河原町駅 平日時刻表', { exact: true })).toBeVisible();
  await expect(
    provenance.getByText('京都河原町駅 土曜・休日時刻表', { exact: true }),
  ).toBeVisible();
  await expect(provenance.getByText(sources[4][0], { exact: true })).toBeVisible();
});

const captureDir = process.env.SENKIRO_P35V2_ROUTE_SHOTS;

async function capture(page: Page, label: string) {
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: resolve(captureDir ?? '', `${label}.png`),
    animations: 'disabled',
  });
}

if (captureDir) {
  const viewports = [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ];
  const biwako = station('keihan-ksj-005954');
  const airport = station('jr-west-ksj-007958');
  const pricedPairs = [
    ['yodoyabashi-gion', keihan.from, keihan.to],
    ['sanjo-biwako', station('kyoto-subway-sanjo-keihan'), biwako],
  ] as const;

  for (const viewport of viewports) {
    for (const theme of ['light', 'dark']) {
      const frame = `${viewport.width}x${viewport.height}-${theme}`;
      test(`capture biwako-airport no-route ${frame}`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(routeUrl(biwako, airport, { theme }));
        const dialog = routeDialog(page);
        const inputs = dialog.getByRole('combobox');
        await expect(inputs.nth(0)).toHaveAttribute('data-place-id', biwako);
        await expect(inputs.nth(1)).toHaveAttribute('data-place-id', airport);
        const outcome = dialog.locator('[data-route-state="no-route"]');
        await expect(outcome).toHaveAttribute('data-plan-status', 'NO_ROUTE');
        await expect(routeCards(dialog)).toHaveCount(0);
        await outcome.scrollIntoViewIfNeeded();
        await capture(page, `biwako-airport-${frame}`);
      });

      for (const [name, from, to] of pricedPairs) {
        test(`capture ${name} ${frame}`, async ({ page }) => {
          await page.setViewportSize(viewport);
          const dialog = await planRoute(page, from, to, { theme });
          const card = routeCards(dialog)
            .filter({ has: page.locator('[data-fare-total]') })
            .first();
          await expect(card).toContainText(copy.form.tickets.paper);
          const detail = await openDetail(page, card);
          const fare = detail.locator('[data-fare-section]');
          const tree = fare.locator('[data-fare-tree]');
          await expect(tree).toBeVisible();
          await tree.getByRole('button', { name: copy.fare.expandAll }).click();
          await expect(tree.getByRole('link', { name: copy.fare.official }).first()).toBeVisible();
          await fare
            .getByRole('heading', { name: copy.fare.heading })
            .evaluate((el) => el.scrollIntoView({ block: 'start' }));
          await capture(page, `${name}-${frame}`);
        });
      }
    }
  }

  test('capture ordinary fare with the shared form and a regional change', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(routeUrl(hankyuFrom, hankyuTo, { theme: 'light', module: 'tickets' }));
    const dialog = routeDialog(page);
    await expect(fareTotals(dialog.locator('[data-legacy-fares]'))).toHaveAttribute(
      'data-fare-total',
      '410',
    );
    await capture(page, 'ordinary-fare-1440x900-light');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(routeUrl(hankyuFrom, hankyuTo, { theme: 'dark', region: 'kanto' }));
    await expect(dialog).toContainText(copy.picker.regionCleared);
    await capture(page, 'cleared-endpoints-390x844-dark');
  });
}
