import type { StationHubDataset, StationRouteMode } from '@senkiro/contracts';
import { shinagawaHubDataset as data, shinagawaHub } from '@senkiro/data-stations/shinagawa';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { shinagawaHubDataset as barrelData, shinagawaHub as barrelHub } from '../src/index.ts';
import { keikyu } from '../src/shinagawa/keikyu.ts';
import { jrMap } from '../src/shinagawa/sources.ts';
import { doorSync, unconfirmedConnections } from '../src/shinagawa/unconfirmed.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const short = (id: string) => id.replace(/^sk:(?:link|place):shinagawa:/, '');
const owner = (zone: string) => zone.replace(/^paid:/, '');
const place = (slug: string) => {
  const found = data.places.find(({ id }) => id === `sk:place:shinagawa:${slug}`);
  if (!found) {
    throw new Error(`No place ${slug}`);
  }
  return found;
};

/** Everything that can be reached from `start` without using one of the `closed` places. */
function reach(start: string, closed: ReadonlySet<string>, usable = (_: string) => true) {
  const seen = new Set<string>([start]);
  const queue = [start];
  for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
    for (const link of data.links) {
      if (link.kind === 'gate' || !usable(link.kind)) {
        continue;
      }
      const next =
        link.fromPlaceId === at ? link.toPlaceId : link.toPlaceId === at ? link.fromPlaceId : null;
      if (next && !seen.has(next) && !closed.has(next)) {
        seen.add(next);
        queue.push(next);
      }
    }
  }
  return seen;
}

describe('Shinagawa Station', () => {
  it('validates both package exports and the three-operator registry', () => {
    expect(barrelHub).toBe(shinagawaHub);
    expect(barrelData).toBe(data);
    expect(shinagawaHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kanto:shinagawa',
      wardOrCity: '東京都港区',
    });
    // The Kanto registry already uses these IDs.
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:kanto:jr-east-shinagawa', '004097,004095', 'JY25'],
      ['sk:station:kanto:jr-central-shinagawa', '004092', null],
      ['sk:station:kanto:keikyu-shinagawa', '004101', 'KK01'],
    ]);
  });

  it('gives the Keikyu floors a name of the model and no invented floor number', () => {
    expect(data.levels.map(({ label, ordinal, names }) => [label, ordinal, names.ja])).toEqual([
      ['1F', 0, '1F'],
      ['2F', 1, '2F'],
      ['KK', 1.5, '京急ホーム'],
      ['KK bridge', 2.5, '京急跨線橋'],
    ]);
    for (const { elevationNote } of keikyu.levels) {
      expect(elevationNote).toContain('Printed floor label: null.');
    }
  });

  it('keeps stable platform IDs with the official tracks, floors and directions', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const lines = new Map(data.lines.map(({ id, names }) => [id, names.ja]));
    expect(
      platforms.map(({ id, levelId, tracks }) => [
        short(id),
        floors.get(levelId),
        tracks?.map(
          ({ number, services }) =>
            `${number} ${services.map((s) => `${lines.get(s.railLineId)} ${s.towards?.ja}`).join(' / ')}`,
        ),
      ]),
    ).toMatchInlineSnapshot(`
      [
        [
          "jr-east-platform-1",
          "1F",
          [
            "1 山手線 東京・上野・駒込方面（内回り）",
          ],
        ],
        [
          "jr-east-platform-3-4",
          "1F",
          [
            "3 山手線 渋谷・新宿・池袋方面（外回り）",
            "4 京浜東北線 東京・大宮方面",
          ],
        ],
        [
          "jr-east-platform-5-6",
          "1F",
          [
            "5 京浜東北線 大井町・大森・蒲田・横浜・大船方面",
            "6 宇都宮線 東京・上野・大宮・宇都宮・高崎方面 / 高崎線 東京・上野・大宮・宇都宮・高崎方面",
          ],
        ],
        [
          "jr-east-platform-7-8",
          "1F",
          [
            "7 宇都宮線 東京・上野・大宮・宇都宮・高崎方面 / 高崎線 東京・上野・大宮・宇都宮・高崎方面",
            "8 ",
          ],
        ],
        [
          "jr-east-platform-9-10",
          "1F",
          [
            "9 常磐線 水戸・いわき方面",
            "10 常磐線 柏・土浦方面",
          ],
        ],
        [
          "jr-east-platform-11-12",
          "1F",
          [
            "11 東海道線 横浜・小田原方面 / 常磐線 柏・土浦方面",
            "12 東海道線 横浜・小田原方面",
          ],
        ],
        [
          "jr-east-platform-13-14",
          "1F",
          [
            "13 横須賀・総武快速線 錦糸町・船橋・千葉・成田空港方面",
            "14 横須賀・総武快速線 錦糸町・船橋・千葉方面",
          ],
        ],
        [
          "jr-east-platform-15",
          "1F",
          [
            "15 横須賀・総武快速線 鎌倉・逗子・久里浜方面",
          ],
        ],
        [
          "jr-central-platform-21-22",
          "1F",
          [
            "21 東海道・山陽新幹線 東京方面",
            "22 東海道・山陽新幹線 東京方面",
          ],
        ],
        [
          "jr-central-platform-23-24",
          "1F",
          [
            "23 東海道・山陽新幹線 名古屋・新大阪方面",
            "24 東海道・山陽新幹線 名古屋・新大阪方面",
          ],
        ],
        [
          "keikyu-platform-1",
          "KK",
          [
            "1 京急本線 羽田空港・横浜・三浦海岸方面",
          ],
        ],
        [
          "keikyu-platform-2-3",
          "KK",
          [
            "2 京急本線 新橋・日本橋・成田空港方面",
            "3 京急本線 横浜・横須賀中央方面",
          ],
        ],
      ]
    `);
    // JR has no track 2.
    const numbers = platforms
      .filter(({ fareZone }) => fareZone === 'paid:jr-east')
      .flatMap(({ tracks }) => tracks?.map(({ number }) => +number) ?? []);
    expect(numbers).toEqual([1, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]);
  });

  it('records platform doors only where a source states them', () => {
    const doors = platforms.flatMap(({ id, tracks }) =>
      (tracks ?? []).flatMap(({ number, platformDoors }) =>
        platformDoors ? [[short(id), number, platformDoors.status, platformDoors.since]] : [],
      ),
    );
    expect(doors).toEqual([
      ['jr-east-platform-1', '1', 'installed', '2016-08-11'],
      ['jr-east-platform-3-4', '3', 'installed', null],
      ['jr-east-platform-3-4', '4', 'installed', '2020-04-28'],
      ['jr-east-platform-5-6', '5', 'installed', '2018-12-15'],
      ['jr-central-platform-21-22', '21', 'installed', '2003-10-01'],
      ['jr-central-platform-21-22', '22', 'none', null],
      ['jr-central-platform-23-24', '23', 'installed', null],
      ['jr-central-platform-23-24', '24', 'installed', '2003-10-01'],
      ['keikyu-platform-1', '1', 'none', null],
      ['keikyu-platform-2-3', '2', 'none', null],
      ['keikyu-platform-2-3', '3', 'none', null],
    ]);
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('lists every named gate and the three transfer gates', () => {
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(
      gates.map(({ id, gateKind, stepFree }) => [short(id), gateKind, stepFree]).toSorted(),
    ).toEqual([
      ['jr-central-north-gate', 'ticket', null],
      ['jr-central-north-transfer-gate', 'transfer', null],
      ['jr-central-south-gate', 'ticket', true],
      ['jr-central-south-transfer-gate', 'transfer', true],
      ['jr-east-central-gate', 'ticket', true],
      ['jr-east-north-gate', 'ticket', null],
      ['keikyu-jr-transfer-gate', 'transfer', true],
      ['keikyu-takanawa-gate', 'ticket', true],
    ]);
  });

  it('models the lettered lifts A–K, and no lift in either north concourse', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator').map(({ id }) => short(id));
    expect(lifts.toSorted()).toEqual(
      [
        'jr-central-lift-i-1f-2f',
        'jr-central-lift-j-1f-2f',
        ...['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((letter) => `jr-east-lift-${letter}-1f-2f`),
        'jr-east-keikyu-transfer-lift-elevator',
        'keikyu-1-lift-elevator',
        'keikyu-2-3-lift-elevator',
        'konan-north-lift-1f-2f',
        'konan-south-lift-1f-2f',
        'takanawa-lift-k-1f-2f',
      ].toSorted(),
    );
    for (const slug of ['jr-east-north-concourse', 'jr-central-north-concourse']) {
      const near = reach(place(slug).id, new Set(platforms.map(({ id }) => id)));
      expect(
        data.links.filter(
          ({ kind, fromPlaceId, toPlaceId }) =>
            kind === 'elevator' && (near.has(fromPlaceId) || near.has(toPlaceId)),
        ),
        slug,
      ).toEqual([]);
    }
  });

  it('keeps the south and north concourses apart except by way of a platform', () => {
    const decks = new Set(platforms.map(({ id }) => id));
    for (const [south, north] of [
      ['jr-east-main-concourse', 'jr-east-north-concourse'],
      ['jr-central-south-concourse', 'jr-central-north-concourse'],
    ] as const) {
      const from = place(south).id;
      expect(reach(from, decks).has(place(north).id)).toBe(false);
      expect(reach(from, new Set()).has(place(north).id)).toBe(true);
    }
  });

  it('names the plan of JR East when only the way through its paid area is left', () => {
    const from = place('jr-central-platform-21-22').id;
    const to = place('keikyu-platform-1').id;
    const query = { complexId: data.complex.id, fromPlaceId: from, mode: 'step_free' as const };
    const usual = findStationRoutesFrom(graph, query)(to);
    expect(usual).toMatchObject({ reachable: true, gatePasses: 2 });
    expect(usual).not.toHaveProperty('viaPaidAreas');
    const closed = buildIndoorGraph({
      ...data,
      links: data.links.filter(({ id }) => short(id) !== 'keikyu-takanawa-gate'),
    });
    expect(findStationRoutesFrom(closed, query)(to)).toMatchObject({
      reachable: true,
      gatePasses: 2,
      viaPaidAreas: [{ fareZone: 'paid:jr-east', drawnWay: { sourceIds: [jrMap.id] } }],
    });
  });

  it('stands without the Keikyu part, so that part can be replaced alone', () => {
    const drop = new Set(
      keikyu.sectors.flatMap(({ places, links: own }) => [...places, ...own]).map(({ id }) => id),
    );
    const ids = new Set([...drop].map(String));
    const rest: StationHubDataset = {
      ...data,
      complex: {
        ...data.complex,
        stationIds: data.complex.stationIds.filter((id) => id !== keikyu.station.id),
        provenance: { ...data.complex.provenance, sourceIds: ['sk:source:shinagawa:jr-east-map'] },
      },
      operators: data.operators.filter(({ id }) => id !== keikyu.operator.id),
      lines: data.lines.filter(({ id }) => keikyu.lines.every((line) => line.id !== id)),
      stations: data.stations.filter(({ id }) => id !== keikyu.station.id),
      levels: data.levels.filter(({ id }) => keikyu.levels.every((level) => level.id !== id)),
      places: data.places.filter(({ id }) => !ids.has(id)),
      links: data.links.filter(({ id }) => !ids.has(id)),
      externalLinks: data.externalLinks?.filter(({ url }) => !url.includes('keikyu')) ?? [],
      sources: data.sources.filter(({ id }) => keikyu.sources.every((s) => s.id !== id)),
    };
    delete rest.paidAreaWays; // Its one entry stands in the Keikyu part.
    expect(validateStationHubDataset(rest)).toEqual([]);
    expect(JSON.stringify(rest).toLowerCase()).not.toContain('sk:place:shinagawa:keikyu');
    const without = buildIndoorGraph(rest);
    const ends = rest.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
    expect(ends).toHaveLength(14);
    for (const from of ends) {
      const routeTo = findStationRoutesFrom(without, {
        complexId: data.complex.id,
        fromPlaceId: from.id,
        mode: 'step_free',
      });
      expect(ends.every(({ id }) => id === from.id || routeTo(id).reachable)).toBe(true);
    }
  });

  it('infers nothing and explains every open question with a registered source', () => {
    expect(data.links.every(({ connection }) => connection === 'verified')).toBe(true);
    const known = new Set(data.sources.map(({ id }) => id));
    for (const { subject, reason, sourceIds } of [
      ...unconfirmedConnections,
      { subject: 'doorSync', ...doorSync },
    ]) {
      expect(reason.length, subject).toBeGreaterThan(40);
      expect(sourceIds.length, subject).toBeGreaterThan(0);
      expect(
        sourceIds.every((id) => known.has(id)),
        subject,
      ).toBe(true);
    }
  });

  it('partitions every deck without overlap and names everything once per language', () => {
    const rectangles = data.places.flatMap(({ id, levelId, footprint }) =>
      footprint.map((bounds) => ({ id, levelId, ...bounds })),
    );
    for (const [i, a] of rectangles.entries()) {
      for (const b of rectangles.slice(i + 1)) {
        if (
          a.levelId === b.levelId &&
          Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > 1e-9 &&
          Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > 1e-9
        ) {
          throw new Error(`Overlapping footprints: ${a.id} and ${b.id}`);
        }
      }
    }
    for (const { ordinal } of data.levels) {
      expect(floorLayout(data, ordinal, data.planNorth)?.blocks.length).toBeGreaterThan(0);
    }
    const facilities = [...data.places, ...data.links];
    for (const locale of ['zh', 'ja', 'en'] as const) {
      const names = facilities.map(({ names }) => names[locale]);
      expect(names.every((name) => name?.trim())).toBe(true);
      expect(new Set(names).size).toBe(facilities.length);
    }
  });

  it.each(['standard', 'step_free'] satisfies StationRouteMode[])(
    'checks all 240 ordered platform and exit pairs in %s mode',
    (mode) => {
      expect(endpoints).toHaveLength(16);
      let routed = 0;
      const between = new Map<string, Set<string>>();
      for (const from of endpoints) {
        const routeTo = findStationRoutesFrom(graph, {
          complexId: data.complex.id,
          fromPlaceId: from.id,
          mode,
          allowInferred: false,
        });
        for (const to of endpoints) {
          if (from.id === to.id) {
            continue;
          }
          const label = `${mode}: ${from.id} → ${to.id}`;
          const result = routeTo(to.id);
          if (!result.reachable) {
            throw new Error(`${label}: ${result.reason}`);
          }
          expect(result, label).toMatchObject({ distanceMeters: null, durationMinutes: null });
          const gates: string[] = [];
          const third = new Set<string>();
          let at = from.id;
          for (const step of result.steps) {
            const edge = links.get(step.linkId);
            const a = graph.nodes.get(step.fromPlaceId)?.place;
            const b = graph.nodes.get(step.toPlaceId)?.place;
            if (!edge || !a || !b || a.id !== at) {
              throw new Error(`Missing or discontinuous edge ${step.linkId}: ${label}`);
            }
            if (edge.gateKind) {
              gates.push(edge.gateKind);
            }
            if (!['unpaid', from.fareZone, to.fareZone].includes(b.fareZone)) {
              third.add(b.fareZone);
            }
            if (mode === 'step_free') {
              expect(edge.stepFree, label).toBe(true);
              if (a.levelId !== b.levelId) {
                expect(edge.kind, label).toBe('elevator');
              }
            }
            at = b.id;
          }
          expect(at, label).toBe(to.id);
          const pair = [from, to].map(({ fareZone }) => owner(fareZone)).toSorted();
          // JR East lies between the Shinkansen and Keikyu, but the way outside needs no more gates.
          expect([...third], label).toEqual([]);
          const key = pair.join(' ↔ ');
          between.set(key, (between.get(key) ?? new Set()).add(gates.join('+') || 'through'));
          routed += 1;
        }
      }
      expect(routed).toBe(240);
      expect(
        Object.fromEntries([...between].map(([pair, gates]) => [pair, [...gates].toSorted()])),
      ).toEqual({
        'jr-central ↔ jr-central': ['through'],
        'jr-central ↔ jr-east': ['transfer'],
        // The way inside, through JR East's paid area, also has two gates; the router avoids it.
        'jr-central ↔ keikyu': ['ticket+ticket'],
        'jr-central ↔ unpaid': ['ticket'],
        'jr-east ↔ jr-east': ['through'],
        'jr-east ↔ keikyu': ['transfer'],
        'jr-east ↔ unpaid': ['ticket'],
        'keikyu ↔ keikyu': ['through'],
        'keikyu ↔ unpaid': ['ticket'],
        'unpaid ↔ unpaid': ['through'],
      });
    },
    60_000,
  );

  it('changes between the Keikyu platforms by footbridge, or by both lifts and the gate hall', () => {
    const route = (mode: StationRouteMode) => {
      const found = findStationRoutesFrom(graph, {
        complexId: data.complex.id,
        fromPlaceId: place('keikyu-platform-1').id,
        mode,
      })(place('keikyu-platform-2-3').id);
      return found.reachable ? found.levelSequence.map((id) => id.replace(/^.*:/, '')) : [];
    };
    expect(route('standard')).toEqual(['keikyu-platform', 'keikyu-bridge', 'keikyu-platform']);
    expect(route('step_free')).toEqual(['keikyu-platform', '1f', 'keikyu-platform']);
  });
});
