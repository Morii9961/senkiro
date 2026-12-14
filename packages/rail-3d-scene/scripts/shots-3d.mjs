import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { computeSolarEphemeris } from '../src/lighting/solar-ephemeris.ts';

const repo = fileURLToPath(new URL('../../../', import.meta.url));
const webRequire = createRequire(new URL('../../../apps/web/package.json', import.meta.url));
const { chromium } = webRequire('@playwright/test');

export const CORRIDOR = 'shin-okubo-to-shinjuku-yamanote-inner';
export const ENTRY_URL =
  '/?region=kanto&station=sk:station:kanto:jr-east-shin-okubo&lang=en&theme=light';
export const ENTRY_BUTTON = `[data-enter-rail-3d="${CORRIDOR}"]`;
export const CANVAS = '[data-rail-3d-canvas]';
export const VIEWPORT = { width: 1920, height: 1080 };
export const FRAME_LOCK = { ...VIEWPORT, dpr: 1, randomSeed: 20261015, qualityTier: 'default' };

export const shotOptions = {
  url: { type: 'string', default: 'http://127.0.0.1:27435' },
  out: { type: 'string' },
  channel: { type: 'string' },
};

export async function outputDirectory(requested, prefix) {
  if (!requested) {
    return mkdtemp(join(tmpdir(), prefix));
  }
  const roots = [repo, realpathSync(repo), 'E:/SENKIRO'];
  const outsideRepos = (directory) =>
    roots.every((root) => {
      const path = relative(root, directory);
      return (
        isAbsolute(path) ||
        path === '..' ||
        path.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)
      );
    });
  const out = resolve(requested);
  let existing = out;
  while (!existsSync(existing)) {
    const parent = resolve(existing, '..');
    assert(parent !== existing, 'Artifact directory is on an unavailable volume.');
    existing = parent;
  }
  assert(
    outsideRepos(out) && outsideRepos(realpathSync(existing)),
    'Use an artifact directory outside the repositories.',
  );
  await mkdir(out, { recursive: true });
  assert.equal((await readdir(out)).length, 0, 'Use a new or empty artifact directory.');
  return realpathSync(out);
}

export async function launchBrowser(channel) {
  const executablePath = [
    process.env.SENKIRO_CHROMIUM,
    chromium.executablePath(),
    process.env.ProgramFiles &&
      join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
    process.env['ProgramFiles(x86)'] &&
      join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
    '/usr/bin/chromium',
  ].find((file) => file && existsSync(file));
  return chromium.launch({
    ...(channel ? { channel } : { executablePath }),
    args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  });
}

export async function readGpu(browser) {
  const session = await browser.newBrowserCDPSession();
  try {
    const { gpu } = await session.send('SystemInfo.getInfo');
    return gpu;
  } finally {
    await session.detach();
  }
}

export async function openAtlas(page, url) {
  await page.goto(new URL(ENTRY_URL, url).href);
  await waitForAtlas(page);
}

export async function waitForAtlas(page) {
  await page.locator('[data-atlas-panel="ready"]').waitFor();
  await page.locator('[data-map-status="ready"], [data-map-status="no-webgl"]').waitFor();
  await page.locator(ENTRY_BUTTON).waitFor();
}

export async function enterCorridor(page) {
  await page.locator(ENTRY_BUTTON).click();
  await page.waitForFunction(() => !!Reflect.get(window, '__SENKIRO_RAIL_3D_QA__'));
}

export async function waitForAssets(page) {
  await page.waitForFunction(() => {
    const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_QA__');
    if (!qa) {
      return false;
    }
    const ui = qa.getUiState();
    return ui.e235SourceKind === 'glb_draco' && ui.heroLoadedCount > 0 && ui.heroFailedCount === 0;
  });
}

async function lock(page, frame) {
  return page.evaluate(
    (config) => {
      const qa = Reflect.get(window, '__SENKIRO_RAIL_3D_QA__');
      return qa.applyDeterministicState(config);
    },
    { ...FRAME_LOCK, sideWindowSide: 'left', ...frame },
  );
}

function solarAt(altitude) {
  let from = Date.parse('2026-10-15T15:00:00+09:00');
  let to = Date.parse('2026-10-15T21:00:00+09:00');
  while (to - from > 1000) {
    const t = Math.round((from + to) / 2);
    if (computeSolarEphemeris(new Date(t)).altitudeDeg > altitude) {
      from = t;
    } else {
      to = t;
    }
  }
  return computeSolarEphemeris(new Date(Math.round(to / 1000) * 1000)).jstIso;
}

const PERIODS = [
  { lightingPreset: 'noon', jstIso: '2026-10-15T12:00:00+09:00' },
  { lightingPreset: 'sunset', jstIso: solarAt(2) },
  { lightingPreset: 'blue_hour', jstIso: solarAt(-5) },
  { lightingPreset: 'night', jstIso: solarAt(-15) },
];
const FLOOR = (name) => `[data-station-explorer][data-active-level="${name}"]`;

// Three-frame sign reversals flag local bright/dark oscillation. Moving silhouettes and shadows
// can also score. Keep absolute differences alongside the candidate mask for visual review.
async function heatmap(decoder, frames, crop, threshold) {
  return decoder.evaluate(
    async ({ frames, crop, threshold }) => {
      const canvas = document.createElement('canvas');
      canvas.width = crop.width;
      canvas.height = crop.height;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      const [before, current, next] = await Promise.all(
        frames.map(async (frame) => {
          const bytes = Uint8Array.fromBase64(frame);
          const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
          context.drawImage(bitmap, 0, 0);
          bitmap.close();
          return context.getImageData(0, 0, crop.width, crop.height).data;
        }),
      );
      const heat = context.createImageData(crop.width, crop.height);
      let changedPixels = 0;
      let differentPixels = 0;
      let reversingPixels = 0;
      const luma = (data, i) => (54 * data[i] + 183 * data[i + 1] + 19 * data[i + 2]) / 256;
      for (let i = 0; i < heat.data.length; i += 4) {
        const diff = luma(current, i) - luma(before, i);
        const following = luma(next, i) - luma(current, i);
        const reversing =
          diff * following < 0 && Math.min(Math.abs(diff), Math.abs(following)) >= threshold;
        changedPixels += Number(Math.abs(diff) >= threshold);
        differentPixels += Number(diff !== 0);
        reversingPixels += Number(reversing);
        heat.data[i] = reversing ? 255 : 0;
        heat.data[i + 1] = Math.min(255, Math.abs(diff) * 3);
        heat.data[i + 3] = 255;
      }
      context.putImageData(heat, 0, 0);
      return {
        png: canvas.toDataURL('image/png').split(',')[1],
        changedPixels,
        differentPixels,
        reversingPixels,
      };
    },
    { frames: frames.map((buffer) => buffer.toString('base64')), crop, threshold },
  );
}

async function captureMotion(page, decoder, out, period, config) {
  const crop = { x: 620, y: 650, width: 680, height: 260 };
  const threshold = 18;
  const frames = [];
  for (const offset of [0, 0, 0, 16, 32, 48, 64, 80, 96]) {
    const { arcSM, scriptTimeMs } = await lock(page, {
      ...config,
      cameraPreset: 'forward',
      scriptTimeMs: 8_000 + offset,
    });
    const file = `${period}-K1-motion-${frames.length}.png`;
    const png = await page.screenshot({
      path: join(out, file),
      clip: crop,
      animations: 'disabled',
    });
    frames.push({ arcSM, scriptTimeMs, file, png });
  }
  const differences = [];
  for (let i = 1; i < frames.length; i += 1) {
    const indices = [i - 1, i, Math.min(i + 1, frames.length - 1)];
    const { png, ...stats } = await heatmap(
      decoder,
      indices.map((n) => frames[n].png),
      crop,
      threshold,
    );
    const file = `${period}-K1-difference-${i}.png`;
    await writeFile(join(out, file), Buffer.from(png, 'base64'));
    differences.push({ file, indices, ...stats });
  }
  assert(frames.at(-1).arcSM > frames[0].arcSM);
  assert(
    differences.slice(2).some(({ differentPixels }) => differentPixels > 0),
    'No motion visible in the ground crop.',
  );
  return {
    cameraPreset: 'forward',
    checkpoint: 'K1',
    crop,
    threshold,
    frames: frames.map(({ png, ...frame }) => frame),
    differences,
  };
}

async function seekArc(page, config, targetArcM) {
  let from = 30_000;
  let to = 60_000;
  while (to - from > 5) {
    const scriptTimeMs = Math.floor((from + to) / 2);
    const frame = await lock(page, { ...config, scriptTimeMs });
    if (frame.arcSM < targetArcM) {
      from = scriptTimeMs;
    } else {
      to = scriptTimeMs;
    }
  }
  return { scriptTimeMs: to };
}

async function approachPositions(page, solar) {
  // Run this executable with Node 24 --experimental-transform-types for the imported core classes.
  const [
    { extendTrackWithNorthBuffer },
    { NORTH_STAGING_BUFFER_FROM_CP02_M },
    { createShinjukuTrack14PlatformSpec },
    { compileShinjukuCorridor, createShinjukuCorridorStops },
  ] = await Promise.all([
    import('../../rail-3d-assets/src/rail/frames.ts'),
    import('../../rail-3d-assets/src/rail/types.ts'),
    import('../../rail-3d-assets/src/station/types.ts'),
    import('../../rail-3d-core/src/corridor.ts'),
  ]);
  const evidencePath = join(repo, 'docs/3d-research/shinjuku-anchor-control-points.json');
  const evidence = JSON.parse(await readFile(evidencePath, 'utf8'));
  const baseTrack = compileShinjukuCorridor(evidence).track;
  const { track, arcShiftM } = extendTrackWithNorthBuffer(
    baseTrack,
    NORTH_STAGING_BUFFER_FROM_CP02_M - 50.1,
  );
  const stop = await lock(page, { ...solar, checkpointName: 'K4' });
  const { arrival } = createShinjukuCorridorStops(NORTH_STAGING_BUFFER_FROM_CP02_M, stop.arcSM);
  const [canopyArcM] = createShinjukuTrack14PlatformSpec(
    track.lengthM,
    arrival,
    arcShiftM,
  ).canopyRangeSM;
  const targets = {
    'before-canopy-120m': canopyArcM - 120,
    'canopy-entry': canopyArcM,
    'before-stop-120m': stop.arcSM - 120,
  };
  const positions = {};
  for (const [name, arcM] of Object.entries(targets)) {
    positions[name] = await seekArc(page, solar, arcM);
  }
  return { targets, positions };
}

async function captureRun(browser, out, url, report) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 1,
    timezoneId: 'Asia/Tokyo',
  });
  const page = await context.newPage();
  page.setDefaultTimeout(45_000);
  const decoder = await context.newPage();
  const resources = new Set();
  page.on('pageerror', (error) =>
    report.errors.push({ type: 'pageerror', message: error.message }),
  );
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      report.errors.push({ type: message.type(), message: message.text() });
    }
  });
  page.on('response', (response) => {
    const { origin, pathname } = new URL(response.url());
    if (
      origin === new URL(url).origin &&
      response.ok() &&
      pathname.startsWith('/assets/') &&
      !resources.has(pathname)
    ) {
      resources.add(pathname);
    }
  });
  try {
    await page.bringToFront();
    await openAtlas(page, url);
    let approach;
    for (const solar of PERIODS) {
      const period = solar.lightingPreset;
      await enterCorridor(page);
      await waitForAssets(page);
      const group = { period, views: [], motion: null };
      report.periods.push(group);
      approach ??= await approachPositions(page, solar);
      group.approachTargetArcM = approach.targets;
      const capture = async (checkpoint, view, telemetry = null) => {
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        });
        const file = `${period}-${checkpoint}-${view}.png`;
        await page.screenshot({ path: join(out, file), animations: 'disabled' });
        group.views.push({
          checkpoint,
          view,
          file,
          url: page.url(),
          logCounts: Object.fromEntries(
            Object.entries(Object.groupBy(report.errors, (e) => e.type)).map(([type, entries]) => [
              type,
              entries.length,
            ]),
          ),
          telemetry,
        });
      };
      const frames = [
        ['K0', 'overview', 'k0_overview', { checkpointName: 'K0' }],
        ['K1', 'forward', 'forward', { checkpointName: 'K1' }],
        ['K2', 'side-window', 'side_window', { checkpointName: 'K2' }],
        ['K3', 'before-canopy-120m', 'forward', approach.positions['before-canopy-120m']],
        ['K3', 'canopy-entry', 'forward', approach.positions['canopy-entry']],
        ['K3', 'before-stop-120m', 'forward', approach.positions['before-stop-120m']],
        ['K3', 'approach', 'forward', { checkpointName: 'K3' }],
        ['K4', 'cabin', 'side_window', { checkpointName: 'K4' }],
        ['K4', 'platform', 'platform_side', { checkpointName: 'K4' }],
      ];
      for (const [checkpoint, view, cameraPreset, position] of frames) {
        const stats = await lock(page, { ...solar, ...position, cameraPreset });
        assert(stats.deterministicLocked && stats.camera.preset === cameraPreset);
        assert.deepEqual(stats.resolution, { ...VIEWPORT, dpr: 1 });
        assert.equal(stats.solar.jstIso, solar.jstIso);
        if (Object.hasOwn(approach.targets, view)) {
          assert(Math.abs(approach.targets[view] - stats.arcSM) < 0.5);
        }
        await capture(checkpoint, view, stats);
        if (checkpoint === 'K1') {
          group.motion = await captureMotion(page, decoder, out, period, {
            ...solar,
            cameraPreset,
          });
        }
      }
      await page.locator('[data-rail-3d-enter-shinjuku="14"]').click();
      await page.locator('[data-shinjuku-rail-bridge][data-track-number="14"]').waitFor();
      await page.locator(FLOOR('1F')).waitFor();
      await capture('K5', 'shinjuku-1f');
      await page
        .locator('[data-station-explorer]')
        .getByRole('button', { name: 'B1F', exact: true })
        .click();
      await page.locator(FLOOR('B1F')).waitFor();
      await capture('K5', 'shinjuku-b1f');
      await page.locator('[data-shinjuku-return-atlas]').click();
      await waitForAtlas(page);
      await capture('K5', 'return-atlas');
      process.stdout.write(`[shots] ${period}: ${group.views.length} views\n`);
    }
  } finally {
    await context.close();
    const entries = [];
    for (const name of [...resources].sort()) {
      const response = await fetch(new URL(name, url), { signal: AbortSignal.timeout(10_000) });
      assert(response.ok, name);
      const bytes = Buffer.from(await response.arrayBuffer());
      entries.push([
        name,
        { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') },
      ]);
    }
    report.resources = Object.fromEntries(entries);
  }
}

async function main() {
  const { values } = parseArgs({ options: shotOptions });
  const out = await outputDirectory(values.out, 'senkiro-p35-3d-shots-');
  const browser = await launchBrowser(values.channel);
  const report = {
    format: 1,
    url: values.url,
    out,
    resolution: FRAME_LOCK,
    timezone: 'Asia/Tokyo',
    browser: browser.version(),
    gpu: null,
    errors: [],
    periods: [],
    resources: {},
  };
  try {
    report.gpu = await readGpu(browser);
    await captureRun(browser, out, values.url, report);
    assert.equal(report.periods.flatMap((period) => period.views).length, 48);
    assert(
      Object.values(report.resources).some(({ sha256 }) => sha256),
      'No asset hashes captured.',
    );
    assert.equal(
      report.errors.filter(({ type }) => type !== 'warning').length,
      0,
      'See browser errors in shots.json',
    );
  } finally {
    await browser.close();
    await writeFile(join(out, 'shots.json'), JSON.stringify(report, null, 2));
    process.stdout.write(`[shots] ${out}\n`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
