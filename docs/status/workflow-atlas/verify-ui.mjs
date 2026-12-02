import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(import.meta.dirname, '../../..');
const fromWeb = createRequire(resolve(root, 'apps/web/package.json'));
const { chromium } = createRequire(fromWeb.resolve('@playwright/test'))('playwright');
const url = pathToFileURL(resolve(root, 'docs/status/workflow-atlas.html')).href;
const data = JSON.parse(readFileSync(resolve(import.meta.dirname, 'atlas-data.json'), 'utf8'));
const outputPath = 'apps/web/playwright-report/ops-viz';
execFileSync('git', ['check-ignore', '--quiet', '--', outputPath + '/desktop-dark.png'], { cwd: root });
const output = resolve(root, outputPath);
mkdirSync(output, { recursive: true });

const errors = [];
const remoteRequests = [];
const browser = await chromium.launch({ headless: true });
async function open(viewport) {
  const context = await browser.newContext({ viewport, offline: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('request', (request) => {
    if (/^https?:/.test(request.url())) remoteRequests.push(request.url());
  });
  await page.goto(url);
  assert.deepEqual(errors, [], 'Page startup errors');
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  return page;
}
const screenshot = (page, name) => page.screenshot({ path: resolve(output, name + '.png'), animations: 'disabled' });
const theme = (page) => page.locator('html').getAttribute('data-theme');

async function checkGeometry(page) {
  const failures = await page.locator('#board-scroll svg').evaluate((svg) => {
    const labels = [...svg.querySelectorAll('.svg-unit-label, .svg-event-label, .svg-caption')].map((item) =>
      ({ name: item.textContent, box: item.getBBox() }));
    const blocks = [...svg.querySelectorAll('.svg-phase')].map((item) => item.getBBox());
    const height = svg.viewBox.baseVal.height;
    const findings = [];
    for (const [index, a] of labels.entries()) {
      if (a.box.y < 0 || a.box.y + a.box.height > height ||
        !blocks.some((block) => a.box.x >= block.x && a.box.x + a.box.width <= block.x + block.width)) {
        findings.push('Out of block: ' + a.name);
      }
      for (const b of labels.slice(index + 1)) {
        if (a.box.x < b.box.x + b.box.width && a.box.x + a.box.width > b.box.x &&
          a.box.y < b.box.y + b.box.height && a.box.y + a.box.height > b.box.y) {
          findings.push('Colliding labels: ' + a.name + ' / ' + b.name);
        }
      }
    }
    return findings;
  });
  assert.deepEqual(failures, []);
  assert.equal(await page.locator('.svg-unit-label').count(), data.units.length);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
}

try {
  const desktop = await open({ width: 1440, height: 900 });
  assert.match(desktop.url(), /^file:/);
  assert.equal(await theme(desktop), 'dark');
  assert.deepEqual(await desktop.locator('#atlas-data').evaluate((node) => JSON.parse(node.textContent)), data);
  await checkGeometry(desktop);
  await screenshot(desktop, 'desktop-dark');

  await desktop.locator('#theme').click();
  assert.equal(await theme(desktop), 'light');
  await desktop.reload();
  assert.equal(await theme(desktop), 'light');
  await checkGeometry(desktop);
  await screenshot(desktop, 'desktop-light');
  await desktop.locator('#theme').click();

  for (const id of ['Lab B', 'P0-S1', 'P1-S3', 'P2-S2']) {
    const unit = data.units.find((entry) => entry.id === id);
    await desktop.locator('.svg-unit[data-unit="' + id + '"] .svg-hit').click();
    assert.equal(await desktop.locator('#drawer-title').textContent(), id);
    const hash = unit.archive ?? unit.merges.at(-1).hash;
    assert.ok(await desktop.locator('#drawer [data-sha="' + hash + '"]').count());
    const rendered = await desktop.locator('#drawer .commit-list li').evaluateAll((entries) =>
      entries.map((entry) => ({ hash: entry.dataset.commit, subject: entry.firstElementChild.textContent })));
    assert.deepEqual(rendered, [...unit.commits].reverse().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map(({ hash, subject }) => ({ hash, subject })));
    if (id === 'P1-S3') await screenshot(desktop, 'desktop-drawer');
    await desktop.keyboard.press('Escape');
    assert.equal(await desktop.locator('#drawer').isVisible(), false);
  }
  const spliced = data.units.find((unit) => unit.id === 'P2-D1').merges[0];
  await desktop.locator('[data-merge="' + spliced.hash + '"]').press('Enter');
  assert.equal(await desktop.locator('#drawer-title').textContent(), 'P2-D1');
  assert.equal(await desktop.locator('#drawer .selected').textContent(), spliced.label);
  await desktop.keyboard.press('Escape');

  await desktop.locator('#crew').selectOption('relay');
  assert.ok(await desktop.locator('.svg-unit.is-match[data-unit="P2-D1"]').count());
  await desktop.locator('#crew').selectOption('');
  await desktop.locator('#search').fill('c9f4f67');
  assert.ok(await desktop.locator('.svg-unit.is-match[data-unit="P2-S2"]').count());
  await desktop.locator('#search').fill('');
  await desktop.locator('[data-phase="P1"]').click();
  assert.equal(await desktop.locator('.svg-unit').count(), 6);
  await desktop.locator('#zoom-in').click();
  assert.equal(await desktop.locator('#zoom-value').textContent(), '120%');
  await desktop.locator('#zoom-out').click();
  await desktop.locator('[data-phase="future"]').click();
  assert.equal(await desktop.locator('#roadmap li').count(), 8);
  await desktop.locator('[data-phase="all"]').click();

  await desktop.locator('[data-view="matrix"]').click();
  for (const [i, slice] of data.matrix.entries()) {
    await desktop.locator('[data-slice="' + i + '"]').click();
    assert.equal(await desktop.locator('#matrix-table tbody tr').count(), slice.rows.length);
  }
  assert.equal(await desktop.locator('#matrix-table td.lock-grant').count(), 1);
  await desktop.locator('#matrix-table [data-package="fare-engine"]').click();
  assert.equal(await desktop.locator('#matrix-table [data-package="fare-engine"]').getAttribute('aria-pressed'), 'true');
  await screenshot(desktop, 'desktop-matrix');
  await desktop.locator('[data-view="protocol"]').click();
  assert.equal(await desktop.locator('#protocol-rules li').count(), 5);
  await desktop.locator('[data-view="diagram"]').click();
  assert.equal(await desktop.locator('#packages').inputValue(), 'fare-engine');
  assert.ok(await desktop.locator('.svg-unit.is-match[data-unit="P2-S2"]').count());

  const slider = desktop.locator('#replay');
  await slider.scrollIntoViewIfNeeded();
  assert.equal(await desktop.locator('[data-metric="vitest"]').textContent(), '932');
  assert.equal(await desktop.locator('[data-metric="packages"]').textContent(), '11');
  assert.equal(await desktop.locator('.e2e-label').count(), 4);
  const track = await slider.boundingBox();
  await desktop.mouse.move(track.x + track.width - 8, track.y + track.height / 2);
  await desktop.mouse.down();
  await desktop.mouse.move(track.x + 1, track.y + track.height / 2, { steps: 12 });
  await desktop.mouse.up();
  assert.equal(await slider.inputValue(), '0');
  assert.equal(await desktop.locator('[data-metric="vitest"]').textContent(), '0');
  assert.equal(await desktop.locator('[data-metric="packages"]').textContent(), '0');
  assert.equal(await desktop.locator('.svg-unit[data-unit="P0-S1"].replay-off').count(), 1);
  await slider.press('End');
  assert.equal(await desktop.locator('[data-metric="vitest"]').textContent(), '932');
  assert.equal(await desktop.locator('[data-metric="e2e"]').textContent(), '91/91');
  assert.equal(await desktop.locator('#replay-packages button').count(), 11);
  await desktop.locator('.telemetry').scrollIntoViewIfNeeded();
  await screenshot(desktop, 'desktop-telemetry');

  const mobile = await open({ width: 390, height: 844 });
  await checkGeometry(mobile);
  assert.ok(await mobile.locator('#board-scroll').evaluate((item) => item.scrollWidth > item.clientWidth));
  await screenshot(mobile, 'mobile-dark');
  await mobile.locator('#theme').click();
  assert.equal(await theme(mobile), 'light');
  await checkGeometry(mobile);
  await screenshot(mobile, 'mobile-light');

  assert.deepEqual(errors, []);
  assert.deepEqual(remoteRequests, []);
  console.log('Chromium file:// offline: 22 labels, 4 unit drawers, 1 turnout, filters, 4 matrices, protocol, replay and 7 screenshots.');
  console.log(output);
} finally {
  await browser.close();
}
