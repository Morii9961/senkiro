import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium, expect } from '@playwright/test';

const base = process.env.SENKIRO_MVPR_JOURNEY_URL ?? 'http://127.0.0.1:27675';
const output = path.resolve(
  process.env.SENKIRO_MVPR_JOURNEY_SHOTS ?? 'playwright-report/mvpr-journey/cross-day/production',
);
const outboundDate = '2026-12-04';
const returnDate = '2026-12-05';
const airport = 'sk:station:kansai:jr-west-ksj-007958';
const hineno = 'sk:station:kansai:jr-west-ksj-008072';
const rinku = 'sk:station:kansai:jr-west-ksj-007996';

async function choose(region, label, query, name, keyboard = false) {
  const input = region.getByRole('combobox', { name: label });
  await input.fill(query);
  const option = region.getByRole('option', { name });
  await option.waitFor();
  if (keyboard) {
    await input.press('ArrowDown');
    await input.press('Enter');
  } else {
    await option.click();
  }
}

function verifyBackup(data) {
  assert.equal(data.rides.length, 2);
  assert.equal(data.opLog.length, 2);
  const byDay = new Map(data.rides.map((ride) => [ride.travelDate, ride]));
  const outbound = byDay.get(outboundDate);
  const inbound = byDay.get(returnDate);
  assert(outbound && inbound);
  assert.deepEqual([outbound.originStationId, outbound.destinationStationId], [airport, hineno]);
  assert.deepEqual([inbound.originStationId, inbound.destinationStationId], [hineno, airport]);
  assert.deepEqual(
    [outbound.vehicleSeriesId, inbound.vehicleSeriesId],
    ['sk:vehicle:jp:jr-west-281', 'sk:vehicle:jp:jr-west-223'],
  );
  assert.deepEqual([outbound.farePaidYen, inbound.farePaidYen], [null, 0]);
  assert.equal(outbound.externalIds['senkiro:ride-entry:payment'], 'pass');
  assert.equal(inbound.externalIds['senkiro:ride-entry:payment'], 'manual');
  assert.equal(inbound.externalIds['senkiro:ride-entry:service'], undefined);
  assert.equal(JSON.parse(inbound.externalIds['senkiro:ride-entry:vehicle']).method, 'catalog');
  assert.deepEqual(inbound.segmentIds, [...outbound.segmentIds].reverse());
  const directionsFor = (ride) =>
    data.rideSegments.filter(({ rideId }) => rideId === ride.id).map(({ direction }) => direction);
  assert.deepEqual(directionsFor(outbound), ['forward', 'forward']);
  assert.deepEqual(directionsFor(inbound), ['reverse', 'reverse']);
  assert.equal(data.rideSegments.length, 4);
  assert.equal(new Set(data.rideSegments.map(({ segmentId }) => segmentId)).size, 2);
  assert.equal(data.visitedStations.length, 6);
  assert.deepEqual(
    data.visitedStations
      .filter(({ stationId }) => stationId === rinku)
      .map(({ visitKind }) => visitKind),
    ['passed_through', 'passed_through'],
  );
  assert.equal(
    new Set(
      data.visitedStations
        .filter(({ visitKind }) => visitKind !== 'passed_through')
        .map(({ stationId }) => stationId),
    ).size,
    2,
  );

  const [receipt, ...otherReceipts] = data.opLog
    .map(({ payloadJson }) => JSON.parse(payloadJson).confirmation)
    .filter(Boolean);
  assert(receipt);
  assert.deepEqual(otherReceipts, []);
  assert.deepEqual(receipt.rideIds, [outbound.id, inbound.id]);
  const submitted = JSON.parse(receipt.submitted);
  assert.equal(submitted.travelDate, outboundDate);
  assert.deepEqual(
    submitted.legs.map(({ ride }) => ride.travelDate),
    [outboundDate, returnDate],
  );
}

await mkdir(output, { recursive: true });
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
const observations = [];
try {
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      locale: 'zh-CN',
      deviceScaleFactor: 1,
    });
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    try {
      const url = new URL('/', base);
      url.search = new URLSearchParams({
        module: 'journey',
        date: outboundDate,
        theme,
        lang: 'zh-CN',
      }).toString();
      await page.goto(url.href);
      const open = page.getByRole('button', { name: '记录乘车', exact: true });
      await open.click({ timeout: 45_000 });
      const form = page.locator('[data-ride-entry]');
      await page.locator('[data-journey-mode="opfs-sahpool"]').waitFor();
      await choose(form, '上车站', 'かんさいくうこう', /関西空港/, true);
      await choose(form, '下车站', 'ひねの', /日根野/);
      await form
        .getByRole('radio', { name: /关西机场线/ })
        .first()
        .check();
      await form.getByRole('button', { name: '往返' }).click();
      const go = form.getByRole('region', { name: '去程' });
      const back = form.getByRole('region', { name: '回程' });
      await go.getByLabel('乘车日期').fill(outboundDate);
      await back.getByLabel('乘车日期').fill(returnDate);
      await go.getByLabel('实际乘坐服务').selectOption('w0-haruka');
      await go.getByRole('button', { name: /281系/ }).click();
      await go.getByLabel('实付方式').selectOption('pass');
      assert.equal(await back.getByLabel('实际乘坐服务').locator('option').count(), 1);
      await back.getByRole('button', { name: '搜索其他车型' }).click();
      await choose(back, '搜索其他车型', '223', /223系/);
      await back.getByLabel('实付方式').selectOption('manual');
      await back.getByLabel('确认实付（日元）').fill('0');
      const save = form.getByRole('button', { name: '一次确认去返两条' });
      await expect(save).toBeEnabled();
      await go.evaluate((element) => element.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: path.join(output, `cross-day-review-${theme}.png`) });
      await save.click();
      await form.waitFor({ state: 'hidden' });

      await page.reload();
      const timeline = page.getByRole('region', { name: '乘车时间轴' });
      await expect(timeline.locator('[data-ride-id]')).toHaveCount(2, { timeout: 45_000 });
      await expect(timeline.getByText(returnDate, { exact: true })).toBeVisible();
      await expect(timeline.getByText(outboundDate, { exact: true })).toBeVisible();
      await expect(page.locator('[data-metric="stations"] strong')).toHaveText('2');
      await expect(page.locator('[data-metric="segments"] strong')).toHaveText(/^2\s*\//);
      await timeline.evaluate((element) => element.scrollIntoView({ block: 'start' }));
      await page.screenshot({ path: path.join(output, `cross-day-timeline-${theme}.png`) });

      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('[data-journey-export="json"]').click(),
      ]);
      const file = path.join(output, `cross-day-payload-${theme}.json`);
      await download.saveAs(file);
      verifyBackup(JSON.parse(await readFile(file, 'utf8')));
      assert.deepEqual(errors, []);
      observations.push({
        theme,
        dates: [outboundDate, returnDate],
        rides: 2,
        confirmations: 1,
        uniqueSegments: 2,
        countedStations: 2,
        pageErrors: errors.length,
      });
    } finally {
      await page.close();
    }
  }
  await writeFile(path.join(output, 'capture.json'), JSON.stringify(observations, null, 2));
  process.stdout.write(`${JSON.stringify(observations)}\n`);
} finally {
  await browser.close();
}
