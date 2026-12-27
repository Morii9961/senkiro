/**
 * P4-FIX1: the fullscreen in-station 3D is a modal dialog above the hub drawer, so the drawer's
 * own close button is out of reach. Every hub must still show one close button that the pointer
 * really lands on, at every size, without exit-fullscreen, hide-guide and close overlapping.
 */
import { expect, type Page } from '@playwright/test';
import { APP_HUBS } from '@senkiro/contracts';
import { collectPageErrors } from './console-errors.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';
import { waitForWorld } from './world-3d-cases.ts';

const test = testForSpecFile(import.meta.url);
const errors = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  errors.set(page, collectPageErrors(page));
});

test.afterEach(({ page }) => {
  expect(errors.get(page) ?? []).toEqual([]);
});

const SIZES = [
  [1440, 900],
  [1280, 720],
  [768, 1024],
  [375, 812],
] as const;
const LABELS = { 'zh-CN': '关闭', ja: '閉じる', en: 'Close' } as const;
const exit = (page: Page) => page.locator('[data-station-exit-fullscreen]');
const enter = (page: Page) => page.locator('[data-station-enter-fullscreen]');
const drawer = (page: Page) =>
  page.getByRole('dialog').filter({ has: page.locator('[data-slot="station-explorer"]') });
const close = (page: Page, label: string = LABELS['zh-CN']) =>
  drawer(page).getByRole('button', { name: label, exact: true });

/** The topmost element at the middle of each header button is that button, and none overlap. */
async function expectHeaderReachable(page: Page, where: string, label?: string) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    // One visible close button, not the covered one plus another.
    await expect(close(page, label)).toHaveCount(1);
    const state = await close(page, label).evaluate((button) => {
      const visible = [
        ...document.querySelectorAll('[data-station-explorer] > header button'),
      ].filter((item) => item.checkVisibility());
      const boxes = visible.map((item) => item.getBoundingClientRect());
      return {
        inHeader: visible.includes(button),
        covered: visible.flatMap((item, index) => {
          const { x, y, width, height } = boxes[index] as DOMRect;
          const top = document.elementFromPoint(x + width / 2, y + height / 2);
          return top !== null && item.contains(top) ? [] : [item.outerHTML.slice(0, 80)];
        }),
        overlapping: boxes.some((a, i) =>
          boxes.some(
            (b, j) =>
              i < j &&
              a.left < b.right - 0.5 &&
              b.left < a.right - 0.5 &&
              a.top < b.bottom - 0.5 &&
              b.top < a.bottom - 0.5,
          ),
        ),
        outside: boxes.some((box) => box.left < 0 || box.right > innerWidth),
      };
    });
    expect(state, `${where} ${width}x${height}`).toEqual({
      inHeader: true,
      covered: [],
      overlapping: false,
      outside: false,
    });
  }
}

test('coming from the 3D world, the close button is on top and leads back to the map', async ({
  page,
}) => {
  test.setTimeout(150_000);
  await page.goto('/?region=kanto&corridor=tokyo-core-sandbox');
  await waitForWorld(page);
  // The drawer's «see this platform in 3D» gives way to the header's in one step: never two.
  await page.evaluate(() => {
    Reflect.set(window, '__MOST_WORLD_BUTTONS__', 0);
    new MutationObserver(() => {
      const now = document.querySelectorAll('[data-station-enter-world]').length;
      const most = Number(Reflect.get(window, '__MOST_WORLD_BUTTONS__'));
      Reflect.set(window, '__MOST_WORLD_BUTTONS__', Math.max(most, now));
    }).observe(document.body, { childList: true, subtree: true });
  });
  await page.locator('[data-rail-3d-enter-shinjuku="14"]').click();
  await expect(exit(page)).toBeVisible();
  expect(await page.evaluate(() => Reflect.get(window, '__MOST_WORLD_BUTTONS__'))).toBe(1);
  await expectHeaderReachable(page, 'shinjuku from the world');
  await close(page).click();
  await expect(drawer(page)).toHaveCount(0);
  await expect(page.locator('[data-rail-3d-overlay]')).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get('hub')).toBeNull();
});

for (const hub of APP_HUBS) {
  test(`${hub}: the close button works in fullscreen at every size`, async ({ page }) => {
    await page.goto(`/?hub=${hub}`);
    await enter(page).click();
    await expect(exit(page)).toBeVisible();
    await expectHeaderReachable(page, hub);
    await close(page).click();
    await expect(drawer(page)).toHaveCount(0);
    expect(new URL(page.url()).searchParams.get('hub')).toBeNull();
  });
}

for (const [lang, label] of Object.entries(LABELS)) {
  test(`${lang}: keyboard order ends at close, and Escape only leaves fullscreen`, async ({
    page,
  }) => {
    await page.goto(`/?hub=shinjuku&lang=${lang}`);
    await enter(page).click();
    await expect(exit(page)).toBeFocused();
    await expectHeaderReachable(page, lang, label);

    await page.setViewportSize({ width: 1440, height: 900 });
    await exit(page).focus();
    await page.keyboard.press('Tab');
    await expect(
      page.locator('[data-station-explorer] > header button[aria-expanded]'),
    ).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(close(page, label)).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(exit(page)).toHaveCount(0);
    await expect(enter(page)).toBeFocused();
    // Back in the drawer its own close button is the only one, and it works.
    await expect(close(page, label)).toHaveCount(1);
    await enter(page).click();
    await close(page, label).focus();
    await page.keyboard.press('Enter');
    await expect(drawer(page)).toHaveCount(0);
  });
}

test('the plan behind a borrowed paid area opens over fullscreen and leaves close reachable', async ({
  page,
}) => {
  await page.goto(
    '/?hub=ikebukuro&stepFree=true&hubFrom=sk:place:ikebukuro:jr-east-platform-3-4&hubTo=sk:place:ikebukuro:west-exit-south',
  );
  const notice = page.locator('[data-route-via-paid-area]');
  await expect(notice).toHaveAttribute('data-route-via-paid-area', 'drawn_on_operator_plan', {
    timeout: 30_000,
  });
  await expect(notice).toContainText('东武铁道的站内图画出了这条路线');
  await enter(page).click();
  await expect(exit(page)).toBeVisible();
  const sources = page.getByRole('dialog', { name: '来源', exact: true });
  await notice.getByRole('button', { name: '查看来源' }).click();
  await expect(sources.getByRole('listitem')).toHaveCount(1);
  await sources.getByRole('button', { name: '关闭', exact: true }).click();
  await expect(sources).toHaveCount(0);
  // Escape leaves the sources only, not fullscreen.
  await notice.getByRole('button', { name: '查看来源' }).click();
  await expect(sources).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sources).toHaveCount(0);
  await expect(exit(page)).toBeVisible();
  await expectHeaderReachable(page, 'after the sources');
  await close(page).click();
  await expect(drawer(page)).toHaveCount(0);
});
