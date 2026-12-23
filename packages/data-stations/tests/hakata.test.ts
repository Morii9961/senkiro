import type { StationRouteMode } from '@senkiro/contracts';
import { hakataHubDataset as data, hakataHub } from '@senkiro/data-stations/hakata';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { doorSync, unconfirmedConnections } from '../src/hakata/unconfirmed.ts';
import { hakataHubDataset as barrelData, hakataHub as barrelHub } from '../src/index.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const groups: Record<string, string> = {
  'paid:ksj-17d69347c6': 'jr',
  'paid:jr-west': 'shinkansen',
  'paid:ksj-e57bc57dcc': 'subway',
};
const group = (zone: string) => groups[zone] ?? '?';
const short = (id: string) => id.replace(/^sk:(?:link|place):hakata:/, '');

/** Exits across a road with stairs or an escalator only, on pavements that no plan joins to a lift. */
const withoutLift = new Set([
  'subway-exit-w8',
  'subway-exit-w11',
  'subway-exit-w20',
  'subway-exit-w21',
  'subway-exit-e4',
  'subway-exit-e5',
  'subway-exit-e6',
]);

describe('Hakata Station', () => {
  it('validates both package exports and the three-operator registry', () => {
    expect(barrelHub).toBe(hakataHub);
    expect(barrelData).toBe(data);
    expect(hakataHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kyushu:hakata',
      wardOrCity: '福岡市博多区',
    });
    // The national registry IDs that the city pack and the route engine already use.
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:jp:ksj-009030', '009030,009033', '00'],
      ['sk:station:jp:ksj-009034', '009034,009035', null],
      ['sk:station:jp:ksj-009029', '009029,010163', 'K11'],
    ]);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B5F', -5],
      ['B4F', -4],
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['1F', 0],
      ['M2F', 1],
      ['2F', 2],
      ['3F', 3],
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
          "jr-kyushu-platform-1-2",
          "2F",
          [
            "1 鹿児島線 香椎・黒崎・小倉方面",
            "2 鹿児島線 香椎・黒崎・小倉方面 / 鹿児島線 特急 小倉・門司港方面 / 日豊線 特急 大分・佐伯・宮崎方面",
          ],
        ],
        [
          "jr-kyushu-platform-3-4",
          "2F",
          [
            "3 鹿児島線 香椎・黒崎・小倉方面 / 長崎線 特急 長崎・佐世保方面",
            "4 鹿児島線 香椎・黒崎・小倉方面 / 長崎線 特急 長崎・佐世保・ハウステンボス方面",
          ],
        ],
        [
          "jr-kyushu-platform-5-6",
          "2F",
          [
            "5 鹿児島線 久留米・大牟田方面 / 久大線 特急 由布院・大分方面",
            "6 鹿児島線 久留米・大牟田方面",
          ],
        ],
        [
          "jr-kyushu-platform-7-8",
          "2F",
          [
            "7 鹿児島線 久留米・大牟田方面 / 篠栗線（福北ゆたか線） 特急 直方方面",
            "8 篠栗線（福北ゆたか線） 篠栗・新飯塚・直方方面",
          ],
        ],
        [
          "shinkansen-platform-11-12",
          "3F",
          [
            "11 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面",
            "12 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
          ],
        ],
        [
          "shinkansen-platform-13-14",
          "3F",
          [
            "13 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
            "14 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
          ],
        ],
        [
          "shinkansen-platform-15-16",
          "3F",
          [
            "15 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
            "16 九州新幹線 熊本・鹿児島中央方面 / 博多南線 博多南方面 / 東海道・山陽新幹線 新大阪・東京方面",
          ],
        ],
        [
          "subway-airport-platform-1-2",
          "B3F",
          [
            "1 空港線 福岡空港方面",
            "2 空港線 天神方面",
          ],
        ],
        [
          "subway-nanakuma-platform-3-4",
          "B5F",
          [
            "3 七隈線 天神南方面",
            "4 七隈線 天神南方面",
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
      ['subway-airport-platform-1-2', '1', 'installed', null],
      ['subway-airport-platform-1-2', '2', 'installed', null],
      ['subway-nanakuma-platform-3-4', '3', 'installed', null],
      ['subway-nanakuma-platform-3-4', '4', 'installed', null],
    ]);
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    const prefixes = new Map<string, Set<string>>();
    for (const { names, tracks, stationId } of platforms) {
      const numbers = tracks?.map(({ number }) => number) ?? [];
      expect(names.ja).toMatch(new RegExp(`^\\S.* ${numbers.join('・')}番のりば$`));
      expect(names.en).toMatch(new RegExp(`^\\S.* Platforms ${numbers.join('·')}$`));
      expect(names.zh).toMatch(new RegExp(`^\\S.* ${numbers.join('·')} 号站台$`));
      const prefix = names.en?.replace(/ Platforms .*$/u, '') ?? '';
      prefixes.set(stationId ?? '', (prefixes.get(stationId ?? '') ?? new Set()).add(prefix));
    }
    expect([...prefixes.values()].map((set) => [...set])).toEqual([['JR'], ['JR'], ['Subway']]);
  });

  it('lists every gate on its own floor and keeps the two central gates apart', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(
      gates
        .map(({ id, names, stepFree, fromPlaceId }) => [
          short(id),
          names.ja,
          floors.get(graph.nodes.get(fromPlaceId)?.place.levelId ?? 'sk:level:hakata:none'),
          stepFree,
        ])
        .toSorted(),
    ).toEqual([
      ['jr-kyushu-amu-plaza-gate', 'JR アミュプラザ口', 'M2F', null],
      ['jr-kyushu-central-gate', 'JR 中央口改札', '1F', true],
      ['jr-kyushu-city-gate', 'JR 博多シティ3階改札口', '3F', null],
      ['jr-kyushu-hands-gate', 'JR 東急ハンズ口', 'M2F', null],
      ['jr-kyushu-hankyu-gate', 'JR 阪急百貨店口', 'M2F', null],
      ['jr-kyushu-ming-gate', 'JR マイング口', 'M2F', null],
      ['jr-kyushu-north-gate', 'JR 北口改札', '1F', true],
      ['shinkansen-central-gate', '新幹線中央口改札', '1F', true],
      ['shinkansen-central-transfer-gate', '新幹線中央乗換口', '2F', true],
      ['shinkansen-hikari-gate', '新幹線ひかり広場口改札', '2F', true],
      ['shinkansen-north-transfer-gate', '新幹線北乗換口', '2F', true],
      ['subway-central-gate', '地下鉄 中央改札口', 'B2F', true],
      ['subway-chikushi-gate', '地下鉄 筑紫改札口', 'B1F', true],
      ['subway-chikushi-lift-gate', '地下鉄 筑紫改札口（エレベーター側）', 'B1F', true],
      ['subway-hakata-gate', '地下鉄 博多改札口', 'B1F', true],
      ['subway-nanakuma-gate', '地下鉄 七隈線改札口', 'B4F', true],
    ]);
    expect(
      gates.filter(({ gateKind }) => gateKind === 'transfer').map(({ id }) => short(id)),
    ).toEqual(['shinkansen-central-transfer-gate', 'shinkansen-north-transfer-gate']);
    const central = ['jr-kyushu-central-gate', 'subway-central-gate'].map(
      (slug) => links.get(`sk:link:hakata:${slug}`)?.names,
    );
    for (const locale of ['ja', 'en', 'zh'] as const) {
      expect(central[0]?.[locale]).toMatch(/^JR /);
      expect(central[1]?.[locale]).not.toContain('JR');
    }
    // One passage, two printed names.
    const east = data.places.filter(({ provenance }) => provenance.note?.includes('中２階北通路'));
    expect(east.map(({ id }) => short(id))).toEqual(['jr-kyushu-east-passage']);
  });

  it('models each lift with its published stops', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator').map(({ id }) => short(id));
    expect(lifts.toSorted()).toEqual([
      'jr-kyushu-1-2-lift-m2f-2f',
      'jr-kyushu-3-4-lift-m2f-2f',
      'jr-kyushu-5-6-lift-m2f-2f',
      'jr-kyushu-7-8-lift-m2f-2f',
      'jr-kyushu-lift-h-m2f-2f',
      'jr-kyushu-lift-k-m2f-2f',
      'jr-kyushu-lift-l-1f-m2f',
      'jr-kyushu-lift-m-1f-m2f',
      'shinkansen-11-12-lift-a-2f-3f',
      'shinkansen-11-12-lift-b-2f-3f',
      'shinkansen-13-14-lift-a-2f-3f',
      'shinkansen-15-16-lift-a-2f-3f',
      'shinkansen-lift-i-1f-2f',
      'shinkansen-lift-j-1f-2f',
      'subway-c1-lift-b1f-1f',
      'subway-c1-lift-b2f-b1f',
      'subway-central-gate-lift-b3f-b2f',
      'subway-chikushi-gate-lift-b3f-b1f',
      'subway-exit-e3-lift-b1f-1f',
      'subway-exit-e7-lift-b1f-1f',
      'subway-exit-w19-lift-b1f-1f',
      'subway-hakata-gate-hall-lift-b2f-b1f',
      'subway-hakata-gate-lift-b3f-b1f',
      'subway-hakata-gate-lift-b4f-b3f',
      'subway-nanakuma-lift-b5f-b4f',
      'subway-w15-lift-b1f-1f',
      'subway-w15-lift-b2f-b1f',
      'subway-w15-lift-b4f-b2f',
      'subway-west-concourse-lift-b2f-b1f',
      'subway-west-concourse-lift-b4f-b2f',
    ]);
    // JR lists no escalator on the lift route from the North Gate to tracks 1–8.
    expect(
      data.links.filter(
        ({ id, kind }) =>
          /-(?:east-[ab]|38)-/.test(id) && short(id).startsWith('jr-') && kind === 'escalator',
      ),
    ).toEqual([]);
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
    expect(
      Object.fromEntries([...table].map(([pair, gates]) => [pair, [...gates]]).toSorted()),
    ).toEqual({
      'jr ↔ jr': ['through'],
      'jr ↔ shinkansen': ['transfer'],
      'jr ↔ subway': ['ticket+ticket'],
      'shinkansen ↔ shinkansen': ['through'],
      'shinkansen ↔ subway': ['ticket+ticket'],
      // The Airport and Nanakuma Lines share one paid area.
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

  it.each([
    ['standard', 1190, 0],
    // 28 endpoints reach each other; the seven exits without a lift reach nothing.
    ['step_free', 756, 434],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 1190 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(endpoints).toHaveLength(35);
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

  it('sends lift users to tracks 1–8 through the North Gate, as JR does', () => {
    for (const to of platforms.filter(({ fareZone }) => group(fareZone) === 'jr')) {
      const route = findStationRoutesFrom(graph, {
        complexId: data.complex.id,
        fromPlaceId: 'sk:place:hakata:jr-hakata-exit',
        mode: 'step_free',
      })(to.id);
      const gates = route.reachable
        ? route.steps.filter(({ linkId }) => links.get(linkId)?.kind === 'gate')
        : [];
      expect(gates.map(({ linkId }) => short(linkId))).toEqual(['jr-kyushu-north-gate']);
      expect(route).toMatchObject({ reachable: true, unconfirmedStepFreeCount: 0 });
    }
  });

  it('flags the step-free routes that cross a forecourt no source calls level', () => {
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
          flagged.add([short(from.id), short(to.id)].toSorted().join(' ↔ '));
        }
      }
    }
    expect([...flagged].toSorted()).toEqual([
      'jr-kyushu-platform-1-2 ↔ subway-nanakuma-platform-3-4',
      'jr-kyushu-platform-3-4 ↔ subway-nanakuma-platform-3-4',
      'jr-kyushu-platform-5-6 ↔ subway-nanakuma-platform-3-4',
      'jr-kyushu-platform-7-8 ↔ subway-nanakuma-platform-3-4',
      'shinkansen-platform-11-12 ↔ subway-nanakuma-platform-3-4',
      'shinkansen-platform-13-14 ↔ subway-nanakuma-platform-3-4',
      'shinkansen-platform-15-16 ↔ subway-nanakuma-platform-3-4',
    ]);
  });
});
