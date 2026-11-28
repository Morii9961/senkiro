import type { StationRouteMode } from '@senkiro/contracts';
import { kyotoHubDataset as data, kyotoHub } from '@senkiro/data-stations/kyoto';
import {
  buildIndoorGraph,
  findStationRoutesFrom,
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
    expect(data.places.filter(({ terminus }) => terminus !== undefined)).toHaveLength(4);
    expect(links.get('sk:link:kyoto:jr-west-sagano-to-34')).toMatchObject({
      connection: 'inferred',
      stepFree: null,
    });
    expect(
      data.links.filter(({ gateKind }) => gateKind === 'transfer').map(({ id }) => id),
    ).toEqual([
      'sk:link:kyoto:shinkansen-central-transfer-gate',
      'sk:link:kyoto:shinkansen-east-transfer-gate',
    ]);
  });

  it.each(['standard', 'step_free'] satisfies StationRouteMode[])(
    'checks all 420 ordered platform and main-entrance pairs in %s mode',
    (mode) => {
      expect(endpoints).toHaveLength(21);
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
      expect(routed).toBe(420);
    },
  );

  it('can connect the other 20 endpoints using confirmed step-free links only', () => {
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
    expect(routed).toBe(380);
  });
});
