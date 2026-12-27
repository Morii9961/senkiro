import type { StationRouteMode } from '@senkiro/contracts';
import { ikebukuroHubDataset as data, ikebukuroHub } from '@senkiro/data-stations/ikebukuro';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { seibuMap, tobuMap } from '../src/ikebukuro/sources.ts';
import { doorSync, unconfirmedConnections } from '../src/ikebukuro/unconfirmed.ts';
import { ikebukuroHubDataset as barrelData, ikebukuroHub as barrelHub } from '../src/index.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const routesFrom = (fromPlaceId: (typeof endpoints)[number]['id'], mode: StationRouteMode) =>
  findStationRoutesFrom(graph, {
    complexId: data.complex.id,
    fromPlaceId,
    mode,
    allowInferred: false,
  });
const short = (id: string) => id.replace(/^sk:(?:link|place):ikebukuro:/, '');

/** Street exits without a lift. No plan joins their pavements to a lift. */
const withoutLift = new Set(
  [
    ...['1a', '1b', '2a', '3', '6a', '6b', '7', '8', '9', '27', '34', '36', '39', '40', '41', '42'],
    ...['43', 'c1a', 'c2', 'c3', 'c6', 'c7', 'c8', 'c10'],
  ].map((n) => `exit-${n}`),
);
withoutLift.add('west-exit-north').add('east-exit-north');

/**
 * The named exceptions to “never through a third company”, in step-free mode only. These exits have
 * stairs to the public passages; the operator’s own step-free line runs from the exit through its
 * ground gate, down its lift and out of its B1F gate.
 */
const throughOperator: Record<string, string> = {
  'east-exit-central': 'paid:seibu',
  'east-exit-south': 'paid:seibu',
  'west-exit-south': 'paid:tobu',
};

describe('Ikebukuro Station', () => {
  it('validates both package exports and the four-operator registry', () => {
    expect(barrelHub).toBe(ikebukuroHub);
    expect(barrelData).toBe(data);
    expect(ikebukuroHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kanto:ikebukuro',
      wardOrCity: '東京都豊島区',
    });
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:kanto:jr-east-ikebukuro', '003390,003391', 'JY13'],
      ['sk:station:kanto:tobu-ikebukuro', '003381', 'TJ01'],
      ['sk:station:kanto:seibu-ikebukuro', '003418', 'SI01'],
      ['sk:station:kanto:tokyo-metro-ikebukuro', '003389,003400,003379', 'M25'],
    ]);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B4F', -4],
      ['MB2F', -3],
      ['B2F', -2],
      ['B1F', -1],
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
          "jr-east-platform-1-2",
          "1F",
          [
            "1 埼京線 新宿・渋谷・大崎・りんかい線・相鉄線方面",
            "2 湘南新宿ライン 横浜・小田原・鎌倉方面",
          ],
        ],
        [
          "jr-east-platform-3-4",
          "1F",
          [
            "3 湘南新宿ライン 大宮・宇都宮・高崎方面",
            "4 埼京線 赤羽・武蔵浦和・大宮・川越方面",
          ],
        ],
        [
          "jr-east-platform-5-6",
          "1F",
          [
            "5 山手線 新宿・渋谷・品川方面",
            "6 山手線 新宿・渋谷・品川方面",
          ],
        ],
        [
          "jr-east-platform-7-8",
          "1F",
          [
            "7 山手線 日暮里・上野・東京方面",
            "8 山手線 日暮里・上野・東京方面",
          ],
        ],
        [
          "tobu-platform-5",
          "1F",
          [
            "5 東武東上線 川越・小川町方面",
          ],
        ],
        [
          "tobu-platform-3-4",
          "1F",
          [
            "3 東武東上線 川越・小川町方面",
            "4 東武東上線 川越・小川町方面",
          ],
        ],
        [
          "tobu-platform-1-2",
          "1F",
          [
            "1 東武東上線 川越・小川町方面",
            "2 東武東上線 川越・小川町方面",
          ],
        ],
        [
          "seibu-platform-1",
          "1F",
          [
            "1 西武池袋線 降車専用",
          ],
        ],
        [
          "seibu-platform-2-3",
          "1F",
          [
            "2 西武池袋線 所沢・飯能・西武秩父方面",
            "3 西武池袋線 所沢・飯能・西武秩父方面",
          ],
        ],
        [
          "seibu-platform-4-5",
          "1F",
          [
            "4 西武池袋線 降車専用",
            "5 西武池袋線 所沢・飯能・西武秩父方面",
          ],
        ],
        [
          "seibu-platform-6-7",
          "1F",
          [
            "6 西武池袋線 降車専用",
            "7 西武池袋線 所沢・飯能・西武秩父方面",
          ],
        ],
        [
          "seibu-platform-limited-express",
          "1F",
          [
            "特急 西武池袋線 特急 所沢・飯能・西武秩父方面",
          ],
        ],
        [
          "metro-marunouchi-platform-1-2",
          "B2F",
          [
            "1 丸ノ内線 荻窪方面",
            "2 丸ノ内線 荻窪方面",
          ],
        ],
        [
          "metro-yurakucho-platform-3-4",
          "B2F",
          [
            "3 有楽町線 新木場方面",
            "4 有楽町線 和光市方面",
          ],
        ],
        [
          "metro-fukutoshin-platform-5-6",
          "B4F",
          [
            "5 副都心線 渋谷方面",
            "6 副都心線 和光市方面",
          ],
        ],
      ]
    `);
  });

  it('records platform doors only where a source states them', () => {
    const doors = platforms.flatMap(({ tracks, stationId }) =>
      (tracks ?? []).map(({ number, platformDoors }) => [
        `${stationId?.split(':').at(-1)?.replace('-ikebukuro', '')} ${number}`,
        platformDoors?.status,
        platformDoors?.since,
      ]),
    );
    expect(doors).toEqual([
      ['jr-east 1', 'none', null],
      ['jr-east 2', 'none', null],
      ['jr-east 3', 'none', null],
      ['jr-east 4', 'none', null],
      ['jr-east 5', 'installed', '2026-03-18'],
      ['jr-east 6', 'installed', '2013-03-02'],
      ['jr-east 7', 'installed', '2013-03-02'],
      ['jr-east 8', 'installed', '2026-03-18'],
      ['tobu 5', 'none', null],
      ['tobu 3', 'installed', '2019-03-02'],
      ['tobu 4', 'installed', '2019-12-21'],
      ['tobu 1', 'installed', '2018-04-21'],
      ['tobu 2', 'installed', '2019-03-02'],
      ['seibu 1', 'none', null],
      ['seibu 2', 'installed', '2016-03-05'],
      ['seibu 3', 'installed', null],
      ['seibu 4', 'installed', null],
      ['seibu 5', 'installed', null],
      ['seibu 6', 'installed', null],
      ['seibu 7', 'none', null],
      ['seibu 特急', 'none', null],
      ['tokyo-metro 1', 'installed', null],
      ['tokyo-metro 2', 'installed', null],
      ['tokyo-metro 3', 'installed', '2011-01-22'],
      ['tokyo-metro 4', 'installed', '2011-01-22'],
      ['tokyo-metro 5', 'installed', '2008-04-01'],
      ['tokyo-metro 6', 'installed', '2008-04-01'],
    ]);
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    const numbered = platforms.filter(({ id }) => short(id) !== 'seibu-platform-limited-express');
    expect(numbered).toHaveLength(14);
    const prefixes = new Map<string, Set<string>>();
    for (const { names, tracks, stationId } of numbered) {
      const numbers = tracks?.map(({ number }) => number) ?? [];
      const plural = numbers.length > 1 ? 's' : '';
      expect(names.ja).toMatch(
        new RegExp(`^\\S+ ${numbers.join('・')}番のりば(（降車専用）)?$`, 'u'),
      );
      expect(names.en).toMatch(
        new RegExp(`^\\S.* Platform${plural} ${numbers.join('·')}( \\(arrivals only\\))?$`, 'u'),
      );
      expect(names.zh).toMatch(new RegExp(`^\\S+ ${numbers.join('·')} 号站台(（仅下车）)?$`, 'u'));
      const prefix = names.en?.replace(/ Platforms? .*$/u, '') ?? '';
      prefixes.set(stationId ?? '', (prefixes.get(stationId ?? '') ?? new Set()).add(prefix));
    }
    expect([...prefixes.values()].map((set) => [...set])).toEqual([
      ['JR'],
      ['Tobu'],
      ['Seibu'],
      ['Marunouchi Line', 'Yurakucho Line', 'Fukutoshin Line'],
    ]);
  });

  it('lists every gate on its own floor and keeps gates of the same name apart', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(
      gates
        .map(({ id, names, stepFree, fromPlaceId }) => [
          short(id),
          names.ja,
          floors.get(graph.nodes.get(fromPlaceId)?.place.levelId ?? 'sk:level:ikebukuro:none'),
          stepFree,
        ])
        .toSorted(),
    ).toEqual([
      ['jr-east-central-gate-1', 'JR 中央1改札（中央通路側）', 'B1F', true],
      ['jr-east-central-gate-1-orange-road', 'JR 中央1改札（オレンジロード側）', 'B1F', true],
      ['jr-east-central-gate-2', 'JR 中央2改札', 'B1F', null],
      ['jr-east-metropolitan-gate', 'JR メトロポリタン改札', '2F', null],
      ['jr-east-north-gate', 'JR 北改札', 'B1F', null],
      ['jr-east-south-gate', 'JR 南改札', 'B1F', true],
      ['metro-central-central-gate', '中央通路中央改札', 'B1F', null],
      ['metro-central-east-gate', '中央通路東改札', 'B1F', null],
      ['metro-central-west-gate', '中央通路西改札', 'B1F', true],
      ['metro-south-east-gate', '南通路東改札', 'B1F', null],
      ['metro-south-west-gate', '南通路西改札', 'B1F', true],
      ['metro-west-east-gate', '西通路東改札', 'B1F', true],
      ['metro-west-west-gate', '西通路西改札', 'B1F', null],
      ['seibu-ground-gate', '西武 1階改札', '1F', true],
      ['seibu-lower-gate', '西武 地下1階改札', 'B1F', true],
      ['seibu-south-gate', '西武南口', '1F', true],
      ['tobu-central-1-gate', '東武 中央1改札口', 'B1F', true],
      ['tobu-central-2-gate', '東武 中央2改札口', 'B1F', null],
      ['tobu-jr-transfer-gate', '東武 JR線のりかえ改札口', 'B1F', true],
      ['tobu-north-gate', '東武 北改札口', 'B1F', null],
      ['tobu-south-gate', '東武 南改札口', '1F', true],
    ]);
    // Even Tobu’s gate “toward JR” opens onto a public road.
    expect(gates.every(({ gateKind }) => gateKind === 'ticket')).toBe(true);
  });

  it('models each lift with its published stops', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator').map(({ id }) => short(id));
    expect(lifts.toSorted()).toEqual([
      'exit-35-lift-b1f-1f',
      'exit-5-lift-b1f-1f',
      'exit-5-second-lift-b1f-1f',
      'exit-c1b-lift-b1f-1f',
      'exit-c4-lift-b1f-1f',
      'exit-c9-lift-b1f-1f',
      'jr-east-1-2-lift-a-b1f-1f',
      'jr-east-3-4-lift-b-b1f-1f',
      'jr-east-5-6-lift-c-b1f-1f',
      'jr-east-7-8-lift-d-b1f-1f',
      'metro-fukutoshin-lift-b4f-mb2f',
      'metro-marunouchi-lift-b2f-b1f',
      'metro-mezzanine-transfer-lift-mb2f-b2f',
      'metro-west-east-gate-lift-mb2f-b1f',
      'metro-yurakucho-lift-b2f-b1f',
      'seibu-1-lift-b1f-1f',
      'tobu-1-2-lift-b1f-1f',
      'tobu-3-4-lift-b1f-1f',
      'tobu-5-lift-b1f-1f',
      'west-exit-central-lift-b1f-1f',
    ]);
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
      // B2F is drawn in two panels; every other floor is one block.
      expect(floorLayout(data, ordinal, data.planNorth)?.blocks).toHaveLength(
        ordinal === -2 ? 2 : 1,
      );
    }
    const facilities = [...data.places, ...data.links];
    for (const locale of ['zh', 'ja', 'en'] as const) {
      const names = facilities.map(({ names }) => names[locale]);
      expect(names.every((name) => name?.trim())).toBe(true);
      expect(new Set(names).size).toBe(facilities.length);
    }
  });

  it('infers nothing and explains every open question with a registered source', () => {
    expect(data.links.every(({ connection }) => connection === 'verified')).toBe(true);
    const known = new Set<string>(data.sources.map(({ id }) => id));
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

  it('changes between companies outside the gates, and inside only where one area is shared', () => {
    const table = new Map<string, Set<string>>();
    const group = ({ id, fareZone }: (typeof platforms)[number]) =>
      fareZone === 'paid:tokyo-metro' ? short(id).split('-')[1] : fareZone.slice('paid:'.length);
    for (const mode of ['standard', 'step_free'] as const) {
      for (const from of platforms) {
        const routeTo = routesFrom(from.id, mode);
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
    }
    const outside = ['ticket+ticket'];
    expect(
      Object.fromEntries([...table].map(([pair, gates]) => [pair, [...gates]]).toSorted()),
    ).toEqual({
      'fukutoshin ↔ jr-east': outside,
      // The Marunouchi and Fukutoshin Lines share one paid area; the Yurakucho Line is apart.
      'fukutoshin ↔ marunouchi': ['through'],
      'fukutoshin ↔ seibu': outside,
      'fukutoshin ↔ tobu': outside,
      'fukutoshin ↔ yurakucho': outside,
      'jr-east ↔ jr-east': ['through'],
      'jr-east ↔ marunouchi': outside,
      'jr-east ↔ seibu': outside,
      // Two gates face each other across Orange Road, a public way.
      'jr-east ↔ tobu': outside,
      'jr-east ↔ yurakucho': outside,
      'marunouchi ↔ seibu': outside,
      'marunouchi ↔ tobu': outside,
      'marunouchi ↔ yurakucho': outside,
      'seibu ↔ seibu': ['through'],
      'seibu ↔ tobu': outside,
      'seibu ↔ yurakucho': outside,
      'tobu ↔ tobu': ['through'],
      'tobu ↔ yurakucho': outside,
    });
  });

  it.each([
    // The up-only escalator of exit C8 leads out and never in.
    ['standard', 2500, 50],
    // 25 endpoints reach each other; the 26 exits without a lift reach nothing.
    ['step_free', 600, 1950],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 2550 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(endpoints).toHaveLength(51);
      let routed = 0;
      let gaps = 0;
      for (const from of endpoints) {
        const routeTo = routesFrom(from.id, mode);
        for (const to of endpoints) {
          if (from.id === to.id) {
            continue;
          }
          const label = `${mode}: ${from.id} → ${to.id}`;
          const result = routeTo(to.id);
          if (!result.reachable) {
            gaps += 1;
            expect(
              mode === 'standard'
                ? short(from.id) === 'exit-c8'
                : [from.id, to.id].some((id) => withoutLift.has(short(id))),
              label,
            ).toBe(true);
            continue;
          }
          expect(result, label).toMatchObject({ distanceMeters: null, durationMinutes: null });
          const third = new Set<string>();
          let at = from.id;
          for (const step of result.steps) {
            const edge = links.get(step.linkId);
            const a = graph.nodes.get(step.fromPlaceId)?.place;
            const b = graph.nodes.get(step.toPlaceId)?.place;
            if (!edge || !a || !b || a.id !== at) {
              throw new Error(`Missing or discontinuous edge ${step.linkId}: ${label}`);
            }
            if (!['unpaid', from.fareZone, to.fareZone].includes(b.fareZone)) {
              third.add(b.fareZone);
            }
            if (mode === 'step_free') {
              expect(edge.stepFree, label).not.toBe(false);
              if (a.levelId !== b.levelId) {
                expect(edge.kind, label).toBe('elevator');
              }
            }
            at = b.id;
          }
          expect(at, label).toBe(to.id);
          // Between the two east exits there is no gate at all.
          const allowed = new Set(
            mode === 'step_free' && third.size > 0
              ? [from, to]
                  .map(({ id }) => throughOperator[short(id)])
                  .filter((zone) => zone && zone !== from.fareZone && zone !== to.fareZone)
              : [],
          );
          expect([...third].toSorted(), label).toEqual([...allowed].toSorted());
          // Each area is named in the result, with the plan that draws the way through it.
          const via = result.viaPaidAreas ?? [];
          expect(via.map(({ fareZone }) => fareZone).toSorted(), label).toEqual(
            [...third].toSorted(),
          );
          for (const { fareZone, reason, drawnWay } of via) {
            expect(reason, label).toBe('drawn_on_operator_plan');
            expect(drawnWay?.sourceIds, label).toEqual([
              fareZone === 'paid:seibu' ? seibuMap.id : tobuMap.id,
            ]);
          }
          routed += 1;
        }
      }
      expect([routed, gaps]).toEqual([expectedRoutes, expectedGaps]);
    },
    60_000,
  );

  it('joins all platforms by the step-free lines that the operators publish', () => {
    // Without the links whose step-free state no source gives.
    const published = buildIndoorGraph({
      ...data,
      links: data.links.filter(({ stepFree }) => stepFree === true),
    });
    const gatesOf = (from: string, to: string) => {
      const route = findStationRoutesFrom(published, {
        complexId: data.complex.id,
        fromPlaceId: `sk:place:ikebukuro:${from}`,
        mode: 'step_free',
      })(`sk:place:ikebukuro:${to}`);
      if (!route.reachable) {
        throw new Error(`${from} → ${to}: ${route.reason}`);
      }
      return route.steps
        .filter(({ linkId }) => links.get(linkId)?.kind === 'gate')
        .map(({ linkId }) => short(linkId));
    };
    for (const from of platforms) {
      for (const to of platforms) {
        if (from.id !== to.id) {
          gatesOf(short(from.id), short(to.id));
        }
      }
    }
    // JR: only the South Gate and Central Gate 1 lead to lifts.
    expect(gatesOf('west-exit-central', 'jr-east-platform-7-8')).toEqual([
      'jr-east-central-gate-1',
    ]);
    // Tokyo Metro: the Fukutoshin Line meets the others by its transfer passage and the west gate.
    expect(gatesOf('metro-fukutoshin-platform-5-6', 'jr-east-platform-5-6')).toEqual([
      'metro-central-west-gate',
      'jr-east-central-gate-1',
    ]);
    expect(gatesOf('exit-c9', 'metro-fukutoshin-platform-5-6')).toEqual(['metro-west-east-gate']);
    // Seibu: to other companies by the platform 1 lift and the B1F gate.
    expect(gatesOf('seibu-platform-2-3', 'tobu-platform-1-2')).toEqual([
      'seibu-lower-gate',
      'tobu-jr-transfer-gate',
    ]);
  });

  it('keeps lift routes between platforms off the passages no source calls level', () => {
    const flagged = new Set<string>();
    for (const from of platforms) {
      const routeTo = routesFrom(from.id, 'step_free');
      for (const to of platforms) {
        const route = routeTo(to.id);
        if (from.id !== to.id && route.reachable && route.unconfirmedStepFreeCount > 0) {
          flagged.add([short(from.id), short(to.id)].toSorted().join(' ↔ '));
        }
      }
    }
    // It leaves by the published way through the transfer passage, not by the West Passage.
    expect([...flagged]).toEqual([]);
  });

  it('starts no route at the Seibu South Gate, whose street joins nothing else', () => {
    const outside = data.places.find(({ id }) => short(id) === 'seibu-south-outside');
    expect(outside?.kind).toBe('passage');
    expect(
      data.links
        .filter(({ fromPlaceId, toPlaceId }) =>
          [fromPlaceId, toPlaceId].includes(outside?.id ?? fromPlaceId),
        )
        .map(({ id }) => short(id)),
    ).toEqual(['seibu-south-gate']);
  });
});
