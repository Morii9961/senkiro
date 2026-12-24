// node preview/shots.mjs <outDir> [name=query ...]   e.g. loop-ja="board=jr-west-loop&language=ja"
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { boardPreviewPort, startBoardPreview } from './serve.mjs';

const requireFromWeb = createRequire(new URL('../../../apps/web/package.json', import.meta.url));
const { chromium } = requireFromWeb('@playwright/test');
const [out, ...shots] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = await startBoardPreview();
await server.listen();
const bundled = existsSync(chromium.executablePath());
const browser = await chromium.launch({
  executablePath: bundled
    ? undefined
    : `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
});
const problems = [];
try {
  await Promise.all(
    (shots.length ? shots : ['all=']).map(async (shot) => {
      const at = shot.indexOf('=');
      const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
      page.on('pageerror', (e) => problems.push(`${shot}: ${e.message}`));
      page.on('console', (m) => m.type() === 'error' && problems.push(`${shot}: ${m.text()}`));
      await page.goto(`http://127.0.0.1:${boardPreviewPort}/?${shot.slice(at + 1)}`);
      await page.waitForSelector('body[data-ready]', { timeout: 40_000 });
      await page.screenshot({ path: resolve(out, `${shot.slice(0, at)}.png`), fullPage: true });
    }),
  );
} finally {
  await browser.close();
  await server.close();
}
process.stdout.write(problems.length ? `${problems.join('\n')}\n` : 'no page errors\n');
process.exitCode = problems.length ? 1 : 0;
