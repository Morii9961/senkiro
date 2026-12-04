import { expect, test } from '@playwright/test';
import type { JourneyBackup } from '@senkiro/local-db';
import { MUSEUM_MESSAGES } from '../../src/features/tickets-museum/museum-messages.ts';
import {
  directCards,
  guideCases,
  openDetail,
  planRoute,
  routeCards,
  shinkansen,
} from './exit-gate-2-cases.ts';
import {
  applyBackfill,
  atlas,
  backupFile,
  collectTicket,
  confirmRide,
  journey,
  nav,
  openManual,
  openMissingRouteReview,
  recordRoute,
  rides,
  startBackfill,
  watchErrors,
  watermark,
} from './exit-gate-3-cases.ts';

test('SQLite rolls back a second-leg failure and an unchanged confirmation retries cleanly', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  // Faults affect transport for this test only. All data comes from the published Route and actual SQLite.
  await page.addInitScript(() => {
    const NativeWorker = globalThis.Worker;
    globalThis.Worker = new Proxy(NativeWorker, {
      construct(target, args: [string | URL, WorkerOptions?]) {
        const worker = new target(...args);
        if (!/sqlite\.worker-.*\.js/.test(String(args[0]))) {
          return worker;
        }
        let inserts = 0;
        const send = worker.postMessage;
        worker.postMessage = (
          request: { id: number; operation: string; args: unknown[] },
          ...options: unknown[]
        ) => {
          let message = request;
          const sql = request.args?.[0];
          if (request.operation === 'execute' && typeof sql === 'string') {
            const fault = sessionStorage.getItem('gate3-fault');
            if (sql === 'BEGIN IMMEDIATE') {
              inserts = 0;
            }
            if (/^insert into "ride_records"/i.test(sql)) {
              inserts += 1;
              if (fault === 'second-leg' && inserts === 2) {
                sessionStorage.removeItem('gate3-fault');
                message = { ...request, args: ['INSERT INTO ride_records DEFAULT VALUES', []] };
              }
            }
          }
          Reflect.apply(send, worker, [message, ...options]);
        };
        return worker;
      },
    });
  });
  const { from, to } = guideCases[0];
  const dialog = await planRoute(page, from, to);
  await openDetail(
    page,
    routeCards(dialog)
      .filter({ hasText: /换乘 1 次/ })
      .first(),
  );
  await recordRoute(page);
  await expect(page.locator('[data-review-leg]')).toHaveCount(2);
  const save = page.getByRole('button', { name: journey.composer.confirmSave, exact: true });
  async function snapshot(name: string): Promise<JourneyBackup> {
    return JSON.parse((await backupFile(page, 'json', info.outputPath(name))).toString());
  }
  await page.evaluate(() => sessionStorage.setItem('gate3-fault', 'second-leg'));
  await save.click();
  await expect(page.locator('[data-journey-error]')).toBeVisible();
  const rolledBack = await snapshot('rolled-back.json');
  expect(rolledBack).toEqual({
    schemaVersion: 1,
    rides: [],
    rideSegments: [],
    visitedStations: [],
    municipalityVisits: [],
    tickets: [],
    opLog: [],
  });

  await confirmRide(page);
  await expect(rides(page)).toHaveCount(2);
  const committed = await snapshot('retried.json');
  expect(committed.rides).toHaveLength(2);
  expect(committed.opLog).toHaveLength(2);
  expect(errors).toEqual([]);
  process.stdout.write(
    '[gate3] chromium SQLite second-leg constraint rollback / clean unchanged retry / errors=0\n',
  );
});

test('a real ambiguous through route requires manual backfill before saving', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await openMissingRouteReview(page);
  const save = page.getByRole('button', { name: journey.composer.confirmSave, exact: true });
  await expect(save).toBeDisabled();
  await expect(page.locator('[data-review-leg]')).toContainText('missing-segments');
  await expect(page.locator('[data-leg-endpoints]')).toContainText('近铁奈良');
  const composer = await startBackfill(page);
  await composer.getByRole('checkbox').first().check();
  await applyBackfill(page);
  await confirmRide(page);
  const data: JourneyBackup = JSON.parse(
    (await backupFile(page, 'json', info.outputPath('backfilled.json'))).toString(),
  );
  expect(data.rides).toHaveLength(1);
  expect(data.rides[0]?.provenance.sourceIds).toContain('sk:source:user:self-reported');
  expect(data.rideSegments).toHaveLength(1);
  expect(errors).toEqual([]);
  process.stdout.write(
    '[gate3] chromium published ambiguous route / disabled empty save / local manual backfill / errors=0\n',
  );
});

test('outbound and return count once while the unknown-km line retains its denominator', async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  const line = 'sk:line:kansai:osaka-metro-yotsubashi';
  await page.goto(`/journey?view=record&line=${line}`);
  let composer = await openManual(page, line);
  await composer.getByRole('checkbox').first().check();
  await confirmRide(page);
  await page.getByRole('button', { name: journey.addManualRide, exact: true }).click();
  composer = await openManual(page, line);
  await composer.getByRole('button', { name: journey.composer.reverse, exact: true }).click();
  await composer.getByRole('checkbox').first().check();
  await confirmRide(page);
  await expect(rides(page)).toHaveCount(2);
  const data: JourneyBackup = JSON.parse(
    (await backupFile(page, 'json', info.outputPath('return.json'))).toString(),
  );
  expect(new Set(data.rideSegments.map(({ segmentId }) => segmentId)).size).toBe(1);
  expect(data.rideSegments.map(({ direction }) => direction).sort()).toEqual([
    'forward',
    'reverse',
  ]);
  expect(data.rideSegments.every(({ operatingKm }) => operatingKm === null)).toBe(true);
  await page.getByRole('button', { name: nav.footprint, exact: true }).click();
  await expect(page.locator('[data-atlas-seg-ratio]')).toContainText('1 / 10');
  await expect(page.locator('[data-atlas-km-ratio]')).toContainText(atlas.noKnownKm);
  await expect(page.locator('[data-segment-id][data-lit="true"]')).toHaveCount(1);
  expect(errors).toEqual([]);
  process.stdout.write(
    '[gate3] chromium Yotsubashi 1/10 both ways and zero known-km denominator / errors=0\n',
  );
});

test('actual long station names stay distinct in all three Ticket Museum locales', async ({
  page,
}) => {
  const errors = watchErrors(page);
  const dialog = await planRoute(page, shinkansen.from, shinkansen.to);
  await openDetail(page, directCards(dialog).first());
  await recordRoute(page);
  await confirmRide(page);
  await page.getByRole('button', { name: nav.museum, exact: true }).click();
  await collectTicket(page, 'jnr-seiji');
  for (const [lang, name] of [
    ['zh-CN', '京都站（东海道新干线）'],
    ['ja', '京都駅（東海道新幹線）'],
    ['en', 'Kyoto Station (Tokaido Shinkansen)'],
  ] as const) {
    await page.goto(`/ticket-museum?lang=${lang}`);
    await page
      .locator('[data-ticket-card]')
      .getByRole('button', { name: MUSEUM_MESSAGES[lang].openDetail })
      .click();
    const detail = page.locator('[data-museum-detail]');
    await expect(detail).toContainText(name);
    await expect(page.getByTestId('detail-specimen')).toContainText(watermark);
  }
  expect(errors).toEqual([]);
  process.stdout.write(
    '[gate3] chromium real Tokaido long station names in zh-CN / ja / en / errors=0\n',
  );
});

test('vehicle deep link uses the static drawing when browser WebGL is unavailable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      value(this: HTMLCanvasElement, type: string, ...args: unknown[]) {
        return /webgl/.test(type) ? null : Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  const errors = watchErrors(page);
  const series = 'sk:vehicle:jp:jr-west-225';
  await page.goto(`/vehicles?vehicle=${series}`);
  const stage = page.locator('[data-rolling-stock-stage]');
  await expect(stage).toHaveAttribute('data-series-id', series);
  await expect(stage).toHaveAttribute('data-renderer', 'static-svg');
  await expect(page.locator('[data-webgl-fallback] svg')).toBeVisible();
  expect(errors).toEqual([]);
  process.stdout.write(
    '[gate3] chromium formal vehicle / WebGL disabled / static-svg / errors=0\n',
  );
});
