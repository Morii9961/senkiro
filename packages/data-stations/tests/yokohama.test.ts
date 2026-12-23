import type { StationRouteMode } from '@senkiro/contracts';
import { yokohamaHubDataset as data, yokohamaHub } from '@senkiro/data-stations/yokohama';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { yokohamaHubDataset as barrelData, yokohamaHub as barrelHub } from '../src/index.ts';
import { doorSync, unconfirmedConnections } from '../src/yokohama/unconfirmed.ts';

const stations = [
  'sk:station:kanto:jr-east-yokohama',
  'sk:station:kanto:tokyu-yokohama',
  'sk:station:kanto:yokohama-minatomirai-yokohama',
  'sk:station:kanto:keikyu-yokohama',
  'sk:station:kanto:sotetsu-yokohama',
  'sk:station:kanto:yokohama-subway-yokohama',
] as const;
const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
/** Stairs only on the JR, city and accessibility plans, so it has no step-free route at all. */
const stairsOnly = 'sk:place:yokohama:south-east-exit';
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const short = (id: string) => id.replace(/^sk:(?:link|place|operator:jp):(?:yokohama:)?/, '');

/** Operators whose trains use a platform, found through its lines because one platform has two. */
function operatorsOf(platform: (typeof platforms)[number]) {
  const owners = new Map(data.lines.map(({ id, operatorId }) => [id, operatorId]));
  const lines = platform.tracks?.flatMap(({ services }) => services.map((s) => s.railLineId)) ?? [];
  return [...new Set(lines.map((id) => short(owners.get(id) ?? '?')))];
}

describe('Yokohama Station', () => {
  it('validates both package exports and the six-operator registry', () => {
    expect(barrelHub).toBe(yokohamaHub);
    expect(barrelData).toBe(data);
    expect(yokohamaHub).toEqual({ dataset: data, planNorth: 'x+' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kanto:yokohama',
      stationIds: stations,
      wardOrCity: '横浜市西区',
    });
    expect(
      data.stations.map(({ externalIds, stationCode }) => [externalIds.ksj, stationCode]),
    ).toEqual([
      ['004634,004635', 'JT05'],
      ['004628', 'TY21'],
      ['004629', 'MM01'],
      ['004631', 'KK37'],
      ['004633', 'SO01'],
      ['004636', 'B20'],
    ]);
    expect(data.operators).toHaveLength(6);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B5F', -5],
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['1F', 0],
      ['2F', 1],
    ]);
  });

  it('gives every operator its official tracks on the official floor', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const lines = new Map(data.lines.map((line) => [line.id, line]));
    const served = new Map<string, string[]>();
    for (const { levelId, tracks } of platforms) {
      for (const { number, services } of tracks ?? []) {
        for (const { railLineId } of services) {
          const owner = lines.get(railLineId)?.operatorId.replace('sk:operator:jp:', '') ?? '?';
          const entry = `${floors.get(levelId)} ${number}`;
          served.set(owner, [...new Set([...(served.get(owner) ?? []), entry])].toSorted());
        }
      }
    }
    expect(Object.fromEntries(served)).toEqual({
      'jr-east': ['1F 10', '1F 3', '1F 4', '1F 5', '1F 6', '1F 7', '1F 8', '1F 9'],
      tokyu: ['B5F 2'],
      'yokohama-minatomirai': ['B5F 1'],
      keikyu: ['1F 1', '1F 2'],
      sotetsu: ['2F 1', '2F 2', '2F 3'],
      'yokohama-subway': ['B3F 1', 'B3F 2'],
    });
    // Tokyu manages the through platform, so the Minatomirai Line station holds no place of its own.
    expect(data.places.some(({ stationId }) => stationId === stations[2])).toBe(false);
    // Sotetsu separates alighting from boarding: four platforms for three terminal tracks.
    const sotetsu = platforms.filter(({ stationId }) => stationId === stations[4]);
    expect(sotetsu.map(({ terminus }) => terminus?.end)).toEqual(['x+', 'x+', 'x+', 'x+']);
    const alighting = sotetsu.filter(({ tracks }) =>
      tracks?.every(({ services }) => services.length === 0),
    );
    expect(alighting.map(({ names }) => names.ja)).toEqual([
      '相鉄線 3番のりば（降車専用）',
      '相鉄線 1・2番のりば（降車専用）',
    ]);
  });

  it('records platform doors per track and never claims measured door positions', () => {
    for (const { names, tracks } of platforms) {
      for (const { number, platformDoors } of tracks ?? []) {
        // JR tracks 5–10 have none. No source says whether Sotetsu's alighting faces have any.
        const expected = names.ja?.endsWith('（降車専用）')
          ? undefined
          : names.ja?.startsWith('JR') && Number(number) >= 5
            ? 'none'
            : 'installed';
        expect(platformDoors?.status, `${names.ja} ${number}`).toBe(expected);
        expect(Boolean(platformDoors?.since), `${names.ja} ${number}`).toBe(
          expected === 'installed',
        );
      }
    }
    expect(doorSync.doorSyncAllowed).toBe(false);
    expect(data.places.every(({ geometryConfidence }) => geometryConfidence === 'schematic')).toBe(
      true,
    );
  });

  it('prints passenger-facing platform names with the official track numbers', () => {
    for (const { names, tracks } of platforms) {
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
    }
  });

  it('lists every official gate, with one transfer gate between JR and Keikyu', () => {
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(gates.map(({ id, stepFree }) => [short(id), stepFree]).toSorted()).toEqual([
      ['jr-east-central-north-gate', true],
      ['jr-east-central-south-gate', true],
      ['jr-east-cial-gate', null],
      ['jr-east-north-gate', null],
      ['jr-east-south-gate', true],
      ['jr-keikyu-transfer-gate', true],
      ['keikyu-central-gate', true],
      ['keikyu-north-gate', true],
      ['keikyu-south-gate', null],
      ['sotetsu-1f-gate', true],
      ['sotetsu-2f-gate', true],
      ['sotetsu-gobangai-gate', null],
      ['subway-north-gate', null],
      ['subway-south-gate', true],
      ['tokyu-main-gate', true],
      ['tokyu-south-gate', true],
    ]);
    expect(gates.filter(({ gateKind }) => gateKind === 'transfer').map(({ id }) => id)).toEqual([
      'sk:link:yokohama:jr-keikyu-transfer-gate',
    ]);
    expect(
      Object.fromEntries(
        gates.flatMap(({ id, hoursNote }) => (hoursNote ? [[short(id), hoursNote]] : [])),
      ),
    ).toEqual({
      'jr-east-cial-gate': '07:00–22:30 JST',
      'jr-east-north-gate': '05:35–last train JST',
      'sotetsu-gobangai-gate': '10:00–22:00 JST',
    });
  });

  it('models each lift with its published stops and leaves out the disputed ones', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator').map(({ id }) => short(id));
    expect(lifts).toHaveLength(29);
    expect(lifts.filter((id) => id.startsWith('west-lift-'))).toEqual([
      'west-lift-b3f-b3f-b1f',
      'west-lift-b3f-b1f-1f',
      'west-lift-b1f-b1f-1f',
      'west-lift-north-b1f-1f',
    ]);
    expect(lifts.filter((id) => id.startsWith('north-lift-'))).toEqual([
      'north-lift-b3f-b3f-b2f',
      'north-lift-b3f-b2f-b1f',
    ]);
    expect(lifts.filter((id) => id.startsWith('subway-exit-5-lift-'))).toEqual([
      'subway-exit-5-lift-b2f-b1f',
      'subway-exit-5-lift-b1f-1f',
    ]);
    // JR's North Gate and Keikyu's South Gate lead to stairs and escalators only.
    expect(lifts.some((id) => id.startsWith('jr-east-north-'))).toBe(false);
    expect(lifts.some((id) => id.startsWith('keikyu-south-'))).toBe(false);
    expect(links.get('sk:link:yokohama:joinus-lift-1f-2f')?.hoursNote).toBe('07:00–23:00 JST');
  });

  it('keeps inferred links to the two that no plan draws, and explains every open question', () => {
    const inferred = data.links.filter(({ connection }) => connection === 'inferred');
    expect(inferred.map(({ id }) => short(id)).toSorted()).toEqual([
      'central-passage-cial-floor',
      'gobangai-street-south-west-plaza',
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

  it('changes inside the gates only between JR and Keikyu, and never through a third company', () => {
    const table = new Map<string, Set<string>>();
    for (const from of platforms) {
      const routeTo = findStationRoutesFrom(graph, {
        complexId: data.complex.id,
        fromPlaceId: from.id,
        mode: 'standard',
      });
      for (const to of platforms) {
        for (const a of operatorsOf(from)) {
          for (const b of operatorsOf(to)) {
            if (a === b) {
              continue;
            }
            const gates: string[] = [];
            if (from.id !== to.id) {
              const route = routeTo(to.id);
              if (!route.reachable) {
                throw new Error(`${from.id} → ${to.id}: ${route.reason}`);
              }
              for (const { linkId, toPlaceId } of route.steps) {
                gates.push(
                  ...(links.get(linkId)?.gateKind ? [links.get(linkId)?.gateKind ?? ''] : []),
                );
                const zone = graph.nodes.get(toPlaceId)?.place.fareZone;
                expect(['unpaid', from.fareZone, to.fareZone], `${from.id} → ${to.id}`).toContain(
                  zone,
                );
              }
            }
            const key = [a, b].toSorted().join(' ↔ ');
            table.set(key, (table.get(key) ?? new Set()).add(gates.join('+') || 'through'));
          }
        }
      }
    }
    const outside = ['ticket+ticket'];
    expect(
      Object.fromEntries([...table].map(([pair, gates]) => [pair, [...gates]]).toSorted()),
    ).toEqual({
      'jr-east ↔ keikyu': ['transfer'],
      'jr-east ↔ sotetsu': outside,
      'jr-east ↔ tokyu': outside,
      'jr-east ↔ yokohama-minatomirai': outside,
      'jr-east ↔ yokohama-subway': outside,
      'keikyu ↔ sotetsu': outside,
      'keikyu ↔ tokyu': outside,
      'keikyu ↔ yokohama-minatomirai': outside,
      'keikyu ↔ yokohama-subway': outside,
      'sotetsu ↔ tokyu': outside,
      'sotetsu ↔ yokohama-minatomirai': outside,
      'sotetsu ↔ yokohama-subway': outside,
      'tokyu ↔ yokohama-minatomirai': ['through'],
      'tokyu ↔ yokohama-subway': outside,
      'yokohama-minatomirai ↔ yokohama-subway': outside,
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
    // The 3D home camera faces the plan of the largest floor. From B1F's side every station shows;
    // from 1F's side the B3F subway platform hides the B5F Tokyu one.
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
    ['standard', 342, 0],
    ['step_free', 306, 36],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 342 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(endpoints).toHaveLength(19);
      let routed = 0;
      const gaps: string[] = [];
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
            gaps.push(label);
            expect([from.id, to.id], label).toContain(stairsOnly);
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
            expect(edge.connection, label).toBe('verified');
            expect(['unpaid', from.fareZone, to.fareZone], label).toContain(b.fareZone);
            if (a.fareZone !== b.fareZone) {
              const exterior = a.fareZone === 'unpaid' || b.fareZone === 'unpaid';
              expect(edge, label).toMatchObject({
                kind: 'gate',
                gateKind: exterior ? 'ticket' : 'transfer',
              });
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
          routed += 1;
        }
      }
      expect([routed, gaps.length]).toEqual([expectedRoutes, expectedGaps]);
    },
    60_000,
  );

  it('still joins all twelve platforms step-free when the JOINUS lift is closed', () => {
    const night = buildIndoorGraph({
      ...data,
      links: data.links.filter(({ id }) => id !== 'sk:link:yokohama:joinus-lift-1f-2f'),
    });
    for (const from of platforms) {
      const routeTo = findStationRoutesFrom(night, {
        complexId: data.complex.id,
        fromPlaceId: from.id,
        mode: 'step_free',
        allowInferred: false,
      });
      for (const to of platforms) {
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
