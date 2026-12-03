import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const workspaceRoot = new URL('../../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', workspaceRoot));
const requireFromMuseum = createRequire(
  new URL('packages/ticket-museum/package.json', workspaceRoot),
);

const { createServer } = await import(pathToFileURL(requireFromWeb.resolve('vite')).href);
const { default: react } = await import(
  pathToFileURL(requireFromWeb.resolve('@vitejs/plugin-react')).href
);
const { chromium, firefox, webkit } = requireFromWeb('@playwright/test');
const { prepareZXingModule, readBarcodes, writeBarcode } = await import(
  pathToFileURL(requireFromMuseum.resolve('zxing-wasm/full')).href
);

const args = process.argv.slice(2);
const roundArg = args.find((a) => a.startsWith('--round='))?.slice(8) ?? 'round-1';
assert(/^[a-z0-9-]+$/i.test(roundArg), `Invalid --round argument: ${roundArg}`);

const port = Number(process.env.SENKIRO_TICKET_PREVIEW_PORT ?? 27542);
const origin = `http://127.0.0.1:${port}/`;

const reportBaseDir = new URL('apps/web/playwright-report/p3-ticket-museum/', workspaceRoot);
const roundDir = new URL(`${roundArg}/`, reportBaseDir);
const exportsDir = new URL('exports/', reportBaseDir);
await mkdir(roundDir, { recursive: true });
await mkdir(exportsDir, { recursive: true });

const WATERMARK = 'SAMPLE · 記念用 · 乗車不可';
const SCAN_FORMATS = ['QRCode', 'Aztec', 'Code128', 'PDF417'];

async function calibrateBarcodeDetector() {
  const wasmPath = requireFromMuseum.resolve('zxing-wasm/full/zxing_full.wasm');
  const bytes = readFileSync(wasmPath);
  const wasmBinary = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  await prepareZXingModule({ overrides: { wasmBinary }, fireImmediately: true });

  const controls = [
    { format: 'QRCode', payload: 'CALIBRATE-QR-SENKIRO' },
    { format: 'Aztec', payload: 'CALIBRATE-AZTEC-SENKIRO' },
    { format: 'Code128', payload: 'CALIBRATE-C128' },
    { format: 'PDF417', payload: 'CALIBRATE-PDF417-SENKIRO' },
  ];
  const results = [];
  for (const item of controls) {
    const encoded = await writeBarcode(item.payload, {
      format: item.format,
      scale: 4,
      withHRT: false,
    });
    assert.equal(encoded.error, '', `writeBarcode failed for ${item.format}`);
    assert(encoded.image, `missing positive image for ${item.format}`);
    const decoded = await readBarcodes(encoded.image, {
      formats: SCAN_FORMATS,
      tryHarder: true,
    });
    assert(decoded.length >= 1, `Positive control failed to decode ${item.format}`);
    assert.equal(decoded[0].format, item.format);
    assert.equal(decoded[0].text, item.payload);
    results.push({ format: item.format, payload: item.payload, decodedText: decoded[0].text });
  }
  return results;
}

function startPreviewServer() {
  return createServer({
    configFile: false,
    root: fileURLToPath(new URL('./preview/', import.meta.url)),
    server: {
      host: '127.0.0.1',
      port,
      strictPort: true,
      fs: { allow: [fileURLToPath(workspaceRoot)] },
    },
    plugins: [react()],
  });
}

async function runInteractiveJourney(browser, browserName) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.push(`console.error: ${msg.text()}`);
    }
  });

  try {
    // 1. Empty state -> Collect -> Switch 3 templates -> Switch 3 locales -> Cancel -> Collect & Save -> Reopen -> Poster
    await page.goto(`${origin}?empty=1&lang=zh-CN&theme=light`);
    await page.locator('[data-museum-empty]').waitFor();

    await page.getByRole('button', { name: '挑选实乘记录制作第一张纪念票' }).click();
    await page.locator('[data-museum-collect]').waitFor();

    await page.getByRole('button', { name: '昭和 B 型硬券（剪票钳口）' }).click();
    await page.getByRole('button', { name: '关西私铁栗色典藏卡' }).click();
    await page.getByRole('button', { name: '国铁/JR 风青磁纹' }).click();

    await page.locator('[data-preview-lang="ja"]').click();
    await page.getByRole('heading', { name: '実乗記録から記念きっぷを作成' }).waitFor();
    await page.locator('[data-preview-lang="en"]').click();
    await page.getByRole('heading', { name: 'Collect Keepsake from Eligible Ride' }).waitFor();
    await page.locator('[data-preview-lang="zh-CN"]').click();

    await page.getByRole('button', { name: '取消' }).click();
    await page.locator('[data-museum-empty]').waitFor();

    await page.getByRole('button', { name: '新建收藏票' }).click();
    await page.getByRole('button', { name: '昭和 B 型硬券（剪票钳口）' }).click();
    await page.getByRole('button', { name: '保存至收藏册' }).click();
    await page.locator('[data-museum-detail]').waitFor();

    await page.getByRole('button', { name: '返回收藏册' }).click();
    await page.getByRole('button', { name: '查看详情与导出' }).first().click();
    await page.locator('[data-museum-detail]').waitFor();
    await page.getByRole('button', { name: '生成一键高清旅程海报' }).click();
    await page.locator('[data-museum-poster]').waitFor();

    // 2. Detached snapshot verification
    await page.goto(
      `${origin}?view=detail&ticket=sk:ticket:kansai:fixture-maroon-detached&lang=zh-CN&theme=dark`,
    );
    await page.locator('[data-museum-detail]').waitFor();
    await page.getByText('已脱离原乘车记录的票面快照无法关联实时行程点亮数据。').waitFor();

    assert.equal(errors.length, 0, `${browserName} encountered errors: ${errors.join('; ')}`);
    return { browser: browserName, version: browser.version(), passed: true, errors };
  } finally {
    await page.close();
  }
}

async function exportAndAuditDownloads(browser) {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    acceptDownloads: true,
  });
  const exportsReport = [];

  try {
    const templateCases = [
      {
        template: 'jnr-seiji',
        ticket: 'sk:ticket:kansai:fixture-seiji-1',
        lang: 'zh-CN',
        theme: 'light',
        expectedWidth: 1720,
        expectedHeight: 920,
      },
      {
        template: 'showa-b-ticket',
        ticket: 'sk:ticket:kansai:fixture-showa-2',
        lang: 'ja',
        theme: 'light',
        expectedWidth: 1720,
        expectedHeight: 880,
      },
      {
        template: 'kansai-maroon',
        ticket: 'sk:ticket:kansai:fixture-maroon-detached',
        lang: 'en',
        theme: 'light',
        expectedWidth: 1720,
        expectedHeight: 1000,
      },
    ];

    for (const item of templateCases) {
      await page.goto(
        `${origin}?view=detail&ticket=${item.ticket}&template=${item.template}&lang=${item.lang}&theme=${item.theme}`,
      );
      await page.locator('[data-museum-detail]').waitFor();

      const pngDownloadPromise = page.waitForEvent('download');
      const pngLabel =
        item.lang === 'zh-CN'
          ? '下载高清 PNG（2x）'
          : item.lang === 'ja'
            ? '高精細 PNG を保存（2x）'
            : 'Download HD PNG (2x)';
      await page.getByRole('button', { name: pngLabel }).click();
      const pngDownload = await pngDownloadPromise;
      const pngPath = fileURLToPath(new URL(`ticket-${item.template}.png`, exportsDir));
      await pngDownload.saveAs(pngPath);

      const svgDownloadPromise = page.waitForEvent('download');
      const svgLabel =
        item.lang === 'zh-CN'
          ? '下载矢量 SVG'
          : item.lang === 'ja'
            ? 'ベクター SVG を保存'
            : 'Download SVG';
      await page.getByRole('button', { name: svgLabel }).click();
      const svgDownload = await svgDownloadPromise;
      const svgPath = fileURLToPath(new URL(`ticket-${item.template}.svg`, exportsDir));
      await svgDownload.saveAs(svgPath);

      exportsReport.push(
        await inspectExportedPair(
          browser,
          pngPath,
          svgPath,
          item.expectedWidth,
          item.expectedHeight,
        ),
      );
    }

    // Export HD poster
    await page.goto(
      `${origin}?view=poster&ticket=sk:ticket:kansai:fixture-seiji-1&lang=ja&theme=light`,
    );
    await page.locator('[data-museum-poster]').waitFor();

    const posterPngPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: '高精細ポスター PNG（2x）を保存' }).click();
    const posterPng = await posterPngPromise;
    const posterPngPath = fileURLToPath(new URL('journey-poster-hd.png', exportsDir));
    await posterPng.saveAs(posterPngPath);

    const posterSvgPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'ポスター SVG を保存' }).click();
    const posterSvg = await posterSvgPromise;
    const posterSvgPath = fileURLToPath(new URL('journey-poster-hd.svg', exportsDir));
    await posterSvg.saveAs(posterSvgPath);

    exportsReport.push(
      await inspectExportedPair(browser, posterPngPath, posterSvgPath, 2160, 2760),
    );
  } finally {
    await page.close();
  }

  return exportsReport;
}

async function inspectExportedPair(browser, pngPath, svgPath, expectedWidth, expectedHeight) {
  const pngBytes = await readFile(pngPath);
  const svgText = await readFile(svgPath, 'utf8');

  assert(svgText.includes(WATERMARK), `SVG missing watermark: ${svgPath}`);
  assert(
    !/<image\b|<foreignObject\b|<script\b|data:image\//i.test(svgText),
    `Forbidden SVG tag in ${svgPath}`,
  );

  const viewer = await browser.newPage({ viewport: { width: 1280, height: 960 } });
  try {
    const dataUrl = `data:image/png;base64,${pngBytes.toString('base64')}`;
    const dimensions = await viewer.evaluate(async (src) => {
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = src;
      });
      return { naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight };
    }, dataUrl);

    assert.equal(dimensions.naturalWidth, expectedWidth, `Unexpected width for ${pngPath}`);
    assert.equal(dimensions.naturalHeight, expectedHeight, `Unexpected height for ${pngPath}`);

    const decodedFromPng = await readBarcodes(new Uint8Array(pngBytes), {
      formats: SCAN_FORMATS,
      tryHarder: true,
    });
    assert.equal(
      decodedFromPng.length,
      0,
      `Unexpected barcode detected in ${pngPath}: ${JSON.stringify(decodedFromPng)}`,
    );

    return {
      pngPath,
      svgPath,
      naturalWidth: dimensions.naturalWidth,
      naturalHeight: dimensions.naturalHeight,
      svgWatermarkPresent: true,
      barcodeScanFormats: SCAN_FORMATS,
      barcodeHits: decodedFromPng.length,
    };
  } finally {
    await viewer.close();
  }
}

async function captureUiMatrix(browser) {
  const matrix = [
    {
      id: '01-detail-jnr-seiji-desktop-1440x900',
      viewport: { width: 1440, height: 900 },
      query: 'view=detail&ticket=sk:ticket:kansai:fixture-seiji-1&template=jnr-seiji&lang=zh-CN',
      lang: 'zh-CN',
    },
    {
      id: '02-detail-showa-b-desktop-1440x900',
      viewport: { width: 1440, height: 900 },
      query: 'view=detail&ticket=sk:ticket:kansai:fixture-showa-2&template=showa-b-ticket&lang=ja',
      lang: 'ja',
    },
    {
      id: '03-detail-kansai-maroon-desktop-1440x900',
      viewport: { width: 1440, height: 900 },
      query:
        'view=detail&ticket=sk:ticket:kansai:fixture-maroon-detached&template=kansai-maroon&lang=en',
      lang: 'en',
    },
    {
      id: '04-album-desktop-1440x900',
      viewport: { width: 1440, height: 900 },
      query: 'view=album&lang=zh-CN',
      lang: 'zh-CN',
    },
    {
      id: '05-poster-preview-desktop-1440x900',
      viewport: { width: 1440, height: 900 },
      query: 'view=poster&ticket=sk:ticket:kansai:fixture-seiji-1&lang=ja',
      lang: 'ja',
    },
    {
      id: '06-detail-showa-b-mobile-390x844',
      viewport: { width: 390, height: 844 },
      query: 'view=detail&ticket=sk:ticket:kansai:fixture-showa-2&template=showa-b-ticket&lang=ja',
      lang: 'ja',
    },
    {
      id: '07-poster-download-mobile-390x844',
      viewport: { width: 390, height: 844 },
      query: 'view=poster&ticket=sk:ticket:kansai:fixture-seiji-1&lang=en',
      lang: 'en',
    },
  ];

  const records = [];
  for (const item of matrix) {
    for (const theme of ['light', 'dark']) {
      const page = await browser.newPage({
        viewport: item.viewport,
        deviceScaleFactor: 1,
      });
      const errors = [];
      page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
      page.on('console', (msg) => {
        if (msg.type() === 'error') {
          errors.push(`console.error: ${msg.text()}`);
        }
      });

      try {
        await page.goto(`${origin}?${item.query}&theme=${theme}`);
        await page.locator('[data-tickets-museum] svg').first().waitFor();
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        });

        const layout = await page.evaluate((watermark) => {
          const docWidth = document.documentElement.scrollWidth;
          const innerW = window.innerWidth;
          const svgTexts = [...document.querySelectorAll('[data-tickets-museum] svg text')].map(
            (n) => n.textContent ?? '',
          );
          return {
            scrollWidth: docWidth,
            innerWidth: innerW,
            overflowPx: Math.max(0, docWidth - innerW),
            hasWatermarkInSvg: svgTexts.some((t) => t.includes(watermark)),
          };
        }, WATERMARK);

        assert.equal(layout.overflowPx, 0, `Horizontal overflow on ${item.id}-${theme}`);
        assert(layout.hasWatermarkInSvg, `Missing SVG watermark on ${item.id}-${theme}`);
        assert.equal(errors.length, 0, `Console/page errors on ${item.id}-${theme}: ${errors}`);

        const fileName = `${item.id}-${theme}.png`;
        const filePath = fileURLToPath(new URL(fileName, roundDir));
        await page.screenshot({ path: filePath, fullPage: true, animations: 'disabled' });

        records.push({
          file: fileName,
          path: filePath,
          viewport: `${item.viewport.width}x${item.viewport.height}`,
          theme,
          lang: item.lang,
          overflowPx: layout.overflowPx,
          hasWatermarkInSvg: layout.hasWatermarkInSvg,
          errors: errors.length,
        });
        process.stdout.write(`captured ${fileName}\n`);
      } finally {
        await page.close();
      }
    }
  }
  return records;
}

const server = await startPreviewServer();
await server.listen();
process.stdout.write(`Ticket Museum preview listening on ${origin}\n`);

let chromiumBrowser;
let firefoxBrowser;
let webkitBrowser;

try {
  const calibration = await calibrateBarcodeDetector();
  process.stdout.write(
    `Calibrated zxing-wasm for ${calibration.map((c) => c.format).join(', ')}\n`,
  );

  chromiumBrowser = await chromium.launch();
  firefoxBrowser = await firefox.launch();
  webkitBrowser = await webkit.launch();

  const browserRuns = [];
  browserRuns.push(await runInteractiveJourney(chromiumBrowser, 'chromium'));
  browserRuns.push(await runInteractiveJourney(firefoxBrowser, 'firefox'));
  browserRuns.push(await runInteractiveJourney(webkitBrowser, 'webkit'));

  const exportsAudit = await exportAndAuditDownloads(chromiumBrowser);
  const screenshots = await captureUiMatrix(chromiumBrowser);

  const manifest = {
    round: roundArg,
    generatedAt: new Date().toISOString(),
    calibration,
    browserRuns,
    exportsAudit,
    screenshots,
  };

  await writeFile(
    new URL(`manifest-${roundArg}.json`, reportBaseDir),
    `${JSON.stringify(manifest, null, 2)}\n`,
  );
  process.stdout.write(
    `Completed: ${screenshots.length} UI screenshots, ${exportsAudit.length} audited export pairs, ${browserRuns.length} browsers.\n`,
  );
} finally {
  await chromiumBrowser?.close();
  await firefoxBrowser?.close();
  await webkitBrowser?.close();
  await server.close();
}
