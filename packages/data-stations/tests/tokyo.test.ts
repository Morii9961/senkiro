import type { StationRouteMode } from '@senkiro/contracts';
import { tokyoHubDataset as data, tokyoHub } from '@senkiro/data-stations/tokyo';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { tokyoHubDataset as barrelData, tokyoHub as barrelHub } from '../src/index.ts';
import { doorSync, unconfirmedConnections } from '../src/tokyo/unconfirmed.ts';

const stations = [
  'sk:station:kanto:jr-east-tokyo',
  'sk:station:kanto:jr-central-tokyo',
  'sk:station:kanto:tokyo-metro-tokyo',
  'sk:station:kanto:tokyo-metro-otemachi',
  'sk:station:kanto:toei-otemachi',
] as const;
const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
/** Two Keiyo Line exits with stairs only on the JR East plan, so they have no step-free route at all. */
const stairsOnly = [
  'sk:place:tokyo:marunouchi-3-chome-east-exit',
  'sk:place:tokyo:marunouchi-3-chome-west-exit',
];
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const short = (id: string) => id.replace(/^sk:(?:link|place):tokyo:/, '');
/** `jr-east-platform-1-2` → `jr-east`; the two Marunouchi Line stations stay apart. */
const lineOf = ({ id, stationId }: (typeof platforms)[number]) =>
  short(id).replace(/-platform.*$/, '') +
  (short(id).startsWith('tokyo-metro-marunouchi')
    ? ` (${stationId?.replace('sk:station:kanto:tokyo-metro-', '')})`
    : '');
/** JR East has two paid areas, one of them for the Shinkansen. They count as one company. */
const company = (zone: string | undefined) => zone?.replace('jr-east-shinkansen', 'jr-east');
const allowedZones = (...ends: { fareZone: string }[]) => [
  'unpaid',
  ...ends.map(({ fareZone }) => company(fareZone)),
];

describe('Tokyo and Otemachi stations', () => {
  it('validates both package exports and the registry of five stations', () => {
    expect(barrelHub).toBe(tokyoHub);
    expect(barrelData).toBe(data);
    expect(tokyoHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kanto:tokyo',
      stationIds: stations,
      wardOrCity: '東京都千代田区',
    });
    expect(data.stations.map(({ id, externalIds }) => [id, externalIds.ksj])).toEqual([
      [stations[0], '003770,003766,003785,003760,003769'],
      [stations[1], '003768'],
      [stations[2], '003758'],
      [stations[3], '003717,003738,003730,003719'],
      [stations[4], '003742'],
    ]);
    expect(data.operators).toHaveLength(4);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B5F', -5],
      ['B4F', -4],
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['1F', 0],
      ['M2F', 1],
      ['2F', 2],
    ]);
  });

  it('gives every station its official tracks on the official floor', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const served: Record<string, string[]> = {};
    for (const { levelId, stationId, tracks } of platforms) {
      const key = `${stationId?.replace('sk:station:kanto:', '')} ${floors.get(levelId)}`;
      served[key] = [
        ...(served[key] ?? []),
        ...(tracks ?? []).map(({ number }) => number),
      ].toSorted((a, b) => Number(a) - Number(b));
    }
    expect(served).toEqual({
      'jr-east-tokyo 2F': [
        '1',
        '2',
        '3',
        '4',
        '5',
        '6',
        '7',
        '8',
        '9',
        '10',
        '20',
        '21',
        '22',
        '23',
      ],
      'jr-east-tokyo B5F': ['1', '2', '3', '4'],
      'jr-east-tokyo B4F': ['1', '2', '3', '4'],
      'jr-central-tokyo 2F': ['14', '15', '16', '17', '18', '19'],
      'tokyo-metro-tokyo B2F': ['1', '2'],
      'tokyo-metro-otemachi B1F': ['1', '2'],
      'tokyo-metro-otemachi B3F': ['3', '4'],
      'tokyo-metro-otemachi B2F': ['5', '6'],
      'tokyo-metro-otemachi B4F': ['7', '8'],
      'toei-otemachi B2F': ['1', '2'],
    });
  });

  it('records platform doors per track and never claims measured door positions', () => {
    const doors: Record<string, string[]> = {};
    for (const { names, tracks } of platforms) {
      for (const { number, platformDoors } of tracks ?? []) {
        const status = platformDoors?.status ?? 'not stated';
        doors[status] = [...(doors[status] ?? []), `${names.ja?.split(' ')[0]} ${number}`];
      }
    }
    expect(doors.planned?.toSorted()).toEqual(
      ['20', '21', '22', '23'].map((number) => `JR東日本 ${number}`),
    );
    expect(doors['not stated']?.every((entry) => entry.startsWith('JR東日本'))).toBe(true);
    expect(doors['not stated']).toHaveLength(14);
    expect(doors.installed?.filter((entry) => entry.startsWith('JR東日本'))).toEqual([
      'JR東日本 3',
      'JR東日本 4',
      'JR東日本 5',
      'JR東日本 6',
    ]);
    expect(doors.installed).toHaveLength(22);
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

  it('lists every modelled gate, and transfer gates only between the three JR paid areas', () => {
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    const listed = (kind: string) =>
      gates
        .filter(({ gateKind }) => gateKind === kind)
        .map(({ id, stepFree }) => [short(id), stepFree])
        .toSorted();
    expect(listed('transfer')).toEqual([
      ['jr-central-central-transfer-gate', null],
      ['jr-central-south-transfer-gate', true],
      ['jr-east-shinkansen-north-transfer-gate', true],
      ['jr-east-shinkansen-south-transfer-gate', true],
      ['shinkansen-north-transfer-gate', null],
      ['shinkansen-south-transfer-gate', null],
    ]);
    expect(listed('ticket')).toEqual([
      ['jr-central-nihonbashi-gate', null],
      ['jr-central-yaesu-central-north-gate', null],
      ['jr-central-yaesu-central-south-gate', true],
      ['jr-central-yaesu-north-gate', null],
      ['jr-central-yaesu-south-gate', null],
      ['jr-east-gransta-north-gate', true],
      ['jr-east-keiyo-marunouchi-gate', true],
      ['jr-east-keiyo-yaesu-gate', true],
      ['jr-east-marunouchi-central-gate', true],
      ['jr-east-marunouchi-north-gate', true],
      ['jr-east-marunouchi-south-gate', true],
      ['jr-east-marunouchi-underground-central-gate', true],
      ['jr-east-marunouchi-underground-north-gate', true],
      ['jr-east-marunouchi-underground-south-gate', true],
      ['jr-east-shinkansen-nihonbashi-gate', null],
      ['jr-east-yaesu-central-gate', true],
      ['jr-east-yaesu-north-gate', true],
      ['jr-east-yaesu-south-gate', true],
      ['jr-east-yaesu-underground-central-gate', true],
      ['otemachi-2-chome-gate', true],
      ['otemachi-hibiya-dori-east-gate', true],
      ['otemachi-hibiya-dori-gate', true],
      ['otemachi-kamakurabashi-gate', null],
      ['otemachi-kandabashi-gate', null],
      ['otemachi-kokyo-gate', true],
      ['otemachi-otemon-gate', true],
      ['otemachi-sankei-gate', true],
      ['otemachi-tozai-central-gate', true],
      ['otemachi-tozai-east-gate', null],
      ['otemachi-tozai-west-crossing-gate', true],
      ['otemachi-tozai-west-gate', true],
      ['otemachi-tozai-west-naka-dori-gate', true],
      ['toei-otemachi-central-gate', null],
      ['toei-otemachi-north-gate', null],
      ['toei-otemachi-south-gate', true],
      ['tokyo-metro-tokyo-central-gate', true],
      ['tokyo-metro-tokyo-north-gate', null],
    ]);
    expect(
      gates.flatMap(({ id, hoursNote }) => (hoursNote ? [[short(id), hoursNote]] : [])),
    ).toEqual([['toei-otemachi-central-gate', '07:00–20:00 JST']]);
  });

  it('gives every platform a lift except the one the plans leave out', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator');
    expect(lifts).toHaveLength(63);
    const landings = new Set(
      lifts.flatMap(({ fromPlaceId, toPlaceId }) => [fromPlaceId, toPlaceId]),
    );
    const served = new Set(
      data.links.flatMap(({ kind, fromPlaceId: a, toPlaceId: b }) =>
        kind === 'passage' && (landings.has(a) || landings.has(b)) ? [a, b] : [],
      ),
    );
    expect(platforms.filter(({ id }) => !served.has(id)).map(({ id }) => short(id))).toEqual([
      'tokyo-metro-marunouchi-platform-2',
    ]);
  });

  it('keeps inferred links to four pavements, and explains every open question', () => {
    const inferred = data.links.filter(({ connection }) => connection === 'inferred');
    expect(inferred.map(({ id }) => short(id)).toSorted()).toEqual([
      'forecourt-forum-exit',
      'otemachi-exit-a5-e1-street',
      'otemachi-exit-d6-street',
      'otemachi-exit-d7-street',
    ]);
    for (const { stepFree, provenance } of inferred) {
      expect(stepFree).toBeNull();
      expect(provenance.note).toBeTruthy();
    }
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

  it('changes inside the gates only within one company or between the JR companies', () => {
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
        const key = gates.join('+') || 'inside';
        const pair = [lineOf(from), lineOf(to)].toSorted().join(' ↔ ');
        table.set(key, (table.get(key) ?? new Set()).add(pair));
      }
    }
    const pairs = (lines: string[]) =>
      lines.flatMap((a, i) => lines.slice(i + 1).map((b) => [a, b].toSorted().join(' ↔ ')));
    const conventional = ['jr-east', 'jr-east-sobu', 'jr-east-keiyo'];
    const otemachi = ['chiyoda', 'hanzomon', 'marunouchi (otemachi)', 'tozai'].map(
      (line) => `tokyo-metro-${line}`,
    );
    const sameLine = ['jr-central', 'jr-east-shinkansen', ...conventional, otemachi[2]].map(
      (line) => `${line} ↔ ${line}`,
    );
    expect([...(table.get('inside') ?? [])].toSorted()).toEqual(
      [...sameLine, ...pairs(conventional), ...pairs(otemachi)].toSorted(),
    );
    expect([...(table.get('transfer') ?? [])].toSorted()).toEqual(
      ['jr-central', 'jr-east-shinkansen']
        .flatMap((bullet) => conventional.map((line) => [bullet, line].toSorted().join(' ↔ ')))
        .concat('jr-central ↔ jr-east-shinkansen')
        .toSorted(),
    );
    // Everything else leaves one operator and enters the other: exactly two ticket gates.
    const all = pairs([
      'jr-central',
      'jr-east-shinkansen',
      ...conventional,
      ...otemachi,
      'tokyo-metro-marunouchi (tokyo)',
      'toei-mita',
    ]);
    expect([...table.keys()].toSorted()).toEqual(['inside', 'ticket+ticket', 'transfer']);
    expect(table.get('ticket+ticket')?.size).toBe(
      all.length - pairs(conventional).length - pairs(otemachi).length - 7,
    );
  });

  it('partitions every deck without overlap and names everything once per language', () => {
    const rectangles = data.places.flatMap(({ id, levelId, footprint }) =>
      footprint.map((bounds) => ({ id, levelId, ...bounds })),
    );
    for (const [i, a] of rectangles.entries()) {
      for (const b of rectangles.slice(i + 1)) {
        if (
          a.levelId === b.levelId &&
          Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) &&
          Math.min(a.z1, b.z1) > Math.max(a.z0, b.z0)
        ) {
          throw new Error(`Overlapping footprints: ${a.id} and ${b.id}`);
        }
      }
    }
    for (const { ordinal } of data.levels) {
      expect(floorLayout(data, ordinal, data.planNorth)?.blocks.length).toBeGreaterThan(0);
    }
    // The 3D home camera faces the plan of the largest floor: B1F, the one that joins both stations.
    const floorArea = new Map<string, number>();
    for (const { levelId, x0, x1, z0, z1 } of rectangles) {
      floorArea.set(levelId, (floorArea.get(levelId) ?? 0) + (x1 - x0) * (z1 - z0));
    }
    const [largest] = [...floorArea].toSorted(([, a], [, b]) => b - a);
    expect(data.levels.find(({ id }) => id === largest?.[0])?.ordinal).toBe(-1);
    const facilities = [...data.places, ...data.links];
    for (const locale of ['zh', 'ja', 'en'] as const) {
      const names = facilities.map(({ names }) => names[locale]);
      expect(names.every((name) => name?.trim())).toBe(true);
      expect(new Set(names).size).toBe(facilities.length);
    }
  });

  it.each([
    ['standard', 1980, 0],
    ['step_free', 1806, 174],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 1980 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(endpoints).toHaveLength(45);
      let routed = 0;
      let gaps = 0;
      for (const from of endpoints) {
        const routeTo = findStationRoutesFrom(graph, {
          complexId: data.complex.id,
          fromPlaceId: from.id,
          mode,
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
              stairsOnly.some((id) => id === from.id || id === to.id),
              label,
            ).toBe(true);
            continue;
          }
          expect(result, label).toMatchObject({ distanceMeters: null, durationMinutes: null });
          const allowed = allowedZones(from, to);
          let at = from.id;
          for (const step of result.steps) {
            const edge = links.get(step.linkId);
            const a = graph.nodes.get(step.fromPlaceId)?.place;
            const b = graph.nodes.get(step.toPlaceId)?.place;
            if (!edge || !a || !b || a.id !== at) {
              throw new Error(`Missing or discontinuous edge ${step.linkId}: ${label}`);
            }
            if (!allowed.includes(company(b.fareZone))) {
              throw new Error(`Through the paid area of a third company at ${b.id}: ${label}`);
            }
            if (a.fareZone !== b.fareZone) {
              const exterior = a.fareZone === 'unpaid' || b.fareZone === 'unpaid';
              expect(edge, label).toMatchObject({
                kind: 'gate',
                gateKind: exterior ? 'ticket' : 'transfer',
              });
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
          routed += 1;
        }
      }
      expect([routed, gaps]).toEqual([expectedRoutes, expectedGaps]);
    },
    60_000,
  );

  it('needs no unknown step between JR conventional lines, the Marunouchi Line at Tokyo and Tozai', () => {
    const recommended = platforms.filter((platform) =>
      ['jr-east', 'jr-east-sobu', 'tokyo-metro-marunouchi (tokyo)', 'tokyo-metro-tozai'].includes(
        lineOf(platform),
      ),
    );
    expect(recommended).toHaveLength(9);
    for (const from of recommended) {
      const routeTo = findStationRoutesFrom(graph, {
        complexId: data.complex.id,
        fromPlaceId: from.id,
        mode: 'step_free',
        allowInferred: false,
      });
      for (const to of recommended) {
        if (from.id !== to.id) {
          expect(routeTo(to.id), `${from.id} → ${to.id}`).toMatchObject({
            reachable: true,
            unconfirmedStepFreeCount: 0,
            inferredLinkCount: 0,
          });
        }
      }
    }
  });
});
