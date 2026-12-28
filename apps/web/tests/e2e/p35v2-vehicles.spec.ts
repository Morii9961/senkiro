import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { FEATURED_VEHICLE_SERIES_IDS } from '@senkiro/rolling-stock/catalog';
import { VEHICLES_MESSAGES } from '../../src/features/vehicles/vehicles-messages.ts';
import {
  confirmRide,
  enterRide,
  entry,
  journey,
  nav,
  openEntry,
  pickEntry,
  selectEntryCandidate,
} from './exit-gate-3-cases.ts';
import { DETAILED_CARS, withoutDetailedCars } from './pack-models.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

const gallery = '/?module=journey&view=vehicles';
const keihan = 'sk:vehicle:jp:keihan-8000';
const glb = /\.glb$/;
const decoder = /draco_decoder-.*\.wasm$/;
const stage = '[data-rolling-stock-stage]';

function meshLabel(id: string) {
  const name = id.split(':').at(-1);
  const data = readFileSync(
    new URL(`../../../../packages/rolling-stock/assets/models/${name}.glb`, import.meta.url),
  );
  const doc = JSON.parse(data.toString('utf8', 20, 20 + data.readUInt32LE(12)));
  expect(doc.extensionsRequired).toContain('KHR_draco_mesh_compression');
  expect(data.length).toBeLessThanOrEqual(400_000);
  let triangles = 0;
  for (const mesh of doc.meshes) {
    for (const primitive of mesh.primitives) {
      triangles += doc.accessors[primitive.indices].count / 3;
    }
  }
  expect(triangles).toBeGreaterThan(0);
  return `HIGH · ${triangles}△`;
}

function watchAssets(page: Page) {
  const requests: string[] = [];
  page.on('request', (request) => {
    if (/\.glb$|draco_/.test(request.url()) && !DETAILED_CARS.test(request.url())) {
      requests.push(request.url());
    }
  });
  return requests;
}

test('gallery loads no detail assets, then only the selected high LOD @cross @render', async ({
  page,
}) => {
  await withoutDetailedCars(page);
  const requests = watchAssets(page);
  await page.goto(gallery);
  const cards = page.locator('[data-series-card]');
  await expect(cards).toHaveCount(FEATURED_VEHICLE_SERIES_IDS.length);
  expect(requests).toEqual([]);
  for (const [index, id] of FEATURED_VEHICLE_SERIES_IDS.entries()) {
    await page.locator(`[data-series-card="${id}"]`).click();
    const viewer = page.locator(stage);
    await expect(viewer).toContainText(meshLabel(id));
    await viewer.getByRole('button', { name: '远景' }).click();
    await expect(viewer).toContainText('LOW ·');
    await viewer.getByRole('button', { name: '车头' }).click();
    await expect(viewer).toContainText(meshLabel(id));
    const models = requests.filter((url) => glb.test(url));
    expect(models).toHaveLength(index + 1);
    expect(models[index]).toContain(`/${id.split(':').at(-1)}-`);
    await page.locator('[data-vehicle-back]').click();
  }
});

for (const [label, resource] of [
  ['GLB', glb],
  ['decoder', decoder],
] as const) {
  test(`${label} failure leaves the procedural model interactive @cross @render`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.route(resource, (route) => route.fulfill({ status: 503, body: '' }));
    const failed = page.waitForResponse(resource);
    await page.goto(`${gallery}&vehicle=${keihan}`);
    expect((await failed).status()).toBe(503);
    const viewer = page.locator(stage);
    await expect(viewer.locator('canvas')).toBeVisible();
    await expect(viewer).toContainText('HIGH · 1068△');
    await viewer.getByRole('button', { name: '中景' }).click();
    await expect(viewer).toContainText('MEDIUM ·');
    expect(errors).toEqual([]);
  });
}

test('a late Keihan response cannot replace the next series @cross @render', async ({ page }) => {
  // This is about the simplified bodies; the detailed Keihan 8000 would take their place.
  await withoutDetailedCars(page);
  const delayed = /keihan-8000-.*\.glb$/;
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(delayed, async (route) => {
    await ready;
    await route.continue();
  });
  const pending = page.waitForRequest(delayed);
  await page.goto(`${gallery}&vehicle=${keihan}`, { waitUntil: 'domcontentloaded' });
  await pending;
  const viewer = page.locator(stage);
  await expect(viewer).toContainText('HIGH · 1068△');
  await page.locator('[data-series-next]').click();
  const next = 'sk:vehicle:jp:kintetsu-80000';
  await expect(viewer).toHaveAttribute('data-series-id', next);
  await expect(viewer).toContainText(meshLabel(next));
  // The loader terminates its decoder in finally. Wait through that cleanup and
  // the following frame so the assertion cannot race a stale mesh replacement.
  await page.evaluate(() => {
    const terminate = Worker.prototype.terminate;
    Worker.prototype.terminate = function () {
      terminate.call(this);
      performance.mark('late-decoder-finished');
    };
  });
  const late = page.waitForResponse(delayed);
  release();
  await (await late).finished();
  await page.waitForFunction(
    () => performance.getEntriesByName('late-decoder-finished').length > 0,
  );
  await page.evaluate(
    () =>
      new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
  await expect(viewer).toHaveAttribute('data-series-id', next);
  await expect(viewer).toContainText(meshLabel(next));
});

test('no WebGL retains the SVG without requesting Draco @cross', async ({ page }) => {
  const requests = watchAssets(page);
  await page.addInitScript(() => {
    Reflect.deleteProperty(window, 'WebGLRenderingContext');
    Reflect.deleteProperty(window, 'WebGL2RenderingContext');
  });
  await page.goto(`${gallery}&vehicle=${keihan}`);
  await expect(page.locator('[data-webgl-fallback] svg')).toBeVisible();
  expect(requests).toEqual([]);
});

test('E7 Keihan 8000 accepts a Keihan ride and excludes the JR Kyoto ride @cross @render', async ({
  page,
}) => {
  await openEntry(page);
  await enterRide(page);
  await confirmRide(page);
  await page.getByRole('button', { name: journey.addManualRide, exact: true }).click();
  const form = page.locator('[data-ride-entry]');
  await pickEntry(form, entry.board, 'sk:station:kansai:keihan-yodoyabashi');
  await pickEntry(form, entry.alight, 'sk:station:kansai:keihan-ksj-007141');
  await selectEntryCandidate(form, 'sk:line:kansai:keihan-main');
  await confirmRide(page);

  const vehicles = page.getByRole('link', { name: nav.vehicles, exact: true });
  const keihanCard = page.locator(`[data-series-card="${keihan}"]`);
  await vehicles.click();
  await keihanCard.click();
  const select = page.getByRole('combobox', { name: '选择一条已保存的乘车记录' });
  await expect(select).toHaveValue('');
  await expect(select.locator('option').filter({ hasText: /西大路.*桂川/ })).toHaveCount(0);
  const confirm = page.getByRole('button', { name: '确认为本次实乘车型' });
  await expect(confirm).toBeDisabled();
  const ride = select.locator('option').filter({ hasText: /淀屋桥.*北滨/ });
  await expect(ride).toHaveCount(1);
  const id = await ride.getAttribute('value');
  if (!id) {
    throw new Error('Keihan ride has no saved ID');
  }
  await select.selectOption(id);
  await confirm.click();
  await expect(page.locator('[data-ridden-badge]')).toHaveText('已实乘');
  await expect(confirm).toBeDisabled();

  await page.getByRole('link', { name: nav.journey, exact: true }).click();
  await vehicles.click();
  await keihanCard.click();
  await expect(page.locator('[data-ridden-badge]')).toHaveText('已实乘');
  await expect(select).toHaveValue('');
  await select.selectOption(id);
  await page.getByRole('button', { name: '清除该次记录车型' }).click();
  await expect(page.locator('[data-ridden-badge]')).toHaveText('未确认实乘');
  await expect(select.locator('option').filter({ hasText: /西大路.*桂川/ })).toHaveCount(0);
});

test('E7 localizes vehicle citations and retains the original references @cross @render', async ({
  page,
}) => {
  const copy = [
    {
      lang: 'zh-CN',
      heading: '官方事实来源与许可',
      title: '京阪 8000 系车辆简介（Elegant Saloon）',
      usage: '运营方公开规格，仅引用事实，未使用标志或官方图片。',
      terms: '使用条款',
      original: '来源原文与署名',
    },
    {
      lang: 'ja',
      heading: '公式出典・ライセンス',
      title: '車両紹介 8000系（エレガント・サルーン）',
      usage: '事業者の公開仕様。事実のみを参照し、ロゴや公式画像は使用していません。',
      terms: '利用規約',
      original: '出典の原文とクレジット',
    },
    {
      lang: 'en',
      heading: 'Official sources & license',
      title: 'Keihan 8000 Series vehicle guide (Elegant Saloon)',
      usage: 'Public operator specifications. Facts only. No logos or official images are used.',
      terms: 'Terms of use',
      original: 'Original source and attribution',
    },
  ];
  for (const { lang, heading, title, usage, terms, original } of copy) {
    await page.goto(`${gallery}&vehicle=${keihan}&lang=${lang}`);
    const sources = page.getByRole('region', { name: heading });
    const sourceLink = sources.getByRole('link', { name: title, exact: true });
    await expect(sourceLink).toHaveAttribute(
      'href',
      'https://www.keihan.co.jp/traffic/railfan/vehicle/8000.html',
    );
    const citation = sources
      .getByRole('listitem')
      .filter({ has: page.getByRole('link', { name: title, exact: true }) });
    await expect(citation.getByText(usage, { exact: true })).toBeVisible();
    await expect(citation.getByRole('link', { name: terms, exact: true })).toHaveAttribute(
      'href',
      'https://www.keihan.co.jp/sitepolicy/',
    );
    await citation.getByText(original, { exact: true }).click();
    await expect(
      citation.getByText('京阪電気鉄道 · 車両紹介 8000系（エレガント・サルーン）', { exact: true }),
    ).toBeVisible();
    await expect(
      citation.getByText(
        'Official operator public specifications (facts only; no logos or official images used)',
        { exact: true },
      ),
    ).toBeVisible();
    await expect(
      sources.locator('p').filter({ hasText: /AGPL-3.0-only.*MIT \/ CC BY 4.0/ }),
    ).toBeVisible();
  }
});

test('W6-S6 service filter states Kansai Airport scope across locales, clears cleanly, and stays reachable @cross @render', async ({
  page,
}) => {
  const locales = ['zh-CN', 'ja', 'en'] as const;
  for (const viewport of [
    { width: 1440, height: 900 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(viewport);
    for (const lang of locales) {
      const m = VEHICLES_MESSAGES[lang];
      await page.goto(`${gallery}&pane=full&lang=${lang}`);
      const filter = page.getByRole('combobox', { name: m.serviceFilterLabel });
      await expect(filter).toBeVisible();
      await expect(filter).toHaveValue('');
      const hintId = await filter.getAttribute('aria-describedby');
      expect(hintId).toBeTruthy();
      const hint = page.locator('[data-service-filter-scope]');
      await expect(hint).toHaveAttribute('id', hintId ?? '');
      await expect(hint).toBeVisible();
      await expect(hint).toHaveText(m.serviceFilterScopeHint);
      await expect(page.locator('[data-service-candidates-section]')).toHaveCount(0);

      await filter.focus();
      await expect(filter).toBeFocused();
      await filter.selectOption('jr-west:kanku-rapid');
      const candidates = page.locator('[data-service-candidates-section]');
      await expect(candidates).toBeVisible();
      await expect(candidates.locator('[data-series-card]')).toHaveCount(2);

      await filter.selectOption('');
      await expect(filter).toHaveValue('');
      await expect(page.locator('[data-service-candidates-section]')).toHaveCount(0);
      await expect(page.locator('[data-series-card]')).toHaveCount(
        FEATURED_VEHICLE_SERIES_IDS.length,
      );

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
      const hintBox = await hint.boundingBox();
      const filterBox = await filter.boundingBox();
      expect(hintBox).not.toBeNull();
      expect(filterBox).not.toBeNull();
      if (hintBox && filterBox) {
        expect(hintBox.width).toBeGreaterThan(0);
        expect(hintBox.x + hintBox.width).toBeLessThanOrEqual(viewport.width + 1);
        expect(filterBox.x + filterBox.width).toBeLessThanOrEqual(viewport.width + 1);
      }
    }
  }
});

test('W6-S6 non-airport saved ride leaves service filter unselected and preserves E7 exclusions @cross @render', async ({
  page,
}) => {
  await openEntry(page);
  await enterRide(page);
  await confirmRide(page);

  await page.getByRole('link', { name: nav.vehicles, exact: true }).click();
  const m = VEHICLES_MESSAGES['zh-CN'];
  const filter = page.getByRole('combobox', { name: m.serviceFilterLabel });
  await expect(filter).toHaveValue('');
  await expect(page.locator('[data-service-filter-scope]')).toHaveText(m.serviceFilterScopeHint);
  await expect(page.locator('[data-card-ridden="true"]')).toHaveCount(0);

  await filter.selectOption('jr-west:haruka');
  await expect(page.locator('[data-external-candidates]')).toContainText('271');
  await filter.selectOption('');
  await expect(filter).toHaveValue('');
  await expect(page.locator('[data-card-ridden="true"]')).toHaveCount(0);

  await page.locator(`[data-series-card="${keihan}"]`).click();
  const confirmBox = page.locator('[data-vehicle-confirm-box]');
  await expect(confirmBox).toBeVisible();
  await expect(confirmBox.getByRole('combobox')).toHaveCount(0);
  await expect(confirmBox).toContainText(m.noEligibleRides);
});
