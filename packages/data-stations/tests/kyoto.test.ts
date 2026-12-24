import type { StationRouteMode } from '@senkiro/contracts';
import { kyotoHubDataset as data, kyotoHub } from '@senkiro/data-stations/kyoto';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
  floorLayout,
  validateStationHubDataset,
} from '@senkiro/station-3d';
import { describe, expect, it } from 'vitest';
import { kyotoHubDataset as barrelData, kyotoHub as barrelHub } from '../src/index.ts';

const stations = [
  'sk:station:kansai:jr-west-kyoto',
  'sk:station:kansai:jr-central-kyoto',
  'sk:station:kansai:kintetsu-kyoto',
  'sk:station:kansai:kyoto-subway-kyoto',
] as const;

const endpoints = data.places.filter(({ kind }) => kind === 'platform' || kind === 'entrance');
const graph = buildIndoorGraph(data);
const links = new Map(data.links.map((link) => [link.id, link]));

describe('Kyoto Station', () => {
  it('validates both package exports and the frozen four-station registry', () => {
    expect(barrelHub).toBe(kyotoHub);
    expect(barrelData).toBe(data);
    expect(kyotoHub).toEqual({ dataset: data, planNorth: 'z-' });
    expect(validateStationHubDataset(data)).toEqual([]);
    expect(data.complex).toMatchObject({
      id: 'sk:complex:kansai:kyoto',
      stationIds: stations,
      coordinates: [135.75876, 34.98562],
      wardOrCity: '京都市下京区',
    });
    expect(
      data.stations.map(({ id, externalIds, coordinates }) => [id, externalIds.ksj, coordinates]),
    ).toEqual([
      [stations[0], '006076,006077,006079', [135.76104, 34.98568]],
      [stations[1], '006083', [135.75684, 34.98459]],
      [stations[2], '006084', [135.75684, 34.98459]],
      [stations[3], '006074', [135.75992, 34.98621]],
    ]);
    expect(data.complex.explicitlyExcluded.map(({ stationId }) => stationId)).toEqual([
      'sk:station:kansai:hankyu-kyoto-kawaramachi',
      'sk:station:kansai:keihan-gion-shijo',
      'sk:station:kansai:hankyu-karasuma',
      'sk:station:kansai:kyoto-subway-shijo',
      'sk:station:kansai:keihan-shichijo',
    ]);
    expect(data.planNorth).toBe('z-');
    expect(data.levels.map(({ label }) => label)).toEqual(['B2F', 'B1F', '1F', '2F', '3F']);
    expect(data.stations[3]?.stationCode).toBe('K11');
    expect(
      data.externalLinks
        ?.filter(({ kind }) => kind === 'official_floor_map')
        .map(({ stationId }) => stationId),
    ).toEqual(stations);
    expect(
      data.externalLinks
        ?.filter(({ kind }) => kind === 'official_timetable')
        .map(({ stationId }) => stationId),
    ).toEqual(stations);
  });

  it('maps every requested track to its operator and keeps track 34 alighting-only', () => {
    const platformTracks = stations.map((station) =>
      data.places
        .filter(({ stationId, kind }) => stationId === station && kind === 'platform')
        .flatMap(({ tracks }) => tracks ?? []),
    );
    expect(platformTracks.map((tracks) => tracks.map(({ number }) => number))).toEqual([
      ['0', '2', '3', '4', '5', '6', '7', '8', '9', '10', '30', '31', '32', '33', '34'],
      ['11', '12', '13', '14'],
      ['1', '2', '3', '4'],
      ['1', '2'],
    ]);
    expect(platformTracks[0]?.find(({ number }) => number === '34')?.services).toEqual([]);
    expect(
      data.places.filter(({ stationId, kind }) => stationId === stations[3] && kind === 'platform'),
    ).toHaveLength(1);
    expect(data.places.filter(({ terminus }) => terminus !== undefined)).toHaveLength(9);
    expect(
      platformTracks.map((tracks) =>
        tracks
          .filter(({ platformDoors }) => platformDoors?.status === 'installed')
          .map(({ number }) => number),
      ),
    ).toEqual([['2', '3', '4', '5'], ['11', '12', '13', '14'], [], ['1', '2']]);
    expect(links.get('sk:link:kyoto:jr-west-sagano-to-34')).toMatchObject({
      connection: 'verified',
      stepFree: null,
    });
    expect(
      data.links.filter(({ gateKind }) => gateKind === 'transfer').map(({ id }) => id),
    ).toEqual([
      'sk:link:kyoto:shinkansen-central-transfer-gate',
      'sk:link:kyoto:shinkansen-east-transfer-gate',
    ]);
  });

  it('keeps the P1-S4 re-check outcome: undrawn underground banks inferred, subway escalators up only', () => {
    const inferred = data.links
      .filter(({ connection }) => connection === 'inferred')
      .map(({ id }) => id.replace('sk:link:kyoto:', ''))
      .toSorted();
    expect(inferred).toEqual([
      'jr-west-underground-0-escalator',
      'jr-west-underground-10-escalator',
      'jr-west-underground-10-stairs',
      'jr-west-underground-2-3-escalator',
      'jr-west-underground-2-3-second-stairs',
      'jr-west-underground-2-3-stairs',
      'jr-west-underground-4-5-escalator',
      'jr-west-underground-4-5-second-stairs',
      'jr-west-underground-4-5-stairs',
      'jr-west-underground-6-7-second-stairs',
      'jr-west-underground-6-7-stairs',
      'jr-west-underground-8-9-stairs',
    ]);
    for (const id of inferred) {
      expect(links.get(`sk:link:kyoto:${id}`)?.provenance.note).toBeTruthy();
    }
    expect(links.get('sk:link:kyoto:jr-west-underground-0-stairs')?.connection).toBe('verified');
    expect(links.get('sk:link:kyoto:jr-west-underground-transfer-escalator')?.connection).toBe(
      'verified',
    );
    for (const gate of ['north', 'central-1', 'central-2', 'south']) {
      const escalator = links.get(`sk:link:kyoto:subway-${gate}-escalator`);
      expect(escalator?.direction).toBe('forward');
      expect(data.places.find(({ id }) => id === escalator?.fromPlaceId)?.levelId).toBe(
        'sk:level:kyoto:b2f',
      );
    }
    expect(links.get('sk:link:kyoto:jr-west-hachijo-east-gate')?.hoursNote).toBe('06:50–23:00 JST');
    const shinkansen = data.places
      .filter(({ stationId }) => stationId === stations[1])
      .flatMap(({ tracks }) => tracks ?? []);
    expect(shinkansen.map(({ platformDoors }) => platformDoors?.since ?? null)).toEqual([
      '2015-03-20',
      '2015-01-15',
      null,
      null,
    ]);
    expect(shinkansen[1]?.platformDoors?.sourceIds).toEqual([
      'sk:source:kyoto:shinkansen-door-dates',
    ]);
  });

  it('prints passenger-facing platform names with each operator’s actual track numbers', () => {
    const templates = [
      { zh: '^JR ', ja: '^JR ', en: '^JR ' },
      { zh: '^新干线 ', ja: '^新幹線 ', en: '^Shinkansen ' },
      { zh: '^近铁 ', ja: '^近鉄 ', en: '^Kintetsu ' },
      { zh: '^乌丸线 ', ja: '^烏丸線 ', en: '^Karasuma Line ' },
    ] as const;
    for (const [index, stationId] of stations.entries()) {
      const prefix = templates[index];
      if (!prefix) {
        throw new Error(`Missing names for ${stationId}`);
      }
      const platforms = data.places.filter(
        (place) => place.stationId === stationId && place.kind === 'platform',
      );
      expect(platforms.length).toBeGreaterThan(0);
      for (const platform of platforms) {
        const tracks = platform.tracks?.map(({ number }) => number) ?? [];
        const arrivals = platform.id.endsWith('-34');
        expect(platform.names.zh).toMatch(
          new RegExp(`${prefix.zh}${tracks.join('·')} 号站台${arrivals ? '（仅下车）' : ''}$`),
        );
        expect(platform.names.ja).toMatch(
          new RegExp(`${prefix.ja}${tracks.join('・')}番のりば${arrivals ? '（降車専用）' : ''}$`),
        );
        expect(platform.names.en).toMatch(
          new RegExp(
            `${prefix.en}Platform${tracks.length > 1 ? 's' : ''} ${tracks.join('·')}${arrivals ? ' [(]arrivals only[)]' : ''}$`,
          ),
        );
      }
    }
  });

  it('partitions every deck without overlap and fits the rail group of each main floor in one panel', () => {
    expect(data.places.length).toBeGreaterThanOrEqual(95);
    expect(data.places.length).toBeLessThanOrEqual(130);
    expect(data.links.length).toBeGreaterThanOrEqual(160);
    expect(data.links.length).toBeLessThanOrEqual(220);
    expect(data.levels.map(({ elevation }) => elevation)).toEqual([-8, -4, 0, 4, 8]);
    const rectangles = data.places.flatMap(({ id, levelId, footprint }) =>
      footprint.map((bounds) => ({ id, levelId, ...bounds })),
    );
    expect(
      Math.max(...rectangles.map(({ x1 }) => x1)) - Math.min(...rectangles.map(({ x0 }) => x0)),
    ).toBeCloseTo(112, -1);
    expect(
      Math.max(...rectangles.map(({ z1 }) => z1)) - Math.min(...rectangles.map(({ z0 }) => z0)),
    ).toBe(76);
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
    for (const ordinal of [0, 2]) {
      expect(floorLayout(data, ordinal)?.blocks).toHaveLength(1);
    }
  });

  it('distinguishes every place and link in each passenger language', () => {
    const facilities = [...data.places, ...data.links];
    for (const locale of ['zh', 'ja', 'en'] as const) {
      const names = facilities.map(({ names }) => names[locale]);
      expect(names.every((name) => name?.trim())).toBe(true);
      expect(new Set(names).size).toBe(facilities.length);
    }
    const roads = data.places.filter(({ fareZone }) => fareZone === 'roadway');
    expect(roads).toHaveLength(2);
    for (const { id } of roads) {
      expect(
        data.links.some(({ fromPlaceId, toPlaceId }) => fromPlaceId === id || toPlaceId === id),
      ).toBe(false);
    }
  });

  it.each(['standard', 'step_free'] satisfies StationRouteMode[])(
    'checks all 552 ordered platform and main-entrance pairs in %s mode',
    (mode) => {
      expect(endpoints).toHaveLength(24);
      let routed = 0;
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
            throw new Error(`${label}: ${result.reason}`);
          }
          expect(result, label).toMatchObject({
            mode,
            distanceMeters: null,
            durationMinutes: null,
          });
          let at = from.id;
          for (const step of result.steps) {
            const edge = links.get(step.linkId);
            const a = graph.nodes.get(step.fromPlaceId)?.place;
            const b = graph.nodes.get(step.toPlaceId)?.place;
            if (!edge || !a || !b || a.id !== at) {
              throw new Error(`Missing or discontinuous edge ${step.linkId}: ${label}`);
            }
            expect(a.fareZone, label).not.toBe('roadway');
            expect(b.fareZone, label).not.toBe('roadway');
            if (a.fareZone !== b.fareZone) {
              const exterior = a.fareZone === 'unpaid' || b.fareZone === 'unpaid';
              expect(edge, label).toMatchObject({
                kind: 'gate',
                gateKind: exterior ? 'ticket' : 'transfer',
                connection: 'verified',
              });
              if (!exterior) {
                expect(new Set([a.fareZone, b.fareZone]), label).toEqual(
                  new Set(['paid:jr-west', 'paid:jr-central']),
                );
              }
            }
            if (mode === 'step_free') {
              expect(edge.hasSteps, label).not.toBe(true);
              expect(edge.stepFree, label).not.toBe(false);
              if (a.levelId !== b.levelId) {
                expect(edge, label).toMatchObject({
                  kind: 'elevator',
                  stepFree: true,
                  connection: 'verified',
                });
              }
            }
            at = b.id;
          }
          expect(at, label).toBe(to.id);
          routed += 1;
        }
      }
      expect(routed).toBe(552);
    },
    60_000,
  );

  it('can connect the other 23 endpoints using confirmed step-free links only', () => {
    const alighting = 'sk:place:kyoto:jr-west-platform-34';
    const confirmed = buildIndoorGraph({
      ...data,
      links: data.links.filter(
        ({ stepFree, connection }) => stepFree === true && connection === 'verified',
      ),
    });
    let routed = 0;
    for (const from of endpoints) {
      if (from.id === alighting) {
        continue;
      }
      const routeTo = findStationRoutesFrom(confirmed, {
        complexId: data.complex.id,
        fromPlaceId: from.id,
        mode: 'step_free',
        allowInferred: false,
      });
      for (const to of endpoints) {
        if (to.id === from.id || to.id === alighting) {
          continue;
        }
        expect(routeTo(to.id), `${from.id} → ${to.id}`).toMatchObject({
          reachable: true,
          unconfirmedStepFreeCount: 0,
          inferredLinkCount: 0,
        });
        routed += 1;
      }
      expect(routeTo(alighting).reachable).toBe(false);
    }
    expect(routed).toBe(506);
  });
});
