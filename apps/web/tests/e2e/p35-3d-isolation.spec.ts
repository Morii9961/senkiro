import { expect, type Page, test } from '@playwright/test';
import type { RouteWorkerResponse } from '@senkiro/contracts';
import {
  copy,
  openDetail,
  routeCards,
  routeDialog,
  routeUrl,
  shijo,
  umeda,
} from './exit-gate-2-cases.ts';

const corridor = 'shin-okubo-to-shinjuku-yamanote-inner';
const station = 'sk:station:kanto:jr-east-shin-okubo';
const atlas = `/?region=kanto&lang=en&station=${station}`;
const entry = '[data-enter-rail-3d]';
const overlay = '[data-rail-3d-overlay]';
const glbs = /\/assets\/[^/?]+\.glb(?:\?|$)/;
const shinjukuTrackSign = /\/assets\/track-sign-(?!jy16-)[^/]+\.glb$/;
const missingAtlas = /\/assets\/qa-missing-track-atlas\.png$/;
const journey = '/?region=kansai&module=journey&view=record&lang=en';
const eastExit = 'sk:place:shinjuku:jr-east-exit';
const unknownExit = `${atlas}&hub=shinjuku&selection=${encodeURIComponent(eastExit)}&stepFree=true`;

type Results = Extract<
  RouteWorkerResponse,
  { type: 'plan-result' | 'fare-result' | 'quote-result' }
>;

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const NativeWorker = window.Worker;
    const replies: Results[] = [];
    Reflect.set(window, '__SENKIRO_QA_ROUTE_REPLIES__', replies);
    window.Worker = class extends NativeWorker {
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        this.addEventListener('message', ({ data }) => {
          if (['plan-result', 'fare-result', 'quote-result'].includes(data?.type)) {
            replies.push(data as Results);
          }
        });
      }
    };
  });
});

async function visitInApp(page: Page, url: string) {
  // The browser URL is a public entry point. Retain the document, worker and local storage
  // session across each fault so a navigation cannot reset away in-memory contamination.
  const target = new URL(url, page.url()).href;
  await page.evaluate((next) => history.replaceState(history.state, '', next), target);
}

async function takeReplies(page: Page) {
  return page.evaluate(() => {
    const replies = Reflect.get(window, '__SENKIRO_QA_ROUTE_REPLIES__') as Results[];
    return replies.splice(0);
  });
}

async function businessSnapshot(page: Page) {
  await takeReplies(page);
  await visitInApp(page, routeUrl(umeda, shijo, { region: 'kansai' }));
  const dialog = routeDialog(page);
  const cards = routeCards(dialog);
  await expect(dialog.locator('[data-route-state="results"]')).toBeVisible();
  await expect(cards).toHaveCount(12);
  await expect(cards.locator('[data-step-free="null"]').first()).toHaveText('换乘无台阶信息未核实');
  await expect(dialog.locator('[data-demo-data]')).toHaveCount(0);
  const detail = await openDetail(page, cards.first());
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const replies = Reflect.get(window, '__SENKIRO_QA_ROUTE_REPLIES__') as Results[];
        return replies.some(({ type }) => type === 'fare-result');
      }),
    )
    .toBe(true);
  const visibleCards = await cards.evaluateAll((items) =>
    items.map((item) => ({
      id: item.getAttribute('data-itinerary-id'),
      stepFree: item.getAttribute('data-step-free'),
      fare: item.querySelector('[data-fare-total]')?.getAttribute('data-fare-total') ?? null,
      text: item.textContent,
    })),
  );
  await detail.getByRole('button', { name: copy.fare.openOrdinaryFare }).click();
  const quote = dialog.locator('[data-ordinary-fare] [data-quote-status="OK"]');
  await expect(quote).toBeVisible();
  await expect(quote.locator('[data-fare-total]')).toBeVisible();
  const results = await takeReplies(page);
  const plan = results.find((reply) => reply.type === 'plan-result');
  const alternativeFare = results.find((reply) => reply.type === 'fare-result');
  const price = results.find((reply) => reply.type === 'quote-result');
  if (!plan || !alternativeFare || !price) {
    throw new Error('Expected genuine production Worker plan, fare and quote replies.');
  }
  const { computeMs: _elapsed, ...stablePlan } = plan.result;
  expect(stablePlan.status).toBe('OK');
  expect(stablePlan.itineraries.some(({ stepFree }) => stepFree === null)).toBe(true);
  return {
    plan: stablePlan,
    fare: alternativeFare.fare,
    quote: price.quote,
    visibleCards,
    quoteText: await quote.textContent(),
  };
}

async function expectNoRide(page: Page) {
  await visitInApp(page, journey);
  await expect(page.locator('[data-journey-mode]')).toBeVisible();
  await expect(page.locator('[data-journey-empty]')).toBeVisible();
  await expect(page.locator('[data-ride-id]')).toHaveCount(0);
  await expect(page.locator('[data-ride-entry-stage="endpoints"]')).toBeVisible();
  await expect(page.locator('[data-ride-entry-leg]')).toHaveCount(0);
}

async function expectUnknownStepFree(page: Page) {
  await visitInApp(page, unknownExit);
  await expect(page.locator(`[data-shinjuku-exit-blocked="${eastExit}"]`)).toBeVisible();
  await expect(page.locator(`[data-shinjuku-street-exit="${eastExit}"]`)).toHaveCount(0);
  expect(new URL(page.url()).searchParams.get('stepFree')).toBe('true');
}

async function expectKantoUnpriced(page: Page) {
  const url = routeUrl(station, 'sk:station:kanto:jr-east-shinjuku', { region: 'kanto' });
  await takeReplies(page);
  await visitInApp(page, url);
  const dialog = routeDialog(page);
  await expect(dialog.locator('[data-route-state="engine-missing"]')).toBeVisible();
  await expect(dialog.locator('[data-fare-total], [data-itinerary-id]')).toHaveCount(0);
  await dialog.getByRole('radio', { name: copy.tickets.heading }).click();
  await expect(dialog.locator('[data-ordinary-fare]')).toBeVisible();
  await expect(
    dialog.getByRole('button', { name: copy.tickets.submit, exact: true }),
  ).toBeDisabled();
  await expect(dialog.locator('[data-quote-status="OK"], [data-fare-total]')).toHaveCount(0);
  await dialog.getByRole('radio', { name: copy.form.plan, exact: true }).click();
  await expect(dialog.locator('[data-route-state="engine-missing"]')).toBeVisible();
  expect(await takeReplies(page)).toEqual([]);
}

function externalizeTrackAtlas(glb: Buffer): Buffer {
  // Remove only the selected image's embedded buffer view. Rebuild the JSON chunk and
  // keep the original geometry, material references and entire binary chunk intact.
  expect(glb.readUInt32LE(0)).toBe(0x46546c67);
  expect(glb.readUInt32LE(16)).toBe(0x4e4f534a);
  const oldJsonBytes = glb.readUInt32LE(12);
  const gltf = JSON.parse(glb.toString('utf8', 20, 20 + oldJsonBytes)) as {
    images: { name: string; bufferView?: number; uri?: string }[];
  };
  const image = gltf.images.find(({ name }) => name === 'track_canvas');
  if (image?.bufferView === undefined) {
    throw new Error('Shinjuku track sign no longer has its expected embedded track atlas.');
  }
  delete image.bufferView;
  image.uri = 'qa-missing-track-atlas.png';
  const json = Buffer.from(JSON.stringify(gltf));
  const padding = Buffer.alloc((4 - (json.length % 4)) % 4, 0x20);
  const bin = glb.subarray(20 + oldJsonBytes);
  const header = Buffer.from(glb.subarray(0, 20));
  header.writeUInt32LE(json.length + padding.length, 12);
  header.writeUInt32LE(header.length + json.length + padding.length + bin.length, 8);
  return Buffer.concat([header, json, padding, bin]);
}

const faults = [
  'bad_tile',
  'atlas_404',
  'missing_model',
  'version_incompatible',
  'webgl2_unavailable',
  'context_lost',
  'offline',
] as const;

for (const fault of faults) {
  test(`${fault} isolates the 3D failure and preserves Kansai plan/fare/quote`, async ({
    page,
    context,
  }, info) => {
    let intercepted = 0;
    let modelFailed = false;
    let missingAtlasStatus: number | null = null;
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));

    if (fault === 'bad_tile') {
      // This baseline exposes setInjectedFault only inside the built store. Set its existing
      // initial bad_tile value in the isolated browser response. The product files and built
      // files on disk stay byte-for-byte identical, and the real fallback executes.
      await page.route(/\/assets\/index-[^/]+\.js$/, async (route) => {
        const response = await route.fetch();
        const body = await response.text();
        const seam = /injectedFault:null(?=.{0,700}setInjectedFault:)/g;
        if ([...body.matchAll(seam)].length === 1) {
          intercepted += 1;
          await route.fulfill({ response, body: body.replace(seam, 'injectedFault:"bad_tile"') });
        } else {
          await route.fulfill({ response, body });
        }
      });
    } else if (fault === 'atlas_404') {
      // This build has no HTTP building atlas. Expose the real Shinjuku sign texture
      // as a same-origin image in this isolated fixture, then let GLTFLoader request it.
      page.on('response', (response) => {
        if (missingAtlas.test(response.url())) {
          missingAtlasStatus = response.status();
        }
      });
      await page.route(shinjukuTrackSign, async (route) => {
        const response = await route.fetch();
        expect(response.ok()).toBe(true);
        await route.fulfill({
          status: 200,
          contentType: 'model/gltf-binary',
          body: externalizeTrackAtlas(await response.body()),
        });
      });
      await page.route(missingAtlas, async (route) => {
        intercepted += 1;
        await route.fulfill({ status: 404, body: 'QA Track 14 texture atlas missing' });
      });
    } else if (fault === 'missing_model') {
      await page.route(/\/assets\/e235-lead-lod0-[^/]+\.glb$/, async (route) => {
        intercepted += 1;
        await route.fulfill({ status: 404, body: 'QA lead car missing' });
      });
    } else if (fault === 'webgl2_unavailable') {
      await page.addInitScript(() => {
        const native = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (
          this: HTMLCanvasElement,
          type: string,
          ...args: unknown[]
        ) {
          if (type === 'webgl2' && this.matches('[data-rail-3d-canvas]')) {
            return null;
          }
          return Reflect.apply(native, this, [type, ...args]);
        } as typeof native;
      });
    }

    try {
      await page.goto(atlas);
      const before = await businessSnapshot(page);
      await expectNoRide(page);
      await expectUnknownStepFree(page);
      await visitInApp(page, atlas);
      await expect(page.locator(entry)).toBeVisible();

      if (fault === 'offline') {
        await page.route(glbs, async (route) => {
          intercepted += 1;
          await context.setOffline(true);
          await route.abort('internetdisconnected');
        });
      }

      if (fault === 'version_incompatible') {
        await visitInApp(page, `${atlas}&corridor=${corridor}&sceneVersion=qa-incompatible`);
      } else {
        await page.locator(entry).click();
      }
      await expect(page.locator(overlay)).toBeVisible();

      if (fault === 'context_lost') {
        await page.waitForFunction(() => !!Reflect.get(window, '__SENKIRO_RAIL_3D_QA__'));
        const lost = await page.locator('[data-rail-3d-canvas]').evaluate((canvas) => {
          if (!(canvas instanceof HTMLCanvasElement)) {
            return false;
          }
          const extension = canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context');
          extension?.loseContext();
          return extension !== null && extension !== undefined;
        });
        expect(lost).toBe(true);
      }

      if (fault === 'atlas_404') {
        await page.waitForFunction(() => {
          const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_QA__');
          return (
            qa?.getUiState().e235SourceKind === 'glb_draco' ||
            !!document.querySelector('[data-rail-3d-degraded="asset"]')
          );
        });
        await expect.poll(() => missingAtlasStatus).toBe(404);
        expect(intercepted).toBe(1);
        await expect(page.locator('[data-rail-3d-canvas]')).toBeVisible();
      } else if (fault === 'missing_model' || fault === 'offline') {
        if (fault === 'offline') {
          await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
        }
        await expect(page.locator('[data-rail-3d-degraded="asset"]')).toBeVisible();
        expect(intercepted).toBeGreaterThan(0);
        modelFailed = await page.evaluate(() => {
          const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_QA__');
          return qa?.getUiState().e235SourceKind === 'parametric_fallback';
        });
        expect(modelFailed).toBe(true);
      } else {
        await expect(page.locator(`[data-rail-3d-fallback="${fault}"]`)).toBeVisible();
        if (fault === 'bad_tile') {
          expect(intercepted).toBe(1);
        }
      }

      const exitStartedAt = performance.now();
      await page.locator(overlay).locator('[data-rail-3d-exit="atlas"]').click();
      await expect(page.locator(overlay)).toHaveCount(0);
      await expect(page.locator(entry)).toBeVisible();
      const exitAndRestoreMs = performance.now() - exitStartedAt;
      await expectKantoUnpriced(page);
      const after = await businessSnapshot(page);
      expect(after).toEqual(before);
      await expectNoRide(page);
      await expectUnknownStepFree(page);
      expect(errors).toEqual([]);
      await info.attach('fault-isolation', {
        body: JSON.stringify({
          fault,
          intercepted,
          modelFailed,
          missingAtlasStatus,
          exitAndRestoreMs,
          sameKansaiFields: true,
          kantoUnpriced: true,
          noRide: true,
          unknownStepFreePreserved: true,
        }),
        contentType: 'application/json',
      });
    } finally {
      if (fault === 'offline') {
        await context.setOffline(false);
      }
    }
  });
}
