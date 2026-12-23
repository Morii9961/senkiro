import type { StationRouteMode } from '@senkiro/contracts';
import { nagoyaHubDataset as data, nagoyaHub } from '@senkiro/data-stations/nagoya';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { nagoyaHubDataset as barrelData, nagoyaHub as barrelHub } from '../src/index.ts';
import { doorSync, unconfirmedConnections } from '../src/nagoya/unconfirmed.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const short = (id: string) => id.replace(/^sk:(?:link|place):nagoya:/, '');
const groups: Record<string, string> = {
  'paid:jr-central': 'jr',
  'paid:jr-central-shinkansen': 'shinkansen',
  'paid:ksj-8fd67facf0': 'meitetsu',
  'paid:kintetsu': 'kintetsu',
  'paid:ksj-6303b6201c': 'subway',
  'paid:ksj-a0cb53a6ff': 'aonami',
};
const group = (zone: string) => groups[zone] ?? '?';

/** Street exits with stairs only, or on pavements that no plan joins to a lift. */
const withoutLift = new Set([
  'exit-1',
  'exit-3',
  'exit-5',
  'exit-7',
  'exit-13',
  'kintetsu-front-exit',
  'meitetsu-meieki-exit',
]);

describe('Nagoya Station', () => {
  it('validates both package exports and the five-operator registry', () => {
    expect(barrelHub).toBe(nagoyaHub);
    expect(barrelData).toBe(data);
    expect(nagoyaHub).toEqual({ dataset: data, planNorth: 'x-' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:chubu:nagoya',
      wardOrCity: '名古屋市中村区',
    });
    // The national registry IDs that the city pack and the route engine already use.
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:jp:ksj-005447', '005447,005448,005449,005456', 'CA68'],
      ['sk:station:jp:ksj-005457', '005457', 'NH36'],
      ['sk:station:jp:ksj-005463', '005463', 'E01'],
      ['sk:station:jp:ksj-005444', '005444,005451', 'H08'],
      ['sk:station:jp:ksj-005468', '005468', 'AN01'],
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
          "jr-central-platform-2",
          "2F",
          [
            "2 東海道線 豊橋方面",
          ],
        ],
        [
          "jr-central-platform-3-4",
          "2F",
          [
            "3 東海道線 豊橋方面",
            "4 東海道線 豊橋方面 / 東海道線 岐阜方面",
          ],
        ],
        [
          "jr-central-platform-5-6",
          "2F",
          [
            "5 東海道線 岐阜方面",
            "6 東海道線 岐阜方面",
          ],
        ],
        [
          "jr-central-platform-7-8",
          "2F",
          [
            "7 中央線 多治見方面",
            "8 中央線 多治見方面",
          ],
        ],
        [
          "jr-central-platform-10-11",
          "2F",
          [
            "10 中央線 多治見方面",
            "11 関西線 亀山方面",
          ],
        ],
        [
          "jr-central-platform-12-13",
          "2F",
          [
            "12 関西線 亀山方面",
            "13 関西線 亀山方面",
          ],
        ],
        [
          "shinkansen-platform-14-15",
          "2F",
          [
            "14 東海道・山陽新幹線 東京方面",
            "15 東海道・山陽新幹線 東京方面",
          ],
        ],
        [
          "shinkansen-platform-16-17",
          "2F",
          [
            "16 東海道・山陽新幹線 新大阪方面",
            "17 東海道・山陽新幹線 新大阪方面",
          ],
        ],
        [
          "aonami-platform-1-2",
          "2F",
          [
            "1 あおなみ線（西名古屋港線） 金城ふ頭方面",
            "2 あおなみ線（西名古屋港線） 金城ふ頭方面",
          ],
        ],
        [
          "kintetsu-platform-1",
          "B1F",
          [
            "1 近鉄名古屋線 大阪・伊勢志摩方面",
          ],
        ],
        [
          "kintetsu-platform-4-5",
          "B1F",
          [
            "4 近鉄名古屋線 大阪・伊勢志摩方面",
            "5 近鉄名古屋線 大阪・伊勢志摩方面",
          ],
        ],
        [
          "kintetsu-platform-3-4-arrivals",
          "B1F",
          [
            "3 ",
            "4 ",
          ],
        ],
        [
          "kintetsu-platform-2-3",
          "B1F",
          [
            "2 近鉄名古屋線 大阪・伊勢志摩方面",
            "3 近鉄名古屋線 大阪・伊勢志摩方面",
          ],
        ],
        [
          "meitetsu-platform-1",
          "B1F",
          [
            "1 名古屋本線 名鉄岐阜・津島・犬山方面",
          ],
        ],
        [
          "meitetsu-platform-2-3",
          "B1F",
          [
            "2 名古屋本線 特別車のりば（下り）",
            "3 名古屋本線 特別車のりば（上り）",
          ],
        ],
        [
          "meitetsu-platform-4",
          "B1F",
          [
            "4 名古屋本線 東岡崎・豊橋・碧南・豊田市・西尾・中部国際空港・河和・内海方面",
          ],
        ],
        [
          "subway-higashiyama-platform-1-2",
          "B2F",
          [
            "1 東山線 藤が丘方面",
            "2 東山線 高畑方面",
          ],
        ],
        [
          "subway-sakuradori-platform-3-4",
          "B4F",
          [
            "3 桜通線 徳重方面",
            "4 桜通線 太閤通方面",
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
      ['jr-central-platform-5-6', '5', 'installed', '2024-06-14'],
      ['jr-central-platform-5-6', '6', 'installed', '2024-01-11'],
      ['jr-central-platform-7-8', '7', 'installed', '2025-04-17'],
      ['jr-central-platform-7-8', '8', 'installed', '2025-12-16'],
      ['shinkansen-platform-14-15', '14', 'installed', '2016-02-09'],
      ['shinkansen-platform-14-15', '15', 'installed', '2016-02-09'],
      ['shinkansen-platform-16-17', '16', 'installed', '2016-02-09'],
      ['shinkansen-platform-16-17', '17', 'installed', '2016-02-09'],
      ['aonami-platform-1-2', '1', 'installed', null],
      ['aonami-platform-1-2', '2', 'installed', null],
      ['kintetsu-platform-2-3', '3', 'installed', '2025-12-20'],
      ['subway-higashiyama-platform-1-2', '1', 'installed', '2015-10-25'],
      ['subway-higashiyama-platform-1-2', '2', 'installed', '2015-10-25'],
      ['subway-sakuradori-platform-3-4', '3', 'installed', '2011-02-05'],
      ['subway-sakuradori-platform-3-4', '4', 'installed', '2011-02-05'],
    ]);
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    const prefixes = new Map<string, Set<string>>();
    for (const { names, tracks, stationId } of platforms) {
      const numbers = tracks?.map(({ number }) => number).toSorted((a, b) => +a - +b) ?? [];
      const arrivals = tracks?.every(({ services }) => services.length === 0);
      expect(names.ja).toMatch(
        new RegExp(`^\\S.* ${numbers.join('・')}番のりば${arrivals ? '（降車専用）' : ''}$`),
      );
      expect(names.en).toMatch(
        new RegExp(
          `^\\S.* Platform${numbers.length > 1 ? 's' : ''} ${numbers.join('·')}${arrivals ? ' [(]arrivals only[)]' : ''}$`,
        ),
      );
      expect(names.zh).toMatch(
        new RegExp(`^\\S.* ${numbers.join('·')} 号站台${arrivals ? '（仅下车）' : ''}$`),
      );
      const prefix = names.en?.replace(/ Platforms? .*$/u, '') ?? '';
      prefixes.set(stationId ?? '', (prefixes.get(stationId ?? '') ?? new Set()).add(prefix));
    }
    expect([...prefixes.values()].every(({ size }) => size === 1)).toBe(true);
  });

  it('lists every named gate, the transfer gates and the one-way gates', () => {
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(gates.map(({ id, stepFree }) => [short(id), stepFree]).toSorted()).toEqual([
      ['aonami-gate', true],
      ['aonami-jr-transfer-gate', true],
      ['jr-central-central-gate', true],
      ['jr-central-central-north-gate', true],
      ['jr-central-hirokoji-gate', true],
      ['jr-central-sakuradori-gate', true],
      ['jr-central-taiko-dori-south-gate', true],
      ['kintetsu-front-gate', null],
      ['kintetsu-jr-transfer-gate', null],
      ['kintetsu-underground-gate', true],
      ['meitetsu-central-entry-gate', null],
      ['meitetsu-central-exit-gate', null],
      ['meitetsu-east-gate', null],
      ['meitetsu-kintetsu-transfer-gate', null],
      ['meitetsu-north-gate', null],
      ['meitetsu-south-gate', null],
      ['meitetsu-west-gate', true],
      ['shinkansen-north-gate', true],
      ['shinkansen-north-transfer-gate', true],
      ['shinkansen-south-gate', true],
      ['shinkansen-south-transfer-gate', true],
      ['subway-central-gate', true],
      ['subway-east-gate', true],
      ['subway-north-gate', true],
      ['subway-south-gate', null],
      ['subway-west-central-gate', null],
      ['subway-west-gate', true],
    ]);
    expect(
      gates.filter(({ gateKind }) => gateKind === 'transfer').map(({ id }) => short(id)),
    ).toEqual([
      'shinkansen-north-transfer-gate',
      'shinkansen-south-transfer-gate',
      'aonami-jr-transfer-gate',
      'kintetsu-jr-transfer-gate',
      'meitetsu-kintetsu-transfer-gate',
    ]);
    // Entry-only gates lead into the paid area, the exit-only gate leads out of it.
    const zone = (id: string) => group(graph.nodes.get(id as never)?.place.fareZone ?? '');
    expect(
      gates
        .filter(({ direction }) => direction === 'forward')
        .map(({ id, fromPlaceId, toPlaceId }) => [short(id), zone(fromPlaceId), zone(toPlaceId)]),
    ).toEqual([
      ['meitetsu-central-exit-gate', 'meitetsu', '?'],
      ['meitetsu-central-entry-gate', '?', 'meitetsu'],
      ['meitetsu-east-gate', '?', 'meitetsu'],
    ]);
  });

  it('models each lift with its published stops', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator').map(({ id }) => short(id));
    expect(lifts).toHaveLength(26);
    expect(lifts.filter((id) => id.startsWith('subway-ev2-'))).toEqual([
      'subway-ev2-b3f-b1f',
      'subway-ev2-b1f-1f',
    ]);
    // Kintetsu has no lift inside its gates; tracks 12 and 13 have a lift but no escalator.
    expect(lifts.filter((id) => id.startsWith('kintetsu-'))).toEqual(['kintetsu-lift-b1f-1f']);
    expect(
      data.links.filter(({ id, kind }) => id.includes('jr-central-12-13-') && kind === 'escalator'),
    ).toEqual([]);
    expect(links.get('sk:link:nagoya:exit-10-lift-b1f-1f')?.hoursNote).toBe('07:00–23:00 JST');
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

  it('changes inside the gates only where the plans show a transfer gate', () => {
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
        const key = [group(from.fareZone), group(to.fareZone)].toSorted().join(' ↔ ');
        table.set(key, (table.get(key) ?? new Set()).add(gates.join('+') || 'through'));
      }
    }
    const outside = ['ticket+ticket'];
    expect(
      Object.fromEntries([...table].map(([pair, gates]) => [pair, [...gates]]).toSorted()),
    ).toEqual({
      'aonami ↔ jr': ['transfer'],
      'aonami ↔ kintetsu': outside,
      'aonami ↔ meitetsu': outside,
      'aonami ↔ shinkansen': outside,
      'aonami ↔ subway': outside,
      'jr ↔ jr': ['through'],
      'jr ↔ kintetsu': ['transfer'],
      'jr ↔ meitetsu': outside,
      'jr ↔ shinkansen': ['transfer'],
      'jr ↔ subway': outside,
      'kintetsu ↔ kintetsu': ['through'],
      'kintetsu ↔ meitetsu': ['transfer'],
      'kintetsu ↔ shinkansen': outside,
      'kintetsu ↔ subway': outside,
      'meitetsu ↔ meitetsu': ['through'],
      'meitetsu ↔ shinkansen': outside,
      'meitetsu ↔ subway': outside,
      'shinkansen ↔ shinkansen': ['through'],
      'shinkansen ↔ subway': outside,
      'subway ↔ subway': ['through'],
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
    const facilities = [...data.places, ...data.links];
    for (const locale of ['zh', 'ja', 'en'] as const) {
      const names = facilities.map(({ names }) => names[locale]);
      expect(names.every((name) => name?.trim())).toBe(true);
      expect(new Set(names).size).toBe(facilities.length);
    }
  });

  it.each([
    ['standard', 1332, 0],
    // 30 endpoints with a lift, plus the Meitetsu and Kintetsu exits on one pavement, both ways.
    ['step_free', 872, 460],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 1332 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(endpoints).toHaveLength(37);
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

  it('flags the step-free routes that rest on a street no source calls step-free', () => {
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
          flagged.add([group(from.fareZone), group(to.fareZone)].toSorted().join(' ↔ '));
        }
      }
    }
    // Meitetsu's only lift to the street comes up beside the Hirokoji Exit.
    expect([...flagged].toSorted()).toEqual([
      'aonami ↔ meitetsu',
      'jr ↔ meitetsu',
      'kintetsu ↔ meitetsu',
      'meitetsu ↔ shinkansen',
      'meitetsu ↔ subway',
    ]);
  });
});
