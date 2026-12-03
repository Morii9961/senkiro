import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = new URL('../../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', root));
const { chromium } = requireFromWeb('@playwright/test');
const { startRollingStockPreview } = await import(
  new URL('packages/rolling-stock/scripts/preview.mjs', root).href
);

function findChromiumExecutable() {
  const candidates = [
    process.env.SENKIRO_CHROMIUM,
    chromium.executablePath(),
    `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
    `${process.env['ProgramFiles(x86)']}/Microsoft/Edge/Application/msedge.exe`,
  ];
  return candidates.find((p) => p !== undefined && existsSync(p));
}

const outDir = fileURLToPath(new URL('apps/web/playwright-report/p3-journey-vehicles/', root));
const checksDir = fileURLToPath(
  new URL('apps/web/playwright-report/p3-journey-vehicles/checks/', root),
);
await mkdir(outDir, { recursive: true });
await mkdir(checksDir, { recursive: true });

const SHOTS_MATRIX = [
  // 1-6: Six featured series from the same 3/4 showcase angle (Desktop 1440x900)
  {
    id: '01-series-jr223',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:jr-west-223&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: '02-series-jr225',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:jr-west-225&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: '03-series-jr281',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:jr-west-281&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: '04-series-keihan8000',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:keihan-8000&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: '05-series-kintetsu80000',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:kintetsu-80000&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: '06-series-n700s',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:shinkansen-n700s&preset=showcase&lod=high',
    expect3d: true,
  },
  // 7-9: Single series (N700S) 3-tier LOD far / mid / near
  {
    id: '07-lod-far-n700s',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:shinkansen-n700s&preset=far&lod=auto',
    expect3d: true,
  },
  {
    id: '08-lod-mid-n700s',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:shinkansen-n700s&preset=mid&lod=auto',
    expect3d: true,
  },
  {
    id: '09-lod-near-n700s',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:shinkansen-n700s&preset=near&lod=auto',
    expect3d: true,
  },
  // 10-12: Atlas partial lit, Atlas municipality evidence, Journey timeline (Desktop 1440x900)
  {
    id: '10-atlas-partial-lit',
    viewport: { width: 1440, height: 900 },
    query: 'scene=atlas-partial',
    expect3d: false,
  },
  {
    id: '11-atlas-municipality-evidence',
    viewport: { width: 1440, height: 900 },
    query: 'scene=atlas-municipality',
    expect3d: false,
    waitSelector: '[data-municipality-polygons]',
  },
  {
    id: '12-journey-timeline',
    viewport: { width: 1440, height: 900 },
    query: 'scene=journey-timeline',
    expect3d: false,
  },
  // 13-14: Mobile 390x844 manual segment entry & vehicle detail
  {
    id: '13-manual-segment',
    viewport: { width: 390, height: 844 },
    query: 'scene=manual-segment',
    expect3d: false,
    afterLoadSelectLine: true,
  },
  {
    id: '14-vehicle-detail',
    viewport: { width: 390, height: 844 },
    query: 'scene=vehicle-detail&series=sk:vehicle:jp:kintetsu-80000',
    expect3d: true,
  },
];

const EXTRA_CHECKS = [
  {
    id: 'webgl-fallback',
    theme: 'light',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:jr-west-225&forceFallback=1',
    expect3d: false,
  },
  {
    id: 'webgl-fallback',
    theme: 'dark',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:jr-west-225&forceFallback=1',
    expect3d: false,
  },
  {
    id: 'archive-e235-0',
    theme: 'light',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:jr-east-e235-0&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: 'archive-metro1000',
    theme: 'light',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:tokyo-metro-1000&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: 'archive-metro17000',
    theme: 'light',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:tokyo-metro-17000&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: 'archive-hankyu9300',
    theme: 'light',
    viewport: { width: 1440, height: 900 },
    query: 'scene=vehicle-showcase&series=sk:vehicle:jp:hankyu-9300&preset=showcase&lod=high',
    expect3d: true,
  },
  {
    id: 'review-drafts-r1',
    theme: 'light',
    viewport: { width: 1440, height: 900 },
    query: 'scene=review-drafts',
    expect3d: false,
  },
  {
    id: 'review-drafts-r1',
    theme: 'dark',
    viewport: { width: 1440, height: 900 },
    query: 'scene=review-drafts',
    expect3d: false,
  },
  {
    id: 'review-drafts-r1-mobile',
    theme: 'light',
    viewport: { width: 390, height: 844 },
    query: 'scene=review-drafts',
    expect3d: false,
  },
  {
    id: 'review-drafts-r1-mobile',
    theme: 'dark',
    viewport: { width: 390, height: 844 },
    query: 'scene=review-drafts',
    expect3d: false,
  },
];

const port = Number(process.env.SENKIRO_P3_S3_PORT ?? 27541);
const server = await startRollingStockPreview(port);
await server.listen();
const baseUrl = `http://127.0.0.1:${port}/`;

const executablePath = findChromiumExecutable();
if (!executablePath) {
  await server.close();
  throw new Error('No Chromium executable found for Playwright.');
}

const browser = await chromium.launch({
  executablePath,
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});

const metrics = [];

async function captureOne(spec, theme, filePath) {
  const context = await browser.newContext({ viewport: spec.viewport });
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    consoleErrors.push(err.message);
  });

  const url = `${baseUrl}?${spec.query}&theme=${theme}&lang=zh-CN`;
  await page.goto(url, { waitUntil: 'networkidle' });

  if (spec.waitSelector) {
    await page.waitForSelector(spec.waitSelector, { timeout: 15000 });
  }
  if (spec.expect3d) {
    await page.waitForFunction(() => Boolean(window.__rollingStockPreview?.ready), null, {
      timeout: 15000,
    });
    await page.waitForTimeout(150);
  } else {
    await page.waitForTimeout(120);
  }

  if (spec.afterLoadSelectLine) {
    // Select JR Kyoto Line and tick first 2 segments so the mobile form echo & reverse toggle show realistic data
    await page.selectOption('select', 'sk:line:kansai:jr-west-kyoto');
    const checks = page.locator('input[type="checkbox"]');
    if ((await checks.count()) >= 2) {
      await checks.nth(0).check();
      await checks.nth(1).check();
    }
    await page.waitForTimeout(80);
  }

  const pageStats = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    preview: window.__rollingStockPreview ?? null,
  }));

  await page.screenshot({ path: filePath, fullPage: true });
  await context.close();

  metrics.push({
    file: filePath,
    id: spec.id,
    theme,
    viewport: `${spec.viewport.width}x${spec.viewport.height}`,
    scrollWidth: pageStats.scrollWidth,
    innerWidth: pageStats.innerWidth,
    horizontalOverflow: pageStats.scrollWidth > pageStats.innerWidth,
    consoleErrorCount: consoleErrors.length,
    consoleErrors,
    stats3d: pageStats.preview?.stats ?? null,
  });
}

try {
  for (const spec of SHOTS_MATRIX) {
    for (const theme of ['light', 'dark']) {
      const vpTag = `${spec.viewport.width}x${spec.viewport.height}`;
      const deviceTag = spec.viewport.width <= 480 ? 'mobile' : 'desktop';
      const filePath = `${outDir}${spec.id}-${deviceTag}-${vpTag}-${theme}.png`;
      await captureOne(spec, theme, filePath);
      process.stdout.write(`Captured ${spec.id}-${theme}\n`);
    }
  }
  for (const extra of EXTRA_CHECKS) {
    const filePath = `${checksDir}${extra.id}-${extra.theme}.png`;
    await captureOne(extra, extra.theme, filePath);
    process.stdout.write(`Captured check ${extra.id}-${extra.theme}\n`);
  }
  await writeFile(`${outDir}capture-metrics.json`, JSON.stringify(metrics, null, 2));
} finally {
  await browser.close();
  await server.close();
}

const failures = metrics.filter(
  (m) =>
    m.horizontalOverflow ||
    m.consoleErrorCount > 0 ||
    (m.stats3d?.projectedBounds?.clipped && !m.id.includes('lod-near')),
);
if (failures.length > 0) {
  process.stderr.write(`Capture checks flagged ${failures.length} issue(s).\n`);
  process.exitCode = 1;
}
