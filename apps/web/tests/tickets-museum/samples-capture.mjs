/**
 * P4-S12-B · Drives the layout samples in Chromium: screen at 375 px and desktop in both
 * themes, exported PNG and SVG, and the printed page.
 *   node apps/web/tests/tickets-museum/samples-capture.mjs --out=<folder>
 */
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const workspaceRoot = new URL('../../../../', import.meta.url);
const requireFromWeb = createRequire(new URL('apps/web/package.json', workspaceRoot));
const load = async (name) => import(pathToFileURL(requireFromWeb.resolve(name)).href);
const { createServer } = await load('vite');
const { default: react } = await load('@vitejs/plugin-react');
const { chromium } = requireFromWeb('@playwright/test');

const out = path.resolve(
  process.argv.find((arg) => arg.startsWith('--out='))?.slice(6) ??
    fileURLToPath(new URL('apps/web/playwright-report/p4-s12-samples/', workspaceRoot)),
);
await mkdir(out, { recursive: true });
const port = Number(process.env.SENKIRO_TICKET_PREVIEW_PORT ?? 27548);
const MARK = '[data-museum-mark="SENKIRO記念館"]';
const IDS = [
  'jr-long-distance',
  'jr-loop',
  'jr-reserved-seat',
  'odakyu-express',
  'jr-sleeper-express',
  'jr-pass',
  'hakone-pass',
  'shinano-fare',
  'tobu-vending',
];

const server = await createServer({
  configFile: false,
  root: fileURLToPath(new URL('./preview/', import.meta.url)),
  plugins: [react()],
  logLevel: 'error',
  server: {
    host: '127.0.0.1',
    port,
    strictPort: true,
    fs: { allow: [fileURLToPath(workspaceRoot)] },
  },
});
await server.listen();
const browser = await chromium.launch();
const problems = [];

async function open(width, height, theme, lang) {
  const context = await browser.newContext({
    viewport: { width, height },
    colorScheme: theme,
    acceptDownloads: true,
    serviceWorkers: 'block',
  });
  const page = await context.newPage();
  page.on('pageerror', (error) => problems.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  await page.goto(`http://127.0.0.1:${port}/?empty=1&lang=${lang}&theme=${theme}`);
  await page.locator('[data-tickets-museum] nav button').last().click();
  return { context, page };
}

async function show(page, id) {
  await page.locator(`[data-sample="${id}"]`).click();
  const ticket = page.locator(`[data-testid="face-sample-${id}"] svg`);
  await ticket.waitFor();
  return ticket;
}

try {
  for (const [name, width, height, theme, lang] of [
    ['375-light', 375, 812, 'light', 'zh-CN'],
    ['375-dark', 375, 812, 'dark', 'ja'],
    ['desktop-light', 1280, 900, 'light', 'zh-CN'],
    ['desktop-dark', 1280, 900, 'dark', 'en'],
  ]) {
    const { context, page } = await open(width, height, theme, lang);
    for (const id of IDS) {
      const ticket = await show(page, id);
      const box = await ticket.boundingBox();
      assert(box !== null && box.x >= 0 && box.x + box.width <= width, `${name} ${id}: cut off`);
      const mark = await ticket.locator(MARK).boundingBox();
      assert(
        mark !== null &&
          mark.width > box.width * 0.18 &&
          mark.x + mark.width < box.x + box.width &&
          mark.y + mark.height < box.y + box.height,
        `${name} ${id}: museum name missing or cut off`,
      );
      const wide = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      assert(wide <= 0, `${name} ${id}: page scrolls sideways by ${wide}px`);
      await page.screenshot({ path: path.join(out, `screen-${name}-${id}.png`), fullPage: true });
    }
    await context.close();
  }

  const { context, page } = await open(1280, 900, 'light', 'zh-CN');
  // Chromium prints to a file below; the page's own dialog would block a headless run.
  await page.evaluate(() => {
    window.print = () => undefined;
  });
  for (const id of IDS) {
    await show(page, id);
    for (const [button, kind] of [
      [0, 'png'],
      [1, 'svg'],
    ]) {
      const wait = page.waitForEvent('download');
      await page.locator('[data-face-samples] [class*="actionsRow"] button').nth(button).click();
      const file = path.join(out, `export-${id}.${kind}`);
      await (await wait).saveAs(file);
      const bytes = await readFile(file);
      if (kind === 'png') {
        const size = id === 'tobu-vending' ? [1840, 960] : [2720, 1840];
        assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], size, id);
      } else {
        assert(bytes.toString('utf8').includes('data-museum-mark="SENKIRO記念館"'), id);
      }
    }
    await page.locator('[data-face-samples] [class*="actionsRow"] button').nth(2).click();
    await page.locator('[data-print-sheet] svg').waitFor({ state: 'attached' });
    await page.emulateMedia({ media: 'print' });
    const sheet = await page.locator('[data-print-sheet] svg').boundingBox();
    assert(sheet !== null && Math.abs(sheet.width - (130 / 25.4) * 96) < 2, `${id}: print width`);
    assert.equal(await page.locator('[data-tickets-museum]').isVisible(), false);
    const pdf = await page.pdf({ format: 'A4', margin: { top: '20mm', bottom: '20mm' } });
    await writeFile(path.join(out, `print-${id}.pdf`), pdf);
    assert.equal(
      pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)?.length,
      1,
      `${id}: pages`,
    );
    await page.emulateMedia({ media: null });
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
    await page.locator('[data-print-sheet]').waitFor({ state: 'detached' });
  }
  await context.close();
  assert.deepEqual(problems, []);
  process.stdout.write(
    `layout samples: ${IDS.length} tickets: ${IDS.length * 4} screens, ${IDS.length * 2} exports, ${IDS.length} prints → ${out}\n`,
  );
} finally {
  await browser.close();
  await server.close();
}
