import type { StationRouteMode } from '@senkiro/contracts';
import { sannomiyaHubDataset as data, sannomiyaHub } from '@senkiro/data-stations/sannomiya';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { sannomiyaHubDataset as barrelData, sannomiyaHub as barrelHub } from '../src/index.ts';
import { doorSync, unconfirmedConnections } from '../src/sannomiya/unconfirmed.ts';

const platforms = data.places.filter(({ kind }) => kind === 'platform');
const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
/** Stairs only on the operators' plans, so these exits have no step-free route at all. */
const stairsOnly = ['seishin-west-1', 'kaigan-3'];
/** Ways whose level course no source confirms from end to end. */
const unknownStepFree = ['hankyu-west-east-street', 'santica-kaigan', 'subway-passage-santica'];
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));
const short = (id: string) => id.replace(/^sk:(?:link|place|operator:jp):(?:sannomiya:)?/, '');
const place = (slug: string) => {
  const found = data.places.find(({ id }) => id === `sk:place:sannomiya:${slug}`);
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

describe('Sannomiya', () => {
  it('validates both package exports and the six-station registry', () => {
    expect(barrelHub).toBe(sannomiyaHub);
    expect(barrelData).toBe(data);
    expect(sannomiyaHub).toEqual({ dataset: data, planNorth: 'z-' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kansai:kobe-sannomiya',
      stationIds: data.stations.map(({ id }) => id),
    });
    expect(
      data.stations.map(({ id, externalIds, stationCode }) => [id, externalIds.ksj, stationCode]),
    ).toEqual([
      ['sk:station:kansai:jr-west-sannomiya', '007105', 'JR-A61'],
      ['sk:station:kansai:hankyu-kobe-sannomiya', '007120,007121', 'HK-16'],
      ['sk:station:kansai:hanshin-kobe-sannomiya', '007116', 'HS-32'],
      ['sk:station:jp:ksj-007115', '007115', 'S03'],
      ['sk:station:jp:ksj-007139', '007139', 'K01'],
      ['sk:station:jp:ksj-007108', '007108', 'P01'],
    ]);
    expect(data.levels.map(({ label, ordinal }) => [label, ordinal])).toEqual([
      ['B3F', -3],
      ['B2F', -2],
      ['B1F', -1],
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
      'jr-west-kobe': ['3F 1', '3F 2', '3F 3', '3F 4'],
      'hankyu-kobe': ['3F 3', '3F 4'],
      'hankyu-kobe-kosoku': ['3F 1', '3F 2'],
      'hanshin-main': ['B2F 1', 'B2F 2', 'B2F 3'],
      'ksj-9b7979b8db': ['B2F 1', 'B3F 2'],
      'ksj-6a3e0a4224': ['B2F 1', 'B2F 2'],
      'ksj-382a76fa53': ['3F 1', '3F 2'],
    });
    // Every track ends at these two. Hanshin track 2 ends too, but its platform also has track 1.
    const terminal = platforms.filter(({ terminus }) => terminus).map(({ id }) => short(id));
    expect(terminal).toEqual(['kaigan-platform-1-2', 'port-liner-platform-1-2']);
  });

  it('records platform doors per track and never claims measured door positions', () => {
    const since = platforms.flatMap(({ id, tracks }) =>
      (tracks ?? []).flatMap(({ number, platformDoors }) =>
        platformDoors ? [[short(id), number, platformDoors.status, platformDoors.since]] : [],
      ),
    );
    expect(since).toEqual([
      ['jr-platform-1-2', '1', 'installed', '2023-05-27'],
      ['jr-platform-1-2', '2', 'installed', '2019-11-22'],
      ['jr-platform-3-4', '3', 'installed', '2019-10-20'],
      ['jr-platform-3-4', '4', 'installed', '2022-12-20'],
      ['hankyu-platform-3-4', '4', 'installed', '2021-02-20'],
      ['hankyu-platform-3-4', '3', 'installed', '2020-11-07'],
      ['hankyu-platform-1-2', '2', 'installed', '2020-10-10'],
      ['hankyu-platform-1-2', '1', 'installed', '2020-12-26'],
      ['hanshin-platform-1-2', '1', 'installed', '2021-02-11'],
      ['hanshin-platform-1-2', '2', 'installed', '2022-03-28'],
      ['hanshin-platform-3', '3', 'installed', '2021-02-11'],
      ['seishin-platform-1', '1', 'installed', '2018-03-03'],
      ['seishin-platform-2', '2', 'installed', '2018-03-03'],
      ['port-liner-platform-1-2', '1', 'installed', '1981-02-05'],
      ['port-liner-platform-1-2', '2', 'installed', '1981-02-05'],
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

  it('lists every official gate, all of them ticket gates', () => {
    const gates = data.links.filter(({ kind }) => kind === 'gate');
    expect(gates.every(({ gateKind }) => gateKind === 'ticket')).toBe(true);
    expect(gates.every(({ direction }) => direction === 'both')).toBe(true);
    expect(gates.map(({ id, stepFree }) => [short(id), stepFree]).toSorted()).toEqual([
      ['hankyu-east-gate', true],
      ['hankyu-west-gate', null],
      ['hanshin-east-gate', true],
      ['hanshin-west-gate', true],
      ['jr-central-gate', true],
      ['jr-east-gate', null],
      ['jr-west-gate', null],
      ['kaigan-gate', true],
      ['port-liner-gate', true],
      ['seishin-east-gate', true],
      ['seishin-west-gate', true],
    ]);
  });

  it('models the numbered lifts with their published stops and hours', () => {
    const lifts = data.links.filter(({ kind }) => kind === 'elevator');
    expect(lifts.map(({ id }) => short(id)).toSorted()).toEqual([
      'hankyu-1-2-lift-2f-3f',
      'hankyu-3-4-lift-2f-3f',
      'hankyu-building-lift-1f-2f',
      'hankyu-building-lift-b1f-1f',
      'hanshin-1-2-lift-b2f-b1f',
      'hanshin-3-lift-b2f-b1f',
      'hanshin-east-lift-b1f-1f',
      'hanshin-west-lift-b2f-b1f',
      'jr-1-2-lift-1f-3f',
      'jr-3-4-lift-1f-3f',
      'kaigan-1-lift-b1f-1f',
      'kaigan-lift-b2f-b1f',
      'kotsu-lift-1f-2f',
      'kotsu-lift-b1f-1f',
      'port-liner-lift-1f-2f',
      'port-liner-lift-b1f-1f',
      'port-liner-platform-lift-2f-3f',
      'seishin-east-3-lift-b1f-1f',
      'seishin-east-7-lift-b1f-1f',
      'seishin-east-8-lift-b1f-1f',
      'seishin-east-lift-b2f-b1f',
      'seishin-east-lift-b3f-b2f',
      'seishin-west-lift-b2f-b1f',
      'seishin-west-lift-b3f-b2f',
    ]);
    expect(
      Object.fromEntries(
        data.links.flatMap(({ id, hoursNote }) => (hoursNote ? [[short(id), hoursNote]] : [])),
      ),
    ).toEqual({
      'hanshin-east-lift-b1f-1f': '04:35–24:55 JST',
      'kotsu-basement-escalator': '06:00–24:00 JST',
      'kotsu-lift-1f-2f': '07:00–23:00 JST',
      'kotsu-lift-b1f-1f': '07:00–23:00 JST',
      'port-liner-basement-escalator': '07:00–23:00 JST',
      'port-liner-lift-1f-2f': '04:35–24:55 JST',
      'port-liner-lift-b1f-1f': '04:35–24:55 JST',
      'seishin-east-7-lift-b1f-1f': '09:30–23:30 JST',
    });
  });

  it('infers only the street beside Hankyu and explains every open question with a listed source', () => {
    const inferred = data.links.filter(({ connection }) => connection === 'inferred');
    expect(inferred.map(({ id }) => short(id))).toEqual(['hankyu-west-east-street']);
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

  it('always changes operator, and between the two subway stations, outside the gates', () => {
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
    const owners = [
      'hankyu',
      'hanshin',
      'jr-west',
      'kobe-subway',
      'kobe-subway-kaigan',
      'port-liner',
    ];
    const expected = new Map<string, string[]>();
    for (const [i, a] of owners.entries()) {
      for (const b of owners.slice(i + 1)) {
        expected.set(`${a} ↔ ${b}`, ['ticket+ticket']);
      }
    }
    for (const single of ['hankyu', 'hanshin', 'jr-west', 'kobe-subway']) {
      expected.set(single, ['inside']);
    }
    expect([...table].map(([pair, gates]) => [pair, [...gates]]).toSorted()).toEqual(
      [...expected].toSorted(),
    );
  });

  it('follows the step-free routes drawn by the operators and the city', () => {
    const devices = (from: string, to: string) =>
      routeBetween(from, to, 'step_free').filter(
        (id) => /lift|gate$/.test(id) && !/approach/.test(id),
      );
    expect(devices('jr-platform-1-2', 'hankyu-platform-3-4')).toEqual([
      'jr-1-2-lift-1f-3f',
      'jr-central-gate',
      'hankyu-building-lift-1f-2f',
      'hankyu-east-gate',
      'hankyu-3-4-lift-2f-3f',
    ]);
    expect(devices('jr-platform-3-4', 'port-liner-platform-1-2')).toEqual([
      'jr-3-4-lift-1f-3f',
      'jr-central-gate',
      'port-liner-lift-1f-2f',
      'port-liner-gate',
      'port-liner-platform-lift-2f-3f',
    ]);
    expect(devices('hankyu-platform-1-2', 'seishin-platform-1')).toEqual([
      'hankyu-1-2-lift-2f-3f',
      'hankyu-east-gate',
      'hankyu-building-lift-1f-2f',
      'hankyu-building-lift-b1f-1f',
      'seishin-east-gate',
      'seishin-east-lift-b2f-b1f',
    ]);
    expect(devices('hankyu-platform-1-2', 'hanshin-platform-3')).toEqual([
      'hankyu-1-2-lift-2f-3f',
      'hankyu-east-gate',
      'kotsu-lift-1f-2f',
      'kotsu-lift-b1f-1f',
      'hanshin-west-gate',
      'hanshin-west-lift-b2f-b1f',
    ]);
    expect(devices('hanshin-platform-1-2', 'port-liner-platform-1-2')).toEqual([
      'hanshin-1-2-lift-b2f-b1f',
      'hanshin-east-gate',
      'port-liner-lift-b1f-1f',
      'port-liner-lift-1f-2f',
      'port-liner-gate',
      'port-liner-platform-lift-2f-3f',
    ]);
    // JR West Gate to the Hankyu East Gate is one level walk above the street.
    expect(routeBetween('jr-platform-1-2', 'hankyu-platform-3-4')).toContain('hankyu-jr-west');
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
    ['standard', 506, 0],
    ['step_free', 420, 86],
  ] satisfies [StationRouteMode, number, number][])(
    'checks all 506 ordered platform and exit pairs in %s mode',
    (mode, expectedRoutes, expectedGaps) => {
      expect(platforms).toHaveLength(10);
      expect(endpoints).toHaveLength(23);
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
              expect(edge.stepFree, label).toBe(
                unknownStepFree.includes(short(edge.id)) ? null : true,
              );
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

  it('joins every platform but the Kaigan Line step-free over confirmed links alone', () => {
    const confirmed = buildIndoorGraph({
      ...data,
      links: data.links.filter(({ stepFree }) => stepFree !== null),
    });
    // The Kaigan Line hangs on the way through Santica, whose level course is unconfirmed.
    const reachable = platforms.filter(({ id }) => !short(id).startsWith('kaigan'));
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
