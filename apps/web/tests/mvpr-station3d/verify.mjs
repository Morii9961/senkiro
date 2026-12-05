import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium, expect } from '@playwright/test';
import { guideCases, openGuide, search } from '../e2e/exit-gate-2-cases.ts';
import { instrumentStation, sceneSnapshot, waitForScene } from './probe.mjs';
import { verifyRouteIsolation } from './route-r1.mjs';

const [variant = 'after', mode = 'normal', port = '27539'] = process.argv.slice(2);
const full = variant === 'after' || variant.startsWith('r1-');
const routeOnly = process.env.SENKIRO_R1 === '1';
const hardware = mode !== 'no-webgl';
const out = resolve('../../artifacts/mvpr-station3d/screens', variant, mode);
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: chromium.executablePath(),
  headless: process.env.SENKIRO_HEADED !== '1',
  args: [
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    ...(mode === 'software' ? ['--use-angle=swiftshader', '--use-gl=angle'] : []),
    ...(hardware ? [] : ['--disable-webgl']),
  ],
});
const data = [];
const consoleLog = [];
const errors = [];
const record = async (page, name, theme) => {
  await page.screenshot({
    path: resolve(out, `${name}-${theme}.png`),
    animations: 'disabled',
  });
  const snapshot = (await canvasAt(page).count()) ? await sceneSnapshot(page) : null;
  data.push({ name, theme, url: page.url(), snapshot });
};
const canvasAt = (page) => page.locator('[data-station-viewport] canvas');
const explorerAt = (page) => page.locator('[data-station-explorer]');
function closeTo(pose1, pose2) {
  for (const key of ['target', 'direction', 'span', 'zoom']) {
    for (const [index, expected] of [pose1[key]].flat().entries()) {
      const actual = [pose2[key]].flat()[index];
      assert.ok(Math.abs(actual - expected) < 1e-8, `${key}: ${actual} vs ${expected}`);
    }
  }
}
async function rotate(page) {
  const box = await canvasAt(page).boundingBox();
  const x = box.x + box.width * 0.44;
  const y = box.y + box.height * 0.48;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 66, y - 24, { steps: 8 });
  await page.mouse.up();
}
async function setup(theme, viewport, hasTouch = false) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: 1,
    hasTouch,
    colorScheme: theme,
    reducedMotion: 'reduce',
    baseURL: `http://127.0.0.1:${port}`,
  });
  const page = await context.newPage();
  page.on('console', (m) => {
    if (m.type() === 'warning' || m.type() === 'error') {
      consoleLog.push({ level: m.type(), text: m.text(), theme });
    }
  });
  page.on('pageerror', (error) => errors.push({ theme, text: error.message }));
  await instrumentStation(page);
  return { context, page };
}
const hubUrl = (hub, theme) =>
  '/?hub=' +
  hub +
  '&lang=zh-CN&theme=' +
  theme +
  '&region=' +
  (hub === 'shinjuku' ? 'kanto' : 'kansai');
async function prepare(page) {
  if (hardware) {
    await canvasAt(page).waitFor();
    await waitForScene(page);
  } else {
    await explorerAt(page).locator('[data-station-plan-2d]').waitFor();
  }
}
function floor(page, name) {
  return explorerAt(page).getByRole('button', { name, exact: true });
}
function entry(page) {
  return explorerAt(page).getByRole('button', { name: '全屏探索车站', exact: true });
}
function exit(page) {
  return explorerAt(page).getByRole('button', { name: '退出全屏', exact: true });
}
const modal = (page) => page.locator('dialog[open]:has([data-station-explorer])');
async function enter(page) {
  await entry(page).click();
  await expect(modal(page)).toBeVisible();
  await expect(exit(page)).toBeFocused();
  const covers = await modal(page).evaluate((dialog) => {
    const b = dialog.getBoundingClientRect();
    return (
      b.left === 0 &&
      b.top === 0 &&
      b.width === innerWidth &&
      b.height === innerHeight &&
      dialog.contains(document.elementFromPoint(4, 4)) &&
      dialog.contains(document.elementFromPoint(innerWidth - 4, innerHeight - 4)) &&
      dialog.scrollWidth <= dialog.clientWidth
    );
  });
  assert.ok(covers, 'app covered and fullscreen does not scroll horizontally');
}
async function restore(page) {
  await expect(modal(page)).toHaveCount(0);
  await expect(entry(page)).toBeFocused();
  await expect(explorerAt(page)).toBeVisible();
}
try {
  if (routeOnly) {
    await verifyRouteIsolation({
      setup,
      enter,
      exit,
      restore,
      rotate,
      floor,
      record,
      closeTo,
      data,
    });
  }
  for (const theme of routeOnly ? [] : ['light', 'dark']) {
    const { page, context } = await setup(theme, { width: 1440, height: 900 });
    if (!hardware) {
      await page.goto(hubUrl('kyoto', theme));
      await prepare(page);
      await expect(explorerAt(page)).toHaveAttribute('data-view', '2d');
      await record(page, '06-kyoto-2d', theme);
      if (full) {
        await enter(page);
        await record(page, '06b-kyoto-full-2d', theme);
        await exit(page).click();
        await restore(page);
      }
      await context.close();
      continue;
    }
    await page.goto(hubUrl('umeda', theme));
    await prepare(page);
    await record(page, '01-umeda-side', theme);
    if (mode === 'software') {
      const explorer = explorerAt(page);
      await explorer.getByRole('button', { name: '平面图', exact: true }).click();
      await expect(explorer).toHaveAttribute('data-view', '2d');
      await expect(explorer.locator('[data-station-plan-2d]')).toBeVisible();
      await expect(canvasAt(page)).toHaveCount(0);
      await record(page, '13-umeda-manual-plan', theme);
      await explorer.getByRole('button', { name: '3D', exact: true }).click();
      await prepare(page);
    }
    const initial = await sceneSnapshot(page);
    if (full) {
      await enter(page);
      await waitForScene(page, initial.stats.framesRendered);
      const entered = await sceneSnapshot(page);
      closeTo(initial.pose, entered.pose);
      assert.ok(entered.physical[0] > initial.physical[0]);
      await record(page, '02-umeda-full-matched', theme);
      await explorerAt(page).getByRole('button', { name: '查看来源', exact: true }).click();
      const sources = modal(page).locator('dialog[open]');
      await expect(sources).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(sources).toHaveCount(0);
      await expect(modal(page)).toBeVisible();
      await rotate(page);
      await record(page, '03-umeda-full-exploded', theme);
    } else {
      await rotate(page);
      await record(page, '03-umeda-side-exploded', theme);
    }
    assert.notDeepEqual((await sceneSnapshot(page)).pose.direction, initial.pose.direction);
    await floor(page, '1F').click();
    await expect(explorerAt(page)).toHaveAttribute('data-active-level', '1F');
    await record(page, full ? '04-umeda-full-one-floor' : '04-umeda-side-one-floor', theme);
    if (full) {
      const beforeClose = await sceneSnapshot(page);
      await page.keyboard.press('Escape');
      await restore(page);
      await waitForScene(page, beforeClose.stats.framesRendered);
      const restored = await sceneSnapshot(page);
      assert.equal(restored.state.datasetId, initial.state.datasetId);
      assert.equal(restored.state.activeLevel, initial.state.activeLevel);
      assert.equal(restored.state.exploded, initial.state.exploded);
      closeTo(initial.pose, restored.pose);
      await record(page, '08-umeda-desktop-restored', theme);
    }
    await page.goto(hubUrl('shinjuku', theme));
    await prepare(page);
    if (full) {
      await enter(page);
    }
    await record(page, full ? '05-shinjuku-full' : '05-shinjuku-side', theme);
    if (full) {
      await exit(page).click();
      await restore(page);
    }
    if (process.env.SENKIRO_SKIP_ROUTE !== '1') {
      const { detail } = await openGuide(page, guideCases[0], { theme });
      const url = page.url();
      await expect(explorerAt(page).locator('[data-station-route-mode]')).toHaveAttribute(
        'data-reachable',
        'true',
      );
      if (full) {
        await enter(page);
      }
      await record(page, full ? '07-umeda-full-route' : '07-umeda-side-route', theme);
      if (full) {
        await floor(page, '1F').click();
        await expect(explorerAt(page)).toHaveAttribute('data-active-level', '1F');
        await page.keyboard.press('Escape');
        await restore(page);
        assert.equal(page.url(), url);
        const host = page.getByRole('dialog', { name: '梅田', exact: true });
        await host.getByRole('button', { name: '关闭', exact: true }).first().click();
        await expect(detail).toBeVisible();
        assert.equal(search(page).get('plan'), new URL(url).searchParams.get('plan'));
      }
    }
    await context.close();

    const phone = await setup(theme, { width: 390, height: 844 }, true);
    await phone.page.goto(hubUrl('umeda', theme));
    await prepare(phone.page);
    await record(phone.page, '09-umeda-mobile-side', theme);
    if (full) {
      const page = phone.page;
      const before = await sceneSnapshot(page);
      await entry(page).tap();
      await expect(exit(page)).toBeFocused();
      await waitForScene(page, before.stats.framesRendered);
      await record(page, '10-umeda-mobile-full', theme);
      await floor(page, 'B1F').tap();
      await exit(page).tap();
      await restore(page);
      closeTo(before.pose, (await sceneSnapshot(page)).pose);
      await record(page, '11-umeda-mobile-restored', theme);
      await page.setViewportSize({ width: 844, height: 390 });
      await enter(page);
      await record(page, '12-umeda-mobile-landscape-full', theme);
      await exit(page).tap();
      await restore(page);
    }
    await phone.context.close();
  }

  if (!routeOnly && full && hardware) {
    const { page, context } = await setup('light', { width: 1440, height: 900 });
    await page.goto(`${hubUrl('umeda', 'light')}&level=B1F`);
    await prepare(page);
    await rotate(page);
    const original = await sceneSnapshot(page);
    const cdp = await context.newCDPSession(page);
    const listeners = async (expression) => {
      const { result } = await cdp.send('Runtime.evaluate', { expression });
      const found = await cdp.send('DOMDebugger.getEventListeners', { objectId: result.objectId });
      await cdp.send('Runtime.releaseObject', { objectId: result.objectId });
      return found.listeners.map(({ type, useCapture, passive }) => ({
        type,
        useCapture,
        passive,
      }));
    };
    const canvasExpression = 'window.stationProbe.controller.renderer.domElement';
    const canvasListeners = await listeners(canvasExpression);
    const windowListeners = await listeners('window');
    await page.evaluate(() => {
      window.originalController = window.stationProbe.controller;
    });
    for (let index = 0; index < 5; index++) {
      await enter(page);
      await rotate(page);
      await floor(page, '1F').click();
      await expect(explorerAt(page)).toHaveAttribute('data-active-level', '1F');
      assert.equal(search(page).get('level'), 'B1F');
      if (index % 2 === 0) {
        await page.keyboard.press('Escape');
      } else {
        await exit(page).click();
      }
      await restore(page);
      await expect(explorerAt(page)).toHaveAttribute('data-active-level', 'B1F');
      await expect(canvasAt(page)).toHaveCount(1);
      const restored = await sceneSnapshot(page);
      closeTo(original.pose, restored.pose);
      assert.equal(restored.state.datasetId, original.state.datasetId);
      assert.ok(
        await page.evaluate(() => window.originalController === window.stationProbe.controller),
      );
      assert.deepEqual(await listeners(canvasExpression), canvasListeners);
      assert.deepEqual(await listeners('window'), windowListeners);
      assert.deepEqual(restored.info, original.info);
      data.push({
        name: 'lifecycle',
        round: index + 1,
        snapshot: restored,
        canvasListeners,
        windowListeners,
      });
    }
    const idleBefore = (await sceneSnapshot(page)).stats.framesRendered;
    await page.waitForTimeout(750);
    assert.equal((await sceneSnapshot(page)).stats.framesRendered, idleBefore);
    await page
      .getByRole('dialog', { name: '梅田', exact: true })
      .getByRole('button', { name: '关闭', exact: true })
      .first()
      .click();
    await expect(canvasAt(page)).toHaveCount(0);
    const closed = await page.evaluate(() => ({
      state: window.originalController.getState(),
      stats: window.originalController.getStats(),
    }));
    assert.equal(closed.state.disposed, true);
    assert.equal(closed.stats.framePending, false);
    await page.waitForTimeout(750);
    assert.equal(
      await page.evaluate(() => window.originalController.getStats().framesRendered),
      closed.stats.framesRendered,
    );
    data.push({ name: 'lifecycle-closed', ...closed });
    await context.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await writeFile(
    resolve(out, 'observations.json'),
    JSON.stringify({ variant, mode, data, consoleLog, errors }, null, 2),
  );
  await browser.close();
}
