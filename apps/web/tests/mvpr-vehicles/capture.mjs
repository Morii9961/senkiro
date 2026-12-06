/**
 * P3.5-W1-S5 screenshot and interaction harness for the vehicle catalogue.
 *
 * Usage (PowerShell, from the repository root, after `pnpm --filter @senkiro/web build`):
 *   node apps/web/tests/mvpr-vehicles/capture.mjs --tag after
 *
 * It serves the production build with `vite preview` on port 27561 (override with
 * SENKIRO_MVPR_VEHICLES_PORT), takes the S5 camera matrix in light and dark, and writes
 * `checks.json` with overflow, canvas, focus and console findings. Output goes to the ignored
 * `apps/web/playwright-report/mvpr-vehicles/<tag>/`. Nothing is downloaded.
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
const tagIndex = args.indexOf('--tag');
const tag = tagIndex >= 0 ? (args[tagIndex + 1] ?? 'adhoc') : 'adhoc';
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const port = Number(process.env.SENKIRO_MVPR_VEHICLES_PORT ?? 27561);
const outDir = fileURLToPath(new URL(`apps/web/playwright-report/mvpr-vehicles/${tag}/`, root));
await mkdir(outDir, { recursive: true });

const SERIES = [
  ['223', 'sk:vehicle:jp:jr-west-223'],
  ['225', 'sk:vehicle:jp:jr-west-225'],
  ['281', 'sk:vehicle:jp:jr-west-281'],
  ['k8000', 'sk:vehicle:jp:keihan-8000'],
  ['k80000', 'sk:vehicle:jp:kintetsu-80000'],
  ['n700s', 'sk:vehicle:jp:shinkansen-n700s'],
];
const THEMES = ['light', 'dark'];
const DESKTOP = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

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
const write = (line) => process.stdout.write(`${line}\n`);

async function openPage(browser, viewport, url) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console: ${msg.text()}`);
    }
  });
  await page.goto(`${base}${url}`, { waitUntil: 'networkidle' });
  return { context, page, errors };
}

async function pageFacts(page) {
  return page.evaluate(() => {
    const win = window;
    const statsFn = win.__SENKIRO_PREVIEW_STATS__;
    return {
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      canvases: document.querySelectorAll('canvas').length,
      stageCanvases: document.querySelectorAll('[data-rolling-stock-stage] canvas').length,
      previews: document.querySelectorAll('[data-series-preview]').length,
      previewModes: Array.from(document.querySelectorAll('[data-series-preview]')).map((el) => ({
        id: el.getAttribute('data-series-preview'),
        mode: el.getAttribute('data-preview-mode'),
      })),
      previewStats: typeof statsFn === 'function' ? statsFn() : null,
      photos: Array.from(document.querySelectorAll('[data-vehicle-photo] img')).map((img) => ({
        src: img.getAttribute('src'),
        loaded: img.complete && img.naturalWidth > 0,
      })),
      attribution: Array.from(document.querySelectorAll('[data-photo-attribution]')).map(
        (node) => node.textContent ?? '',
      ),
      webgl:
        document.querySelector('[data-rolling-stock-stage]')?.getAttribute('data-webgl') ?? null,
      lod:
        document.querySelector('[data-rolling-stock-stage]')?.getAttribute('data-active-lod') ??
        null,
    };
  });
}

async function waitForPreviews(page) {
  const previews = page.locator('[data-series-preview]');
  if ((await previews.count()) === 0) {
    return;
  }
  await page
    .waitForFunction(
      () => {
        const nodes = Array.from(document.querySelectorAll('[data-series-preview]'));
        if (nodes.length === 0) {
          return false;
        }
        const settled = nodes.every((n) => {
          const mode = n.getAttribute('data-preview-mode');
          return mode === 'webgl' || mode === 'silhouette';
        });
        if (!settled) {
          return false;
        }
        const statsFn = window.__SENKIRO_PREVIEW_STATS__;
        const stats = typeof statsFn === 'function' ? statsFn() : null;
        return !stats || stats.liveContexts === 0;
      },
      null,
      { timeout: 15000 },
    )
    .catch(() => {});
}

async function waitForStage(page) {
  const stage = page.locator('[data-rolling-stock-stage]');
  if ((await stage.count()) === 0) {
    return;
  }
  await page
    .waitForFunction(
      () => {
        const node = document.querySelector('[data-rolling-stock-stage]');
        return (
          node?.getAttribute('data-webgl') === 'false' ||
          (node?.getAttribute('data-active-lod') ?? 'fallback') !== 'fallback'
        );
      },
      null,
      { timeout: 20000 },
    )
    .catch(() => {});
  await page.waitForTimeout(600);
}

async function waitForImages(page) {
  await page
    .waitForFunction(
      () =>
        Array.from(document.images).every(
          (img) => img.complete || img.getAttribute('loading') === 'lazy',
        ),
      null,
      { timeout: 20000 },
    )
    .catch(() => {});
  await page.waitForTimeout(300);
}

async function shoot(name, browser, viewport, url, { fullPage = false } = {}) {
  if (only && !name.includes(only)) {
    return;
  }
  const { context, page, errors } = await openPage(browser, viewport, url);
  await page.waitForSelector('[data-vehicle-gallery]', { timeout: 20000 });
  await waitForPreviews(page);
  await waitForStage(page);
  await waitForImages(page);
  await page.screenshot({ path: `${outDir}${name}.png`, fullPage });
  const stage = page.locator('[data-rolling-stock-stage]');
  if ((await stage.count()) > 0) {
    await stage.screenshot({ path: `${outDir}${name}-stage.png` });
  }
  const facts = await pageFacts(page);
  checks.push({
    name,
    url,
    viewport,
    ...facts,
    overflow: facts.scrollWidth > facts.innerWidth,
    errors,
  });
  write(`${name}: canvases=${facts.canvases} overflow=${facts.scrollWidth > facts.innerWidth}`);
  await context.close();
}

for (const theme of THEMES) {
  await shoot(`d-home-${theme}`, gpu, DESKTOP, `/vehicles?theme=${theme}`);
  for (const [code, id] of SERIES) {
    await shoot(
      `d-detail-${code}-${theme}`,
      gpu,
      DESKTOP,
      `/vehicles?vehicle=${id}&theme=${theme}`,
    );
  }
  await shoot(`m-home-${theme}`, gpu, PHONE, `/vehicles?theme=${theme}`);
  await shoot(`m-home-full-${theme}`, gpu, PHONE, `/vehicles?theme=${theme}`, { fullPage: true });
  await shoot(
    `m-detail-225-${theme}`,
    gpu,
    PHONE,
    `/vehicles?vehicle=sk:vehicle:jp:jr-west-225&theme=${theme}`,
  );
  await shoot(
    `m-fallback-225-${theme}`,
    noWebgl,
    PHONE,
    `/vehicles?vehicle=sk:vehicle:jp:jr-west-225&theme=${theme}`,
  );
  await shoot(`m-fallback-home-${theme}`, noWebgl, PHONE, `/vehicles?theme=${theme}`);
}

// Interaction & scroll coverage: row 2 previews, service candidate boundary, photo + attribution, no-WebGL silhouettes, and full detail flow.
if (!only || only === 'flow') {
  for (const theme of THEMES) {
    // Desktop home scrolled to row 2 (8000 / 80000 / N700S)
    {
      const { context, page, errors } = await openPage(gpu, DESKTOP, `/vehicles?theme=${theme}`);
      await page.waitForSelector('[data-series-card="sk:vehicle:jp:shinkansen-n700s"]');
      await page
        .locator('[data-series-card="sk:vehicle:jp:shinkansen-n700s"]')
        .scrollIntoViewIfNeeded();
      await waitForPreviews(page);
      await page.screenshot({ path: `${outDir}d-home-row2-${theme}.png` });
      checks.push({ name: `d-home-row2-${theme}`, ...(await pageFacts(page)), errors });
      await context.close();
    }

    // Desktop detail photo + attribution + identification table (225 and 281)
    for (const [code, id] of [
      ['225', 'sk:vehicle:jp:jr-west-225'],
      ['281', 'sk:vehicle:jp:jr-west-281'],
    ]) {
      const { context, page, errors } = await openPage(
        gpu,
        DESKTOP,
        `/vehicles?vehicle=${id}&theme=${theme}`,
      );
      await page.waitForSelector('[data-vehicle-photo]');
      await waitForImages(page);
      await page.locator('[data-vehicle-photo]').first().scrollIntoViewIfNeeded();
      await page.waitForTimeout(250);
      await page.screenshot({ path: `${outDir}d-detail-${code}-photo-${theme}.png` });
      checks.push({
        name: `d-detail-${code}-photo-${theme}`,
        ...(await pageFacts(page)),
        errors,
      });
      await context.close();
    }

    // Service candidate vs manual search boundary scrolled to show both sections
    {
      const { context, page, errors } = await openPage(gpu, DESKTOP, `/vehicles?theme=${theme}`);
      await page.waitForSelector('[data-service-filter]');
      await waitForPreviews(page);
      await page.locator('[data-service-filter]').selectOption('jr-west:kanku-rapid');
      await page.locator('[data-vehicle-search]').fill('281');
      await page.locator('[data-manual-search-section]').scrollIntoViewIfNeeded();
      await waitForPreviews(page);
      await page.screenshot({ path: `${outDir}d-search-kanku-281-${theme}.png` });
      const searchFacts = await page.evaluate(() => ({
        candidates: Array.from(
          document.querySelectorAll('[data-service-candidates-section] [data-series-card]'),
        ).map((el) => el.getAttribute('data-series-card')),
        manualSearch: Array.from(
          document.querySelectorAll('[data-manual-search-section] [data-series-card]'),
        ).map((el) => ({
          id: el.getAttribute('data-series-card'),
          basis: el.getAttribute('data-choice-basis'),
          inServiceCandidates: el.getAttribute('data-in-service-candidates'),
        })),
      }));
      checks.push({
        name: `d-search-kanku-281-${theme}`,
        ...(await pageFacts(page)),
        searchFacts,
        errors,
      });
      await context.close();
    }

    // Mobile no-WebGL home scrolled to expose silhouette cards
    {
      const { context, page, errors } = await openPage(noWebgl, PHONE, `/vehicles?theme=${theme}`);
      await page.waitForSelector('[data-series-card="sk:vehicle:jp:jr-west-225"]');
      await page.locator('[data-series-card="sk:vehicle:jp:jr-west-225"]').scrollIntoViewIfNeeded();
      await waitForPreviews(page);
      await page.screenshot({ path: `${outDir}m-fallback-home-scroll-${theme}.png` });
      checks.push({
        name: `m-fallback-home-scroll-${theme}`,
        ...(await pageFacts(page)),
        errors,
      });
      await context.close();
    }
  }

  const { context, page, errors } = await openPage(gpu, PHONE, '/vehicles');
  await page.waitForSelector('[data-series-card]');
  await waitForPreviews(page);
  const flow = { steps: [] };
  await page.evaluate(() => window.scrollTo(0, 0));
  const card = page.locator('[data-series-card="sk:vehicle:jp:kintetsu-80000"]');
  await card.scrollIntoViewIfNeeded();
  const scrollBefore = await page.evaluate(() => {
    let cur = document.querySelector('[data-vehicle-gallery]')?.parentElement ?? null;
    while (cur && window.getComputedStyle(cur).overflowY !== 'auto') {
      cur = cur.parentElement;
    }
    return { win: window.scrollY, panel: cur ? cur.scrollTop : null };
  });
  await card.click();
  await page.waitForSelector('[data-vehicle-detail]', { timeout: 15000 });
  await waitForStage(page);
  flow.steps.push({ step: 'open-80000', ...(await pageFacts(page)) });
  const next = page.locator('[data-series-next]');
  if ((await next.count()) > 0) {
    for (let i = 0; i < 6; i += 1) {
      await next.click();
      await waitForStage(page);
      flow.steps.push({
        step: `next-${i + 1}`,
        series: await page.locator('[data-vehicle-detail]').getAttribute('data-vehicle-detail'),
        ...(await pageFacts(page)),
      });
    }
  }
  const back = page.locator('[data-vehicle-back]');
  if ((await back.count()) === 0) {
    flow.note = 'no [data-vehicle-back] hook in this build';
    checks.push({ name: 'flow', ...flow, errors });
    await context.close();
    await finish();
  }
  await back.first().click();
  await page.waitForSelector('[data-series-card]');
  await waitForPreviews(page);
  await page.waitForTimeout(400);
  flow.afterBack = {
    ...(await pageFacts(page)),
    focused: await page.evaluate(
      () => document.activeElement?.getAttribute('data-series-card') ?? null,
    ),
    scroll: await page.evaluate(() => {
      let cur = document.querySelector('[data-vehicle-gallery]')?.parentElement ?? null;
      while (cur && window.getComputedStyle(cur).overflowY !== 'auto') {
        cur = cur.parentElement;
      }
      return { win: window.scrollY, panel: cur ? cur.scrollTop : null };
    }),
    scrollBefore,
  };
  flow.errors = errors;
  await page.screenshot({ path: `${outDir}m-flow-after-back-light.png` });
  checks.push({ name: 'flow', ...flow });
  write(`flow: afterBack canvases=${flow.afterBack.canvases} focused=${flow.afterBack.focused}`);
  await context.close();
}

await finish();

async function finish() {
  await writeFile(`${outDir}checks.json`, `${JSON.stringify(checks, null, 2)}\n`);
  await gpu.close();
  await noWebgl.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
  write(`wrote ${checks.length} checks to ${outDir}`);
  process.exit(0);
}
