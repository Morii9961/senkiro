/**
 * Exit Gate 1 (P1-W2): the production build with the PUBLISHED data — `@senkiro/data-kansai`
 * (Kansai + Kanto preview, real PMTiles archives) and the three `@senkiro/data-stations`
 * hubs. No fixture is injected anywhere in this file.
 *
 * Tags: `@cross` runs in every installed browser project, `@render` also runs with the
 * hardware GPU disabled (SwiftShader). Every test fails on any console error or uncaught
 * page error. The map instance is exposed only because each page sets the opt-in
 * `__SENKIRO_ATLAS_DEBUG__` flag before load, so geography is projected to pixels at run
 * time instead of hard-coding coordinates.
 */
import { expect, type Locator, type Page, type TestInfo, test } from '@playwright/test';
import type { Map as MaplibreMap } from 'maplibre-gl';

interface Collected {
  errors: string[];
  requests: string[];
  tiles: { url: string; status: number }[];
}

const collected = new WeakMap<Page, Collected>();

function watch(page: Page): Collected {
  const state: Collected = { errors: [], requests: [], tiles: [] };
  page.on('console', (message) => {
    // Playwright's own Firefox automation layer ("juggler", a chrome:// script, not page
    // code) logs NS_BINDING_ABORTED when a reload cancels an in-flight worker load.
    if (message.type() === 'error' && !message.text().includes('chrome://juggler/')) {
      state.errors.push(`console: ${message.text()}`);
    }
  });
  page.on('pageerror', (error) => state.errors.push(`pageerror: ${error.message}`));
  page.on('request', (request) => state.requests.push(request.url()));
  page.on('response', (response) => {
    if (/\/tiles\/[^/]+\.pmtiles/.test(response.url())) {
      state.tiles.push({ url: response.url(), status: response.status() });
    }
  });
  collected.set(page, state);
  return state;
}

async function prepare(page: Page): Promise<void> {
  watch(page);
  await page.addInitScript(() => {
    Reflect.set(globalThis, '__SENKIRO_ATLAS_DEBUG__', true);
  });
}

test.beforeEach(async ({ page }) => {
  await prepare(page);
});

test.afterEach(({ page }) => {
  expect(collected.get(page)?.errors ?? []).toEqual([]);
});

const KYOTO = 'sk:complex:kansai:kyoto';
const UMEDA = 'sk:complex:kansai:osaka-umeda';
const SHINJUKU = 'sk:complex:kanto:shinjuku';
const SHIJO_KAWARAMACHI = 'sk:complex:kansai:shijo-kawaramachi';
const KAWARAMACHI = 'sk:station:kansai:hankyu-kyoto-kawaramachi';
const GION_SHIJO = 'sk:station:kansai:keihan-gion-shijo';
const KYOTO_MEMBERS = [
  'sk:station:kansai:jr-west-kyoto',
  'sk:station:kansai:jr-central-kyoto',
  'sk:station:kansai:kintetsu-kyoto',
  'sk:station:kansai:kyoto-subway-kyoto',
];
/** Spec §2.3 coordinates of the hubs and of JR Kyoto (label check). */
const UMEDA_CENTER: [number, number] = [135.49725, 34.70158];
const KYOTO_CENTER: [number, number] = [135.75876, 34.98562];
const JR_KYOTO: [number, number] = [135.76104, 34.98568];

function search(page: Page): URLSearchParams {
  return new URL(page.url()).searchParams;
}

const mapStatus = (page: Page) => page.locator('[data-map-status]');

async function mapReady(page: Page): Promise<void> {
  await expect(mapStatus(page)).toHaveAttribute('data-map-status', 'ready', { timeout: 45_000 });
  await page.waitForFunction(() => Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') !== undefined);
  await idle(page);
}

/** Resolves once the map has rendered with every tile loaded. */
async function idle(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
        map.once('idle', () => resolve());
        map.triggerRepaint();
      }),
  );
}

async function jumpTo(page: Page, center: [number, number], zoom: number): Promise<void> {
  await page.evaluate(
    ([lon, lat, z]) => {
      const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
      map.jumpTo({ center: [lon, lat], zoom: z });
    },
    [center[0], center[1], zoom] as const,
  );
  await idle(page);
}

/** Clicks a map-canvas pixel, after proving no shell surface covers it. */
async function clickMap(page: Page, point: { x: number; y: number }): Promise<void> {
  const canvas = page.locator('[data-atlas-map] canvas.maplibregl-canvas');
  const box = await canvas.boundingBox();
  if (box === null) {
    throw new Error('map canvas has no box');
  }
  const x = box.x + point.x;
  const y = box.y + point.y;
  const hit = await page.evaluate(
    ([px, py]) => document.elementFromPoint(px, py)?.classList.contains('maplibregl-canvas'),
    [x, y] as const,
  );
  expect(hit, `map canvas is the top element at ${Math.round(x)},${Math.round(y)}`).toBe(true);
  await page.mouse.click(x, y);
}

async function openAtlasPanel(page: Page): Promise<Locator> {
  await page.getByRole('link', { name: /SENKIRO Atlas/ }).click();
  const panel = page.locator('[data-atlas-panel="ready"]');
  await expect(panel).toBeVisible({ timeout: 45_000 });
  return panel;
}

async function resultIds(panel: Locator, group: 'complex' | 'station'): Promise<string[]> {
  return panel
    .locator(`[data-result-group="${group}"] [data-result-id]`)
    .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-result-id') ?? ''));
}

async function openExplorer(page: Page): Promise<Locator> {
  const explorer = page.locator('[data-station-explorer]');
  await expect(explorer).toBeVisible({ timeout: 45_000 });
  return explorer;
}

async function webglInfo(page: Page, testInfo: TestInfo) {
  const info = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (gl === null) {
      return { webgl2: false, renderer: null as string | null };
    }
    const debug = gl.getExtension('WEBGL_debug_renderer_info');
    return {
      webgl2: true,
      renderer: debug ? String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)) : null,
    };
  });
  const software = /swiftshader|llvmpipe|software|basic render/i.test(info.renderer ?? '');
  testInfo.annotations.push({
    type: 'webgl',
    description: `${testInfo.project.name} · ${info.webgl2 ? 'webgl2' : 'no webgl2'} · ${info.renderer ?? '?'} · ${software ? 'software' : 'hardware'}`,
  });
  process.stdout.write(
    `[exit-gate-1] ${testInfo.project.name} WebGL: ${JSON.stringify({ ...info, software })}\n`,
  );
  return { ...info, software };
}

// ── 1 · Search anti-merge on the real data ───────────────────────────────────────────

test.describe('search keeps complexes and standalone stations apart', () => {
  test('大阪 / 梅田 / 京都 / 河原町 / 祇園四条 on the published Kansai data @cross', async ({
    page,
  }) => {
    await page.goto('/');
    const panel = await openAtlasPanel(page);
    const box = panel.getByRole('searchbox');

    await box.fill('大阪');
    await expect(panel.locator(`[data-result-id="${UMEDA}"]`)).toBeVisible();
    expect(await resultIds(panel, 'complex')).toEqual(
      expect.arrayContaining([
        UMEDA,
        'sk:complex:kansai:osaka-namba',
        'sk:complex:kansai:shin-osaka',
      ]),
    );
    await expect(
      panel.locator('[data-result-id="sk:station:kansai:jr-west-osaka"] [data-membership]'),
    ).toHaveAttribute('data-membership', UMEDA);

    await box.fill('梅田');
    await expect(panel.locator(`[data-result-id="${UMEDA}"]`)).toBeVisible();
    expect(await resultIds(panel, 'complex')).toEqual([UMEDA]);
    const umedaMemberships = await panel
      .locator('[data-result-group="station"] [data-membership]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-membership')));
    expect(umedaMemberships.length).toBeGreaterThanOrEqual(5);
    expect(new Set(umedaMemberships)).toEqual(new Set([UMEDA]));

    await box.fill('京都');
    await expect(panel.locator(`[data-result-id="${KYOTO}"]`)).toBeVisible();
    expect(await resultIds(panel, 'complex')).toEqual([KYOTO]);
    await expect(
      panel.locator(`[data-result-id="${KAWARAMACHI}"] [data-membership]`),
    ).toHaveAttribute('data-membership', SHIJO_KAWARAMACHI);

    for (const [term, station] of [
      ['河原町', KAWARAMACHI],
      ['祇園四条', GION_SHIJO],
    ] as const) {
      await box.fill(term);
      await expect(panel.locator(`[data-result-id="${station}"]`)).toBeVisible();
      expect(await resultIds(panel, 'complex')).toEqual([SHIJO_KAWARAMACHI]);
      await expect(
        panel.locator(`[data-result-id="${station}"] [data-membership]`),
      ).toHaveAttribute('data-membership', SHIJO_KAWARAMACHI);
    }

    // Opening the Kyoto complex lists exactly its four stations, never Kawaramachi / Gion-Shijo.
    await box.fill('京都');
    await panel.locator(`[data-result-id="${KYOTO}"]`).click();
    await expect.poll(() => search(page).get('complex')).toBe(KYOTO);
    const entry = page.locator('[data-atlas-entry="complex"]');
    const members = await entry
      .locator('[data-entry-section="members"] [data-station-link]')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-station-link')));
    expect(members).toEqual(KYOTO_MEMBERS);
    await expect(entry.locator(`[data-excluded-station="${KAWARAMACHI}"]`)).toBeVisible();
    await expect(entry.locator(`[data-excluded-station="${GION_SHIJO}"]`)).toBeVisible();
  });
});

// ── 2 · Anti-merge explanations in three languages (contract §7.2) ───────────────────

test.describe('exclusion reasons follow the UI language', () => {
  for (const [lang, kawaramachiWord] of [
    ['zh-CN', '东北'],
    ['ja', '北東'],
    ['en', 'northeast'],
  ] as const) {
    test(`Kyoto complex reasons in ${lang} @cross`, async ({ page }) => {
      await page.goto(`/?lang=${lang}&complex=${KYOTO}`);
      const entry = page.locator('[data-atlas-entry="complex"]');
      await expect(entry).toBeVisible({ timeout: 45_000 });
      const reasons = entry.locator('[data-exclusion-reason]');
      await expect(reasons).toHaveCount(5);
      const locales = await reasons.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute('data-reason-locale')),
      );
      expect(new Set(locales)).toEqual(new Set([lang]));
      await expect(
        entry.locator(`[data-excluded-station="${KAWARAMACHI}"] [data-exclusion-reason]`),
      ).toContainText(kawaramachiWord);
      if (lang !== 'zh-CN') {
        // No simplified-Chinese explanation left in the ja / en UI.
        const texts = (await reasons.allTextContents()).join(' ');
        expect(texts).not.toMatch(/[东严站复]/u);
      }
    });
  }
});

// ── 3 · Real PMTiles ──────────────────────────────────────────────────────────────────

test.describe('real PMTiles archive', () => {
  test('loads /tiles/kansai-rail.pmtiles by range and renders its layers @cross @render', async ({
    page,
  }, testInfo) => {
    await page.goto('/?lang=en');
    await mapReady(page);
    await expect(page.locator('[data-atlas-map]')).toHaveAttribute('data-atlas-source', 'pmtiles');
    const tiles = collected.get(page)?.tiles ?? [];
    const kansai = tiles.filter((t) => t.url.endsWith('/tiles/kansai-rail.pmtiles'));
    expect(kansai.length).toBeGreaterThan(0);
    expect(kansai.every((t) => t.status === 206)).toBe(true);

    await jumpTo(page, UMEDA_CENTER, 12);
    const counts = await page.evaluate(() => {
      const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
      const source = map.getStyle().sources['sk-rail'];
      return {
        sourceType: source?.type,
        sourceUrl: source !== undefined && 'url' in source ? source.url : null,
        segments: map.querySourceFeatures('sk-rail', { sourceLayer: 'rail_segments' }).length,
        stations: map.querySourceFeatures('sk-rail', { sourceLayer: 'rail_stations' }).length,
        complexes: map.querySourceFeatures('sk-rail', { sourceLayer: 'station_complexes' }).length,
        renderedRail: map.queryRenderedFeatures({ layers: ['sk-rail'] }).length,
      };
    });
    expect(counts.sourceType).toBe('vector');
    expect(counts.sourceUrl).toMatch(/^pmtiles:\/\/.+\/tiles\/kansai-rail\.pmtiles$/);
    expect(counts.segments).toBeGreaterThan(20);
    expect(counts.stations).toBeGreaterThan(20);
    expect(counts.complexes).toBeGreaterThan(0);
    expect(counts.renderedRail).toBeGreaterThan(0);
    testInfo.annotations.push({ type: 'tiles', description: JSON.stringify(counts) });
    await webglInfo(page, testInfo);
    await page.screenshot({ path: testInfo.outputPath('eg1-tiles-umeda.png') });
  });
});

// ── 4 · Map click picking ─────────────────────────────────────────────────────────────

interface Candidate {
  id: string;
  x: number;
  y: number;
}

/** A rendered feature of `layers` whose 6 px pick box holds nothing but that feature's ID. */
async function isolatedFeature(
  page: Page,
  layers: readonly string[],
  idProperty: string,
): Promise<Candidate | null> {
  return page.evaluate(
    ([wanted, prop]) => {
      const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
      const canvas = map.getCanvas();
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      const clickable = [
        'sk-hub-badge',
        'sk-station-selected',
        'sk-station-r1',
        'sk-station-r2',
        'sk-station-r3',
        'sk-through',
        'sk-complex-ring',
        'sk-rail',
        'sk-shinkansen',
      ].filter((id) => map.getLayer(id) !== undefined);
      for (const feature of map.queryRenderedFeatures({ layers: [...wanted] })) {
        const id = feature.properties?.[prop];
        if (typeof id !== 'string') {
          continue;
        }
        const geometry = feature.geometry;
        let lonLat: [number, number] | null = null;
        if (geometry.type === 'Point') {
          lonLat = geometry.coordinates as [number, number];
        } else if (geometry.type === 'LineString' && geometry.coordinates.length >= 2) {
          const middle = Math.floor(geometry.coordinates.length / 2);
          const a = geometry.coordinates[middle - 1] as [number, number];
          const b = geometry.coordinates[middle] as [number, number];
          lonLat = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        }
        if (lonLat === null) {
          continue;
        }
        const p = map.project(lonLat);
        // Keep clear of the shell's floating cards near the edges.
        if (p.x < width * 0.3 || p.x > width * 0.7 || p.y < height * 0.25 || p.y > height * 0.75) {
          continue;
        }
        const around = map.queryRenderedFeatures(
          [
            [p.x - 8, p.y - 8],
            [p.x + 8, p.y + 8],
          ],
          { layers: clickable },
        );
        const only =
          around.length > 0 &&
          around.every(
            (other) => wanted.includes(other.layer.id) && other.properties?.[prop] === id,
          );
        if (only) {
          return { id, x: p.x, y: p.y };
        }
      }
      return null;
    },
    [layers, idProperty] as const,
  );
}

test.describe('map click picking writes the URL', () => {
  for (const [hub, center, complex] of [
    ['umeda', UMEDA_CENTER, UMEDA],
    ['kyoto', KYOTO_CENTER, KYOTO],
  ] as const) {
    test(`clicking the ${hub} 3D badge opens hub + complex @cross`, async ({ page }) => {
      await page.goto('/?lang=en');
      await mapReady(page);
      await jumpTo(page, center, 13);
      const badge = await page.evaluate((id) => {
        const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
        const feature = map
          .queryRenderedFeatures({ layers: ['sk-hub-badge'] })
          .find((f) => f.properties?.id === id);
        if (feature === undefined || feature.geometry.type !== 'Point') {
          return null;
        }
        const p = map.project(feature.geometry.coordinates as [number, number]);
        return { x: p.x, y: p.y, hub: feature.properties?.hub_key as string };
      }, complex);
      expect(badge, `rendered 3D badge for ${complex}`).not.toBeNull();
      expect(badge?.hub).toBe(hub);
      await clickMap(page, { x: badge?.x ?? 0, y: badge?.y ?? 0 });
      await expect.poll(() => search(page).get('hub')).toBe(hub);
      expect(search(page).get('complex')).toBe(complex);
      await openExplorer(page);
    });
  }

  test('clicking a station writes station, clicking a line writes line @cross', async ({
    page,
  }) => {
    await page.goto('/?lang=en');
    await mapReady(page);
    await jumpTo(page, [135.505, 34.69], 13.5);
    const station = await isolatedFeature(
      page,
      ['sk-station-r1', 'sk-station-r2', 'sk-station-r3'],
      'id',
    );
    expect(station, 'an isolated station circle near the centre').not.toBeNull();
    await clickMap(page, station ?? { x: 0, y: 0 });
    await expect.poll(() => search(page).get('station')).toBe(station?.id);
    await expect(page.locator('[data-atlas-entry="station"]')).toHaveAttribute(
      'data-entry-id',
      station?.id ?? '',
    );

    await page.goto('/?lang=en');
    await mapReady(page);
    await jumpTo(page, [135.53, 34.75], 12);
    const line = await isolatedFeature(page, ['sk-rail', 'sk-shinkansen'], 'primary_line_id');
    expect(line, 'an isolated line stretch near the centre').not.toBeNull();
    await clickMap(page, line ?? { x: 0, y: 0 });
    await expect.poll(() => search(page).get('line')).toBe(line?.id);
    await expect(page.locator('[data-atlas-entry="line"]')).toHaveAttribute(
      'data-entry-id',
      line?.id ?? '',
    );
  });
});

// ── 5 · Three hubs: 3D canvas, 2D plan, step-free routing ────────────────────────────

async function findStepFreeRoute(explorer: Locator): Promise<void> {
  const [from, to] = [explorer.locator('select').nth(0), explorer.locator('select').nth(1)];
  const values = await from
    .locator('option')
    .evaluateAll((options) =>
      options.map((option) => (option as HTMLOptionElement).value).filter(Boolean),
    );
  expect(values.length).toBeGreaterThan(5);
  const result = explorer.locator('[data-station-route-mode]');
  let reachable = false;
  for (let i = 1; i < Math.min(values.length, 30) && !reachable; i++) {
    await from.selectOption(values[0] as string);
    await to.selectOption(values[i] as string);
    await expect(result).toHaveAttribute('data-station-route-mode', 'step_free');
    reachable = (await result.getAttribute('data-reachable')) === 'true';
  }
  expect(reachable).toBe(true);
  await expect(result.locator('li').first()).toBeVisible();
}

test.describe('in-station hubs', () => {
  for (const [hub, name, members] of [
    ['umeda', 'Umeda', 7],
    ['kyoto', 'Kyoto', 4],
    ['shinjuku', 'Shinjuku', 10],
  ] as const) {
    test(`${name}: ${members}-station complex, 3D + 2D, step-free route synced to the URL @cross @render`, async ({
      page,
    }, testInfo) => {
      const complex = hub === 'umeda' ? UMEDA : hub === 'kyoto' ? KYOTO : SHINJUKU;
      // The atlas entry confirms the member count of the published complex.
      const region = hub === 'shinjuku' ? 'kanto' : 'kansai';
      await page.goto(`/?lang=en&region=${region}&complex=${complex}`);
      const entry = page.locator('[data-atlas-entry="complex"]');
      await expect(entry).toBeVisible({ timeout: 45_000 });
      await expect(entry.locator('[data-entry-section="members"] [data-station-link]')).toHaveCount(
        members,
      );

      await page.goto(`/?hub=${hub}&lang=en`);
      await expect(page.getByRole('dialog', { name })).toBeVisible();
      const explorer = await openExplorer(page);
      const webgl = await webglInfo(page, testInfo);
      if (testInfo.project.name === 'chromium-software') {
        expect(webgl.software, 'software project draws without the hardware GPU').toBe(true);
      }
      if (webgl.webgl2) {
        await expect(explorer).toHaveAttribute('data-view', '3d');
        await expect(explorer.locator('[data-station-viewport] canvas')).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`eg1-${hub}-3d.png`) });
      }
      await explorer.getByRole('button', { name: 'Plan', exact: true }).click();
      await expect(explorer).toHaveAttribute('data-view', '2d');
      await expect(explorer.locator('[data-station-plan-2d]')).toBeVisible();
      await expect(
        explorer.locator('[data-station-plan-2d] [data-place-id]').first(),
      ).toBeVisible();

      await explorer.getByRole('checkbox', { name: 'Step-free' }).check();
      await expect.poll(() => search(page).get('stepFree')).toBe('true');
      await findStepFreeRoute(explorer);
      await page.screenshot({ path: testInfo.outputPath(`eg1-${hub}-2d-route.png`) });

      await page.reload();
      const restored = await openExplorer(page);
      await expect(restored.getByRole('checkbox', { name: 'Step-free' })).toBeChecked();
    });
  }
});

// ── 6 · Two-way deep links ────────────────────────────────────────────────────────────

/** Selects the first platform in the 2D plan (walking floors) and returns its place ID. */
async function selectPlatform(page: Page, explorer: Locator): Promise<string> {
  await explorer.getByRole('button', { name: 'Plan', exact: true }).click();
  const plan = explorer.locator('[data-station-plan-2d]');
  const platform = plan.locator('[data-kind="platform"][data-place-id]');
  const floors = explorer.locator('fieldset button');
  const count = await floors.count();
  for (let i = 0; i < count && (await platform.count()) === 0; i++) {
    await floors.nth(i).click();
  }
  await expect(platform.first()).toBeVisible();
  const id = await platform.first().getAttribute('data-place-id');
  await platform.first().focus();
  await page.keyboard.press('Enter');
  await expect.poll(() => search(page).get('selection')).toBe(id);
  // In a narrow guide the details live behind the "Details" tab.
  const detailsTab = explorer.getByRole('button', { name: 'Details', exact: true });
  if (
    (await detailsTab.count()) > 0 &&
    (await detailsTab.getAttribute('aria-pressed')) !== 'true'
  ) {
    await detailsTab.click();
  }
  return id ?? '';
}

test.describe('two-way deep links between the atlas and the hubs', () => {
  for (const [hub, complex] of [
    ['umeda', UMEDA],
    ['kyoto', KYOTO],
  ] as const) {
    test(`encyclopedia → ${hub} 3D hub @cross`, async ({ page }) => {
      await page.goto(`/?lang=en&complex=${complex}`);
      const entry = page.locator('[data-atlas-entry="complex"]');
      await expect(entry).toBeVisible({ timeout: 45_000 });
      await entry.locator(`[data-enter-hub="${hub}"]`).click();
      await expect.poll(() => search(page).get('hub')).toBe(hub);
      expect(search(page).get('complex')).toBe(complex);
      await openExplorer(page);
    });
  }

  for (const [hub, region] of [
    ['kyoto', 'kansai'],
    ['umeda', 'kansai'],
    ['shinjuku', 'kanto'],
  ] as const) {
    test(`${hub} platform line → atlas line entry @cross`, async ({ page }) => {
      await page.goto(`/?hub=${hub}&lang=en`);
      const explorer = await openExplorer(page);
      await selectPlatform(page, explorer);
      const lineButton = explorer.locator('[data-station-details] li > div > button').first();
      await expect(lineButton).toBeVisible();
      await lineButton.click();
      await expect.poll(() => search(page).get('line')).toMatch(/^sk:line:/);
      // `atlas` is the default module, so the canonical URL omits it.
      expect(search(page).get('module') ?? 'atlas').toBe('atlas');
      const line = search(page).get('line');
      expect(line).toMatch(/^sk:line:/);
      expect(search(page).get('region') ?? 'kansai').toBe(region);
      const entry = page.locator('[data-atlas-entry="line"]');
      await expect(entry).toHaveAttribute('data-entry-id', line ?? '', { timeout: 45_000 });
      await expect(entry.locator('[data-entry-missing]')).toHaveCount(0);
      await expect(entry.locator('[data-entry-section="sequence"]')).toBeVisible();
    });
  }
});

// ── 7 · Region switch ─────────────────────────────────────────────────────────────────

test.describe('region switch', () => {
  test('Kansai ↔ Kanto swaps the published atlas and reaches the Shinjuku hub @cross', async ({
    page,
  }) => {
    await page.goto('/');
    await mapReady(page);
    expect(
      (collected.get(page)?.requests ?? []).filter((url) => /\/atlas-kanto-/.test(url)),
    ).toEqual([]);
    await page.getByRole('radio', { name: '关东预览区' }).click();
    await expect(page.locator('[data-atlas-map]')).toHaveAttribute('data-atlas-region', 'kanto');
    await mapReady(page);
    expect((collected.get(page)?.requests ?? []).some((url) => /\/atlas-kanto-/.test(url))).toBe(
      true,
    );
    await expect
      .poll(() =>
        (collected.get(page)?.tiles ?? []).some(
          (t) => t.url.endsWith('/tiles/kanto-rail.pmtiles') && t.status === 206,
        ),
      )
      .toBe(true);

    const panel = await openAtlasPanel(page);
    await panel.getByRole('searchbox').fill('新宿');
    await expect(panel.locator(`[data-result-id="${SHINJUKU}"]`)).toBeVisible();
    await panel.locator(`[data-result-id="${SHINJUKU}"]`).click();
    const entry = page.locator('[data-atlas-entry="complex"]');
    await expect(entry.locator('[data-entry-section="members"] [data-station-link]')).toHaveCount(
      10,
    );
    await entry.locator('[data-enter-hub="shinjuku"]').click();
    await expect.poll(() => search(page).get('hub')).toBe('shinjuku');
    await openExplorer(page);

    await page.getByRole('radio', { name: '京阪神核心圈' }).click();
    await expect(page.locator('[data-atlas-map]')).toHaveAttribute('data-atlas-region', 'kansai');
    await mapReady(page);
  });
});

// ── 8 · OPFS: another tab holds the pool ─────────────────────────────────────────────

test.describe('OPFS fallback reasons', () => {
  test('a second tab reports "held by another tab", not "unsupported"', async ({ browser }) => {
    const context = await browser.newContext();
    try {
      const first = await context.newPage();
      const second = await context.newPage();
      watch(first);
      watch(second);
      await first.goto('/?module=profile&lang=en');
      const one = first.locator('[data-local-db-probe="ready"]');
      await expect(one).toBeVisible({ timeout: 45_000 });
      await expect(one).toHaveAttribute('data-persistence-mode', 'opfs-sahpool');

      await second.goto('/?module=profile&lang=en');
      const two = second.locator('[data-local-db-probe="ready"]');
      await expect(two).toBeVisible({ timeout: 45_000 });
      await expect(two).toHaveAttribute('data-persistence-mode', 'memory-fallback');
      await expect(two).toHaveAttribute('data-fallback-reason', 'pool-busy');
      await expect(two).toContainText('held by another tab');
      await expect(two).not.toContainText('lacks OPFS');
      expect(collected.get(first)?.errors ?? []).toEqual([]);
      // The SQLite WASM SAH-pool installer itself logs the lock conflict it then reports as
      // 'pool-busy' (packages/local-db, follow-up in the P1-W2 report). Only that exact
      // diagnostic is tolerated here; anything else still fails the test.
      const expected =
        /senkiro-journey-sahpool: NoModificationAllowedError: .*createSyncAccessHandle/;
      const secondErrors = collected.get(second)?.errors ?? [];
      expect(secondErrors.filter((error) => !expected.test(error))).toEqual([]);
      if (secondErrors.length > 0) {
        test
          .info()
          .annotations.push({ type: 'tolerated-console', description: secondErrors.join(' | ') });
      }
      secondErrors.length = 0;
    } finally {
      await context.close();
    }
  });
});

// ── 9 · Map glyphs: Kyoto station labels in three languages ──────────────────────────

test.describe('map labels', () => {
  for (const lang of ['zh-CN', 'ja', 'en'] as const) {
    test(`Kyoto station label renders in ${lang} @render`, async ({ page }, testInfo) => {
      await page.goto(`/?lang=${lang}`);
      await mapReady(page);
      await jumpTo(page, JR_KYOTO, 15.5);
      const labels = await page.evaluate(() => {
        const map = Reflect.get(globalThis, '__SENKIRO_ATLAS_MAP__') as MaplibreMap;
        const layers = ['sk-station-label-r1', 'sk-station-label-r2', 'sk-station-label-r3'].filter(
          (id) => map.getLayer(id) !== undefined,
        );
        return map
          .queryRenderedFeatures({ layers })
          .filter((f) => f.properties?.id === 'sk:station:kansai:jr-west-kyoto')
          .map((f) => ({
            zh: f.properties?.label_zh_cn as string,
            ja: f.properties?.label_ja as string,
            en: f.properties?.label_en as string,
          }));
      });
      expect(labels.length, 'JR Kyoto label placed').toBeGreaterThan(0);
      testInfo.annotations.push({ type: 'label', description: JSON.stringify(labels[0]) });
      const box = await page.locator('[data-atlas-map]').boundingBox();
      if (box === null) {
        throw new Error('no map box');
      }
      await page.screenshot({
        path: testInfo.outputPath(`eg1-glyph-kyoto-${lang}.png`),
        clip: {
          x: box.x + box.width / 2 - 360,
          y: box.y + box.height / 2 - 200,
          width: 720,
          height: 400,
        },
      });
    });
  }
});

// ── 10 · No WebGL at all ──────────────────────────────────────────────────────────────

test.describe('graceful degradation without WebGL', () => {
  test('map and hubs stay usable with WebGL disabled', async ({
    playwright,
    launchOptions,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'chromium', 'launches its own Chromium');
    const browser = await playwright.chromium.launch({
      ...launchOptions,
      args: ['--disable-gpu', '--disable-webgl', '--disable-3d-apis'],
    });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await prepare(page);
      await page.goto(`${testInfo.project.use.baseURL ?? ''}/?hub=kyoto&lang=en`);
      expect(await page.evaluate(() => document.createElement('canvas').getContext('webgl2'))).toBe(
        null,
      );
      await expect(mapStatus(page)).toHaveAttribute('data-map-status', 'no-webgl', {
        timeout: 45_000,
      });
      const explorer = await openExplorer(page);
      await expect(explorer).toHaveAttribute('data-view', '2d');
      await expect(explorer.locator('[data-station-plan-2d]')).toBeVisible();
      // The atlas data and search still work without a map.
      const panel = await openAtlasPanel(page);
      await panel.getByRole('searchbox').fill('京都');
      await expect(panel.locator(`[data-result-id="${KYOTO}"]`)).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath('eg1-no-webgl.png') });
      expect(collected.get(page)?.errors ?? []).toEqual([]);
    } finally {
      await browser.close();
    }
  });
});
