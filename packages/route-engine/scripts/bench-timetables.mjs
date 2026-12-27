import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readTimetable, timetableSearch } from '../src/timetable.ts';

for (const [op, from, to] of [
  ['toei', '西馬込', '泉岳寺'],
  ['kobe', '三宮', '新神戸'],
  ['fukuoka', '博多', '橋本'],
  ['nagoya', '金山', null],
]) {
  const index = JSON.parse(
    readFileSync(new URL(`../../data-japan/timetables/${op}.json`, import.meta.url), 'utf8'),
  );
  const root = join(process.env.SENKIRO_PACKS_DIR, index.packId, index.version);
  assert.deepEqual(JSON.parse(readFileSync(join(root, 'pack-index.json'), 'utf8')), index);
  const bytes = readFileSync(join(root, 'service.json'));
  const data = await readTimetable(index, bytes);
  await assert.rejects(readTimetable(index, bytes.subarray(1)));
  const id = (name) => Object.keys(data.stations).find((k) => data.stations[k] === name);
  const lookup = timetableSearch(data);
  const search = (time) => lookup(id(from), '2026-12-28', time, id(to));
  assert.equal(search('06:00').status, to ? 'OK' : 'DEPARTURES_ONLY');
  assert.equal(search('26:00').status, 'NO_ROUTE');
  if (!to) {
    assert.equal(lookup(id(from), '2026-12-28', '06:00', id('栄')).status, 'DEPARTURES_ONLY');
    assert.equal(lookup(id(from), '2026-12-31', '06:00').status, 'MISSING_DATA');
    assert.equal(data.trips.length, 0);
    assert.equal(data.boards.length, 384);
  }
  const ms = [];
  for (let i = 0; i < 220; i++) {
    const time = `${String(5 + (i % 19)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`;
    const start = performance.now();
    search(time);
    if (i >= 20) {
      ms.push(performance.now() - start);
    }
  }
  ms.sort((a, b) => a - b);
  // biome-ignore lint/suspicious/noConsole: benchmark output
  console.log(op, from, to, 'P50', ms[99], 'P95', ms[189]);
}
