import { mkdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { guideCases, openGuide } from '../e2e/exit-gate-2-cases.ts';
import { instrumentStation, sceneSnapshot, waitForScene } from './probe.mjs';

const requireWeb = createRequire(pathToFileURL(resolve('apps/web/package.json')));
const { chromium } = requireWeb('@playwright/test');
const [variant = 'before', mode = 'normal', startPort = '27539', hub = 'umeda', placement = 'web'] =
  process.argv.slice(2);
const out = resolve('artifacts/mvpr-station3d', variant, mode, placement, hub);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: chromium.executablePath(),
  headless: process.env.SENKIRO_HEADED !== '1',
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    ...(mode === 'software' ? ['--use-angle=swiftshader', '--use-gl=angle'] : []),
    ...(mode === 'no-webgl' ? ['--disable-webgl'] : []),
  ],
});
const context = await browser.newContext({
  baseURL: `http://127.0.0.1:${startPort}`,
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
  colorScheme: 'light',
});
const page = await context.newPage();
const cdp = await context.newCDPSession(page);
const system = await browser
  .newBrowserCDPSession()
  .then((session) => session.send('SystemInfo.getInfo'));
const consoleLog = [];
page.on('console', (message) => {
  if (message.type() === 'warning' || message.type() === 'error') {
    consoleLog.push([message.type(), message.text()]);
  }
});
page.on('pageerror', (error) => consoleLog.push(['pageerror', error.message]));
await instrumentStation(page);
const url =
  'http://127.0.0.1:' +
  startPort +
  (placement === 'web'
    ? `/?hub=${hub}&lang=zh-CN&region=${hub === 'shinjuku' ? 'kanto' : 'kansai'}`
    : `/?hub=${hub}&width=640`);
const explorer = page.locator('[data-station-explorer]');
const canvas = explorer.locator('[data-station-viewport] canvas');
const ready = async () => {
  await explorer.waitFor({ timeout: 45000 });
  if (mode === 'no-webgl') {
    await explorer.locator('[data-station-plan-2d]').waitFor();
    return;
  }
  await canvas.waitFor();
  await waitForScene(page);
};
const windowInfo = await page.evaluate(() => ({
  ua: navigator.userAgent,
  hardwareConcurrency: navigator.hardwareConcurrency,
}));
const q = (values, ratio) =>
  values.length ? [...values].sort((a, b) => a - b)[Math.ceil(values.length * ratio) - 1] : null;
const gaps = (frames) =>
  frames.slice(1).map((item, index) => +(item.time - frames[index].time).toFixed(3));
const probe = () => sceneSnapshot(page);
const trace = process.env.SENKIRO_TRACE === '1';
const runs = [];
const count = Number(process.env.SENKIRO_RUNS ?? 3);
const zoom = process.env.SENKIRO_ZOOM === '1';
const prefilled = process.env.SENKIRO_PREFILLED === '1';
for (let round = 1; round <= count; round++) {
  const begin = Date.now();
  if (prefilled) {
    await openGuide(page, guideCases[0], { theme: 'light' });
  } else {
    await page.goto(url);
  }
  await ready();
  const opened = Date.now() - begin;
  if (mode === 'no-webgl') {
    const entry = explorer.locator('[data-station-enter-fullscreen]');
    if (await entry.count()) {
      await entry.click();
      await explorer.locator('[data-station-plan-2d]').waitFor();
      await page.keyboard.press('Escape');
    }
    runs.push({
      round,
      opened,
      webgl: false,
      explorerView: await explorer.getAttribute('data-view'),
    });
    if (round === 1) {
      await page.screenshot({ path: resolve(out, '2d.png') });
    }
    continue;
  }
  const explode = explorer.getByRole('button', { name: /^(分层展开|Explode levels)$/ });
  if ((await explode.count()) && (await explode.getAttribute('aria-pressed')) !== 'true') {
    await explode.click();
  }
  await page.waitForTimeout(1000);
  const pageUrl = page.url();
  const initial = await probe();
  if (round === 1) {
    await page.screenshot({ path: resolve(out, 'orbit-start.png') });
  }
  const box = await canvas.boundingBox();
  const cx = Math.round(box.x + box.width * 0.48),
    cy = Math.round(box.y + box.height * 0.48);
  const duration = 10000;
  if (trace && round === 1) {
    await cdp.send('Tracing.start', {
      categories: 'devtools.timeline,v8.execute,blink.user_timing,gpu,cc',
      transferMode: 'ReturnAsStream',
    });
  }
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  const motion = await page.evaluate(
    ({ cx, cy, duration, zoom }) =>
      new Promise((resolve) => {
        const probe = window.stationProbe;
        const canvas = probe.controller.renderer.domElement;
        const frames = probe.frames.length;
        const stages = probe.stage.length;
        const start = performance.now();
        const inputs = [];
        function move(now) {
          const elapsed = now - start;
          if (elapsed >= duration) {
            resolve({
              inputs,
              frames: probe.frames.slice(frames),
              stages: probe.stage.slice(stages),
            });
            return;
          }
          const phase = (Math.PI * 2 * elapsed) / duration;
          const x = cx + Math.round(Math.sin(phase) * canvas.clientHeight * 0.38);
          const y = cy + Math.round(Math.sin(phase * 2) * canvas.clientHeight * 0.13);
          canvas.dispatchEvent(
            new PointerEvent('pointermove', {
              pointerId: 1,
              pointerType: 'mouse',
              isPrimary: true,
              buttons: 1,
              clientX: x,
              clientY: y,
              bubbles: true,
            }),
          );
          // Two fixed-time shallow zoom pulses. The pointer remains inside the scene.
          for (const [boundary, delta] of [
            [2200, -60],
            [4100, 60],
            [6200, -60],
            [8100, 60],
          ]) {
            if (zoom && elapsed >= boundary && (inputs.at(-1)?.[0] ?? 0) < boundary) {
              probe.controller.zoomBy(delta < 0 ? 1.12 : 1 / 1.12);
            }
          }
          inputs.push([elapsed, x, y]);
          requestAnimationFrame(move);
        }
        requestAnimationFrame(move);
      }),
    { cx, cy, duration, zoom },
  );
  await page.mouse.up();
  if (trace && round === 1) {
    const event = new Promise((resolve) => cdp.once('Tracing.tracingComplete', resolve));
    await cdp.send('Tracing.end');
    const { stream } = await event;
    let all = '',
      eof = false;
    while (!eof) {
      const response = await cdp.send('IO.read', { handle: stream });
      all += response.data;
      eof = response.eof;
    }
    await cdp.send('IO.close', { handle: stream });
    await writeFile(resolve(out, 'performance.trace.json'), all);
  }
  const end = await probe();
  await page.waitForTimeout(220);
  const idleStart = (await probe()).stats.framesRendered;
  await page.waitForTimeout(Number(process.env.SENKIRO_IDLE_MS ?? 10000));
  const idleFrames = (await probe()).stats.framesRendered - idleStart;
  const menu = explorer
    .locator('summary')
    .filter({ hasText: /^楼层 ·/ })
    .filter({ visible: true });
  const compactFloors = (await menu.count()) > 0;
  if (compactFloors) {
    await menu.click();
  }
  const floorControls = compactFloors
    ? menu.locator('..')
    : explorer.getByRole('group', { name: '楼层' });
  const floor = floorControls.getByRole('button', { pressed: false }).first();
  let floorMs = null;
  if (await floor.count()) {
    const at = Date.now();
    await floor.click();
    await page.waitForFunction(
      () => window.stationProbe.controller?.getState().activeLevel !== null,
    );
    floorMs = Date.now() - at;
  }
  const plan = explorer.getByRole('button', { name: /^(平面图|Plan|2D)$/ });
  let reopenMs = null;
  if ((await plan.count()) === 1) {
    await plan.click();
    await canvas.waitFor({ state: 'detached' });
    const at = Date.now();
    await explorer.getByRole('button', { name: /^(3D|三维)$/ }).click();
    await ready();
    reopenMs = Date.now() - at;
  }
  const intervals = gaps(motion.frames);
  const row = {
    round,
    opened,
    initial,
    prefilled,
    pageUrl,
    end,
    idleFrames,
    floorMs,
    reopenMs,
    inputs: motion.inputs,
    frames: motion.frames,
    stages: motion.stages,
    intervals,
    p50: q(intervals, 0.5),
    p95: q(intervals, 0.95),
    fps: motion.frames.length / 10,
    renderCpuP95: q(
      motion.stages.map((item) => item[0]),
      0.95,
    ),
    labelCpuP95: q(
      motion.stages.map((item) => item[1]),
      0.95,
    ),
  };
  runs.push(row);
  process.stdout.write(
    `${JSON.stringify({
      round,
      opened,
      renderer: initial.renderer,
      physical: initial.physical,
      drawCalls: initial.stats.drawCalls,
      triangles: initial.stats.triangles,
      idleFrames,
      floorMs,
      reopenMs,
      p50: row.p50,
      p95: row.p95,
      fps: row.fps,
      renderCpuP95: row.renderCpuP95,
      labelCpuP95: row.labelCpuP95,
    })}\n`,
  );
  await writeFile(
    resolve(out, 'samples.json'),
    JSON.stringify(
      { variant, mode, hub, placement, url, zoom, system, windowInfo, runs, consoleLog },
      null,
      2,
    ),
  );
}
await writeFile(
  resolve(out, 'samples.json'),
  JSON.stringify(
    { variant, mode, hub, placement, url, zoom, system, windowInfo, runs, consoleLog },
    null,
    2,
  ),
);
await browser.close();
