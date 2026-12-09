import { mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync, backup as nativeBackup } from 'node:sqlite';
import { openNodeLocalDb } from '@senkiro/local-db/node';
import { expect, it } from 'vitest';
import { openJourneyStore } from '../src/index.ts';
import { catalogFor, query } from './catalog-fixture.ts';
import { date, now, rideInput, ticketFor } from './fixtures.ts';

function value(result) {
  if (!result.ok) {
    throw new Error(result.message);
  }
  return result.value;
}

it('restores a SQLite WASM backup copied by native Node SQLite', async () => {
  const driver = await openNodeLocalDb();
  const target = await openNodeLocalDb();
  const dir = mkdtempSync(join(process.cwd(), '.journey-native-'));
  const sourceFile = join(dir, 'wasm.sqlite');
  const nativeFile = join(dir, 'native.sqlite');
  const ride = rideInput('native');
  const options = { nodeId: 'native_fixture', now, catalogs: [catalogFor(ride)] };
  try {
    const before = await openJourneyStore(driver, options);
    const after = await openJourneyStore(target, options);
    value(await before.confirmRides({ confirmationKey: 'native', travelDate: date, legs: [ride] }));
    value(await before.saveTicket(ticketFor(ride.ride.id)));
    const binary = value(await before.exportBackup('sqlite'));
    writeFileSync(sourceFile, binary.bytes);

    const native = new DatabaseSync(sourceFile, { readOnly: true });
    try {
      expect(native.prepare('PRAGMA integrity_check').get()).toEqual({ integrity_check: 'ok' });
      expect(native.prepare('SELECT count(*) AS count FROM sync_oplog').get()).toEqual({
        count: 2,
      });
      await nativeBackup(native, nativeFile);
    } finally {
      native.close();
    }

    const payload = { format: 'sqlite', bytes: readFileSync(nativeFile) };
    expect(value(await after.inspectBackup(payload))).toEqual({
      format: 'sqlite',
      schemaVersion: 2,
    });
    value(await after.restoreBackup({ backup: payload, confirmReplace: true }));
    expect(value(await after.exportBackup('json'))).toEqual(
      value(await before.exportBackup('json')),
    );
    expect(value(await after.readJourney(query))).toEqual(value(await before.readJourney(query)));
  } finally {
    await Promise.all([driver.close(), target.close()]);
    for (const path of [sourceFile, nativeFile]) {
      rmSync(path, { force: true });
    }
    rmdirSync(dir);
  }
});
