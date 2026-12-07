/**
 * P0-W2 follow-up #8: `chunkSizeWarningLimit` cannot tell a big lazy chunk from a shell
 * regression, so this checks the production build directly. The entry chunk and every
 * chunk it statically pulls in (its `modulepreload` links) must not contain three.js or
 * MapLibre, and must stay inside a gzip budget. Positive controls prove the markers do
 * match the lazy chunks where those engines really live.
 *
 * Runs in `test:e2e`, right after `vite build`.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist');
const html = readFileSync(join(dist, 'index.html'), 'utf8');

/** Entry script plus statically imported chunks, as Vite lists them in index.html. */
function staticChunks(): string[] {
  const entry = [...html.matchAll(/<script type="module"[^>]*src="\/(assets\/[^"]+\.js)"/g)].map(
    (match) => match[1] ?? '',
  );
  const preloads = [
    ...html.matchAll(/<link rel="modulepreload"[^>]*href="\/(assets\/[^"]+\.js)"/g),
  ].map((match) => match[1] ?? '');
  return [...entry, ...preloads].filter(Boolean);
}

function read(asset: string): string {
  return readFileSync(join(dist, asset), 'utf8');
}

function lazyChunk(prefix: string): string {
  return read(`assets/${lazyChunkName(prefix, '.js')}`);
}

function lazyChunkName(prefix: string, ext: '.js' | '.css'): string {
  const name = readdirSync(join(dist, 'assets')).find(
    (file) => file.startsWith(`${prefix}-`) && file.endsWith(ext),
  );
  if (name === undefined) {
    throw new Error(`no ${prefix}${ext} chunk in dist/assets`);
  }
  return name;
}

/** String literals that survive minification in each engine. */
const THREE_MARKER = /THREE\.WebGLRenderer/;
const MAPLIBRE_MARKER = /maplibregl-canvas|maplibre-gl/;
/** pmtiles library code, not the word "PMTiles" (UI copy mentions it). */
const PMTILES_MARKER = /Wrong magic number for PMTiles/;

/** Segment IDs exist only in the regional TrackGraphs, never in shell code (P1-W2). */
const KANSAI_DATA_MARKER = /sk:segment:kansai:/;
const KANTO_DATA_MARKER = /sk:segment:kanto:/;

const ROUTE_ENGINE_MARKER = /The route Worker request failed\./;
const FARE_ENGINE_MARKER = /The supplied ride segments do not match its endpoints and operators\./;
const ROUTE_DATA_MARKER = /keihan-limited-express-forward/;

/** Shell entry budget (gzip). P0-W2 measured ~150 kB; Atlas UI adds ~12 kB. */
const ENTRY_GZIP_BUDGET = 200 * 1024;

test.describe('production bundle', () => {
  test('the entry chunk statically includes neither three.js nor MapLibre', () => {
    const chunks = staticChunks();
    expect(chunks.length).toBeGreaterThan(0);
    for (const chunk of chunks) {
      const code = read(chunk);
      expect(THREE_MARKER.test(code), `${chunk} contains three.js`).toBe(false);
      expect(MAPLIBRE_MARKER.test(code), `${chunk} contains MapLibre`).toBe(false);
      expect(PMTILES_MARKER.test(code), `${chunk} contains pmtiles`).toBe(false);
    }
  });

  test('the entry chunk stays inside its gzip budget', () => {
    const total = staticChunks().reduce((sum, chunk) => sum + gzipSync(read(chunk)).length, 0);
    process.stdout.write(`[bundle] entry + static chunks: ${(total / 1024).toFixed(1)} kB gzip\n`);
    expect(total).toBeLessThan(ENTRY_GZIP_BUDGET);
  });

  test('positive controls: the markers match the lazy engine chunks', () => {
    const station = lazyChunk('station-explorer');
    const engine = station.match(/from"\.\/(OrbitControls-[^"]+\.js)"/)?.[1];
    expect(THREE_MARKER.test(station + (engine ? read(`assets/${engine}`) : ''))).toBe(true);
    const atlas = lazyChunk('AtlasMapView');
    expect(MAPLIBRE_MARKER.test(atlas)).toBe(true);
    expect(PMTILES_MARKER.test(atlas)).toBe(true);
  });

  test('keeps route and fare engines in the Worker and route data in lazy chunks', () => {
    const worker = lazyChunk('route.worker');
    expect(worker).toMatch(ROUTE_ENGINE_MARKER);
    expect(worker).toMatch(FARE_ENGINE_MARKER);

    const assets = readdirSync(join(dist, 'assets')).filter((file) => file.endsWith('.js'));
    const routeDataChunks = assets.filter((file) => /^route-\w[\w-]*\.js$/.test(file));
    expect(routeDataChunks.some((file) => ROUTE_DATA_MARKER.test(read(`assets/${file}`)))).toBe(
      true,
    );
    for (const file of assets.filter((name) => !name.startsWith('route.worker-'))) {
      const code = read(`assets/${file}`);
      expect(code, file).not.toMatch(ROUTE_ENGINE_MARKER);
      expect(code, file).not.toMatch(FARE_ENGINE_MARKER);
      if (!routeDataChunks.includes(file)) {
        expect(code, file).not.toMatch(ROUTE_DATA_MARKER);
      }
    }
    for (const chunk of staticChunks()) {
      expect(read(chunk), chunk).not.toMatch(ROUTE_DATA_MARKER);
    }
  });

  // P1-W2: the published atlas data must stay in the lazy region chunks.
  test('the entry chunk holds no atlas data; each region is its own lazy chunk', () => {
    for (const chunk of staticChunks()) {
      const code = read(chunk);
      expect(KANSAI_DATA_MARKER.test(code), `${chunk} contains Kansai data`).toBe(false);
      expect(KANTO_DATA_MARKER.test(code), `${chunk} contains Kanto data`).toBe(false);
    }
    const kansaiAtlas = lazyChunk('atlas-kansai');
    // Route and Atlas share the statically imported Kansai metadata within their lazy chunks.
    const shared = [...kansaiAtlas.matchAll(/from"\.\/(kansai-meta-[^"]+\.js)"/g)].map((match) =>
      read(`assets/${match[1]}`),
    );
    const kansai = [kansaiAtlas, ...shared].join('');
    const kanto = lazyChunk('atlas-kanto');
    expect(KANSAI_DATA_MARKER.test(kansai)).toBe(true);
    expect(KANTO_DATA_MARKER.test(kansai)).toBe(false);
    expect(KANTO_DATA_MARKER.test(kanto)).toBe(true);
    expect(KANSAI_DATA_MARKER.test(kanto)).toBe(false);
    for (const [name, code] of [
      ['atlas-kansai', kansai],
      ['atlas-kanto', kanto],
    ] as const) {
      process.stdout.write(
        `[bundle] ${name}: ${(code.length / 1024).toFixed(0)} kB, ${(gzipSync(code).length / 1024).toFixed(1)} kB gzip
`,
      );
    }
    const map = lazyChunk('AtlasMapView');
    process.stdout.write(
      `[bundle] AtlasMapView: ${(map.length / 1024).toFixed(0)} kB, ${(gzipSync(map).length / 1024).toFixed(1)} kB gzip
`,
    );
  });

  test('ships the three PMTiles archives unchanged in dist/tiles, with no copy in public/', () => {
    const tiles = resolve(dist, '../../../packages/data-kansai/tiles');
    for (const name of [
      'kansai-rail.pmtiles',
      'kanto-rail.pmtiles',
      'kanto-rail-vertical.odbl.pmtiles',
    ]) {
      const built = readFileSync(join(dist, 'tiles', name));
      expect(built.equals(readFileSync(join(tiles, name))), name).toBe(true);
      expect(existsSync(resolve(dist, '../public/tiles', name))).toBe(false);
    }
  });

  test('keeps CJK font stylesheets out of the entry bundle and avoids inlining woff2', () => {
    const entryStyles = [
      ...html.matchAll(/<link[^>]*rel="stylesheet"[^>]*href="\/(assets\/[^"]+\.css)"/g),
    ]
      .map((match) => match[1] ?? '')
      .filter(Boolean);
    expect(entryStyles.length).toBeGreaterThan(0);

    const cjkFamilies = ['Noto Sans SC', 'Noto Sans JP', 'Noto Serif SC', 'Shippori Mincho'];
    const cjkAssetTokens = ['noto-sans-sc', 'noto-sans-jp', 'noto-serif-sc', 'shippori-mincho'];
    let entryCssGzip = 0;
    const entryCssText = entryStyles
      .map((asset) => {
        const content = read(asset);
        entryCssGzip += gzipSync(content).length;
        return content;
      })
      .join('\n');

    const entryFontFaces = [...entryCssText.matchAll(/@font-face\{[^}]*\}/g)].map((m) => m[0]);
    expect(entryFontFaces.length).toBeGreaterThan(0);
    const entryFontFaceText = entryFontFaces.join('\n');
    expect(entryFontFaceText).toContain('Hanken Grotesk Variable');
    expect(entryFontFaceText).toContain('Archivo Variable');
    expect(entryCssText).not.toContain('data:font/woff2');
    for (const family of cjkFamilies) {
      expect(entryFontFaceText, `entry @font-face includes ${family}`).not.toContain(family);
    }
    for (const token of cjkAssetTokens) {
      expect(entryCssText, `entry CSS references ${token}`).not.toContain(token);
    }

    for (const chunk of staticChunks()) {
      const code = read(chunk);
      expect(code, `${chunk} inlines woff2`).not.toContain('data:font/woff2');
      expect(code, `${chunk} includes @font-face`).not.toContain('@font-face');
      for (const token of cjkAssetTokens) {
        expect(code, `${chunk} references ${token}`).not.toContain(token);
      }
    }

    const cjkStylesheet = lazyChunkName('fonts-cjk', '.css');
    expect(entryStyles).not.toContain(`assets/${cjkStylesheet}`);
    const cjkCssText = read(`assets/${cjkStylesheet}`);
    const cjkFontFaces = [...cjkCssText.matchAll(/@font-face\{[^}]*\}/g)].map((m) => m[0]);
    expect(cjkFontFaces.length).toBeGreaterThan(0);
    expect(cjkCssText).not.toContain('data:font/woff2');
    for (const family of cjkFamilies) {
      expect(cjkCssText, `${cjkStylesheet} missing ${family}`).toContain(family);
    }

    const woffFiles = readdirSync(join(dist, 'assets')).filter((file) => file.endsWith('.woff2'));
    const woffBytes = woffFiles.reduce(
      (sum, file) => sum + statSync(join(dist, 'assets', file)).size,
      0,
    );
    const cjkCssGzip = gzipSync(cjkCssText).length;
    process.stdout.write(`[bundle] entry CSS: ${(entryCssGzip / 1024).toFixed(1)} kB gzip\n`);
    process.stdout.write(`[bundle] fonts-cjk CSS: ${(cjkCssGzip / 1024).toFixed(1)} kB gzip\n`);
    process.stdout.write(
      `[bundle] woff2 assets: ${woffFiles.length} files, ${(woffBytes / (1024 * 1024)).toFixed(2)} MiB\n`,
    );
  });
});
