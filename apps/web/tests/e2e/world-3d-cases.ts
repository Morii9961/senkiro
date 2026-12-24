/** Shared steps for the V3 world: map camera checks, the QA hook and what was fetched. */
import { expect, type Page } from '@playwright/test';
import type { WorldSnapshot } from '@senkiro/world-3d-runtime';
import type { Map as AtlasMap } from 'maplibre-gl';
import type { World3dQaHook } from '../../src/modules/rail-3d/qa-hook.ts';

export const SANDBOX = 'tokyo-core-sandbox';
export const overlay = (page: Page) => page.locator('[data-rail-3d-overlay]');
export const searchParams = (page: Page) => new URL(page.url()).searchParams;

export async function waitForMap(page: Page) {
  await expect(page.locator('[data-map-status]')).toHaveAttribute('data-map-status', 'ready');
  await page.waitForFunction(() => {
    const map = Reflect.get(window, '__SENKIRO_ATLAS_MAP__') as AtlasMap | undefined;
    return map?.loaded() && map.areTilesLoaded() && !map.isMoving();
  });
}

export async function atlasCamera(page: Page) {
  return page.evaluate(() => {
    const map = Reflect.get(window, '__SENKIRO_ATLAS_MAP__') as AtlasMap;
    return {
      center: map.getCenter().toArray(),
      zoom: map.getZoom(),
      bearing: map.getBearing(),
      pitch: map.getPitch(),
    };
  });
}
export type AtlasCamera = Awaited<ReturnType<typeof atlasCamera>>;

export async function cameraDelta(page: Page, before: AtlasCamera) {
  return page.evaluate(({ center, zoom }) => {
    const map = Reflect.get(window, '__SENKIRO_ATLAS_MAP__') as AtlasMap;
    return {
      cssPx: map.project(center).dist(map.project(map.getCenter())),
      zoom: Math.abs(map.getZoom() - zoom),
    };
  }, before);
}

/** The world exists (its controls work); tiles may still be arriving. */
export async function waitForWorld(page: Page) {
  await page.waitForFunction(
    () => (Reflect.get(window, '__SENKIRO_3D_V3_QA__') as World3dQaHook | undefined)?.mounted,
    null,
    { timeout: 60_000 },
  );
}

export async function waitForReady(page: Page) {
  await expect(page.locator('[data-world-3d-ready="true"]')).toBeVisible({ timeout: 90_000 });
}

export async function snapshot(page: Page): Promise<WorldSnapshot> {
  const value = await page.evaluate(() =>
    (Reflect.get(window, '__SENKIRO_3D_V3_QA__') as World3dQaHook | undefined)?.snapshot(),
  );
  if (!value) {
    throw new Error('The V3 world is not mounted.');
  }
  return value;
}

/** Records every `/world-3d/` answer and every page problem from now on. */
export function watch(page: Page) {
  const world: { path: string; status: number; type: string }[] = [];
  const problems: string[] = [];
  const outside: string[] = [];
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.pathname.startsWith('/world-3d/')) {
      world.push({
        path: url.pathname,
        status: response.status(),
        type: response.headers()['content-type'] ?? '',
      });
    }
    if (response.status() >= 400) {
      problems.push(`HTTP ${response.status()} ${url.pathname}`);
    }
  });
  page.on('request', (request) => {
    const { protocol, hostname } = new URL(request.url());
    if (/^https?:$/.test(protocol) && hostname !== '127.0.0.1') {
      outside.push(request.url());
    }
  });
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') {
      problems.push(`console: ${message.text()}`);
    }
  });
  return { world, problems, outside };
}

export async function expectNoOverflow(page: Page, label: string) {
  const { scroll, inner } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }));
  expect(scroll, label).toBeLessThanOrEqual(inner);
}

/** Exhibition Timetable: no rounded corner anywhere on the deck, not only on its panels. */
export async function expectSquareHud(page: Page) {
  const rounded = await page.evaluate(() => {
    const root = document.querySelector('[data-world-3d]');
    const all = root ? [root, ...root.querySelectorAll('*')] : [];
    return {
      checked: all.length,
      rounded: all
        .filter((el) => getComputedStyle(el).borderRadius !== '0px')
        .map((el) => el.outerHTML.slice(0, 120)),
    };
  });
  expect(rounded.checked).toBeGreaterThan(5);
  expect(rounded.rounded).toEqual([]);
}
