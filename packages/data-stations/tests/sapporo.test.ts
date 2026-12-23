import type { StationRouteMode } from '@senkiro/contracts';
import { sapporoHubDataset as data, sapporoHub } from '@senkiro/data-stations/sapporo';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { sapporoHubDataset as barrelData, sapporoHub as barrelHub } from '../src/index.ts';
import { doorSync, unconfirmedConnections } from '../src/sapporo/unconfirmed.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const short = (id: string) => id.replace(/^sk:(?:link|place):sapporo:/, '');
/** Two stations of one operator share a fare zone, so the table groups by station. */
const groups: Record<string, string> = {
  'sk:station:jp:ksj-000227': 'jr',
  'sk:station:jp:ksj-000228': 'sapporo',
  'sk:station:jp:ksj-000232': 'odori',
};
const group = (place: { stationId?: string | null }) => groups[place.stationId ?? ''] ?? '?';

/** Exits with stairs or escalators only; no plan draws the pavements that would join them to a lift. */
const stairsOnly = {
  sapporo: ['3', '6', '8', '9', '10', '13', '15b', '16', '17', '19', '20', '21', '22'],
  odori: [
    ...['1', '2', '5', '6', '10', '12', '13', '15', '16', '17', '19', '20', '23', '24', '26'],
    ...['27', '31', '32', '33', '34', '35', '36'],
  ],
};
const withoutLift = new Set(
  Object.entries(stairsOnly).flatMap(([station, exits]) =>
    exits.map((exit) => `subway-${station}-exit-${exit}`),
  ),
);

describe('Sapporo and Odori Stations', () => {
  it('validates both package exports and the registry of three stations', () => {
    expect(barrelHub).toBe(sapporoHub);
    expect(barrelData).toBe(data);
    expect(sapporoHub).toEqual({ dataset: data, planNorth: 'z-' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:hokkaido:sapporo',
      wardOrCity: '札幌市',
    });
    // The national registry IDs that the city pack and the route engine already use.
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:jp:ksj-000227', '000227', '01'],
      ['sk:station:jp:ksj-000228', '000228,000229', 'N06'],
      ['sk:station:jp:ksj-000232', '000232,000233,000234', 'N07'],
    ]);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B4F', -5],
      ['B3F', -4],
      ['B2F', -3],
      ['B1F', -2],
      ['M1F', -1],
      ['1F', 0],
      ['2F', 1],
    ]);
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
          "jr-platform-2",
          "2F",
          [
            "2 函館線 小樽方面",
          ],
        ],
        [
          "jr-platform-3-4",
          "2F",
          [
            "3 函館線 小樽方面",
            "4 函館線 小樽方面",
          ],
        ],
        [
          "jr-platform-5-6",
          "2F",
          [
            "5 千歳線 新千歳空港・苫小牧・函館方面",
            "6 千歳線 新千歳空港・苫小牧・函館方面",
          ],
        ],
        [
          "jr-platform-7-8",
          "2F",
          [
            "7 千歳線 新千歳空港・苫小牧・函館方面 / 函館線 岩見沢・旭川方面",
            "8 千歳線 新千歳空港・苫小牧・函館方面 / 函館線 岩見沢・旭川方面",
          ],
        ],
        [
          "jr-platform-9-10",
          "2F",
          [
            "9 千歳線 新千歳空港・苫小牧・函館方面 / 函館線 岩見沢・旭川方面",
            "10 千歳線 新千歳空港・苫小牧・函館方面 / 函館線 岩見沢・旭川方面",
          ],
        ],
        [
          "jr-platform-11",
          "2F",
          [
            "11 札沼線（学園都市線） あいの里公園・当別・北海道医療大学方面",
          ],
        ],
        [
          "subway-sapporo-namboku-platform-1-2",
          "B2F",
          [
            "1 南北線 真駒内方面",
            "2 南北線 麻生方面",
          ],
        ],
        [
          "subway-sapporo-toho-platform-1-2",
          "B2F",
          [
            "1 東豊線 福住方面",
            "2 東豊線 栄町方面",
          ],
        ],
        [
          "subway-odori-namboku-platform-2",
          "B2F",
          [
            "2 南北線 麻生方面",
          ],
        ],
        [
          "subway-odori-namboku-platform-1",
          "B2F",
          [
            "1 南北線 真駒内方面",
          ],
        ],
        [
          "subway-odori-tozai-platform-3-4",
          "B3F",
          [
            "3 東西線 新さっぽろ方面",
            "4 東西線 宮の沢方面",
          ],
        ],
        [
          "subway-odori-toho-platform-2",
          "B4F",
          [
            "2 東豊線 栄町方面",
          ],
        ],
        [
          "subway-odori-toho-platform-1",
          "B4F",
          [
            "1 東豊線 福住方面",
          ],
        ],
      ]
    `);
  });

  it('records platform doors only where a source states them', () => {
    const doors = platforms.flatMap(({ id, tracks }) =>
      (tracks ?? []).flatMap(({ number, platformDoors }) =>
        platformDoors ? [[short(id), number, platformDoors.status, platformDoors.since]] : [],
      ),
    );
    expect(doors).toEqual([
      ['subway-sapporo-namboku-platform-1-2', '1', 'installed', '2012-09-27'],
      ['subway-sapporo-namboku-platform-1-2', '2', 'installed', '2012-09-27'],
      ['subway-sapporo-toho-platform-1-2', '1', 'installed', '2016-12'],
      ['subway-sapporo-toho-platform-1-2', '2', 'installed', '2016-12'],
      ['subway-odori-namboku-platform-2', '2', 'installed', '2012-10-14'],
      ['subway-odori-namboku-platform-1', '1', 'installed', '2012-10-14'],
      ['subway-odori-tozai-platform-3-4', '3', 'installed', '2008-12-09'],
      ['subway-odori-tozai-platform-3-4', '4', 'installed', '2008-12-09'],
      ['subway-odori-toho-platform-2', '2', 'installed', '2016-12-03'],
      ['subway-odori-toho-platform-1', '1', 'installed', '2016-12-03'],
    ]);
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    for (const { names, tracks } of platforms) {
      const numbers = tracks?.map(({ number }) => number).toSorted((a, b) => +a - +b) ?? [];
      expect(names.ja).toMatch(new RegExp(`^\\S.* ${numbers.join('・')}番のりば$`));
      expect(names.en).toMatch(
        new RegExp(`^\\S.* Platform${numbers.length > 1 ? 's' : ''} ${numbers.join('·')}$`),
      );
      expect(names.zh).toMatch(new RegExp(`^\\S.* ${numbers.join('·')} 号站台$`));
    }
  });

  it('lists every gate and says which ones the step-free routes of the operators use', () => {
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(gates.map(({ id, stepFree }) => [short(id), stepFree]).toSorted()).toEqual([
      ['jr-east-gate', true],
      ['jr-west-gate', true],
      ['subway-odori-b2-east-gate', null],
      ['subway-odori-b2-north-gate', null],
      ['subway-odori-b2-west-gate', null],
      ['subway-odori-east-lift-gate', true],
      ['subway-odori-namboku-north-gate', null],
      ['subway-odori-namboku-south-gate', null],
      ['subway-odori-toho-north-gate', true],
      ['subway-odori-toho-south-gate', null],
      ['subway-odori-tozai-west-gate', null],
      ['subway-odori-west-lift-gate', true],
      ['subway-sapporo-namboku-north-gate', null],
      ['subway-sapporo-namboku-south-gate', true],
      ['subway-sapporo-toho-north-gate', null],
      ['subway-sapporo-toho-south-gate', true],
    ]);
    // Nobody here has a transfer gate, not even between the two subway lines at Sapporo.
    expect(
      gates.every(({ gateKind, direction }) => gateKind === 'ticket' && direction === 'both'),
    ).toBe(true);
  });

  it('models each lift with its published stops', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator').map(({ id }) => short(id));
    expect(lifts).toHaveLength(33);
    expect(lifts.filter((id) => id.startsWith('jr-'))).toHaveLength(6);
    // At Odori the two Tozai Line lifts stop at B1, B2 and B3; the lift of Toho platform 2 does not reach B2.
    expect(lifts.filter((id) => id.startsWith('subway-odori-') && id.endsWith('-b2f'))).toEqual([
      'subway-odori-west-lift-b3f-b2f',
      'subway-odori-east-lift-b3f-b2f',
      'subway-odori-toho-platform-1-lift-b3f-b2f',
    ]);
    // The street lift of the Toho Line North Gate passes B2 without a stop.
    expect(links.get('sk:link:sapporo:subway-odori-park-east-lift-b3f-b1f')?.kind).toBe('elevator');
  });

  it('infers nothing and explains every open question with a registered source', () => {
    expect(data.links.every(({ connection }) => connection === 'verified')).toBe(true);
    const known = new Set(data.sources.map(({ id }) => id));
    for (const { subject, reason, sourceIds } of [
      ...unconfirmedConnections,
      { subject: 'doorSync', ...doorSync },
    ]) {
      expect(reason.length, subject).toBeGreaterThan(40);
      expect(
        sourceIds.every((id) => known.has(id)),
        subject,
      ).toBe(true);
    }
  });

  it('changes inside the gates at Odori only, as the city’s transfer guide says', () => {
    const table = new Map<string, Set<string>>();
    for (const from of platforms) {
      const routeTo = findStationRoutesFrom(graph, {
        complexId: data.complex.id,
        fromPlaceId: from.id,
        mode: 'standard',
      });
      for (const to of platforms) {
        if (from.id === to.id) {
          continue;
        }
        const route = routeTo(to.id);
        if (!route.reachable) {
          throw new Error(`${from.id} → ${to.id}: ${route.reason}`);
        }
        const gates = route.steps.flatMap(({ linkId }) => links.get(linkId)?.gateKind ?? []);
        const key = [group(from), group(to)].toSorted().join(' ↔ ');
        table.set(key, (table.get(key) ?? new Set()).add(gates.join('+') || 'through'));
      }
    }
    const outside = ['ticket+ticket'];
    expect(
      Object.fromEntries([...table].map(([pair, gates]) => [pair, [...gates]]).toSorted()),
    ).toEqual({
      'jr ↔ jr': ['through'],
      'jr ↔ odori': outside,
      'jr ↔ sapporo': outside,
      'odori ↔ odori': ['through'],
      'odori ↔ sapporo': outside,
      // The Namboku and Toho Lines have separate gates; passengers go back in within 30 minutes.
      'sapporo ↔ sapporo': outside,
    });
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
    // Street level is one drawing, although the pavements of the exits are not linked to each other.
    expect(floorLayout(data, 0, data.planNorth).blocks).toHaveLength(1);
    const pavement = /-exit-[^/]*-street$/;
    expect(
      data.links.filter(
        ({ fromPlaceId, toPlaceId }) => pavement.test(fromPlaceId) && pavement.test(toPlaceId),
      ),
    ).toEqual([]);
    const facilities = [...data.places, ...data.links];
    for (const locale of ['zh', 'ja', 'en'] as const) {
      const names = facilities.map(({ names }) => names[locale]);
      expect(names.every((name) => name?.trim())).toBe(true);
      expect(new Set(names).size).toBe(facilities.length);
    }
  });

  it.each([
    ['standard', 3782, 0],
    // The 27 endpoints that a lift reaches, in both directions.
    ['step_free', 702, 3080],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 3782 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(endpoints).toHaveLength(62);
      let routed = 0;
      let gaps = 0;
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
            gaps += 1;
            expect(
              [from.id, to.id].some((id) => withoutLift.has(short(id))),
              label,
            ).toBe(true);
            continue;
          }
          expect(result, label).toMatchObject({ distanceMeters: null, durationMinutes: null });
          let at = from.id;
          for (const step of result.steps) {
            const edge = links.get(step.linkId);
            const a = graph.nodes.get(step.fromPlaceId)?.place;
            const b = graph.nodes.get(step.toPlaceId)?.place;
            if (!edge || !a || !b || a.id !== at) {
              throw new Error(`Missing or discontinuous edge ${step.linkId}: ${label}`);
            }
            // No route crosses the paid area of a third company.
            expect(['unpaid', from.fareZone, to.fareZone], label).toContain(b.fareZone);
            if (mode === 'step_free') {
              expect(edge.stepFree, label).not.toBe(false);
              if (a.levelId !== b.levelId) {
                expect(edge.kind, label).toBe('elevator');
              }
            }
            at = b.id;
          }
          expect(at, label).toBe(to.id);
          routed += 1;
        }
      }
      expect([routed, gaps]).toEqual([expectedRoutes, expectedGaps]);
    },
    60_000,
  );

  it('flags the step-free routes that rest on passages no source calls step-free', () => {
    const flagged = new Set<string>();
    for (const from of platforms) {
      const routeTo = findStationRoutesFrom(graph, {
        complexId: data.complex.id,
        fromPlaceId: from.id,
        mode: 'step_free',
      });
      for (const to of platforms) {
        const route = routeTo(to.id);
        if (from.id !== to.id && route.reachable && route.unconfirmedStepFreeCount > 0) {
          flagged.add([group(from), group(to)].toSorted().join(' ↔ '));
        }
      }
    }
    // The JR basement and the walkway to Odori; inside each subway station the plans mark the way.
    expect([...flagged].toSorted()).toEqual(['jr ↔ odori', 'jr ↔ sapporo', 'odori ↔ sapporo']);
  });
});
