// node preview/world-shots.mjs <outDir> <alignment> <hub> [shot ...]
//   shot  name=ex,ey,ez,tx,ty,tz[,fov]   metres from the middle of the platform: along, up, right
//         name=mode:<six view mode>      name=inspect:<subject>
//         name=car:<n>:ex,ey,ez,tx,ty,tz[,fov]   the same in the axes of that car's model
// SENKIRO_HOUR sets the clock, SENKIRO_SIZE the viewport (1600x900), SENKIRO_QUERY adds to the URL.
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { startBoardPreview } from './serve.mjs';

const requireFromWeb = createRequire(new URL('../../../apps/web/package.json', import.meta.url));
const { chromium } = requireFromWeb('@playwright/test');
const [out, alignment, hub, ...shots] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const port = Number(process.env.SENKIRO_PREVIEW_PORT ?? 27561);
const server = await startBoardPreview(port);
await server.listen();
const [width, height] = (process.env.SENKIRO_SIZE ?? '1600x900').split('x').map(Number);
const browser = await chromium.launch({
  executablePath: existsSync(chromium.executablePath())
    ? undefined
    : `${process.env.ProgramFiles}/Google/Chrome/Application/chrome.exe`,
  args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'],
});
const say = (line) => process.stdout.write(`${line}\n`);
const problems = [];
try {
  const page = await browser.newPage({ viewport: { width, height } });
  const broken = new Promise((_, reject) => {
    page.on('pageerror', (e) => {
      problems.push(`page: ${e.message}`);
      reject(e);
    });
  });
  broken.catch(() => {});
  // Some drivers warn about texture gradients in a loop of three's own blur; it does no harm.
  page.on(
    'console',
    (m) =>
      ['error', 'warning'].includes(m.type()) &&
      !m.text().includes('X3595') &&
      problems.push(m.text()),
  );
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`));
  await page.addInitScript(() => {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        window.longestTask = Math.max(window.longestTask ?? 0, e.duration);
      }
    }).observe({ type: 'longtask', buffered: true });
  });
  const start = Date.now();
  await page.goto(
    `http://127.0.0.1:${port}/world.html?alignment=${alignment}&hub=${hub}&hour=${process.env.SENKIRO_HOUR ?? 12}&${process.env.SENKIRO_QUERY ?? ''}`,
  );
  await Promise.race([
    broken,
    page.waitForFunction(
      () => document.body.dataset.error || window.world?.snapshot().ready,
      undefined,
      { timeout: 90_000 },
    ),
  ]);
  const failed = await page.evaluate(() => document.body.dataset.error ?? null);
  if (failed) {
    throw new Error(failed);
  }
  const { gap, heapMb } = await page.evaluate(() => ({
    gap: window.longestTask ?? 0,
    heapMb: performance.memory.usedJSHeapSize / 2 ** 20,
  }));
  say(`longest task ${gap.toFixed(0)} ms, heap ${heapMb.toFixed(0)} MB`);
  say(`ready in ${((Date.now() - start) / 1000).toFixed(1)} s`);
  for (const shot of shots) {
    const at = shot.indexOf('=');
    const [name, pose] = [shot.slice(0, at), shot.slice(at + 1)];
    const ok = await page.evaluate(
      ([hubId, spec]) => {
        const world = window.world;
        const [kind, value, place] = spec.split(':');
        world.inspect(null);
        if (kind === 'mode') {
          world.setViewMode(value);
          return true;
        }
        if (kind === 'inspect') {
          world.inspect(value, hubId);
          return true;
        }
        if (kind === 'car') {
          const n = place.split(',').map(Number);
          return world.holdInCar(Number(value), n.slice(0, 3), n.slice(3, 6), n[6]);
        }
        const n = spec.split(',').map(Number);
        return world.holdAt(hubId, n.slice(0, 3), n.slice(3, 6), n[6]);
      },
      [hub, pose],
    );
    await page.waitForTimeout(1200);
    await page.screenshot({ path: resolve(out, `${name}.png`) });
    say(`${name}${ok ? '' : ' (no platform)'}`);
  }
  if (process.env.SENKIRO_TRIS) {
    const rows = await page.evaluate(() => window.world.heaviest(28));
    for (const r of rows) {
      say(
        `${String(r.triangles).padStart(9)} tris ${String(r.instances).padStart(5)} instances ${String(r.draws).padStart(4)} draws  ${r.name}`,
      );
    }
  }
  const s = await page.evaluate(() => window.world.snapshot());
  say(
    `fps ${s.fps.toFixed(0)} calls ${s.drawCalls} tris ${s.triangles} exposure ${s.exposure.toFixed(2)} tiles ${s.tilesResident}/${s.tilesTotal} gpu ${JSON.stringify(s.gpu)}`,
  );
} catch (error) {
  problems.push(String(error));
} finally {
  await browser.close();
  await server.close();
}
say(problems.length ? [...new Set(problems)].slice(0, 20).join('\n') : 'no page errors');
process.exitCode = problems.length ? 1 : 0;
