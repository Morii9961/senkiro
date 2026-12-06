/**
 * P3.5-W1-S1 fixed-camera capture rig for the Atlas map.
 *
 *   node apps/web/tests/mvpr-map/capture.mjs            # needs a running `vite preview`
 *
 * Env:
 *   SENKIRO_MAP_BASE   preview origin (default http://127.0.0.1:27461)
 *   SENKIRO_MAP_ROUND  output sub-folder, e.g. `before` / `after` (default `after`)
 *   SENKIRO_MAP_ONLY   comma-separated scene ids to run (default: all)
 *
 * Writes PNGs and `observations-<round>.json` to apps/web/playwright-report/mvpr-map/<round>/
 * (git-ignored). Every scene records centre, zoom, the tile z/x/y under the centre, the
 * renderer and, for click scenes, the URL selection the click produced and every candidate
 * the map offered. Cameras are snapped to a tile corner, so tile edges cross the centre.
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { chromium } = requireFromWeb('@playwright/test');

const base = process.env.SENKIRO_MAP_BASE ?? 'http://127.0.0.1:27461';
const round = process.env.SENKIRO_MAP_ROUND ?? 'after';
const only = (process.env.SENKIRO_MAP_ONLY ?? '').split(',').filter(Boolean);
const outDir = fileURLToPath(new URL(`apps/web/playwright-report/mvpr-map/${round}/`, root));
await mkdir(outDir, { recursive: true });

function executable() {
  return [
    process.env.SENKIRO_CHROMIUM,
    chromium.executablePath(),
    `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
  ].find((p) => p !== undefined && existsSync(p));
}

/** Tile corner nearest to [lon, lat] at integer zoom z (so tile edges cross the centre). */
function tileCorner([lon, lat], z) {
  const n = 2 ** z;
  const x = Math.round(((lon + 180) / 360) * n);
  const yf = ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * n;
  const y = Math.round(yf);
  const cLon = (x / n) * 360 - 180;
  const cLat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI;
  return {
    center: [cLon, cLat],
    tiles: [`${z}/${x - 1}/${y - 1}`, `${z}/${x}/${y - 1}`, `${z}/${x - 1}/${y}`, `${z}/${x}/${y}`],
  };
}

const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

/**
 * Scenes. `snap` puts a tile corner at the centre. `click` is a [lon, lat] clicked after
 * the camera settles; `pick` then chooses a candidate by station / complex ID if the map
 * offers a list. `keys` are typed after focusing the map (keyboard path).
 */
const SCENES = [
  {
    id: '01-osaka-z11-seam',
    region: 'kansai',
    at: [135.5, 34.68],
    zoom: 11,
    snap: 11,
    viewport: DESKTOP,
  },
  {
    id: '02-osaka-z13-seam',
    region: 'kansai',
    at: [135.5, 34.675],
    zoom: 13,
    snap: 13,
    viewport: DESKTOP,
  },
  {
    id: '03-namba-z14.6-seam',
    region: 'kansai',
    at: [135.5, 34.666],
    zoom: 14.6,
    snap: 14,
    viewport: DESKTOP,
  },
  {
    id: '04-namba-overview-z14',
    region: 'kansai',
    at: [135.5005, 34.6655],
    zoom: 14,
    viewport: DESKTOP,
  },
  {
    id: '05-namba-click',
    region: 'kansai',
    at: [135.5005, 34.6655],
    zoom: 15.2,
    viewport: DESKTOP,
    click: 'complex:sk:complex:kansai:osaka-namba',
  },
  {
    id: '06-tennoji-z14',
    region: 'kansai',
    at: [135.5145, 34.6465],
    zoom: 14.5,
    viewport: DESKTOP,
    click: 'station:sk:station:kansai:jr-west-tennoji',
  },
  {
    id: '06b-tennoji-services',
    region: 'kansai',
    at: [135.5133, 34.6468],
    zoom: 15.5,
    viewport: DESKTOP,
    click: 'station:sk:station:kansai:jr-west-tennoji',
  },
  {
    id: '07-kudanshita-click',
    region: 'kanto',
    at: [139.7515, 35.6955],
    zoom: 15.5,
    viewport: DESKTOP,
    click: 'station:sk:station:kanto:tokyo-metro-003650',
  },
  {
    id: '08-iidabashi-click',
    region: 'kanto',
    at: [139.7449, 35.7021],
    zoom: 15,
    viewport: DESKTOP,
    click: 'station:sk:station:kanto:tokyo-metro-iidabashi',
  },
  {
    id: '09-jimbocho-click',
    region: 'kanto',
    at: [139.7577, 35.6959],
    zoom: 15.5,
    viewport: DESKTOP,
    click: 'station:sk:station:kanto:toei-003660',
  },
  // Hanshin Main Line crosses the JR Osaka Loop Line here; nearest station 461 m: no transfer.
  {
    id: '10-crossing-no-transfer',
    region: 'kansai',
    at: [135.4816, 34.69414],
    zoom: 15.5,
    viewport: DESKTOP,
    click: 'point:135.4816,34.69414',
  },
  { id: '11-phone-osaka-labels', region: 'kansai', at: [135.5, 34.69], zoom: 13, viewport: PHONE },
  {
    id: '12-phone-kudanshita-tap',
    region: 'kanto',
    at: [139.7515, 35.6955],
    zoom: 15.5,
    viewport: PHONE,
    click: 'station:sk:station:kanto:tokyo-metro-003650',
  },
];

const browser = await chromium.launch({
  executablePath: executable(),
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const observations = [];

async function settle(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        const map = globalThis.__SENKIRO_ATLAS_MAP__;
        const done = () => setTimeout(resolve, 350);
        if (map.loaded() && !map.isMoving() && map.areTilesLoaded()) {
          done();
        } else {
          map.once('idle', done);
        }
      }),
  );
}

for (const theme of ['light', 'dark']) {
  for (const scene of SCENES) {
    if (only.length > 0 && !only.includes(scene.id)) {
      continue;
    }
    const context = await browser.newContext({ viewport: scene.viewport, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.addInitScript(() => {
      globalThis.__SENKIRO_ATLAS_DEBUG__ = true;
    });
    await page.goto(`${base}/?module=atlas&region=${scene.region}&lang=zh-CN&theme=${theme}`);
    await page.waitForFunction(() => globalThis.__SENKIRO_ATLAS_MAP__ !== undefined, null, {
      timeout: 60_000,
    });
    await page.waitForFunction(() => globalThis.__SENKIRO_ATLAS_MAP__.loaded(), null, {
      timeout: 60_000,
    });
    let at = scene.at;
    let tiles = null;
    if (scene.snap !== undefined) {
      const corner = tileCorner(at, scene.snap);
      at = corner.center;
      tiles = corner.tiles;
    }
    await page.evaluate(
      ({ center, zoom }) => globalThis.__SENKIRO_ATLAS_MAP__.jumpTo({ center, zoom }),
      { center: at, zoom: scene.zoom },
    );
    await settle(page);
    const record = {
      id: scene.id,
      theme,
      viewport: scene.viewport,
      center: at,
      zoom: scene.zoom,
      tilesAtCentre: tiles,
    };
    record.renderer = await page.evaluate(() => {
      const gl = globalThis.__SENKIRO_ATLAS_MAP__.getCanvas().getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown';
    });
    record.requests = await page.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((e) => e.name.includes('.pmtiles'))
        .map((e) => ({ name: e.name.replace(location.origin, ''), bytes: e.transferSize })),
    );
    if (scene.click !== undefined) {
      const [kind, ...rest] = scene.click.split(':');
      const id = rest.join(':');
      const point = await page.evaluate(
        ({ kind, id }) => {
          const map = globalThis.__SENKIRO_ATLAS_MAP__;
          if (kind === 'point') {
            const p = map.project(id.split(',').map(Number));
            return { x: p.x, y: p.y };
          }
          const layer = kind === 'complex' ? 'station_complexes' : 'rail_stations';
          const features = map.querySourceFeatures('sk-rail', { sourceLayer: layer });
          const hit = features.find((f) => f.properties.id === id);
          if (hit === undefined) {
            return null;
          }
          const p = map.project(hit.geometry.coordinates);
          return { x: p.x, y: p.y };
        },
        { kind, id },
      );
      record.clickTarget = { kind, id, point };
      if (point !== null) {
        const box = await page.locator('[data-atlas-map]').boundingBox();
        await page.mouse.click(box.x + point.x, box.y + point.y);
        await page.waitForTimeout(600);
        const list = page.locator('[data-atlas-candidates]');
        record.candidates = (await list.count())
          ? await list.locator('[data-candidate-id]').evaluateAll((nodes) =>
              nodes.map((n) => ({
                id: n.getAttribute('data-candidate-id'),
                kind: n.getAttribute('data-candidate-kind'),
                text: n.textContent,
              })),
            )
          : null;
        record.urlAfterClick = new URL(page.url()).search;
        await settle(page);
      }
    }
    const file = `${scene.id}-${scene.viewport.width}x${scene.viewport.height}-${theme}.png`;
    await page.screenshot({ path: `${outDir}${file}` });
    record.file = file;
    record.pageErrors = errors;
    observations.push(record);
    await context.close();
    process.stdout.write(`${file}\n`);
  }
}
await browser.close();
await writeFile(`${outDir}observations-${round}.json`, JSON.stringify(observations, null, 2));
