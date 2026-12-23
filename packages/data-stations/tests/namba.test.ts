import type { StationRouteMode } from '@senkiro/contracts';
import { nambaHubDataset as data, nambaHub } from '@senkiro/data-stations/namba';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { nambaHubDataset as barrelData, nambaHub as barrelHub } from '../src/index.ts';
import { doorSync, unconfirmedConnections } from '../src/namba/unconfirmed.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
/** Stairs only on the operator and city plans, so these exits have no step-free route at all. */
const stairsOnly = ['exit-31', 'exit-32'];
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const short = (id: string) => id.replace(/^sk:(?:link|place|operator:jp):(?:namba:)?/, '');
const place = (slug: string) => {
  const found = data.places.find(({ id }) => id === `sk:place:namba:${slug}`);
  if (!found) {
    throw new Error(`No place ${slug}`);
  }
  return found;
};

function routeBetween(from: string, to: string, mode: StationRouteMode = 'standard') {
  const result = findStationRoutesFrom(graph, {
    complexId: data.complex.id,
    fromPlaceId: place(from).id,
    mode,
  })(place(to).id);
  if (!result.reachable) {
    throw new Error(`${from} → ${to}: ${result.reason}`);
  }
  return result.steps.map(({ linkId }) => short(linkId));
}

describe('Namba', () => {
  it('validates both package exports and the five-operator registry', () => {
    expect(barrelHub).toBe(nambaHub);
    expect(barrelData).toBe(data);
    expect(nambaHub).toEqual({ dataset: data, planNorth: 'z-' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kansai:osaka-namba',
      stationIds: data.stations.map(({ id }) => id),
    });
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:kansai:osaka-metro-namba', '007305,007320,007322', 'M20'],
      ['sk:station:kansai:kintetsu-osaka-namba', '007309', 'A01'],
      ['sk:station:kansai:hanshin-osaka-namba', '007308', 'HS-41'],
      ['sk:station:kansai:jr-west-jr-namba', '007321', 'JR-Q17'],
      ['sk:station:jp:ksj-007356', '007356', 'NK01'],
    ]);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
      ['OCAT B1F', -0.5],
      ['1F', 0],
      ['2F', 1],
      ['3F', 2],
    ]);
  });

  it('gives every line its official tracks on the official floor', () => {
    const floors = new Map(data.levels.map(({ id, label }) => [id, label]));
    const served = new Map<string, Set<string>>();
    for (const { levelId, tracks } of platforms) {
      for (const { number, services } of tracks ?? []) {
        for (const { railLineId } of services) {
          const line = railLineId.split(':').at(-1) ?? '?';
          served.set(line, (served.get(line) ?? new Set()).add(`${floors.get(levelId)} ${number}`));
        }
      }
    }
    expect(
      Object.fromEntries([...served].map(([line, tracks]) => [line, [...tracks].toSorted()])),
    ).toEqual({
      'osaka-metro-midosuji': ['B2F 1', 'B2F 2'],
      'osaka-metro-yotsubashi': ['B2F 1', 'B2F 2'],
      'osaka-metro-sennichimae': ['B3F 1', 'B3F 2'],
      'kintetsu-namba': ['B3F 1', 'B3F 2'],
      'hanshin-namba': ['B3F 3'],
      'jr-west-yamatoji': ['B2F 1', 'B2F 2', 'B2F 3', 'B2F 4'],
      'ksj-c22da2867a': ['3F 0', '3F 1', '3F 2', '3F 3', '3F 4'],
      'ksj-fbd393afc0': ['3F 5', '3F 6', '3F 7', '3F 8', '3F 9'],
      'ksj-ab14f6ce36': ['3F 5', '3F 6', '3F 7', '3F 8', '3F 9'],
    });
    // Kintetsu manages the shared station, so the Hanshin station holds no place of its own.
    const hanshin = 'sk:station:kansai:hanshin-osaka-namba';
    expect(data.places.some(({ stationId }) => stationId === hanshin)).toBe(false);
    // Nankai is a bay terminal; JR Namba is a dead end built as a through station.
    const terminal = platforms.filter(({ terminus }) => terminus).map(({ id }) => short(id));
    expect(terminal).toHaveLength(9);
    expect(terminal.every((id) => id.startsWith('nankai-platform-'))).toBe(true);
  });

  it('records platform doors per track and never claims measured door positions', () => {
    const since = platforms.flatMap(({ id, tracks }) =>
      (tracks ?? []).flatMap(({ number, platformDoors }) =>
        platformDoors ? [[short(id), number, platformDoors.status, platformDoors.since]] : [],
      ),
    );
    expect(since).toEqual([
      ['midosuji-platform-1', '1', 'installed', '2022-03-05'],
      ['midosuji-platform-2', '2', 'installed', '2022-03-05'],
      ['yotsubashi-platform-1-2', '1', 'installed', '2024-10-03'],
      ['yotsubashi-platform-1-2', '2', 'installed', '2024-10-03'],
      ['sennichimae-platform-1-2', '1', 'installed', '2014-10-11'],
      ['sennichimae-platform-1-2', '2', 'installed', '2014-10-11'],
      ['nankai-platform-1-2', '1', 'installed', '2019-03-16'],
    ]);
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

  it('lists every official gate, all of them ticket gates', () => {
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(gates.every(({ gateKind }) => gateKind === 'ticket')).toBe(true);
    expect(
      gates.map(({ id, stepFree, direction }) => [short(id), stepFree, direction]).toSorted(),
    ).toEqual([
      ['jr-gate', true, 'both'],
      ['kintetsu-east-gate', null, 'both'],
      ['kintetsu-west-gate', true, 'both'],
      ['midosuji-middle-gate', true, 'both'],
      ['midosuji-north-east-gate', true, 'both'],
      ['midosuji-north-west-gate', true, 'forward'],
      ['midosuji-south-north-gate', true, 'forward'],
      ['midosuji-south-south-gate', true, 'forward'],
      ['nankai-central-gate', null, 'both'],
      ['nankai-north-gate', true, 'both'],
      ['nankai-south-gate', null, 'both'],
      ['sennichimae-east-gate', null, 'both'],
      ['sennichimae-west-gate', true, 'both'],
      ['yotsubashi-north-gate', true, 'both'],
      ['yotsubashi-south-gate', null, 'both'],
    ]);
    // One-way gates run outward at the north west and south-south, inward at the south-north.
    expect(links.get('sk:link:namba:midosuji-north-west-gate')?.fromPlaceId).toBe(
      place('midosuji-north-hall').id,
    );
    expect(links.get('sk:link:namba:midosuji-south-north-gate')?.toPlaceId).toBe(
      place('midosuji-south-hall').id,
    );
    expect(links.get('sk:link:namba:midosuji-south-south-gate')?.fromPlaceId).toBe(
      place('midosuji-south-hall').id,
    );
    expect(links.get('sk:link:namba:nankai-south-gate')?.hoursNote).toBe('07:00–23:30 JST');
  });

  it('models the numbered lifts with their published stops and hours', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator');
    expect(lifts.map(({ id }) => short(id)).toSorted()).toEqual([
      'exit-1-lift-b1f-1f',
      'exit-10-lift-b1f-1f',
      'exit-13-lift-b1f-1f',
      'exit-15-b-lift-b1f-1f',
      'exit-22-lift-b1f-1f',
      'exit-24-lift-b1f-1f',
      'exit-26-b-lift-b1f-1f',
      'exit-30-lift-b1f-1f',
      'hanshin-3-lift-b3f-b2f',
      'jr-lift-32-b2f-ocat-b1f',
      'jr-lift-33-b2f-ocat-b1f',
      'kintetsu-1-2-lift-b3f-b2f',
      'midosuji-1-sennichimae-lift-b3f-b2f',
      'midosuji-lift-10-b2f-b1f',
      'midosuji-lift-16-b2f-b1f',
      'midosuji-lift-17-b2f-b1f',
      'midosuji-lift-9-b2f-b1f',
      'nankai-direct-lift-1f-3f',
      'nankai-lift-1-1f-2f',
      'nankai-lift-1-2f-3f',
      'nankai-lift-6-b1f-1f',
      'ocat-lift-b1f-ocat-b1f',
      'ocat-lift-ocat-b1f-1f',
      'sennichimae-east-lift-b3f-b2f',
      'sennichimae-west-lift-b3f-b2f',
      'west-gates-lift-b2f-b1f',
      'yotsubashi-platform-lift-b2f-b1f',
      'yotsubashi-sennichimae-lift-b2f-b1f',
    ]);
    expect(
      Object.fromEntries(
        lifts.flatMap(({ id, hoursNote }) => (hoursNote ? [[short(id), hoursNote]] : [])),
      ),
    ).toEqual({
      'exit-10-lift-b1f-1f': '05:00–24:00 JST',
      'exit-13-lift-b1f-1f': '05:00–24:00 JST',
      'exit-22-lift-b1f-1f': '07:30–20:00 JST',
      'exit-24-lift-b1f-1f': '08:00–20:00 JST',
    });
  });

  it('has no inferred link and explains every open question with a listed source', () => {
    expect(data.links.filter(({ connection }) => connection === 'inferred')).toEqual([]);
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

  it('changes inside the gates only within Osaka Metro and between Kintetsu and Hanshin', () => {
    const table = new Map<string, Set<string>>();
    const owner = (zone: string) => zone.replace('paid:', '');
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
        const key = [...new Set([from.fareZone, to.fareZone].map(owner))].toSorted().join(' ↔ ');
        table.set(key, (table.get(key) ?? new Set()).add(gates.join('+') || 'inside'));
      }
    }
    const outside = ['ticket+ticket'];
    expect(
      Object.fromEntries([...table].map(([pair, gates]) => [pair, [...gates]]).toSorted()),
    ).toEqual({
      'jr-west': ['inside'],
      'jr-west ↔ kintetsu': outside,
      'jr-west ↔ nankai': outside,
      'jr-west ↔ osaka-metro': outside,
      kintetsu: ['inside'],
      'kintetsu ↔ nankai': outside,
      'kintetsu ↔ osaka-metro': outside,
      nankai: ['inside'],
      'nankai ↔ osaka-metro': outside,
      'osaka-metro': ['inside'],
    });
  });

  it('follows the step-free transfers the city surveyed', () => {
    const devices = (from: string, to: string) =>
      routeBetween(from, to, 'step_free').filter(
        (id) => /lift|gate$/.test(id) && !/approach/.test(id),
      );
    expect(devices('midosuji-platform-1', 'sennichimae-platform-1-2')).toEqual([
      'midosuji-1-sennichimae-lift-b3f-b2f',
    ]);
    expect(devices('midosuji-platform-2', 'sennichimae-platform-1-2')).toEqual([
      'sennichimae-east-lift-b3f-b2f',
    ]);
    expect(devices('sennichimae-platform-1-2', 'yotsubashi-platform-1-2')).toEqual([
      'sennichimae-west-lift-b3f-b2f',
      'yotsubashi-sennichimae-lift-b2f-b1f',
      'yotsubashi-platform-lift-b2f-b1f',
    ]);
    expect(devices('midosuji-platform-1', 'nankai-platform-5-6')).toEqual([
      'midosuji-lift-17-b2f-b1f',
      'midosuji-middle-gate',
      'nankai-lift-6-b1f-1f',
      'nankai-direct-lift-1f-3f',
      'nankai-north-gate',
    ]);
    expect(devices('nankai-platform-3-4', 'kintetsu-platform-1-2')).toEqual([
      'nankai-north-gate',
      'nankai-direct-lift-1f-3f',
      'nankai-lift-6-b1f-1f',
      'west-gates-lift-b2f-b1f',
      'kintetsu-west-gate',
      'kintetsu-1-2-lift-b3f-b2f',
    ]);
    expect(devices('yotsubashi-platform-1-2', 'jr-platform-3-4')).toEqual([
      'yotsubashi-platform-lift-b2f-b1f',
      'yotsubashi-north-gate',
      'ocat-lift-b1f-ocat-b1f',
      'jr-gate',
      'jr-lift-32-b2f-ocat-b1f',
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
          Math.min(a.x1, b.x1) > Math.max(a.x0, b.x0) &&
          Math.min(a.z1, b.z1) > Math.max(a.z0, b.z0)
        ) {
          throw new Error(`Overlapping footprints: ${a.id} and ${b.id}`);
        }
      }
    }
    for (const { ordinal } of data.levels) {
      const blocks = floorLayout(data, ordinal, data.planNorth)?.blocks.length ?? 0;
      expect(blocks).toBeGreaterThan(0);
      expect(blocks).toBeLessThanOrEqual(11); // More would fall back to a single row of panels.
    }
    // The 3D home camera faces the plan of the largest floor.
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
    ['standard', 930, 0],
    ['step_free', 812, 118],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 930 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(platforms).toHaveLength(17);
      expect(endpoints).toHaveLength(31);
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
              [short(from.id), short(to.id)].some((id) => stairsOnly.includes(id)),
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
            expect(['unpaid', from.fareZone, to.fareZone], label).toContain(b.fareZone);
            if (a.fareZone !== b.fareZone) {
              expect(edge.kind, label).toBe('gate');
            }
            if (edge.direction === 'forward') {
              expect(edge.fromPlaceId, label).toBe(a.id);
            }
            if (mode === 'step_free') {
              const unknown = ['sennichimae-east-gate', 'kintetsu-east-gate'];
              expect(edge.stepFree, label).toBe(unknown.includes(short(edge.id)) ? null : true);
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

  it('joins all platforms and lift exits step-free without the two unconfirmed east gates', () => {
    const confirmed = buildIndoorGraph({
      ...data,
      links: data.links.filter(({ kind, stepFree }) => kind !== 'gate' || stepFree),
    });
    const reachable = endpoints.filter(({ id }) => !stairsOnly.includes(short(id)));
    for (const from of reachable) {
      const routeTo = findStationRoutesFrom(confirmed, {
        complexId: data.complex.id,
        fromPlaceId: from.id,
        mode: 'step_free',
      });
      for (const to of reachable) {
        if (from.id !== to.id) {
          expect(routeTo(to.id), `${from.id} → ${to.id}`).toMatchObject({
            reachable: true,
            unconfirmedStepFreeCount: 0,
          });
        }
      }
    }
  });
});
