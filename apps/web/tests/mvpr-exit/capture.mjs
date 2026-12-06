/**
 * P3.5-W2 S5 camera matrix on the production build.
 *
 * Usage (PowerShell, from the repository root, after `pnpm --filter @senkiro/web build`):
 *   node apps/web/tests/mvpr-exit/capture.mjs --tag after
 *
 * Serves `apps/web/dist` (or SENKIRO_MVPR_EXIT_DIST) with `vite preview` on port 27471 (SENKIRO_MVPR_EXIT_PORT), takes
 * every camera at 1440×900 and 390×844 in light and dark, and writes `checks.json` with the
 * page facts each shot is reviewed against: whether the resident map is mounted, horizontal
 * overflow, the focused element and console errors. Output goes to the ignored
 * `apps/web/playwright-report/mvpr-exit/<tag>/`. Nothing is downloaded.
 */
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = new URL('../../../../', import.meta.url);
const webRoot = fileURLToPath(new URL('apps/web/', root));
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { chromium } = requireFromWeb('@playwright/test');
const { preview } = await import(pathToFileURL(requireFromWeb.resolve('vite')).href);

const args = process.argv.slice(2);
const tag = args.includes('--tag') ? (args[args.indexOf('--tag') + 1] ?? 'adhoc') : 'adhoc';
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const port = Number(process.env.SENKIRO_MVPR_EXIT_PORT ?? 27471);
const outDir = fileURLToPath(new URL(`apps/web/playwright-report/mvpr-exit/${tag}/`, root));
await mkdir(outDir, { recursive: true });

const st = (slug) => `sk:station:kansai:${slug}`;
const KEIHAN_FROM = st('keihan-yodoyabashi');
const KEIHAN_TO = st('keihan-gion-shijo');
const VIEWPORTS = { d: { width: 1440, height: 900 }, m: { width: 390, height: 844 } };

/** Each camera: URL, optional action, and the locator that must be visible first. */
const CAMERAS = [
  {
    id: '01-route-page',
    url: `/?module=route&from=${KEIHAN_FROM}&to=${KEIHAN_TO}&date=2026-12-05`,
    ready: 'article[data-itinerary-id]',
  },
  {
    id: '02-route-map-open',
    url: '/?module=route',
    ready: '[data-route-planner]',
    action: async (page) => {
      await page.locator('[data-map-start="from"]').click();
      await page.locator('[data-map-pick="from"] canvas').waitFor({ timeout: 45_000 });
      await page.waitForTimeout(1500);
    },
  },
  {
    id: '03-route-map-returned',
    url: '/?module=route',
    ready: '[data-route-planner]',
    action: async (page) => {
      await page.locator('[data-map-start="from"]').click();
      await page.locator('[data-map-pick="from"]').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('[data-map-pick]').waitFor({ state: 'detached' });
    },
  },
  { id: '04-journey-record', url: '/?module=journey&view=record', ready: '[data-ride-entry]' },
  {
    id: '05-journey-footprint',
    url: '/?module=journey&view=footprint',
    ready: '[data-atlas-journey-panel]',
  },
  { id: '06-journey-museum', url: '/?module=journey&view=museum', ready: '[data-journey-mode]' },
  {
    id: '07-vehicle-detail',
    url: '/?module=journey&view=vehicles&vehicle=sk:vehicle:jp:jr-west-281',
    ready: '[data-rolling-stock-stage]',
    settle: 2500,
  },
  {
    id: '08-station-3d',
    url: '/?hub=umeda',
    ready: '[data-station-explorer]',
    settle: 3000,
  },
  {
    id: '09-station-2d-no-webgl',
    url: '/?hub=kyoto',
    ready: '[data-station-explorer]',
    settle: 2000,
    noWebgl: true,
  },
  {
    id: '10-atlas-station-actions',
    url: `/?station=${st('jr-west-osaka')}`,
    ready: '[data-station-actions]',
    settle: 2000,
  },
  {
    id: '11-legacy-tickets',
    url: `/?module=tickets&from=${st('hankyu-osaka-umeda')}&to=${st('hankyu-kyoto-kawaramachi')}`,
    ready: '[data-legacy-fares] [data-fare-total]',
  },
];

function chromiumPath() {
  const candidates = [
    process.env.SENKIRO_CHROMIUM,
    chromium.executablePath(),
    `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
  ];
  return candidates.find((p) => p !== undefined && existsSync(p));
}

const server = await preview({
  root: webRoot,
  configFile: fileURLToPath(new URL('apps/web/vite.config.ts', root)),
  preview: { host: '127.0.0.1', port, strictPort: true },
  // A separate build directory keeps captures off a `dist` another run is serving.
  ...(process.env.SENKIRO_MVPR_EXIT_DIST
    ? { build: { outDir: process.env.SENKIRO_MVPR_EXIT_DIST } }
    : {}),
  logLevel: 'warn',
});
const base = `http://127.0.0.1:${port}`;
const executablePath = chromiumPath();
const gpu = await chromium.launch({ executablePath, args: ['--use-angle=d3d11'] });
const noWebgl = await chromium.launch({
  executablePath,
  args: ['--disable-webgl', '--disable-webgl2', '--disable-3d-apis'],
});

const checks = [];
try {
  for (const camera of CAMERAS) {
    if (only && !camera.id.includes(only)) {
      continue;
    }
    for (const [size, viewport] of Object.entries(VIEWPORTS)) {
      for (const theme of ['light', 'dark']) {
        const browser = camera.noWebgl ? noWebgl : gpu;
        const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
        page.on('console', (msg) => {
          if (msg.type() === 'error') {
            errors.push(`console: ${msg.text()}`);
          }
        });
        const url = `${camera.url}${camera.url.includes('?') ? '&' : '?'}theme=${theme}`;
        const name = `${camera.id}-${size}-${theme}`;
        let failure = null;
        try {
          await page.goto(`${base}${url}`, { waitUntil: 'domcontentloaded' });
          await page.locator(camera.ready).first().waitFor({ timeout: 60_000 });
          if (camera.action) {
            await camera.action(page);
          }
          await page.waitForTimeout(camera.settle ?? 800);
        } catch (error) {
          failure = error instanceof Error ? error.message.split('\n')[0] : String(error);
        }
        await page.screenshot({ path: `${outDir}${name}.png` });
        const facts = await page.evaluate(() => {
          const active = document.activeElement;
          return {
            href: location.search,
            layout: document.querySelector('[data-layout]')?.getAttribute('data-layout') ?? null,
            mapMounted: document.querySelector('[data-map-mount]') !== null,
            overflowX: document.documentElement.scrollWidth - window.innerWidth,
            focus: active
              ? `${active.tagName.toLowerCase()}${active.id ? `#${active.id}` : ''} ${(
                  active.getAttribute('aria-label') ??
                  active.textContent ??
                  ''
                )
                  .trim()
                  .slice(0, 40)}`
              : null,
          };
        });
        checks.push({ name, url, failure, errors, ...facts });
        process.stdout.write(
          `${name}: ${failure ?? 'ok'} layout=${facts.layout} map=${facts.mapMounted} overflow=${facts.overflowX} errors=${errors.length}\n`,
        );
        await context.close();
      }
    }
  }
} finally {
  await writeFile(`${outDir}checks.json`, `${JSON.stringify(checks, null, 2)}\n`);
  await gpu.close();
  await noWebgl.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
