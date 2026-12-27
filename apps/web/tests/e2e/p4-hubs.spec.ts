/**
 * P4-S6-F: the ten newer hubs on the production build. Every hub is opened from the map's list,
 * routed between two companies' platforms (also with lifts only), reloaded, and left with Back.
 * Every test fails on any console error or uncaught page error.
 */
import { expect, type Page } from '@playwright/test';
import { collectPageErrors } from './console-errors.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);
const errors = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  errors.set(page, collectPageErrors(page));
});

test.afterEach(({ page }) => {
  expect(errors.get(page) ?? []).toEqual([]);
});

const HUBS = [
  { hub: 'yokohama', name: '横滨', region: 'kanto' },
  { hub: 'tokyo', name: '东京·大手町', region: 'kanto' },
  { hub: 'shinagawa', name: '品川', region: 'kanto' },
  { hub: 'ikebukuro', name: '池袋', region: 'kanto' },
  { hub: 'shibuya', name: '涩谷', region: 'kanto' },
  { hub: 'namba', name: '难波', region: 'kansai' },
  { hub: 'sannomiya', name: '三宫', region: 'kansai' },
  // Outside both atlas regions: opened over the region on screen, here the other one.
  { hub: 'nagoya', name: '名古屋', region: 'kanto' },
  { hub: 'sapporo', name: '札幌', region: 'kansai' },
  { hub: 'hakata', name: '博多', region: 'kansai' },
] as const;

const params = (page: Page) => new URL(page.url()).searchParams;
const explorer = (page: Page) => page.locator('[data-station-explorer]');
const canvas = (page: Page) => page.locator('[data-station-viewport] canvas');
const result = (page: Page) => page.locator('[data-station-route-mode]');

for (const { hub, name, region } of HUBS) {
  test(`${hub}: opens from the list, routes, survives a reload and goes back`, async ({ page }) => {
    await page.goto(`/?region=${region}`);
    await page.getByRole('button', { name: '全部 13 座' }).click();
    await page.getByRole('button', { name: `打开枢纽预览：${name}` }).click();
    await expect(page.getByRole('dialog', { name })).toBeVisible();
    await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
    expect(params(page).get('hub')).toBe(hub);
    // Kansai is the default region and stays out of the URL.
    expect(params(page).get('region') ?? 'kansai').toBe(region);
    // All floors by default, and no internal ID anywhere in the text.
    await expect(
      explorer(page).getByRole('button', { name: '全部楼层', exact: true }),
    ).toHaveAttribute('aria-pressed', 'true');
    expect(await explorer(page).textContent()).not.toMatch(/sk:|ksj-|undefined|null|NaN/);

    // The first platform of the first two stations listed: two companies in every hub.
    const selects = explorer(page).locator('select');
    const [from, to] = await selects
      .first()
      .evaluate((select) =>
        [...select.querySelectorAll('optgroup')]
          .slice(0, 2)
          .map((group) => group.querySelector('option')?.value ?? ''),
      );
    expect(from).toMatch(/platform/);
    expect(to).toMatch(/platform/);
    await selects.nth(0).selectOption(from ?? '');
    await selects.nth(1).selectOption(to ?? '');
    await expect(result(page)).toHaveAttribute('data-station-route-mode', 'standard');
    await expect(result(page)).toHaveAttribute('data-reachable', 'true');
    await explorer(page).getByText('只走电梯', { exact: true }).click();
    await expect(result(page)).toHaveAttribute('data-station-route-mode', 'step_free');
    await expect(result(page)).toHaveAttribute('data-reachable', 'true');
    const steps = result(page).locator('[data-route-step]');
    expect(await steps.count()).toBeGreaterThan(2);
    expect(await steps.allInnerTexts()).not.toContainEqual(expect.stringMatching(/楼梯|自动扶梯/));

    // A floor, then a reload: hub, floor and lifts-only come back from the URL.
    const floor = explorer(page).getByRole('button', { name: '1F', exact: true });
    await floor.click();
    await expect(floor).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => params(page).get('level')).toBe('1F');
    const url = page.url();
    await page.reload();
    await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
    expect(page.url()).toBe(url);
    await expect(floor).toHaveAttribute('aria-pressed', 'true');
    await expect(explorer(page).getByRole('checkbox')).toBeChecked();

    // Back undoes the floor, then lifts-only, then the hub.
    await page.goBack();
    await expect
      .poll(() => [params(page).get('level'), params(page).get('hub')])
      .toEqual([null, hub]);
    await page.goBack();
    await expect(explorer(page).getByRole('checkbox')).not.toBeChecked();
    await page.goBack();
    await expect(page.getByRole('dialog', { name })).toHaveCount(0);
    expect(params(page).get('region') ?? 'kansai').toBe(region);
  });
}

test('the encyclopedia leads into Yokohama by its station and Otemachi on its own floor', async ({
  page,
}) => {
  await page.goto('/?region=kanto&station=sk:station:kanto:jr-east-yokohama');
  await page.locator('[data-enter-hub="yokohama"]').click();
  await expect(page.getByRole('dialog', { name: '横滨' })).toBeVisible();
  expect(params(page).get('station')).toBe('sk:station:kanto:jr-east-yokohama');

  await page.goto('/?region=kanto&complex=sk:complex:kanto:otemachi');
  await page.locator('[data-enter-hub="tokyo"]').click();
  await expect(canvas(page)).toBeVisible({ timeout: 30_000 });
  await expect(explorer(page).getByRole('button', { name: 'B1F', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await explorer(page).getByRole('button', { name: '设施详情' }).click();
  await expect(explorer(page).getByRole('heading', { name: '大手门方向检票口内' })).toBeVisible();
});

test('a lift-only route with an unconfirmed step offers the confirmed way', async ({ page }) => {
  await page.goto(
    '/?hub=nagoya&stepFree=true&hubFrom=sk:place:nagoya:jr-central-platform-2&hubTo=sk:place:nagoya:meitetsu-platform-1',
  );
  const notice = page.locator('[data-route-confirmed-way]');
  await expect(notice).toContainText('过 4 次闸机（这条 2 次）', { timeout: 30_000 });
  await notice.getByRole('button', { name: '查看已核实走法' }).click();
  await expect(notice).toHaveAttribute('data-route-confirmed-way', 'true');
  await expect(result(page).getByText('未核实', { exact: true })).toHaveCount(0);
});

test('a way the model lacks streets for says so, and the plan marks steps within a floor', async ({
  page,
}) => {
  await page.goto(
    '/?hub=shibuya&hubFrom=sk:place:shibuya:jr-east-platform-1-2&hubTo=sk:place:shibuya:tokyo-metro-hikarie-lobby',
  );
  await expect(page.locator('[data-route-via-paid-area="only_way_in_model"]')).toContainText(
    '不代表现实中必须进站',
    { timeout: 30_000 },
  );

  await page.goto('/?hub=ikebukuro&level=B1F');
  await explorer(page).getByRole('button', { name: '平面图', exact: true }).click();
  const steps = page.locator('[data-link-id="sk:link:ikebukuro:west-end-steps"]');
  await expect(steps).toHaveAccessibleName(/台阶/, { timeout: 30_000 });
  await expect(explorer(page).getByRole('region', { name: '图例' })).toContainText('台阶');
  await steps.focus();
  await page.keyboard.press('Enter');
  await expect(steps).toHaveAttribute('aria-pressed', 'true');
});

test('on a phone the open list leaves the map’s own buttons free', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto('/?region=kanto');
  const attribution = page.locator('.maplibregl-ctrl-attrib-button');
  await expect(attribution).toBeVisible({ timeout: 45_000 });
  await page.getByRole('button', { name: '全部 13 座' }).click();
  const list = await page.locator('[data-hub-quick-entry]').boundingBox();
  for (const control of [attribution, page.getByRole('button', { name: /进入东京 3D 沙盘/ })]) {
    const box = await control.boundingBox();
    expect(box).not.toBeNull();
    expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThan(list?.y ?? 0);
    await control.click({ trial: true });
  }
  // The last hub of the list can still be scrolled to and pressed.
  await page.getByRole('button', { name: '打开枢纽预览：博多' }).click();
  await expect(page.getByRole('dialog', { name: '博多' })).toBeVisible();
});
