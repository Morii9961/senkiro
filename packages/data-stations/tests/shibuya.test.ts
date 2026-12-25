import type { StationRouteMode } from '@senkiro/contracts';
import { shibuyaHubDataset as data, shibuyaHub } from '@senkiro/data-stations/shibuya';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { shibuyaHubDataset as barrelData, shibuyaHub as barrelHub } from '../src/index.ts';
import { doorSync, unconfirmedConnections } from '../src/shibuya/unconfirmed.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
const short = (id: string) => id.replace(/^sk:(?:link|place):shibuya:/, '');
const group = (zone: string) => zone.replace(/^paid:/, '');
const routesFrom = (slug: string, mode: StationRouteMode) => {
  const routeTo = findStationRoutesFrom(graph, {
    complexId: data.complex.id,
    fromPlaceId: `sk:place:shibuya:${slug}`,
    mode,
  });
  return (to: string) => {
    const route = routeTo(`sk:place:shibuya:${to}`);
    if (!route.reachable) {
      throw new Error(`${mode}: ${slug} → ${to}: ${route.reason}`);
    }
    return route;
  };
};
const stepsOf = (route: ReturnType<ReturnType<typeof routesFrom>>, kind: string) =>
  route.steps.map(({ linkId }) => linkId).filter((id) => links.get(id)?.kind === kind);

/** Exits with stairs or an escalator only, on pavements that no source joins to a lift. */
const withoutLift = new Set([
  'tokyu-exit-a0',
  'tokyu-exit-a1',
  'tokyu-exit-a2',
  'tokyu-exit-a3',
  'tokyu-exit-a4',
  'tokyu-exit-a6',
  'tokyu-exit-a7',
  'tokyu-exit-b1',
  'tokyu-exit-b2',
  'tokyu-exit-b3',
  'tokyu-exit-b4',
  'tokyu-exit-c1',
  'tokyu-exit-c3',
]);

/** Ways between B2F and B3F that are neither stairs nor a lift. */
const slopes: readonly string[] = [
  'tokyu-slope-west-ramp',
  'tokyu-slope-west-walkway',
  'tokyu-slope-east-ramp',
];

describe('Shibuya Station', () => {
  it('validates both package exports and the four-operator registry', () => {
    expect(barrelHub).toBe(shibuyaHub);
    expect(barrelData).toBe(data);
    expect(shibuyaHub).toEqual({ dataset: data, planNorth: 'z-' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({ id: 'sk:complex:kanto:shibuya' });
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toMatchInlineSnapshot(`
      [
        [
          "sk:station:kanto:jr-east-shibuya",
          "003932",
          null,
        ],
        [
          "sk:station:kanto:tokyo-metro-shibuya",
          "003922,003924,003925",
          null,
        ],
        [
          "sk:station:kanto:tokyu-shibuya",
          "003923,003926",
          null,
        ],
        [
          "sk:station:kanto:keio-shibuya",
          "003930",
          "IN01",
        ],
      ]
    `);
  });

  it('keeps one floor table, with every platform on the floor its own operator prints', () => {
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B5F', -5],
      ['B4F', -4],
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['1F', 0],
      ['2F', 1],
      ['3F', 2],
      ['4F', 3],
    ]);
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
          "2F",
          [
            "1 山手線 新宿・池袋・上野方面",
            "2 山手線 品川・浜松町・東京方面",
          ],
        ],
        [
          "jr-east-platform-3-4",
          "2F",
          [
            "3 埼京線 新宿・池袋・赤羽・大宮方面 / 湘南新宿ライン 大宮・宇都宮・高崎方面 / 成田エクスプレス 新宿方面",
            "4 埼京線 恵比寿・大崎・りんかい線・相鉄線方面 / 湘南新宿ライン 横浜・大船・小田原・逗子方面 / 成田エクスプレス 成田空港方面",
          ],
        ],
        [
          "tokyu-platform-1-2",
          "B3F",
          [
            "1 東急田園都市線 二子玉川・長津田・中央林間方面",
            "2 半蔵門線 表参道・大手町・押上方面",
          ],
        ],
        [
          "tokyu-platform-3-4",
          "B5F",
          [
            "3 東急東横線 横浜・元町・中華街方面",
            "4 東急東横線 横浜・元町・中華街方面",
          ],
        ],
        [
          "tokyu-platform-5-6",
          "B5F",
          [
            "5 副都心線 新宿三丁目・池袋・和光市方面",
            "6 副都心線 新宿三丁目・池袋・和光市方面",
          ],
        ],
        [
          "tokyo-metro-ginza-platform-1-2",
          "3F",
          [
            "1 銀座線 浅草方面",
            "2 銀座線 浅草方面",
          ],
        ],
        [
          "keio-platform-1-2",
          "2F",
          [
            "1 京王井の頭線 吉祥寺方面",
            "2 京王井の頭線 吉祥寺方面",
          ],
        ],
        [
          "keio-platform-1-arrivals",
          "2F",
          [
            "1 ",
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
    expect(doors).toMatchInlineSnapshot(`
      [
        [
          "jr-east-platform-1-2",
          "1",
          "planned",
          null,
        ],
        [
          "jr-east-platform-1-2",
          "2",
          "planned",
          null,
        ],
        [
          "tokyu-platform-1-2",
          "1",
          "installed",
          "2019-03-23",
        ],
        [
          "tokyu-platform-1-2",
          "2",
          "installed",
          "2019-03-23",
        ],
        [
          "tokyu-platform-3-4",
          "3",
          "installed",
          null,
        ],
        [
          "tokyu-platform-3-4",
          "4",
          "installed",
          null,
        ],
        [
          "tokyu-platform-5-6",
          "5",
          "installed",
          null,
        ],
        [
          "tokyu-platform-5-6",
          "6",
          "installed",
          null,
        ],
        [
          "tokyo-metro-ginza-platform-1-2",
          "1",
          "installed",
          "2020-06",
        ],
        [
          "tokyo-metro-ginza-platform-1-2",
          "2",
          "installed",
          "2020-06",
        ],
        [
          "keio-platform-1-2",
          "1",
          "installed",
          "2018-12-02",
        ],
        [
          "keio-platform-1-2",
          "2",
          "installed",
          "2019-02-17",
        ],
        [
          "keio-platform-1-arrivals",
          "1",
          "installed",
          "2023-11-26",
        ],
      ]
    `);
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    for (const { names, tracks } of platforms) {
      const numbers = tracks?.map(({ number }) => number) ?? [];
      expect(names.ja).toMatch(
        new RegExp(`^\\S.* ${numbers.join('・')}番のりば(?:（降車専用）)?$`),
      );
      expect(names.en).toMatch(new RegExp(`^\\S.* Platforms? ${numbers.join('·')}(?: \\(.+\\))?$`));
      expect(names.zh).toMatch(new RegExp(`^\\S.* ${numbers.join('·')} 号站台(?:（.+）)?$`));
    }
  });

  it('lists every gate on its own floor', () => {
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(
      gates
        .map(({ id, names, stepFree, fromPlaceId }) => [
          short(id),
          names.ja,
          floors.get(graph.nodes.get(fromPlaceId)?.place.levelId ?? 'sk:level:shibuya:none'),
          stepFree,
        ])
        .toSorted(),
    ).toMatchInlineSnapshot(`
      [
        [
          "jr-east-central-gate",
          "JR 中央改札",
          "3F",
          true,
        ],
        [
          "jr-east-central-gate-north",
          "JR 中央改札（北側）",
          "3F",
          true,
        ],
        [
          "jr-east-hachiko-exit-gate",
          "JR ハチ公改札（出口専用）",
          "1F",
          null,
        ],
        [
          "jr-east-hachiko-gate",
          "JR ハチ公改札",
          "1F",
          true,
        ],
        [
          "jr-east-new-south-gate",
          "JR 新南改札",
          "3F",
          true,
        ],
        [
          "jr-east-south-gate",
          "JR 南改札",
          "1F",
          true,
        ],
        [
          "keio-avenue-gate",
          "京王 アベニュー口改札",
          "4F",
          null,
        ],
        [
          "keio-central-gate",
          "京王 中央口改札",
          "2F",
          true,
        ],
        [
          "keio-west-gate",
          "京王 西口改札",
          "1F",
          true,
        ],
        [
          "tokyo-metro-hikarie-gate",
          "銀座線 ヒカリエ方面改札",
          "2F",
          null,
        ],
        [
          "tokyo-metro-meiji-dori-gate",
          "銀座線 明治通り方面改札",
          "1F",
          true,
        ],
        [
          "tokyo-metro-scramble-square-gate",
          "銀座線 スクランブルスクエア方面改札",
          "3F",
          true,
        ],
        [
          "tokyu-dogenzaka-gate-north",
          "東急 道玄坂改札（北側）",
          "B2F",
          true,
        ],
        [
          "tokyu-dogenzaka-gate-west",
          "東急 道玄坂改札（西側）",
          "B2F",
          true,
        ],
        [
          "tokyu-hachiko-gate-east",
          "東急 ハチ公改札（東側）",
          "B2F",
          true,
        ],
        [
          "tokyu-hachiko-gate-west",
          "東急 ハチ公改札（西側）",
          "B2F",
          true,
        ],
        [
          "tokyu-hikarie-1-gate",
          "東急 渋谷ヒカリエ1改札",
          "B3F",
          true,
        ],
        [
          "tokyu-hikarie-2-gate",
          "東急 渋谷ヒカリエ2改札",
          "B3F",
          true,
        ],
        [
          "tokyu-miyamasuzaka-central-gate",
          "東急 宮益坂中央改札",
          "B2F",
          true,
        ],
        [
          "tokyu-miyamasuzaka-east-gate",
          "東急 宮益坂東改札",
          "B2F",
          true,
        ],
      ]
    `);
    // Four companies, four paid areas: nothing at Shibuya is a transfer gate.
    expect(new Set(gates.map(({ gateKind }) => gateKind))).toEqual(new Set(['ticket']));
    expect(
      gates.filter(({ direction }) => direction === 'forward').map(({ id }) => short(id)),
    ).toEqual(['jr-east-hachiko-exit-gate']);
  });

  it('tells the two Hachiko Gates apart by operator, name, floor and paid area', () => {
    const gates = data.links.filter(
      ({ kind, names }) => kind === 'gate' && /ハチ公/.test(names.ja ?? ''),
    );
    for (const { id, names, fromPlaceId, toPlaceId } of gates) {
      const owner = short(id).startsWith('jr-east-') ? 'JR' : 'Tokyu';
      const zones = [fromPlaceId, toPlaceId].map((place) => graph.nodes.get(place)?.place);
      expect(names.ja?.startsWith(owner === 'JR' ? 'JR ' : '東急 '), id).toBe(true);
      expect(names.en?.startsWith(`${owner} `), id).toBe(true);
      expect(names.zh?.startsWith(owner === 'JR' ? 'JR ' : '东急 '), id).toBe(true);
      expect(zones.map((place) => floors.get(place?.levelId ?? 'sk:level:shibuya:none'))).toEqual(
        owner === 'JR' ? ['1F', '1F'] : ['B2F', 'B2F'],
      );
      expect(zones.map((place) => place?.fareZone).toSorted()).toEqual([
        owner === 'JR' ? 'paid:jr-east' : 'paid:tokyu',
        'unpaid',
      ]);
    }
    expect(gates.map(({ id }) => short(id)).toSorted()).toEqual([
      'jr-east-hachiko-exit-gate',
      'jr-east-hachiko-gate',
      'tokyu-hachiko-gate-east',
      'tokyu-hachiko-gate-west',
    ]);
  });

  it('models each lift with its published stops', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator').map(({ id }) => short(id));
    expect(lifts.toSorted()).toMatchInlineSnapshot(`
      [
        "jr-east-lift-a-1f-2f",
        "jr-east-lift-a-2f-3f",
        "jr-east-lift-b-1f-2f",
        "jr-east-lift-c-1f-2f",
        "jr-east-lift-d-2f-3f",
        "jr-east-lift-e-2f-3f",
        "jr-east-lift-f-1f-2f",
        "jr-east-lift-f-2f-3f",
        "keio-west-lift-1f-2f",
        "mark-city-lift-1f-2f",
        "mark-city-lift-2f-4f",
        "stream-lift-1f-3f",
        "tokyo-metro-lift-1f-2f",
        "tokyo-metro-lift-2f-3f",
        "tokyu-lift-1-b2f-1f",
        "tokyu-lift-109-b2f-1f",
        "tokyu-lift-20a-b3f-1f",
        "tokyu-lift-20b-b3f-b2f",
        "tokyu-lift-21-b2f-1f",
        "tokyu-lift-22-b3f-1f",
        "tokyu-lift-23-1f-2f",
        "tokyu-lift-23-2f-3f",
        "tokyu-lift-23-b3f-1f",
        "tokyu-lift-23-street-b3f-1f",
        "tokyu-lift-31-b3f-2f",
        "tokyu-lift-32-1f-2f",
        "tokyu-lift-32-b3f-1f",
        "tokyu-lift-a-b3f-b2f",
        "tokyu-lift-b-b4f-b3f",
        "tokyu-lift-c-b3f-b2f",
        "tokyu-lift-c-b4f-b3f",
        "tokyu-lift-c-b5f-b4f",
        "tokyu-lift-d-b3f-b2f",
        "tokyu-lift-d-b4f-b3f",
        "tokyu-lift-d-b5f-b4f",
        "tokyu-lift-e-b4f-b3f",
        "tokyu-lift-e-b5f-b4f",
        "tokyu-lift-f-b4f-b3f",
        "tokyu-lift-f-b5f-b4f",
      ]
    `);
  });

  it('changes inside the gates only between the lines that share a paid area', () => {
    const table = new Map<string, Set<string>>();
    for (const from of platforms) {
      const routeTo = routesFrom(short(from.id), 'standard');
      for (const to of platforms) {
        if (from.id === to.id) {
          continue;
        }
        const gates = routeTo(short(to.id)).steps.flatMap(
          ({ linkId }) => links.get(linkId)?.gateKind ?? [],
        );
        const key = [group(from.fareZone), group(to.fareZone)].toSorted().join(' ↔ ');
        table.set(key, (table.get(key) ?? new Set()).add(gates.join('+') || 'through'));
      }
    }
    expect(
      Object.fromEntries([...table].map(([pair, gates]) => [pair, [...gates]]).toSorted()),
    ).toEqual({
      'jr-east ↔ jr-east': ['through'],
      'jr-east ↔ keio': ['ticket+ticket'],
      'jr-east ↔ tokyo-metro': ['ticket+ticket'],
      'jr-east ↔ tokyu': ['ticket+ticket'],
      'keio ↔ keio': ['through'],
      'keio ↔ tokyo-metro': ['ticket+ticket'],
      'keio ↔ tokyu': ['ticket+ticket'],
      // The Ginza Line has gates of its own, away from the four lines that Tokyu manages.
      'tokyo-metro ↔ tokyu': ['ticket+ticket'],
      // Den-en-toshi, Hanzomon, Toyoko and Fukutoshin Lines share one paid area over B4F.
      'tokyu ↔ tokyu': ['through'],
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
      const blocks = floorLayout(data, ordinal, data.planNorth)?.blocks.length ?? 0;
      expect(blocks).toBeGreaterThan(0);
      // The street floor has twenty exits; more than a few panels would make the 2D plan unreadable.
      expect(blocks).toBeLessThanOrEqual(ordinal === 0 ? 1 : 4);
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
    // The plans have different dates, so each one carries its own.
    for (const slug of ['jr-east-map', 'keio-map', 'tokyu-map', 'tokyo-metro-map']) {
      const plan = data.sources.find(({ id }) => id === `sk:source:shibuya:${slug}`);
      expect(plan?.sourceDate, slug).toMatch(/^202[56]-\d\d-\d\d$/);
    }
  });

  it.each([
    ['standard', 1560, 0],
    // 27 endpoints reach each other; the thirteen exits without a lift reach nothing.
    ['step_free', 702, 858],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 1560 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(endpoints).toHaveLength(40);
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
              if (a.levelId !== b.levelId && edge.kind !== 'elevator') {
                // The slopes between B2F and B3F are the only other way, and they stay flagged.
                expect(slopes, label).toContain(short(edge.id));
                expect(result.unconfirmedStepFreeCount, label).toBeGreaterThan(0);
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

  it('gives every JR gate a confirmed step-free way to both platforms, as JR states', () => {
    const exits = {
      'jr-east-new-south-gate': 'sakura-stage-exit',
      'jr-east-south-gate': 'jr-west-exit',
      'jr-east-hachiko-gate': 'jr-hachiko-exit',
    };
    for (const [gate, exit] of Object.entries(exits)) {
      for (const platform of ['jr-east-platform-1-2', 'jr-east-platform-3-4']) {
        const route = routesFrom(exit, 'step_free')(platform);
        expect(stepsOf(route, 'gate').map(short), `${exit} → ${platform}`).toEqual([gate]);
        expect(route.unconfirmedStepFreeCount, `${exit} → ${platform}`).toBe(0);
      }
    }
    // The way out does not lead a wheelchair through the exit-only gate, whose width is disputed.
    const out = routesFrom('jr-east-platform-1-2', 'step_free')('jr-hachiko-exit');
    expect(stepsOf(out, 'gate').map(short)).toEqual(['jr-east-hachiko-gate']);
  });

  it('never leaves through a gate that only lets passengers out', () => {
    for (const mode of ['standard', 'step_free'] as const) {
      for (const from of endpoints.filter(({ fareZone }) => fareZone !== 'paid:jr-east')) {
        if (mode === 'step_free' && withoutLift.has(short(from.id))) {
          continue;
        }
        const routeTo = routesFrom(short(from.id), mode);
        for (const to of ['jr-east-platform-1-2', 'jr-east-platform-3-4']) {
          expect(routeTo(to).steps.map(({ linkId }) => short(linkId))).not.toContain(
            'jr-east-hachiko-exit-gate',
          );
        }
      }
    }
  });

  it('models the slopes between B2F and B3F outside the gates, without calling them step-free', () => {
    expect(
      slopes.map((slug) => {
        const link = data.links.find(({ id }) => short(id) === slug);
        const ends = [link?.fromPlaceId, link?.toPlaceId].map(
          (id) =>
            data.places
              .find((place) => place.id === id)
              ?.levelId.split(':')
              .at(-1) ?? null,
        );
        return [
          slug,
          link?.kind,
          link?.ways,
          link?.hasSteps,
          link?.stepFree,
          link?.direction,
          ends,
        ];
      }),
    ).toEqual([
      ['tokyu-slope-west-ramp', 'passage', ['ramp'], false, null, 'both', ['b3f', 'b2f']],
      // The arrow on the plan points up.
      [
        'tokyu-slope-west-walkway',
        'passage',
        ['moving_walkway'],
        false,
        null,
        'forward',
        ['b3f', 'b2f'],
      ],
      ['tokyu-slope-east-ramp', 'passage', ['ramp'], false, null, 'both', ['b3f', 'b2f']],
    ]);
    // On foot the slope is the direct way between the two floors.
    const down = routesFrom('tokyu-exit-b5', 'standard')('tokyu-dogenzaka-hall');
    expect(down.steps.map(({ linkId }) => short(linkId))).toContain('tokyu-slope-west-ramp');
  });

  it('prefers a confirmed lift route to a slope, also from the Ginza to the Den-en-toshi Line', () => {
    const route = routesFrom('tokyo-metro-ginza-platform-1-2', 'step_free')('tokyu-platform-1-2');
    expect(route.unconfirmedStepFreeCount).toBe(0);
    const used = route.steps.map(({ linkId }) => short(linkId));
    expect(slopes.filter((slug) => used.includes(slug))).toEqual([]);
  });

  it('flags the step-free changes that cross a street no operator calls level', () => {
    const flagged = new Set<string>();
    for (const from of platforms) {
      const routeTo = routesFrom(short(from.id), 'step_free');
      for (const to of platforms) {
        if (from.id !== to.id && routeTo(short(to.id)).unconfirmedStepFreeCount > 0) {
          flagged.add([short(from.id), short(to.id)].toSorted().join(' ↔ '));
        }
      }
    }
    expect([...flagged].toSorted()).toMatchInlineSnapshot(`
      [
        "jr-east-platform-1-2 ↔ keio-platform-1-2",
        "jr-east-platform-1-2 ↔ keio-platform-1-arrivals",
        "jr-east-platform-3-4 ↔ keio-platform-1-2",
        "jr-east-platform-3-4 ↔ keio-platform-1-arrivals",
        "keio-platform-1-2 ↔ tokyo-metro-ginza-platform-1-2",
        "keio-platform-1-2 ↔ tokyu-platform-1-2",
        "keio-platform-1-2 ↔ tokyu-platform-3-4",
        "keio-platform-1-2 ↔ tokyu-platform-5-6",
        "keio-platform-1-arrivals ↔ tokyo-metro-ginza-platform-1-2",
        "keio-platform-1-arrivals ↔ tokyu-platform-1-2",
        "keio-platform-1-arrivals ↔ tokyu-platform-3-4",
        "keio-platform-1-arrivals ↔ tokyu-platform-5-6",
      ]
    `);
  });
});
