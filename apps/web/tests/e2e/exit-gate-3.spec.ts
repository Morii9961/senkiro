import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { expect } from '@playwright/test';
import { COMMEMORATIVE_TEMPLATE_IDS } from '@senkiro/contracts';
import type { JourneyBackup } from '@senkiro/local-db';
import { VEHICLES_MESSAGES } from '../../src/features/vehicles/vehicles-messages.ts';
import {
  directCards,
  guideCases,
  openDetail,
  planRoute,
  routeCards,
  throughCases,
} from './exit-gate-2-cases.ts';
import {
  backupFile,
  collectTicket,
  confirmRide,
  date,
  downloadFile,
  enterRide,
  entry,
  journey,
  metric,
  mode,
  museum,
  nav,
  openEntry,
  openSingleRoute,
  pickEntry,
  recordRoute,
  renderer,
  reportPath,
  restoreFile,
  rides,
  selectEntryCandidate,
  storage,
  trackLine,
  watchErrors,
  watermark,
} from './exit-gate-3-cases.ts';
import { withoutDetailedCars } from './pack-models.ts';
import { testForSpecFile } from './windows-spec-isolation.ts';

const test = testForSpecFile(import.meta.url);

test('formal single-leg quote → confirmation → footprint → Ticket Museum on desktop @cross @render', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await openSingleRoute(page);
  const amount = await page
    .locator('[data-itinerary-detail] [data-fare-total]')
    .getAttribute('data-fare-total');
  expect(amount).toMatch(/^\d+$/);
  await recordRoute(page);
  await expect(page.locator('[data-review-leg]')).toHaveCount(1);
  // W1-S3: the Route quote is offered, and recorded only once the passenger accepts it.
  await expect(page.getByLabel(journey.composer.fareLabel)).toHaveValue('');
  await page.getByRole('button', { name: entry.useQuote, exact: true }).click();
  await expect(page.getByLabel(journey.composer.fareLabel)).toHaveValue(amount ?? '');
  await expect(rides(page)).toHaveCount(0);
  await confirmRide(page);
  await expect(rides(page)).toHaveCount(1);
  await expect(metric(page, 'known-km')).not.toHaveText('');
  await page.getByRole('link', { name: nav.footprint, exact: true }).click();
  await expect(page.locator('[data-segment-id][data-lit="true"]').first()).toBeVisible();
  await page.getByRole('link', { name: nav.museum, exact: true }).click();
  await expect(page.locator('[data-fixture-notice]')).toHaveCount(0);
  await collectTicket(page, 'jnr-seiji');
  await expect(page.getByTestId('detail-specimen')).toContainText(watermark);
  await page.getByRole('button', { name: museum.openPoster, exact: true }).click();
  await expect(page.getByTestId('poster-specimen')).toBeVisible();
  const persistence = await mode(page).getAttribute('data-journey-mode');
  expect(['opfs-sahpool', 'memory-fallback']).toContain(persistence);
  if (persistence === 'opfs-sahpool') {
    await page.reload();
    await expect(page.locator('[data-ticket-card]')).toHaveCount(1);
  } else {
    await page.getByRole('link', { name: nav.footprint, exact: true }).click();
    await expect(page.locator('[data-segment-id][data-lit="true"]').first()).toBeVisible();
    await page.getByRole('button', { name: nav.record, exact: true }).first().click();
    await expect(storage(page)).toHaveAttribute('data-journey-storage', 'memory-fallback');
    await expect(page.locator('[data-journey-fallback]')).toBeVisible();
  }
  const backend = await renderer(page);
  if (info.project.name === 'chromium-software') {
    expect(backend).toMatch(/SwiftShader/i);
  }
  process.stdout.write(
    `[gate3] ${info.project.name} desktop mode=${persistence} renderer=${backend} errors=${errors.length}\n`,
  );
  expect(errors).toEqual([]);
});

test('mobile Atlas entry → reverse segment → save and collect @cross @render', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = watchErrors(page);
  const params = new URLSearchParams({ view: 'footprint', line: trackLine, theme: 'dark' });
  await page.goto(`/atlas?${params}`);
  await expect(page.locator('[data-atlas-journey-map]')).toBeVisible();
  await page.getByRole('button', { name: nav.record, exact: true }).first().click();
  const composer = await enterRide(page, trackLine, true);
  await expect(composer.locator('[data-ride-entry-route]')).toContainText('→');
  await confirmRide(page);
  await expect(rides(page)).toHaveCount(1);
  await expect(metric(page, 'stations')).toContainText('2');
  await page.getByRole('link', { name: nav.footprint, exact: true }).click();
  await expect(page.locator('[data-segment-id][data-lit="true"]')).toHaveCount(1);
  await page.getByRole('link', { name: nav.museum, exact: true }).click();
  await collectTicket(page, 'kansai-maroon');
  const overflow = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]');
    return Math.max(
      document.documentElement.scrollWidth - innerWidth,
      dialog ? dialog.scrollWidth - dialog.clientWidth : 0,
    );
  });
  expect(overflow).toBeLessThanOrEqual(1);
  const persistence = await mode(page).getAttribute('data-journey-mode');
  const backend = await renderer(page);
  process.stdout.write(
    `[gate3] ${info.project.name} mobile 390x844 mode=${persistence} renderer=${backend} errors=${errors.length}\n`,
  );
  expect(errors).toEqual([]);
});

test('multi-leg confirmation leaves charges blank, supports edits, undo and real through service', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  const scenario = guideCases[0];
  const dialog = await planRoute(page, scenario.from, scenario.to);
  await openDetail(
    page,
    routeCards(dialog)
      .filter({ hasText: /换乘 1 次/ })
      .first(),
  );
  await recordRoute(page);
  const fares = page.getByLabel(journey.composer.fareLabel);
  await expect(fares).toHaveCount(2);
  await expect(fares.first()).toHaveValue('');
  await expect(fares.last()).toHaveValue('');
  await fares.first().fill('0');
  await confirmRide(page);
  await expect(rides(page)).toHaveCount(2);

  await rides(page)
    .first()
    .getByRole('button', { name: journey.timeline.edit, exact: true })
    .click();
  await page.getByLabel(journey.composer.notesLabel).fill('核对跨社旅程');
  await page.getByRole('button', { name: journey.composer.saveEdits, exact: true }).click();
  await expect(rides(page).first()).toContainText('核对跨社旅程');
  await rides(page)
    .first()
    .getByRole('button', { name: journey.timeline.undo, exact: true })
    .click();
  await expect(rides(page).first()).not.toContainText('核对跨社旅程');

  const through = throughCases[0];
  const throughDialog = await planRoute(page, through.from, through.to, { ticket: through.ticket });
  const detail = await openDetail(page, directCards(throughDialog).first());
  await expect(detail.locator('[data-through]')).toBeVisible();
  await recordRoute(page);
  await expect(page.locator('[data-review-leg]')).toHaveCount(1);
  await confirmRide(page);
  await expect(rides(page)).toHaveCount(3);
  const path = info.outputPath('multi-ride.json');
  const data: JourneyBackup = JSON.parse((await backupFile(page, 'json', path)).toString());
  expect(data.rides.filter(({ farePaidYen }) => farePaidYen === 0)).toHaveLength(1);
  const throughRide = data.rides.find(({ originStationId }) => originStationId === through.from);
  expect(throughRide).toBeDefined();
  const visits = data.visitedStations.filter(({ rideId }) => rideId === throughRide?.id);
  expect(visits.filter(({ visitKind }) => visitKind === 'transferred')).toEqual([]);
  expect(visits.filter(({ visitKind }) => visitKind === 'passed_through').length).toBeGreaterThan(
    0,
  );
  await rides(page)
    .last()
    .getByRole('button', { name: journey.timeline.delete, exact: true })
    .click();
  await rides(page)
    .last()
    .getByRole('button', { name: journey.timeline.confirmDelete, exact: true })
    .click();
  await expect(rides(page)).toHaveCount(2);
  process.stdout.write(
    `[gate3] chromium multi-leg and through mode=${await mode(page).getAttribute('data-journey-mode')} errors=${errors.length}\n`,
  );
  expect(errors).toEqual([]);
});

test('real SQLite restores actual JSON CSV and SQLite downloads and protects the old database', async ({
  browser,
  page,
}, info) => {
  test.setTimeout(180_000);
  const errors = watchErrors(page);
  const artifact = (name: string) => resolve(reportPath, 'downloads', name);
  await openSingleRoute(page);
  await recordRoute(page);
  await confirmRide(page);
  await expect(storage(page)).toHaveAttribute('data-journey-storage', 'opfs-sahpool');
  const before = await Promise.all(
    ['segments', 'known-km', 'stations', 'municipalities', 'vehicles'].map((key) =>
      metric(page, key).textContent(),
    ),
  );
  // Phase 3.5: storage diagnostics are folded by default in Journey.
  await page.locator('details[data-diagnostics] > summary').click();
  const probe = page.locator('[data-local-db-probe="ready"]');
  await expect(probe).toHaveAttribute('data-persistence-mode', 'opfs-sahpool');
  await probe.locator('[data-probe-action="write"]').click();
  await expect(probe).toHaveAttribute('data-probe-rows', '1');
  await page.getByRole('link', { name: nav.museum, exact: true }).click();
  for (const template of COMMEMORATIVE_TEMPLATE_IDS) {
    await collectTicket(page, template);
  }
  await page.reload();
  await expect(page.locator('[data-ticket-card]')).toHaveCount(3);
  const ticketData = [];
  for (const template of COMMEMORATIVE_TEMPLATE_IDS) {
    await page
      .locator(`[data-ticket-card*="-${template}-"]`)
      .getByRole('button', { name: museum.openDetail })
      .click();
    const svg = await downloadFile(
      page,
      () => page.getByRole('button', { name: museum.exportSvg, exact: true }).click(),
      artifact(`ticket-${template}.svg`),
    );
    expect(svg.toString()).toContain(watermark);
    expect(svg.toString()).not.toMatch(/<image|<foreignObject|<script|data:image/i);
    ticketData.push(svg.toString());
    await downloadFile(
      page,
      () => page.getByRole('button', { name: museum.exportPng, exact: true }).click(),
      artifact(`ticket-${template}.png`),
    );
    if (template === COMMEMORATIVE_TEMPLATE_IDS[0]) {
      await page.getByRole('button', { name: museum.openPoster, exact: true }).click();
      const poster = await downloadFile(
        page,
        () => page.getByRole('button', { name: museum.posterExportSvg, exact: true }).click(),
        artifact('journey-poster.svg'),
      );
      expect(poster.toString()).toContain(watermark);
      await downloadFile(
        page,
        () => page.getByRole('button', { name: museum.posterExportPng, exact: true }).click(),
        artifact('journey-poster.png'),
      );
    }
    await page.getByRole('button', { name: museum.navAlbum, exact: true }).click();
  }
  await page
    .getByRole('navigation')
    .getByRole('link', { name: /Journey/ })
    .first()
    .click();
  await expect(rides(page)).toHaveCount(1);
  expect(
    await Promise.all(
      ['segments', 'known-km', 'stations', 'municipalities', 'vehicles'].map((key) =>
        metric(page, key).textContent(),
      ),
    ),
  ).toEqual(before);
  const formats = ['json', 'csv', 'sqlite'] as const;
  const paths = formats.map((format) => artifact(`senkiro-journeys.${format}`));
  const json: JourneyBackup = JSON.parse(
    (await backupFile(page, 'json', paths[0] ?? '')).toString(),
  );
  expect(json.rides).toHaveLength(2);
  expect(json.rides.filter(({ provenance }) => provenance.dataNature === 'synthetic')).toHaveLength(
    1,
  );
  expect(json.tickets).toHaveLength(3);
  await backupFile(page, 'csv', paths[1] ?? '');
  await backupFile(page, 'sqlite', paths[2] ?? '');

  const sqlite = new DatabaseSync(paths[2] ?? '', { readOnly: true });
  try {
    const tables = [
      'ride_records',
      'ride_segments',
      'visited_stations',
      'municipality_visits',
      'commemorative_tickets',
      'sync_oplog',
    ];
    const expectedRows = [
      json.rides,
      json.rideSegments,
      json.visitedStations,
      json.municipalityVisits,
      json.tickets,
      json.opLog,
    ];
    for (const [index, table] of tables.entries()) {
      expect(sqlite.prepare(`SELECT count(*) AS count FROM ${table}`).get()?.count).toBe(
        expectedRows[index]?.length,
      );
    }
  } finally {
    sqlite.close();
  }

  for (const [index, format] of formats.entries()) {
    const context = await browser.newContext();
    try {
      const restored = await context.newPage();
      const restoreErrors = watchErrors(restored);
      await restored.goto('/journey');
      await expect(rides(restored)).toHaveCount(0);
      await restoreFile(restored, paths[index] ?? '');
      await expect(rides(restored)).toHaveCount(1);
      expect(
        await Promise.all(
          ['segments', 'known-km', 'stations', 'municipalities', 'vehicles'].map((key) =>
            metric(restored, key).textContent(),
          ),
        ),
      ).toEqual(before);
      const roundtrip = await backupFile(
        restored,
        'json',
        info.outputPath(`restored-${format}.json`),
      );
      expect(JSON.parse(roundtrip.toString())).toEqual(json);
      await restored.getByRole('link', { name: nav.museum, exact: true }).click();
      await expect(restored.locator('[data-ticket-card]')).toHaveCount(3);
      for (const [templateIndex, template] of COMMEMORATIVE_TEMPLATE_IDS.entries()) {
        await restored
          .locator(`[data-ticket-card*="-${template}-"]`)
          .getByRole('button', { name: museum.openDetail })
          .click();
        const restoredSvg = await downloadFile(
          restored,
          () => restored.getByRole('button', { name: museum.exportSvg, exact: true }).click(),
          info.outputPath(`restored-${format}-${template}.svg`),
        );
        expect(restoredSvg.toString()).toBe(ticketData[templateIndex]);
        await restored.getByRole('button', { name: museum.navAlbum, exact: true }).click();
      }
      expect(restoreErrors).toEqual([]);
    } finally {
      await context.close();
    }
  }
  for (const format of formats) {
    await page.locator('[data-journey-import]').setInputFiles({
      name: `damaged.${format}`,
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('invalid backup'),
    });
    await expect(page.locator('[data-journey-backup-error]')).toBeVisible();
    await expect(page.locator('[data-journey-replace]')).toHaveCount(0);
    const preserved = await backupFile(page, 'json', info.outputPath(`preserved-${format}.json`));
    expect(JSON.parse(preserved.toString())).toEqual(json);
  }

  const second = await page.context().newPage();
  const otherErrors = watchErrors(second);
  await second.goto('/journey?theme=dark');
  await expect(storage(second)).toHaveAttribute('data-journey-storage', 'memory-fallback');
  await expect(second.locator('[data-journey-fallback]')).toHaveAttribute(
    'data-journey-fallback',
    'pool-busy',
  );
  await backupFile(second, 'json', info.outputPath('fallback.json'));
  await second.close();
  await page.close();
  const reopened = await second.context().newPage();
  const reopenErrors = watchErrors(reopened);
  await reopened.goto('/journey');
  await expect(storage(reopened)).toHaveAttribute('data-journey-storage', 'opfs-sahpool');
  await expect(rides(reopened)).toHaveCount(1);
  await reopened.getByRole('link', { name: nav.museum, exact: true }).click();
  await expect(reopened.locator('[data-ticket-card]')).toHaveCount(3);
  const allErrors = [...errors, ...otherErrors, ...reopenErrors];
  process.stdout.write(
    `[gate3] chromium recovery OPFS re-open / second tab pool-busy / 3 formats / 6 tables / 3 tickets / errors=${allErrors.length}\n`,
  );
  expect(allErrors).toEqual([]);
});

test('formal rolling stock renders three detail levels and assigns one confirmed series @render', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await withoutDetailedCars(page);
  await page.goto(`/journey?view=record&line=${trackLine}&date=${date}`);
  await enterRide(page);
  await confirmRide(page);
  await expect(metric(page, 'vehicles').locator('strong')).toHaveText('0');
  await page.getByRole('link', { name: nav.vehicles, exact: true }).click();
  await page.locator('[data-series-card="sk:vehicle:jp:jr-west-225"]').click();
  const stage = page.locator('[data-rolling-stock-stage]');
  await expect(stage).toHaveAttribute('data-webgl', 'true');
  await expect(stage).not.toHaveAttribute('data-renderer', 'static-svg');
  const backend = await stage.getAttribute('data-renderer');
  if (info.project.name === 'chromium-software') {
    expect(backend).toMatch(/SwiftShader/i);
  }
  for (const [name, lod] of [
    ['远景', 'low'],
    ['中景', 'medium'],
    ['近景', 'high'],
  ] as const) {
    await stage.getByRole('button', { name: new RegExp(name) }).click();
    await expect(stage).toHaveAttribute('data-active-lod', lod);
  }
  const vehicles = VEHICLES_MESSAGES['zh-CN'];
  const rideSelect = page.getByRole('combobox', { name: vehicles.selectRideLabel, exact: true });
  const kyotoRide = rideSelect.getByRole('option', { name: /西大路 → 桂川/ });
  await expect(kyotoRide).toHaveCount(1);
  const rideId = await kyotoRide.getAttribute('value');
  expect(rideId).toMatch(/^sk:ride:/);
  await rideSelect.selectOption(rideId ?? '');
  await expect(rideSelect).toHaveValue(rideId ?? '');
  await page.getByRole('button', { name: vehicles.confirmRiddenBtn, exact: true }).click();
  await expect(page.locator('[data-ridden-badge]')).toHaveText(vehicles.riddenBadge);
  const persistence = await mode(page).getAttribute('data-journey-mode');
  // P3.5-W2: the ride log is a Journey section link, no longer a back button.
  await page.getByRole('link', { name: nav.journey, exact: true }).click();
  await expect(metric(page, 'vehicles').locator('strong')).toHaveText('1');
  process.stdout.write(
    `[gate3] ${info.project.name} rolling stock mode=${persistence} renderer=${backend} errors=${errors.length}\n`,
  );
  expect(errors).toEqual([]);
});

test('endpoint entry changes one transfer leg and saves two dates @cross @render', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const form = await openEntry(page);
  const yotsubashi = 'sk:line:kansai:osaka-metro-yotsubashi';
  const midosuji = 'sk:line:kansai:osaka-metro-midosuji';
  const chuo = 'sk:line:kansai:osaka-metro-chuo';
  await pickEntry(form, entry.board, 'sk:station:kansai:osaka-metro-ksj-007395');
  await pickEntry(form, entry.alight, 'sk:station:kansai:osaka-metro-ksj-007464');
  await selectEntryCandidate(form, yotsubashi, chuo);

  const legs = form.locator('[data-ride-entry-leg]');
  await expect(legs).toHaveCount(2);
  await expect(legs.first()).toContainText('四桥线');
  await expect(legs.first()).toContainText('换乘站 本町');
  await legs.first().getByText(entry.changePath, { exact: true }).click();
  const line = legs.first().getByLabel(entry.segmentLine);
  const alt = line.getByRole('option').filter({ hasText: /^御堂筋线/ });
  await expect(alt).toHaveCount(1);
  const replacement = await alt.getAttribute('value');
  expect(replacement).toContain(midosuji);
  await line.selectOption(replacement ?? '');
  await expect(legs.first().locator('header')).toContainText('御堂筋线');
  await expect(legs.nth(1).locator('header')).toContainText('中央线');

  await legs.nth(1).getByLabel(entry.editDate).fill('2026-12-06');
  await legs.first().getByRole('button', { name: entry.catalog, exact: true }).click();
  await pickEntry(legs.first(), entry.catalog, 'sk:vehicle:jp:osaka-metro-30000');
  await expect(legs.first()).toContainText('30000系');
  await expect(legs.nth(1)).toContainText(entry.noVehicle);
  await expect(rides(page)).toHaveCount(0);
  await confirmRide(page);
  await expect(rides(page)).toHaveCount(2);
  const timeline = page.getByRole('region', { name: '乘车时间轴' });
  const rideForDate = (day: string) =>
    timeline.getByText(day, { exact: true }).locator('xpath=..').locator('[data-ride-id]');
  const first = rideForDate(date);
  const second = rideForDate('2026-12-06');
  await expect(first).toHaveCount(1);
  await expect(second).toHaveCount(1);
  await expect(first.getByRole('img', { name: /^御堂筋线/ })).toBeVisible();
  await expect(first).toContainText('30000系');
  await expect(second.getByRole('img', { name: /^中央线/ })).toBeVisible();
  await expect(second).not.toContainText('30000系');
  expect(errors).toEqual([]);
});
