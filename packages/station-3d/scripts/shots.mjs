import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { contrast, hueDistance, readPixels } from './shot-metrics.mjs';

const workspace = new URL('../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', workspace));
const { chromium } = requireFromWeb('@playwright/test');

const args = process.argv.slice(2);
/** Same override as `preview.mjs`, so a capture can target a second preview server. */
const previewOrigin = `http://127.0.0.1:${Number(process.env.SENKIRO_PREVIEW_PORT ?? 27531)}/`;
const tag = args[args.indexOf('--tag') + 1];
assert(args.includes('--tag') && /^[\w-]+$/.test(tag ?? ''), 'Supply --tag <name>');
const requestedHub = args.find((arg) => arg.startsWith('--hub='))?.slice(6) ?? 'kyoto';
const baseline = args.includes('--no-fail');
assert(!baseline || tag.endsWith('-before'), '--no-fail is only for a before capture');
/** `--dir=<name>` picks the artifacts folder (default `p1-s3-shots`; P1-S4 uses `p1-s4-shots`). */
const shotsDir = args.find((arg) => arg.startsWith('--dir='))?.slice(6) ?? 'p1-s3-shots';
assert(/^[\w-]+$/.test(shotsDir), 'Supply --dir=<folder name>');
const output = new URL(`artifacts/${shotsDir}/${tag}/`, workspace);
await mkdir(output, { recursive: true });

const hubs = {
  kyoto: ['subway-platform', 'shinkansen-platform-13-14', 'jr-west-platform-8-9', 'B2F', 12],
  umeda: ['jr-1-2', 'metro-1', 'jr-1-2', '2F', 16],
  shinjuku: [
    'jr-east-shinjuku-1-2',
    'odakyu-2f-south-gate-unpaid',
    'jr-east-shinjuku-1-2',
    '1F',
    18,
  ],
  yokohama: [
    'jr-east-platform-3-4',
    'tokyu-minatomirai-platform-1-2',
    'jr-east-platform-3-4',
    'B3F',
    18,
  ],
  nagoya: ['jr-central-platform-2', 'meitetsu-platform-1', 'jr-central-platform-2', 'B1F', 18],
  sapporo: ['jr-platform-2', 'subway-sapporo-namboku-platform-1-2', 'jr-platform-2', 'B2F', 18],
  namba: ['midosuji-platform-1', 'kintetsu-platform-1-2', 'midosuji-platform-1', 'B1F', 18],
  sannomiya: ['jr-platform-1-2', 'hankyu-platform-3-4', 'jr-platform-1-2', '2F', 18],
  tokyo: ['jr-east-platform-1-2', 'jr-central-platform-14-15', 'jr-east-platform-1-2', '1F', 18],
  hakata: [
    'jr-kyushu-platform-1-2',
    'shinkansen-platform-11-12',
    'jr-kyushu-platform-1-2',
    '2F',
    18,
  ],
  shinagawa: ['jr-east-platform-1', 'jr-central-platform-21-22', 'jr-east-platform-1', '2F', 18],
  ikebukuro: ['jr-east-platform-1-2', 'tobu-platform-5', 'jr-east-platform-1-2', 'B1F', 18],
  shibuya: [
    'jr-east-platform-1-2',
    'tokyo-metro-ginza-platform-1-2',
    'jr-east-platform-1-2',
    '3F',
    18,
  ],
};
/** Hubs without a B1F skip the shots of that floor. */
const noB1F = new Set(['shinagawa']);

const selectedHubs = Object.entries(hubs).filter(
  ([hub]) => requestedHub === 'all' || hub === requestedHub,
);
assert(selectedHubs.length > 0, `Unknown hub: ${requestedHub}`);

const common = [
  ['light-3d-home', {}],
  ['dark-3d-home', {}],
  ['dark-3d-stacked', { action: 'stacked' }],
  ['dark-3d-orbit', { action: 'orbit' }],
  ['dark-3d-near', { action: 'near' }],
  ['dark-3d-floor', { level: 'B1F' }],
  ['light-3d-route', { action: 'route' }],
  ['dark-3d-route', { action: 'route' }],
  ['dark-3d-route-step', { action: 'step' }],
  ['dark-3d-select', { action: 'select' }],
  ['light-2d-1f', { level: '1F' }],
  ['dark-2d-1f', { level: '1F' }],
  ['dark-2d-b1f', { level: 'B1F' }],
  ['dark-2d-route', { action: 'route' }],
  ['dark-embed-896', { width: 896 }],
  ['dark-embed-512', { width: 512 }],
];

const extra = [
  ['light-2d-2f', { level: '2F' }],
  ['dark-2d-3f', { level: '3F' }],
  ['ja-3d-home', { locale: 'ja' }],
  ['en-3d-home', { locale: 'en' }],
  ['dark-sources-dialog', { action: 'sources' }],
  ['light-embed-512', { width: 512 }],
];

// Shinjuku opens as a compact stack (2026-11-29); these show it with «分层展开» pressed.
const shinjukuExtra = [
  ['dark-3d-exploded', { action: 'exploded' }],
  ['light-3d-exploded', { action: 'exploded' }],
  ['dark-3d-exploded-low', { action: 'exploded-low' }],
];
// Floors whose plans face north by planNorth 'z-' (R3 review fix): north must read up or left.
const umedaExtra = [
  ['dark-2d-3f', { level: '3F' }],
  ['dark-2d-m2f', { level: '中2F' }],
  ['dark-2d-b2f', { level: 'B2F' }],
];
const extras = {
  kyoto: [...extra, ['dark-2d-b2f', { level: 'B2F' }]],
  umeda: umedaExtra,
  shinjuku: shinjukuExtra,
};

const matrixOf = (hub) =>
  [...common, ...(extras[hub] ?? [])].filter(
    ([, { level }]) => !(noB1F.has(hub) && level === 'B1F'),
  );

const launch = { args: ['--use-angle=d3d11'] };
let browser;
try {
  browser = await chromium.launch({ ...launch, channel: 'chrome' });
} catch (error) {
  process.stdout.write(`System Chrome unavailable: ${String(error)}\n`);
  browser = await chromium.launch(launch);
}

const shots = [];
const failures = [];
async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
}

async function stage(page, action, hub, hubData) {
  const canvas = page.locator('[data-station-viewport] canvas');
  const explode = page.getByRole('button', { name: '分层展开', exact: true });
  if (action === 'stacked' && (await explode.getAttribute('aria-pressed')) === 'true') {
    await explode.click();
  }
  if (action === 'exploded' || action === 'exploded-low') {
    if ((await explode.getAttribute('aria-pressed')) !== 'true') {
      await explode.click();
    }
    await settle(page);
    assert.equal(await explode.getAttribute('aria-pressed'), 'true');
  }
  if (action === 'exploded-low') {
    // Drag upwards: the orbit drops towards the horizon.
    const box = await canvas.boundingBox();
    assert(box);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y - 90, { steps: 8 });
    await page.mouse.up();
  }
  if (action === 'orbit' || action === 'near') {
    const box = await canvas.boundingBox();
    assert(box);
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    if (action === 'orbit') {
      await page.mouse.down();
      await page.mouse.move(x + 260, y - 120, { steps: 8 });
      await page.mouse.up();
      await settle(page);
      const before = await page.evaluate(() => window.__stationPreview.stats()?.cameraDirection);
      for (let toggle = 0; toggle < 2; toggle += 1) {
        await explode.click();
        await settle(page);
        if (before) {
          const after = await page.evaluate(() => window.__stationPreview.stats()?.cameraDirection);
          assert(after && Math.hypot(...after.map((axis, i) => axis - before[i])) < 1e-6);
        }
      }
    } else {
      for (let n = 0; n < 6; n += 1) {
        await page.mouse.wheel(0, -240);
        await settle(page);
      }
    }
  }
  if (action === 'route' || action === 'step') {
    const selects = page.locator('[data-station-explorer] aside select');
    await selects.nth(0).selectOption(`sk:place:${hub}:${hubData[0]}`);
    await selects.nth(1).selectOption(`sk:place:${hub}:${hubData[1]}`);
    if (hub !== 'shinjuku') {
      const toggle = page.getByRole('checkbox');
      if (await toggle.count()) {
        await toggle.check();
      } else {
        await page.getByRole('button', { name: '只走电梯', exact: true }).click();
      }
    }
    await page.locator('[data-station-route-mode][data-reachable=true]').waitFor();
    if (action === 'step') {
      await page.locator('[data-route-step]').nth(2).click();
    }
  }
  if (action === 'sources') {
    await page.getByRole('button', { name: '查看来源', exact: false }).first().click();
    await page.getByRole('dialog').waitFor();
  }
}

async function capture(page, hub, name, options, hubData) {
  const errors = [];
  const error = (kind, message) => errors.push({ kind, message });
  const pageError = (event) => error('pageerror', event.message);
  const consoleMessage = (event) => {
    if (event.type() === 'error') {
      error('console.error', event.text());
    }
  };
  page.on('pageerror', pageError);
  page.on('console', consoleMessage);
  const theme = name.startsWith('light-') ? 'light' : 'dark';
  const view = name.includes('-2d-') ? '2d' : '3d';
  const query = new URLSearchParams({
    hub,
    theme,
    view,
    width: String(options.width ?? 1200),
    locale: options.locale ?? 'zh-CN',
  });
  const level = options.level ?? (view === '2d' && options.action === 'route' ? hubData[3] : '');
  if (level) {
    query.set('level', level);
  }
  if (options.action === 'select') {
    query.set('selected', `sk:place:${hub}:${hubData[2]}`);
  }
  try {
    await page.goto(new URL(`?${query}`, previewOrigin).href);
    await page.waitForFunction(() => Boolean(window.__stationPreview));
    await page.evaluate(() => window.__stationPreview.ready);
    await stage(page, options.action, hub, hubData);
    await settle(page);
    const state = await page.evaluate(() => {
      const preview = window.__stationPreview;
      const explorer = document.querySelector('[data-station-explorer]');
      const map = explorer.querySelector('[data-station-viewport], [data-station-plan-2d]');
      const texts = [];
      const walker = document.createTreeWalker(map, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent.trim();
        if (text) {
          texts.push(text);
        }
      }
      const buttons = [...explorer.querySelectorAll('[aria-pressed=true]')].map((button) => {
        const style = getComputedStyle(button);
        return {
          text: button.textContent.trim(),
          color: style.color,
          background: style.backgroundColor,
        };
      });
      const box = explorer.getBoundingClientRect();
      return {
        labels: preview.labelRectangles(),
        stationIds: preview.stationIds,
        canvas: preview.canvasRectangle(),
        stats: preview.stats(),
        truncations: texts.filter((text) => /(?:…|\.{3})$/.test(text)),
        letterSymbols: [...map.querySelectorAll('svg text')].filter((node) =>
          /^(?:S|E|L|SE|SL|EL|SEL)$/.test(node.textContent.trim()),
        ).length,
        panels: map.querySelectorAll('[data-panel]').length,
        overflow: Math.max(
          0,
          explorer.scrollWidth - explorer.clientWidth,
          Math.round(box.right - innerWidth),
        ),
        buttons,
      };
    });

    const file = `${hub}-${name}.png`;
    await page.screenshot({ path: fileURLToPath(new URL(file, output)), animations: 'disabled' });
    if (options.action === 'sources') {
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
    }
    if (state.canvas) {
      await page.evaluate(() => window.__stationPreview.setModelOnly(true));
      try {
        const image = await page
          .locator('[data-station-viewport] canvas')
          .screenshot({ animations: 'disabled' });
        state.model = await page.evaluate(readPixels, image.toString('base64'));
      } finally {
        await page.evaluate(() => window.__stationPreview.setModelOnly(false));
      }
    }
    const shot = { hub, file, ...state, errors, metrics: {} };
    const home = name === 'light-3d-home' || name === 'dark-3d-home';
    if (home && state.model) {
      const { widthShare, heightShare, median, p05 } = state.model;
      const large = Math.max(widthShare, heightShare);
      shot.metrics.M1 = {
        widthShare,
        heightShare,
        pass: large >= 0.8 && large <= 0.92 && Math.min(widthShare, heightShare) >= 0.45,
      };
      shot.metrics.M2 = { median, p05, pass: median >= 68 && median <= 88 && p05 >= 35 };
      const ids = new Set(state.labels.map(({ id }) => id));
      const missingStations = state.stationIds.filter((id) => !ids.has(id));
      // P1-S4: the floor badges are the model's floor axis (style §8 asks for one per floor) and
      // are counted apart, so Shinjuku's ten stations and ten floors both fit.
      const floorBadges = state.labels.filter(({ id }) => id?.startsWith('floor:')).length;
      const labels = state.labels.length - floorBadges;
      shot.metrics.M4 = {
        labels,
        floorBadges,
        total: state.labels.length,
        missingStations,
        pass: labels <= hubData[4] && floorBadges > 0 && missingStations.length === 0,
      };
      shot.metrics.M9 = {
        ...state.stats,
        pass: state.stats.drawCalls > 0 && state.stats.drawCalls <= 12,
      };
    }
    if (state.model) {
      const boxes = state.labels;
      const area = boxes.reduce((sum, box) => sum + box.width * box.height, 0);
      const overlap = boxes.some((a, i) =>
        boxes
          .slice(i + 1)
          .some(
            (b) =>
              Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) &&
              Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y),
          ),
      );
      const share = area / state.model.area;
      shot.metrics.M5 = { share, overlap, pass: share <= 0.18 && !overlap };
    }
    shot.metrics.M6 = { count: state.truncations.length, pass: state.truncations.length === 0 };
    if (view === '2d') {
      shot.metrics.M7 = { count: state.letterSymbols, pass: state.letterSymbols === 0 };
    }
    shot.metrics.M10 = { pixels: state.overflow, pass: state.overflow === 0 };
    const pressed = state.buttons.map((button) => contrast(button.color, button.background));
    shot.metrics.M11 = {
      minimum: Math.min(...pressed),
      pass: pressed.length > 0 && pressed.every((value) => value >= 4.5),
    };
    shot.metrics.M13 = { count: errors.length, pass: errors.length === 0 };
    shots.push(shot);
    process.stdout.write(`${file}\n`);
  } finally {
    page.off('pageerror', pageError);
    page.off('console', consoleMessage);
  }
}

try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  page.setDefaultTimeout(10000);
  for (const [hub, hubData] of selectedHubs) {
    const matrix = matrixOf(hub);
    for (const [name, options] of matrix) {
      await capture(page, hub, name, options, hubData);
    }
    const light = shots.find((shot) => shot.file === `${hub}-light-3d-home.png`);
    const dark = shots.find((shot) => shot.file === `${hub}-dark-3d-home.png`);
    const darkSamples = new Map(dark.model.samples.map(({ x, y, color }) => [`${x},${y}`, color]));
    const candidates = light.model.samples.flatMap(({ x, y, color }) => {
      const other = darkSamples.get(`${x},${y}`);
      return other ? [{ x, y, angle: hueDistance(color, other) }] : [];
    });
    const probes = [0.2, 0.5, 0.8].flatMap(
      (fraction) => candidates[Math.floor(candidates.length * fraction)] ?? [],
    );
    dark.metrics.M12 = {
      probes,
      pass: probes.length === 3 && probes.every(({ angle }) => angle <= 6),
    };
  }
} finally {
  await browser.close();
  for (const { file, metrics } of shots) {
    for (const [id, values] of Object.entries(metrics)) {
      if (!values.pass) {
        failures.push({ file, id, values });
      }
    }
  }
  await writeFile(
    new URL('metrics.json', output),
    `${JSON.stringify(
      {
        browser: browser.version(),
        screenshots: shots.length,
        failures,
        shots,
      },
      null,
      2,
    )}\n`,
  );
}
assert.equal(
  shots.length,
  selectedHubs.reduce((count, [hub]) => count + matrixOf(hub).length, 0),
);
const gates = args
  .find((arg) => arg.startsWith('--gates='))
  ?.slice(8)
  .split(',');
const failed = failures.filter(({ id }) => !gates || gates.includes(id));
for (const { file, id } of failed) {
  process.stdout.write(`${file}: ${id} failed\n`);
}
process.stdout.write(`${shots.length} screenshots, ${failures.length} failing measurements\n`);
if (!baseline && failed.length > 0) {
  process.exitCode = 1;
}
