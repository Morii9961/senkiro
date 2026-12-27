/**
 * P4-S8: the trains with a detailed model. Tests that need the real cars are skipped, and say so,
 * on a machine without the packs (`SENKIRO_PACKS_DIR`); the ones about doing without them always run.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { p4Fleet } from '@senkiro/rail-3d-assets/p4-fleet';
import { FLEET_MESSAGES } from '../../src/features/vehicles/fleet-messages.ts';
import { DETAILED_CARS, withoutDetailedCars } from './pack-models.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

const packs = process.env.SENKIRO_PACKS_DIR ?? 'E:/Workteree/SENKIRO-packs';
const trains = {
  'sk:vehicle:jp:jr-east-e235-1000': 'jr-east-e235-1000',
  'sk:vehicle:jp:jr-east-e233-0': 'jr-east-e233-0',
  'sk:vehicle:jp:hankyu-9300': 'hankyu-9300',
  'sk:vehicle:jp:jr-west-225': 'jr-west-225-100',
  'sk:vehicle:jp:jr-east-e259': 'jr-east-e259',
};
const e235 = 'sk:vehicle:jp:jr-east-e235-1000';
const missing = Object.values(trains).filter(
  (pack) => !existsSync(join(packs, 'p4-fleet', pack, p4Fleet[pack]?.version ?? '-')),
);
const NEEDS_PACKS = `no pack of ${missing.join(', ')} in ${packs}`;

const url = (vehicle: string, lang = 'zh-CN') =>
  `/?module=journey&view=vehicles&pane=full&vehicle=${vehicle}&lang=${lang}`;
const stage = (page: Page) => page.locator('[data-pack-stage]');
const simple = (page: Page) => page.locator('[data-rolling-stock-stage]');
const view = (page: Page, id: string) => page.locator(`[data-vehicle-view="${id}"]`);
const car = (page: Page, no: number) => page.locator(`[data-formation-car="${no}"]`);

function watch(page: Page) {
  const seen = { cars: [] as string[], errors: [] as string[] };
  page.on('pageerror', (error) => seen.errors.push(error.message));
  page.on('request', (request) => {
    if (DETAILED_CARS.test(request.url())) {
      seen.cars.push(request.url());
    }
  });
  return seen;
}

test('a train whose model cannot be fetched keeps its simplified body and says so', async ({
  page,
}) => {
  await withoutDetailedCars(page);
  const seen = watch(page);
  for (const lang of ['zh-CN', 'ja', 'en'] as const) {
    await page.goto(url(e235, lang));
    await expect(page.locator('[data-vehicle-model-instead]')).toContainText(
      FLEET_MESSAGES[lang].unavailable,
    );
    await expect(simple(page).locator('canvas')).toBeVisible();
    await expect(stage(page)).toHaveCount(0);
    await expect(view(page, 'saloon')).toHaveCount(0);
    await expect(page.locator('[data-vehicle-formation]')).toHaveCount(0);
  }
  expect(seen.errors).toEqual([]);
});

test('going offline leaves a way to try again', async ({ page }) => {
  await page.route(DETAILED_CARS, (route) => route.abort('internetdisconnected'));
  await page.goto(url(e235));
  const notice = page.locator('[data-vehicle-model-instead]');
  await expect(notice).toContainText(FLEET_MESSAGES['zh-CN'].offline);
  await expect(simple(page).locator('canvas')).toBeVisible();
  await notice.getByRole('button', { name: FLEET_MESSAGES['zh-CN'].retry }).click();
  await expect(notice).toContainText(FLEET_MESSAGES['zh-CN'].offline);
});

test('trains without a detailed model ask for none and offer no empty views', async ({ page }) => {
  const seen = watch(page);
  await page.goto(url('sk:vehicle:jp:shinkansen-n700s'));
  await expect(simple(page).locator('canvas')).toBeVisible();
  await expect(page.locator('[data-vehicle-view]')).toHaveCount(2);
  await view(page, 'seats').click();
  await expect(simple(page)).toHaveCount(0);
  await view(page, 'exterior').click();
  await expect(simple(page)).toBeVisible();
  expect(seen.cars).toEqual([]);
});

test('the stage and its models load only when a modelled train is opened', async ({ page }) => {
  test.skip(missing.length > 0, NEEDS_PACKS);
  const seen = watch(page);
  const scripts: string[] = [];
  page.on('request', (request) => scripts.push(request.url()));
  await page.goto('/?module=journey&view=vehicles');
  await expect(page.locator('[data-series-card]').first()).toBeVisible();
  expect(seen.cars).toEqual([]);
  expect(scripts.filter((s) => /pack-stage/.test(s))).toEqual([]);
  await page.goto(url(e235));
  await expect(stage(page)).toHaveAttribute('data-pack-stage', 'original');
  expect(seen.errors).toEqual([]);
});

test('every modelled train shows its outside, saloon and cab', async ({ page }) => {
  test.skip(missing.length > 0, NEEDS_PACKS);
  test.setTimeout(240_000);
  const seen = watch(page);
  for (const id of Object.keys(trains)) {
    await page.goto(url(id));
    await expect(stage(page)).toHaveAttribute('data-pack-stage', 'original', { timeout: 45_000 });
    for (const name of ['saloon', 'cab', 'exterior']) {
      await view(page, name).click();
      await expect(stage(page)).toHaveAttribute('data-pack-view', name);
      await expect(stage(page).locator('canvas')).toBeVisible();
    }
  }
  expect(seen.errors).toEqual([]);
});

test('the formation, the views and the camera work from the keyboard', async ({ page }) => {
  test.skip(missing.length > 0, NEEDS_PACKS);
  await page.goto(url(e235));
  await expect(stage(page)).toHaveAttribute('data-pack-stage', 'original', { timeout: 45_000 });
  await view(page, 'exterior').focus();
  await page.keyboard.press('Tab');
  await expect(view(page, 'saloon')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(stage(page)).toHaveAttribute('data-pack-view', 'saloon');
  // From the picture through every control below it to the first car, without a trap.
  const reached: string[] = [];
  for (let i = 0; i < 40; i += 1) {
    await page.keyboard.press('Tab');
    const at = await page.evaluate(() => {
      const el = document.activeElement;
      return el?.getAttribute('data-formation-car') ?? el?.tagName ?? '';
    });
    reached.push(at);
    if (at === '1') {
      break;
    }
  }
  expect(reached).toContain('CANVAS');
  expect(reached.at(-1)).toBe('1');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(car(page, 4)).toBeFocused();
  await page.keyboard.press('Space');
  await expect(stage(page)).toHaveAttribute('data-pack-car', /green-4/);
});

test('a phone gets the small file and the original only when asked', async ({ page }) => {
  test.skip(missing.length > 0, NEEDS_PACKS);
  const seen = watch(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(url('sk:vehicle:jp:jr-east-e233-0'));
  await expect(stage(page)).toHaveAttribute('data-pack-stage', 'preview', { timeout: 45_000 });
  expect(seen.cars.filter((u) => u.includes('/p4-fleet/'))).toEqual([]);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
  await stage(page).getByRole('button', { name: /MB/ }).click();
  await expect(stage(page)).toHaveAttribute('data-pack-stage', 'original', { timeout: 45_000 });
});
