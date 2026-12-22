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
const latestVitest = data.timeline.findLast((event) => event.validation).validation.unit;
const recordedE2E = data.timeline.findLast((event) => event.validation?.e2e).validation.e2e.join('/');
const outputPath = 'docs/status/playwright-report/ops-viz';
execFileSync('git', ['check-ignore', '--quiet', '--', outputPath + '/desktop-dark.png'], { cwd: root });
const output = resolve(root, outputPath);
mkdirSync(output, { recursive: true });

const errors = [];
const remoteRequests = [];
const browser = await chromium.launch({ headless: true });
async function open(viewport) {
  const context = await browser.newContext({ viewport, offline: true, reducedMotion: 'reduce' });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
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

    const cutouts = [...svg.querySelectorAll('#switch-clearance rect[fill="black"]')].map((item) => item.getBBox());
    if (cutouts.length !== labels.length || !labels.every(({ box }) => cutouts.some((cutout) =>
      cutout.x <= box.x && cutout.y <= box.y && cutout.x + cutout.width >= box.x + box.width &&
      cutout.y + cutout.height >= box.y + box.height))) {
      findings.push('CTC bridges are missing label clearance');
    }
    if (svg.querySelectorAll('.svg-gate.is-open').length !== 6 || svg.querySelectorAll('.svg-gate.is-hold').length !== 2 ||
      svg.querySelectorAll('.svg-base').length !== 16 ||
      svg.querySelectorAll('.svg-migration').length !== 3 || height > 481) {
      findings.push('Lab joins, double mainline, phase signals or chart height regressed');
    }
    for (const pair of svg.querySelectorAll('.svg-migration')) {
      const railY = (id) => svg.querySelector('.svg-unit[data-unit="' + id + '"] .svg-route').getAttribute('y1');
      if (railY(pair.dataset.from) !== railY(pair.dataset.to)) findings.push('Lab and Wave 1 tracks drifted apart');
    }
    const trackX = (id) => Number(svg.querySelector('.svg-unit[data-unit="' + id + '"] .svg-unit-label').getAttribute('x'));
    if (!(trackX('P2-Coord') < trackX('P2-W0') && trackX('P2-W0') < trackX('P2-S1') &&
      trackX('P2-D1') < trackX('P2-S1') && trackX('P2-S1') < trackX('P2-W2'))) {
      findings.push('Wave departure ordering regressed');
    }
    if (![...svg.querySelectorAll('.svg-switch')].every((path) => path.getAttribute('d').includes(' Q '))) {
      findings.push('Missing rounded turnout');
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
  // The current-dispatch header above the chart pushes telemetry below the first screen;
  // keep it directly under the run diagram instead.
  const chartBox = await desktop.locator('svg[aria-label="全周期多轨列车运行图"]').boundingBox();
  const telemetryBox = await desktop.locator('.telemetry').boundingBox();
  assert.ok(telemetryBox.y > chartBox.y + chartBox.height && telemetryBox.y < chartBox.y + chartBox.height + 200);
  assert.deepEqual(await desktop.locator('#global-metrics b').allTextContents(),
    [data.units.length, data.kpis.commits, data.kpis.merges, data.kpis.relays, latestVitest, recordedE2E].map(String));
  await screenshot(desktop, 'desktop-dark');

  await desktop.locator('#theme').click();
  assert.equal(await theme(desktop), 'light');
  await desktop.reload();
  assert.equal(await theme(desktop), 'light');
  await checkGeometry(desktop);
  await screenshot(desktop, 'desktop-light');
  await desktop.locator('#theme').click();

  const wave6 = ['W6-S1', 'W6-S2', 'W6-S3', 'W6-S4', 'W6-S5', 'W6-S6', 'W6-S7'];
  const wave6Units = data.units.filter((u) => u.wave === 'W6');
  assert.deepEqual(await desktop.locator('#dispatch-items button').evaluateAll((buttons) =>
    buttons.map((button) => button.dataset.dispatch)), wave6);
  assert.equal(await desktop.locator('#dispatch-items .merged').count(), wave6Units.filter((u) => u.state === 'merged').length);
  assert.equal(await desktop.locator('#dispatch-items .not_opened').count(), wave6Units.filter((u) => u.state === 'not_opened').length);
  assert.equal(await desktop.locator('#dispatch-waves .merged').count(), 15);
  await desktop.locator('#dispatch-waves summary').click();
  for (const unit of data.units.filter((u) => u.dispatch)) {
    for (const role of unit.dispatch.role.split('、')) {
      await desktop.locator('[data-dispatch="' + role + '"]').click();
      assert.equal(await desktop.locator('#drawer-title').textContent(), unit.id);
      assert.equal(await desktop.locator('#drawer [data-commit]').count(), unit.commits.length);
      if (!unit.merges.length) {
        assert.equal(await desktop.locator('#drawer .station-timeline li').count(), 3);
        assert.equal(await desktop.locator('#drawer [data-sha]').count(), 0);
      }
      await desktop.keyboard.press('Escape');
    }
  }
  await desktop.locator('#dispatch-waves summary').click();
  await desktop.locator('[data-phase="P3.5-R2"]').click();
  const r2Units = data.units.filter((u) => u.phase === 'P3.5-R2');
  assert.equal(await desktop.locator('.svg-merge').count(), r2Units.reduce((n, u) => n + u.merges.length, 0));
  assert.equal(await desktop.locator('.svg-unit').count(), r2Units.length);
  await desktop.locator('#board-scroll').scrollIntoViewIfNeeded();
  await screenshot(desktop, 'desktop-round-two');
  await desktop.locator('[data-phase="P3.5-R3"]').click();
  const r3Units = data.units.filter((u) => u.phase === 'P3.5-R3');
  assert.equal(await desktop.locator('.svg-merge').count(), r3Units.reduce((n, u) => n + u.merges.length, 0));
  assert.equal(await desktop.locator('.svg-unit').count(), r3Units.length);
  await desktop.locator('[data-phase="P4"]').click();
  const p4Units = data.units.filter((u) => u.phase === 'P4');
  assert.equal(await desktop.locator('.svg-merge').count(), p4Units.reduce((n, u) => n + u.merges.length, 0));
  assert.equal(await desktop.locator('.svg-unit').count(), p4Units.length);
  await desktop.locator('#board-scroll').scrollIntoViewIfNeeded();
  await screenshot(desktop, 'desktop-phase-four');
  await desktop.locator('#phase4-dispatch summary').click();
  assert.equal(await desktop.locator('#phase4-dispatch [data-phase4]').count(), p4Units.length - 1);
  for (const unit of p4Units.filter((u) => u.p4Dispatch)) {
    await desktop.locator('[data-phase4="' + unit.id + '"]').click();
    assert.equal(await desktop.locator('#drawer-title').textContent(), unit.id);
    assert.ok((await desktop.locator('.detail-crew').textContent()).includes(unit.p4Dispatch.executor));
    assert.equal(await desktop.locator('#drawer .station-timeline li').count(), unit.milestones.length);
    await desktop.keyboard.press('Escape');
  }
  await desktop.locator('#phase4-dispatch').scrollIntoViewIfNeeded();
  await screenshot(desktop, 'desktop-phase-four-panel');
  await desktop.locator('#phase4-dispatch summary').click();
  await desktop.locator('[data-phase="all"]').click();


  const focused = desktop.locator('.svg-unit[data-unit="P2-D1"]');
  await focused.locator('.svg-hit').hover();
  const tooltip = desktop.locator('#train-tooltip');
  assert.equal(await tooltip.isVisible(), true);
  assert.match(await tooltip.innerText(), /P2-D1.*Codex.*Gemini.*5058e7b.*点击打开行路卡/s);
  const tipBox = await tooltip.boundingBox();
  const frameBox = await desktop.locator('.diagram-frame').boundingBox();
  assert.ok(tipBox.x >= frameBox.x && tipBox.y >= frameBox.y &&
    tipBox.x + tipBox.width <= frameBox.x + frameBox.width && tipBox.y + tipBox.height <= frameBox.y + frameBox.height);
  await screenshot(desktop, 'desktop-tooltip');
  await desktop.locator('#theme').hover();
  assert.equal(await tooltip.isVisible(), false);

  for (const id of ['Lab B', 'P0-S1', 'P1-S3', 'P2-S2']) {
    const unit = data.units.find((entry) => entry.id === id);
    await desktop.locator('.svg-unit[data-unit="' + id + '"] .svg-hit').click();
    assert.equal(await desktop.locator('#drawer-title').textContent(), id);
    const hash = unit.archive ?? unit.merges.at(-1).hash;
    assert.ok(await desktop.locator('#drawer [data-sha="' + hash + '"]').count());
    const rendered = await desktop.locator('#drawer .commit-list li').evaluateAll((entries) =>
      entries.map((entry) => ({ hash: entry.dataset.commit, subject: entry.firstElementChild.textContent })));
    assert.deepEqual(rendered, [...unit.commits].reverse().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map(({ hash, subject }) => ({ hash, subject })));

    const chip = desktop.locator('#drawer [data-sha="' + hash + '"]').first();
    assert.equal(await chip.textContent(), hash.slice(0, 7));
    assert.equal(await chip.getAttribute('title'), hash);
    assert.doesNotMatch(await desktop.locator('#drawer-content').innerText(), /\b[0-9a-f]{40}\b/);
    if (id === 'P1-S3') {
      const copy = chip.locator('..').locator('[data-copy-sha]');
      await copy.click();
      await desktop.waitForFunction(() => document.querySelector('#copy-status').textContent.includes('已复制完整 SHA'));
      assert.equal(await copy.textContent(), '已复制');
      assert.equal(await desktop.evaluate(() => navigator.clipboard.readText()), hash);
      assert.ok(await desktop.locator('.station-timeline li').count());
      await desktop.locator('#drawer').evaluate((node) => { node.scrollTop = 0; });
      await screenshot(desktop, 'desktop-drawer');
      await desktop.locator('.station-timeline').evaluate((timeline) => timeline.scrollIntoView({ block: 'center' }));
      await screenshot(desktop, 'desktop-milestones');
    }
    await desktop.keyboard.press('Escape');
    assert.equal(await desktop.locator('#drawer').isVisible(), false);
  }
  const spliced = data.units.find((unit) => unit.id === 'P2-D1').merges[0];
  const turnout = desktop.locator('[data-merge="' + spliced.hash + '"]');
  // Park the pointer so a focus scroll cannot re-hover the last clicked train.
  await desktop.mouse.move(0, 0);
  await turnout.focus();
  assert.equal(await tooltip.isVisible(), true);
  assert.match(await tooltip.innerText(), new RegExp(spliced.hash.slice(0, 7)));
  await turnout.press('Enter');
  assert.equal(await desktop.locator('#drawer-title').textContent(), 'P2-D1');
  assert.equal(await desktop.locator('#drawer .selected').textContent(), spliced.label);
  await desktop.keyboard.press('Escape');

  await desktop.locator('#crew').selectOption('relay');
  assert.ok(await desktop.locator('.svg-unit.is-match[data-unit="P2-D1"]').count());
  await desktop.locator('#crew').selectOption('');
  await desktop.locator('#search').fill('0430c75');
  assert.ok(await desktop.locator('.svg-unit.is-match[data-unit="P2-S2"]').count());
  await desktop.locator('#search').fill('');
  await desktop.locator('[data-phase="P1"]').click();
  assert.equal(await desktop.locator('.svg-unit').count(), 6);
  await desktop.locator('#zoom-in').click();
  assert.equal(await desktop.locator('#zoom-value').textContent(), '120%');
  await desktop.locator('#zoom-out').click();
  await desktop.locator('[data-phase="future"]').click();
  assert.equal(await desktop.locator('#roadmap li').count(), data.forward.roadmap.length + data.forward.hooks.length);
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
  await desktop.locator('#show-package').click();
  assert.equal(await desktop.locator('#diagram-view').isVisible(), true);
  assert.equal(await desktop.locator('#packages').inputValue(), 'fare-engine');
  assert.ok(await desktop.locator('.svg-unit.is-match[data-unit="P2-S2"]').count());
  await desktop.locator('[data-view="protocol"]').click();
  assert.equal(await desktop.locator('#protocol-rules li').count(), 5);
  await desktop.locator('#protocol-view').scrollIntoViewIfNeeded();
  assert.equal(await desktop.locator('#protocol-rules').evaluate((list) => {
    const walker = document.createTreeWalker(list, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = walker.currentNode;
      if (!text.parentElement.closest('code') && text.textContent.includes('**')) return false;
    }
    return true;
  }), true);
  await screenshot(desktop, 'desktop-protocol');
  assert.deepEqual(await desktop.locator('.site-footer a').evaluateAll((links) => links.map((anchor) => anchor.getAttribute('href'))),
    ['dashboard.html', 'project-status.json', '../dispatch/phase-2/README.md']);
  await desktop.locator('[data-view="diagram"]').click();
  assert.equal(await desktop.locator('#packages').inputValue(), 'fare-engine');
  assert.ok(await desktop.locator('.svg-unit.is-match[data-unit="P2-S2"]').count());

  const slider = desktop.locator('#replay');
  await slider.scrollIntoViewIfNeeded();
  assert.equal(await desktop.locator('[data-metric="vitest"]').textContent(), String(latestVitest));
  assert.equal(await desktop.locator('[data-metric="packages"]').textContent(), String(data.packages.length));
  assert.equal(await desktop.locator('.e2e-label').count(), data.timeline.map((event) => event.validation?.e2e?.[0]).filter(Boolean)
    .filter((count, i, all) => i === 0 || count > all[i - 1]).length);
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
  assert.equal(await desktop.locator('[data-metric="vitest"]').textContent(), String(latestVitest));
  assert.equal(await desktop.locator('[data-metric="e2e"]').textContent(), recordedE2E);
  assert.equal(await desktop.locator('#replay-packages button').count(), data.packages.length);
  await desktop.locator('.telemetry').scrollIntoViewIfNeeded();
  await screenshot(desktop, 'desktop-telemetry');

  const play = desktop.locator('#replay-auto');
  const position = () => slider.inputValue().then(Number);
  const last = data.timeline.length - 1;
  await desktop.emulateMedia({ reducedMotion: 'no-preference' });
  await play.click();
  assert.equal(await play.getAttribute('aria-pressed'), 'true');
  assert.match(await play.textContent(), /暂停/);
  await desktop.waitForFunction(() => Number(document.querySelector('#replay').value) >= 2);
  await play.click();
  const paused = await position();
  assert.ok(paused < last);
  await desktop.waitForTimeout(350);
  assert.equal(await position(), paused);
  assert.match(await play.textContent(), /自动回放/);
  await slider.fill(String(last - 2));
  await play.click();
  await desktop.waitForFunction(() => document.querySelector('#replay').value === document.querySelector('#replay').max);
  assert.equal(await play.getAttribute('aria-pressed'), 'false');
  assert.equal(await desktop.locator('[data-metric="vitest"]').textContent(), String(latestVitest));
  assert.equal(await desktop.locator('.svg-merge.replay-off').count(), 0);
  await desktop.emulateMedia({ reducedMotion: 'reduce' });
  await slider.press('Home');
  await play.click();
  assert.equal(await position(), last);
  assert.equal(await play.getAttribute('aria-pressed'), 'false');


  const mobile = await open({ width: 390, height: 844 });
  await checkGeometry(mobile);
  assert.ok(await mobile.locator('#board-scroll').evaluate((item) => item.scrollWidth > item.clientWidth));
  await screenshot(mobile, 'mobile-dark');
  await mobile.locator('#theme').click();
  assert.equal(await theme(mobile), 'light');
  await checkGeometry(mobile);
  await screenshot(mobile, 'mobile-light');
  await mobile.locator('.svg-unit[data-unit="Lab B"] .svg-hit').click();
  assert.equal(await mobile.locator('#drawer-title').textContent(), 'Lab B');
  await screenshot(mobile, 'mobile-drawer');

  assert.deepEqual(errors, []);
  assert.deepEqual(remoteRequests, []);
  console.log('Chromium file:// offline: ' + data.units.length + ' labels, 29 round-two entries, 4 legacy drawers, 1 turnout, filters, 4 matrices, protocol, clipboard, timed and reduced-motion replay, zero collisions and 12 screenshots.');
  console.log(output);
} finally {
  await browser.close();
}
