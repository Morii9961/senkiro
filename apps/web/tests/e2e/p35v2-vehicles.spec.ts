import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { FEATURED_VEHICLE_SERIES_IDS } from '@senkiro/rolling-stock/catalog';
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
    if (/\.glb$|draco_/.test(request.url())) {
      requests.push(request.url());
    }
  });
  return requests;
}

test('gallery loads no detail assets, then only the selected high LOD @cross @render', async ({
  page,
}) => {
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
