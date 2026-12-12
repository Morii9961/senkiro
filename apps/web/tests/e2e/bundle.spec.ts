/**
 * P0-W2 follow-up #8: `chunkSizeWarningLimit` cannot tell a big lazy chunk from a shell
 * regression, so this checks the production build directly. The entry chunk and every
 * chunk it statically pulls in (its `modulepreload` links) must not contain three.js or
 * MapLibre, and must stay inside a gzip budget. Positive controls prove the markers do
 * match the lazy chunks where those engines really live.
 *
 * Runs in `test:e2e`, right after `vite build`.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '../../dist');
const webRoot = resolve(dist, '..');
const repoRoot = resolve(webRoot, '../..');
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

/** P3.5-R5 font subset caps (observed: 16 woff2 files / 2.82 MiB, 0 woff files). */
const MAX_WOFF2_FILES = 24;
const MAX_WOFF2_BYTES = 4 * 1024 * 1024;
const REPRO_SUBSET_CMD = 'pnpm --filter @senkiro/web run fonts:subset';
const SKIP_SCAN_DIRS = new Set(['node_modules', 'dist', 'tests', 'scripts', 'coverage', '.turbo']);
const SCAN_EXTS = new Set(['.ts', '.tsx', '.css', '.json']);
const COMMENT_STRIP_EXTS = new Set(['.ts', '.tsx', '.js', '.css']);

function stripSourceComments(src: string): string {
  let out = '';
  let state: 'code' | 'line' | 'block' | 'single' | 'double' | 'template' = 'code';
  for (let i = 0; i < src.length; i += 1) {
    const c = src[i] ?? '';
    const next = src[i + 1] ?? '';
    if (state === 'line') {
      if (c === '\n') {
        state = 'code';
        out += '\n';
      }
      continue;
    }
    if (state === 'block') {
      if (c === '*' && next === '/') {
        state = 'code';
        i += 1;
      }
      continue;
    }
    if (state === 'single' || state === 'double' || state === 'template') {
      out += c;
      if (c === '\\' && i + 1 < src.length) {
        out += next;
        i += 1;
        continue;
      }
      if (
        (state === 'single' && c === "'") ||
        (state === 'double' && c === '"') ||
        (state === 'template' && c === '`')
      ) {
        state = 'code';
      }
      continue;
    }
    if (c === '/' && next === '/') {
      state = 'line';
      i += 1;
      continue;
    }
    if (c === '/' && next === '*') {
      state = 'block';
      i += 1;
      continue;
    }
    if (c === "'") {
      state = 'single';
    } else if (c === '"') {
      state = 'double';
    } else if (c === '`') {
      state = 'template';
    }
    out += c;
  }
  return out;
}

function decodeUnicodeEscapes(text: string): string {
  return text
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    );
}

function isCjkCodePoint(cp: number): boolean {
  return (
    (cp >= 0x3040 && cp <= 0x30ff) ||
    (cp >= 0x31f0 && cp <= 0x31ff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xff65 && cp <= 0xff9f) ||
    (cp >= 0x20000 && cp <= 0x2ebef) ||
    cp === 0x3005 ||
    cp === 0x3006 ||
    cp === 0x3007 ||
    cp === 0x303b
  );
}

function walkSourceFiles(dir: string, skipFontsDir = false, out: string[] = []): string[] {
  if (!existsSync(dir)) {
    return out;
  }
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_SCAN_DIRS.has(entry.name) || (skipFontsDir && entry.name === 'fonts')) {
        continue;
      }
      walkSourceFiles(fullPath, skipFontsDir, out);
    } else if (SCAN_EXTS.has(extname(entry.name))) {
      out.push(fullPath);
    }
  }
  return out;
}

function collectRuntimeCjkCodePoints(): Set<number> {
  const files: string[] = [
    ...walkSourceFiles(join(webRoot, 'src'), true),
    join(webRoot, 'index.html'),
  ];
  const packagesDir = join(repoRoot, 'packages');
  for (const pkg of readdirSync(packagesDir)) {
    if (pkg === 'data-pipeline') {
      continue;
    }
    walkSourceFiles(join(packagesDir, pkg, 'src'), false, files);
  }

  const codePoints = new Set<number>();
  for (const file of files) {
    if (!existsSync(file)) {
      continue;
    }
    let text = readFileSync(file, 'utf8');
    if (COMMENT_STRIP_EXTS.has(extname(file))) {
      text = stripSourceComments(text);
    }
    text = decodeUnicodeEscapes(text);
    for (const ch of text) {
      const cp = ch.codePointAt(0);
      if (cp !== undefined && isCjkCodePoint(cp)) {
        codePoints.add(cp);
      }
    }
  }
  return codePoints;
}

function parseUnicodeRange(expr: string): Set<number> {
  const cps = new Set<number>();
  for (const rawPart of expr.split(',')) {
    const part = rawPart.trim();
    if (!part.toLowerCase().startsWith('u+')) {
      continue;
    }
    const range = part.slice(2);
    if (range.includes('-')) {
      const [startHex, endHex] = range.split('-', 2);
      if (startHex && endHex) {
        const start = Number.parseInt(startHex, 16);
        const end = Number.parseInt(endHex, 16);
        for (let cp = start; cp <= end; cp += 1) {
          cps.add(cp);
        }
      }
    } else if (range.includes('?')) {
      const start = Number.parseInt(range.replaceAll('?', '0'), 16);
      const end = Number.parseInt(range.replaceAll('?', 'F'), 16);
      for (let cp = start; cp <= end; cp += 1) {
        cps.add(cp);
      }
    } else {
      cps.add(Number.parseInt(range, 16));
    }
  }
  return cps;
}

interface ParsedFontFace {
  family: string;
  weight: number;
  srcAsset: string;
  unicodeRange: Set<number>;
}

function parseFontFaces(cssText: string): ParsedFontFace[] {
  const faces: ParsedFontFace[] = [];
  for (const match of cssText.matchAll(/@font-face\{([^}]*)\}/g)) {
    const block = match[1] ?? '';
    const familyMatch = block.match(/font-family\s*:\s*([^;}]+)/);
    const weightMatch = block.match(/font-weight\s*:\s*(\d+)/);
    const srcMatch = block.match(/src\s*:\s*url\(['"]?\/?(assets\/[^)'"]+\.woff2)['"]?\)/);
    const rangeMatch = block.match(/unicode-range\s*:\s*([^;}]+)/);
    if (!familyMatch || !weightMatch || !srcMatch || !rangeMatch) {
      continue;
    }
    const family = (familyMatch[1] ?? '').trim().replace(/^['"]|['"]$/g, '');
    const weight = Number.parseInt(weightMatch[1] ?? '', 10);
    const srcAsset = srcMatch[1] ?? '';
    const unicodeRange = parseUnicodeRange(rangeMatch[1] ?? '');
    faces.push({ family, weight, srcAsset, unicodeRange });
  }
  return faces;
}

interface SubsetManifest {
  cuts: Array<{
    file: string;
    family: string;
    weight: number;
    sha256: string;
  }>;
}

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
    // MapLibre and pmtiles sit in a vendor chunk shared by both lazy map views (P3.5-W4-S5),
    // so each map chunk is checked together with the chunks it imports (not the entry).
    const withImports = (code: string) =>
      code +
      [...code.matchAll(/from"\.\/([^"]+\.js)"/g)]
        .map(([, file]) => file ?? '')
        .filter((file) => file !== '' && !file.startsWith('index-'))
        .map((file) => read(`assets/${file}`))
        .join('');
    for (const prefix of ['AtlasMapView', 'FootprintMapView']) {
      const map = withImports(lazyChunk(prefix));
      expect(MAPLIBRE_MARKER.test(map), `${prefix} reaches MapLibre`).toBe(true);
      expect(PMTILES_MARKER.test(map), `${prefix} reaches pmtiles`).toBe(true);
    }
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
    expect(cjkFontFaces.length).toBe(9);
    expect(cjkCssText).not.toContain('data:font/woff2');
    expect(cjkCssText).not.toMatch(/\.woff['")]/);
    for (const family of cjkFamilies) {
      expect(cjkCssText, `${cjkStylesheet} missing ${family}`).toContain(family);
    }

    const legacyWoffFiles = readdirSync(join(dist, 'assets')).filter((file) =>
      file.endsWith('.woff'),
    );
    expect(legacyWoffFiles.length, 'legacy .woff assets must be 0').toBe(0);

    const woffFiles = readdirSync(join(dist, 'assets')).filter((file) => file.endsWith('.woff2'));
    const woffBytes = woffFiles.reduce(
      (sum, file) => sum + statSync(join(dist, 'assets', file)).size,
      0,
    );
    expect(woffFiles.length, 'dist/assets/*.woff2 count exceeds cap').toBeGreaterThan(0);
    expect(woffFiles.length, 'dist/assets/*.woff2 count exceeds cap').toBeLessThanOrEqual(
      MAX_WOFF2_FILES,
    );
    expect(woffBytes, 'dist/assets/*.woff2 total bytes exceed 4.0 MiB').toBeLessThanOrEqual(
      MAX_WOFF2_BYTES,
    );

    const oflPath = join(webRoot, 'src/assets/fonts/OFL-1.1.txt');
    expect(existsSync(oflPath), 'missing OFL-1.1.txt notice').toBe(true);
    const oflText = readFileSync(oflPath, 'utf8');
    expect(oflText).toContain('SIL OPEN FONT LICENSE Version 1.1');
    for (const token of cjkAssetTokens) {
      expect(oflText, `OFL-1.1.txt missing ${token}`).toContain(token);
    }

    const cjkCssGzip = gzipSync(cjkCssText).length;
    process.stdout.write(`[bundle] entry CSS: ${(entryCssGzip / 1024).toFixed(1)} kB gzip\n`);
    process.stdout.write(`[bundle] fonts-cjk CSS: ${(cjkCssGzip / 1024).toFixed(1)} kB gzip\n`);
    process.stdout.write(
      `[bundle] woff2 assets: ${woffFiles.length} files, ${(woffBytes / (1024 * 1024)).toFixed(2)} MiB (woff: ${legacyWoffFiles.length})\n`,
    );
  });

  test('every CJK glyph in UI copy and published runtime data is covered by subset woff2 faces', () => {
    const cjkStylesheet = lazyChunkName('fonts-cjk', '.css');
    const cjkCssText = read(`assets/${cjkStylesheet}`);
    const faces = parseFontFaces(cjkCssText);
    expect(faces.length).toBe(9);

    const fontsDir = join(webRoot, 'src/assets/fonts');
    const manifest = JSON.parse(
      readFileSync(join(fontsDir, 'manifest.json'), 'utf8'),
    ) as SubsetManifest;
    expect(manifest.cuts.length).toBe(9);

    const faceMap = new Map<string, ParsedFontFace>();
    for (const face of faces) {
      faceMap.set(`${face.family}:${face.weight}`, face);
    }

    for (const cut of manifest.cuts) {
      const sourcePath = join(fontsDir, cut.file);
      expect(existsSync(sourcePath), `Missing ${sourcePath}. Run: ${REPRO_SUBSET_CMD}`).toBe(true);
      const sourceBytes = readFileSync(sourcePath);
      const actualSha = createHash('sha256').update(sourceBytes).digest('hex');
      expect(actualSha, `SHA-256 drift on ${cut.file}. Run: ${REPRO_SUBSET_CMD}`).toBe(cut.sha256);

      const face = faceMap.get(`${cut.family}:${cut.weight}`);
      expect(face, `Missing @font-face for ${cut.family} ${cut.weight}`).toBeDefined();
      if (face) {
        const builtBytes = readFileSync(join(dist, face.srcAsset));
        expect(
          builtBytes.equals(sourceBytes),
          `Built asset ${face.srcAsset} differs from ${cut.file}`,
        ).toBe(true);
      }
    }

    const runtimeCjk = collectRuntimeCjkCodePoints();
    expect(runtimeCjk.size).toBeGreaterThan(1500);

    const fallbackPairs: Array<{
      sc: [string, number];
      jp: [string, number];
      requireAscii: boolean;
    }> = [
      { sc: ['Noto Sans SC', 300], jp: ['Noto Sans JP', 300], requireAscii: false },
      { sc: ['Noto Sans SC', 400], jp: ['Noto Sans JP', 500], requireAscii: false },
      { sc: ['Noto Sans SC', 500], jp: ['Noto Sans JP', 500], requireAscii: false },
      { sc: ['Noto Serif SC', 600], jp: ['Shippori Mincho', 600], requireAscii: true },
      { sc: ['Noto Serif SC', 900], jp: ['Shippori Mincho', 800], requireAscii: true },
    ];

    for (const pair of fallbackPairs) {
      const scFace = faceMap.get(`${pair.sc[0]}:${pair.sc[1]}`);
      const jpFace = faceMap.get(`${pair.jp[0]}:${pair.jp[1]}`);
      expect(scFace).toBeDefined();
      expect(jpFace).toBeDefined();
      if (!scFace || !jpFace) {
        continue;
      }

      const missingCjk: number[] = [];
      for (const cp of runtimeCjk) {
        if (!scFace.unicodeRange.has(cp) && !jpFace.unicodeRange.has(cp)) {
          missingCjk.push(cp);
        }
      }
      if (missingCjk.length > 0) {
        const sample = missingCjk
          .slice(0, 20)
          .map((cp) => `${String.fromCodePoint(cp)}(U+${cp.toString(16).toUpperCase()})`)
          .join(' ');
        expect(
          missingCjk,
          `Missing ${missingCjk.length} CJK glyph(s) in ${pair.sc[0]} ${pair.sc[1]} U ${pair.jp[0]} ${pair.jp[1]}: ${sample}. Regenerate with: ${REPRO_SUBSET_CMD}`,
        ).toEqual([]);
      }

      if (pair.requireAscii) {
        for (const face of [scFace, jpFace]) {
          const missingAscii: number[] = [];
          for (let cp = 0x20; cp <= 0x7e; cp += 1) {
            if (!face.unicodeRange.has(cp)) {
              missingAscii.push(cp);
            }
          }
          expect(
            missingAscii,
            `Missing Basic Latin glyph(s) in ${face.family} ${face.weight}. Regenerate with: ${REPRO_SUBSET_CMD}`,
          ).toEqual([]);
        }
      }
    }
  });
});
