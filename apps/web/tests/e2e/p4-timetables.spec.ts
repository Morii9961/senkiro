/**
 * P4-S13: real trains of Toei and Kobe on the Route page, departures of Fukuoka and Nagoya in the
 * Atlas, read from the real packs below `SENKIRO_PACKS_DIR` (skipped where they are missing).
 * The packs are answered here, so the spec does not depend on how a site mounts them.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { TIMETABLE_CATALOG, type TimetableOperator } from '../../src/modules/timetables/catalog.ts';

const PACKS = process.env.SENKIRO_PACKS_DIR || 'E:/Workteree/SENKIRO-packs';
const SHOTS = process.env.SENKIRO_TIMETABLE_SHOTS;
const fileOf = (operator: TimetableOperator) => {
  const { packId, version } = TIMETABLE_CATALOG[operator].index;
  return join(PACKS, packId, version, 'service.json');
};
const id = (operator: TimetableOperator, name: string) =>
  Object.entries(TIMETABLE_CATALOG[operator].stations).find(([, n]) => n === name)?.[0] ?? '';

test.skip(!existsSync(fileOf('toei')), 'the timetable packs are not installed');

async function servePacks(page: Page) {
  const requested: string[] = [];
  await page.route('**/packs/timetables/**', (route) => {
    const operator = /timetables\/([a-z]+)\//.exec(route.request().url())?.[1] as TimetableOperator;
    requested.push(operator);
    return route.fulfill({
      contentType: 'application/json',
      body: readFileSync(fileOf(operator)),
    });
  });
  return requested;
}

async function shot(page: Page, name: string) {
  if (SHOTS) {
    await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
  }
}

/** Nothing may push the page wider than the screen. */
async function fits(page: Page) {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(0);
}

const kobe = `/?module=route&region=kansai&from=${id('kobe', '新神戸')}&to=${id('kobe', '西神中央')}`;

test('Kobe: next, last and New Year trains as published', async ({ page }) => {
  const requested = await servePacks(page);
  await page.goto(`${kobe}&date=2026-12-28&time=12:00`);
  await expect(page.locator('[data-train="last"]')).toContainText('0:32');
  await expect(page.locator('[data-train="last"]')).toContainText('1:07');
  await expect(page.locator('[data-single-times]')).toBeVisible();
  await expect(page.locator('[data-day-kind="weekday"]')).toBeVisible();
  await expect(page.locator('[data-timetable-source="kobe"]')).toContainText('CC BY 2.1 JP');
  await page.goto(`${kobe}&date=2026-12-30&time=12:00`);
  await expect(page.locator('[data-day-kind="saturday_holiday"]')).toBeVisible();
  await expect(page.locator('[data-new-year="verified"]')).toBeVisible();
  expect(new Set(requested)).toEqual(new Set(['kobe']));
});

test('Toei: chosen in Kanto, with arrival, direction and stops', async ({ page }) => {
  await servePacks(page);
  await page.goto('/?module=route&region=kanto&date=2026-12-28&time=12:03');
  await page.locator('[data-open-timetable]').click();
  await page.locator('[data-timetable-end="from"]').selectOption(id('toei', '押上'));
  await page.locator('[data-timetable-end="to"]').selectOption(id('toei', '浅草橋'));
  await expect(page.locator('[data-train="next"]')).toBeVisible();
  await page.getByLabel('几点以后出发').fill('00:22');
  await page.getByLabel('日期').fill('2026-12-29');
  const next = page.locator('[data-train="next"]');
  await expect(next.locator('time').first()).toHaveAttribute('data-service-time', '24:22:00');
  await expect(next.locator('time').last()).toHaveAttribute('data-service-time', '24:29:00');
  await page.getByLabel('几点以后出发').fill('00:23');
  await expect(page.locator('[data-timetable-state="none-left"]')).toBeVisible();
});

test('Fukuoka and Nagoya: departures by direction from the Atlas search', async ({ page }) => {
  const requested = await servePacks(page);
  await page.goto('/?region=kansai&date=2026-12-28');
  await page.getByRole('link', { name: /SENKIRO Atlas/ }).click();
  await page.locator('[data-atlas-search] input').fill('中洲川端');
  await page.locator(`[data-timetable-station="${id('fukuoka', '中洲川端')}"]`).click();
  await expect(page.locator('[data-board]')).toHaveCount(3);
  await expect(page.locator('[data-timetable-limits="trains"]')).toBeVisible();
  await page.goto(`/?module=atlas&region=kansai&station=${id('nagoya', '栄')}&date=2026-12-28`);
  await expect(page.locator('[data-station-timetable="nagoya"] [data-board]')).toHaveCount(4);
  await expect(page.locator('[data-timetable-limits="boards"]')).toBeVisible();
  await page.goto(`/?module=atlas&region=kansai&station=${id('nagoya', '栄')}&date=2026-12-30`);
  await expect(page.locator('[data-timetable-state="excluded"]')).toBeVisible();
  expect(new Set(requested)).toEqual(new Set(['fukuoka', 'nagoya']));
});

test('without a pack or offline the page says so and keeps its other lookups', async ({ page }) => {
  await page.route('**/packs/timetables/**', (route) => route.abort());
  await page.goto(`${kobe}&date=2026-12-28&time=12:00`);
  await expect(page.locator('[data-timetable-state="unavailable"]')).toBeVisible();
  await expect(page.locator('[data-train-id]')).toHaveCount(0);
  await expect(page.getByRole('radio', { name: '路线与票价' })).toBeEnabled();
  await page.unroute('**/packs/timetables/**');
  await servePacks(page);
  await page.locator('[data-timetable-state="unavailable"] button').click();
  await expect(page.locator('[data-train="next"]')).toBeVisible();
});

for (const theme of ['light', 'dark'] as const) {
  for (const [size, viewport] of [
    ['375', { width: 375, height: 812 }],
    ['1440', { width: 1440, height: 900 }],
  ] as const) {
    test(`layout ${size} ${theme}`, async ({ page }) => {
      await servePacks(page);
      await page.setViewportSize(viewport);
      const lang = size === '375' ? 'ja' : 'en';
      const look = `theme=${theme}&date=2026-12-28`;
      await page.goto(`${kobe}&${look}&time=12:00&pane=full`);
      await expect(page.locator('[data-train="next"]')).toBeVisible();
      await fits(page);
      await shot(page, `kobe-${size}-${theme}`);
      await page.goto(`${kobe}&${look}&time=12:00&pane=full&lang=${lang}`);
      await expect(page.locator('[data-train="next"]')).toBeVisible();
      await page.locator('[data-train-id] summary').first().click();
      await fits(page);
      await shot(page, `kobe-${size}-${theme}-${lang}`);
      const toei = `&from=${id('toei', '新宿')}&to=${id('toei', '神保町')}`;
      await page.goto(`/?module=route&region=kanto&pane=full${toei}&${look}&time=17:30`);
      await page.locator('[data-open-timetable]').click();
      await expect(page.locator('[data-train="next"]')).toBeVisible();
      await fits(page);
      await shot(page, `toei-${size}-${theme}`);
      const jr = 'from=sk:complex:kansai:osaka-umeda&to=sk:complex:kansai:kyoto';
      await page.goto(`/?module=route&region=kansai&pane=full&${jr}&${look}`);
      await expect(page.locator('[data-precision-mark="frequency"]').first()).toBeVisible();
      await fits(page);
      await shot(page, `estimated-${size}-${theme}`);
      for (const [operator, name] of [
        ['fukuoka', '博多'],
        ['nagoya', '栄'],
      ] as const) {
        await page.goto(`/?module=atlas&region=kansai&station=${id(operator, name)}&${look}`);
        await expect(page.locator('[data-board]').first()).toBeVisible();
        await shot(page, `${operator}-${size}-${theme}-top`);
        await page.locator('[data-board] details summary').last().click();
        await fits(page);
        await shot(page, `${operator}-${size}-${theme}`);
      }
    });
  }
}
