// Offline integration audit. No generated headways are written to the packs.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEFAULT_ROUTE_QUERY_OPTIONS } from '@senkiro/contracts';
import { kantoTrackGraph } from '@senkiro/data-kansai/kanto-preview';
import {
  buildRouteNetwork,
  planRoute,
  readTimetable,
  timetableGraph,
  timetableSearch,
} from '../src/index.ts';

async function load(op) {
  const index = JSON.parse(
    readFileSync(new URL(`../../data-japan/timetables/${op}.json`, import.meta.url), 'utf8'),
  );
  return readTimetable(
    index,
    readFileSync(join(process.env.SENKIRO_PACKS_DIR, index.packId, index.version, 'service.json')),
  );
}
const toei = await load('toei');
const kobe = await load('kobe');
const kansai = timetableGraph(kobe, 'kansai');
assert.equal(kansai.trips.length, 1150);
assert.equal(
  kansai.stopTimes.filter((s) => s.publishedTime && !s.arrivalTime && !s.departureTime).length,
  15424,
);
assert.equal(timetableGraph(toei, 'kansai').trips.length, 0);
assert.equal(timetableGraph(kobe, 'kanto').trips.length, 0);
for (const op of ['nagoya', 'fukuoka']) {
  const data = await load(op);
  for (const region of ['kanto', 'kansai']) {
    assert.equal(timetableGraph(data, region).trips.length, 0);
  }
}
const date = '2026-12-28';
function station(pack, name) {
  const ids = Object.keys(pack.stations).filter((id) => pack.stations[id] === name);
  assert.equal(ids.length, 1);
  return ids[0];
}
const origin = station(kobe, '新神戸');
const end = station(kobe, '西神中央');
const late = timetableSearch(kobe);
assert.equal(late(origin, date, '24:32', end).services[0].stops.at(-1)[3], '25:07:00');
assert.equal(late(origin, date, '24:33', end).status, 'NO_ROUTE');
const id = (name) => station(toei, name);
const graph = timetableGraph({ ...toei, trips: toei.trips.filter((t) => t.line === '浅草線') });
// Replace just the connecting line in this test with an interval derived from five official runs.
const sample = ['201177T0', '201121T0', '201101K0', '201287T0', '201273T0'].map((key) =>
  toei.trips.find((t) => t.id === key),
);
assert.deepEqual(
  sample.map((t) => [
    t.calendarId,
    t.stops.find((s) => s[0] === id('三田'))[2],
    t.stops.find((s) => s[0] === id('芝公園'))[1],
  ]),
  [
    ['toei-0', '12:03:00', '12:04:00'],
    ['toei-0', '12:09:00', '12:10:00'],
    ['toei-0', '12:15:00', '12:16:00'],
    ['toei-0', '12:21:00', '12:22:00'],
    ['toei-0', '12:27:00', '12:28:00'],
  ],
);
const pattern = {
  ...timetableGraph({ ...toei, trips: sample }).servicePatterns[0],
  id: 'sk:service:test:mita-headway',
  stopStationIds: [id('三田'), id('芝公園')],
};
graph.servicePatterns.push(pattern);
graph.frequencies = [
  {
    servicePatternId: pattern.id,
    stopOffsets: pattern.stopStationIds.map((stationId, i) => ({
      stationId,
      arrivalOffsetMinutes: i,
      departureOffsetMinutes: i,
    })),
    headways: [
      {
        dayType: 'weekday',
        fromTime: '12:03',
        toTime: '12:28',
        headwayMinutesMin: 6,
        headwayMinutesMax: 6,
      },
    ],
    schedulePrecision: 'frequency',
    provenance: { ...pattern.provenance, dataNature: 'manual-verified' },
    validFrom: date,
    validTo: date,
  },
];
const network = buildRouteNetwork({
  region: 'kanto',
  trackGraph: kantoTrackGraph,
  areas: [],
  hubTransferProfiles: [],
  serviceGraph: graph,
});
function search(from, to, time, maxTransfers = 0) {
  return planRoute(network, {
    ...DEFAULT_ROUTE_QUERY_OPTIONS,
    region: 'kanto',
    origin: { kind: 'station', stationId: id(from) },
    destination: { kind: 'station', stationId: id(to) },
    time: { kind: 'depart_at', date, time },
    maxTransfers,
  });
}
const last = search('押上', '浅草橋', '24:22');
assert.equal(last.status, 'OK');
assert.equal(last.itineraries[0].legs[0].arrivalTime, '24:29:00');
assert.equal(search('押上', '浅草橋', '24:23').status, 'NO_ROUTE');
const mixed = search('泉岳寺', '芝公園', '12:03', 1).itineraries[0];
const rides = mixed.legs.filter((leg) => leg.kind === 'ride');
assert.deepEqual(
  rides.map((r) => r.schedulePrecision),
  ['timetable', 'frequency'],
);
assert.ok(rides[0].tripId && rides[0].departureTime);
assert.equal(rides[1].departureTime, null);
assert.deepEqual(rides[1].headway, { min: 6, max: 6 });
assert.deepEqual(mixed.warnings.find((w) => w.code === 'frequency-schedule').legIds, [rides[1].id]);
const times = [];
for (let i = 0; i < 110; i++) {
  const start = performance.now();
  assert.equal(search('泉岳寺', '芝公園', `12:0${3 + (i % 6)}`, 1).status, 'OK');
  if (i >= 10) {
    times.push(performance.now() - start);
  }
}
times.sort((a, b) => a - b);
process.stdout.write(
  JSON.stringify({ last: last.itineraries[0], mixed, p50: times[49], p95: times[94] }, null, 2),
);
