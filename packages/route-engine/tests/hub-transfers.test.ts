import {
  DEFAULT_ROUTE_QUERY_OPTIONS,
  type HubTransferMetrics,
  type RouteQuery,
} from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import { generateHubTransfers } from '../scripts/generate-hub-transfers.ts';
import { buildRouteNetwork, hubTransferProfiles, planRoute } from '../src/index.ts';
import { entity, frequency, line, networkInput, pattern, segment, testId } from './fixtures.ts';

describe('hub transfer profiles', () => {
  it('matches regeneration from every hub and resolves atlas aliases', () => {
    expect(generateHubTransfers()).toEqual(hubTransferProfiles);
    // Yokohama, Nagoya, Sapporo and Hakata have no pair of lines in the atlas to look up.
    expect([...new Set(hubTransferProfiles.map(({ hub }) => hub))]).toEqual([
      'umeda',
      'kyoto',
      'shinjuku',
      'namba',
      'sannomiya',
      'tokyo',
      'shinagawa',
      'ikebukuro',
      'shibuya',
    ]);
    for (const profile of hubTransferProfiles.filter(
      ({ hub }) => hub !== 'umeda' && hub !== 'kyoto',
    )) {
      expect([profile.fromLineId, profile.toLineId]).not.toContain('sk:line:kanto:jr-east-saikyo');
      expect([profile.fromLineId, profile.toLineId]).not.toContain(
        'sk:line:kanto:jr-east-chuo-rapid',
      );
    }
  }, 30_000);

  it('selects standard or step-free metrics and keeps an unconfirmed path unverified', () => {
    const input = networkInput(['a', 'hub', 'b']);
    const west = line('west', ['a', 'hub']);
    const east = line('east', ['hub', 'b']);
    input.trackGraph.lines = [west, east];
    input.trackGraph.segments = [segment(west, 'a', 'hub'), segment(east, 'hub', 'b')];
    const first = pattern('west', ['a', 'hub'], ['west']);
    const second = pattern('east', ['hub', 'b'], ['east']);
    input.serviceGraph.servicePatterns = [first, second];
    input.serviceGraph.frequencies = [frequency(first, [0, 5]), frequency(second, [0, 6])];
    const standard: HubTransferMetrics = {
      fromPlaceId: testId('place', 'west'),
      toPlaceId: testId('place', 'east'),
      gatePasses: 0,
      levelChanges: 0,
      steps: 3,
      inferredLinkCount: 1,
      unconfirmedStepFreeCount: 0,
    };
    const stepFree: HubTransferMetrics = {
      ...standard,
      fromPlaceId: testId('place', 'west-lift'),
      toPlaceId: testId('place', 'east-lift'),
      levelChanges: 2,
      steps: 5,
      inferredLinkCount: 0,
    };
    const profile = {
      complexId: entity('complex', 'hub').id,
      hub: 'kyoto' as const,
      fromStationId: testId('station', 'hub'),
      fromLineId: west.id,
      toStationId: testId('station', 'hub'),
      toLineId: east.id,
      standard,
      stepFree,
      modelAsOf: '2026-11-30',
    };
    input.hubTransferProfiles = [profile];
    const query: RouteQuery = {
      ...DEFAULT_ROUTE_QUERY_OPTIONS,
      region: 'kansai',
      origin: { kind: 'station', stationId: testId('station', 'a') },
      destination: { kind: 'station', stationId: testId('station', 'b') },
      time: { kind: 'depart_at', date: '2026-11-30', time: '12:00' },
    };
    const network = buildRouteNetwork(input);
    expect(planRoute(network, query).itineraries[0]?.legs[1]).toMatchObject({
      allowanceBasis: 'hub-profile',
      allowanceMinutes: 3,
      levelChanges: 0,
      walkingMinutes: null,
      preview: {
        hub: 'kyoto',
        fromPlaceId: standard.fromPlaceId,
        toPlaceId: standard.toPlaceId,
        stepFree: false,
      },
    });
    expect(
      planRoute(network, {
        ...query,
        sort: 'step_free',
        time: {
          kind: 'arrive_by',
          date: '2026-11-30',
          time: '12:30',
        },
      }).itineraries[0]?.legs[1],
    ).toMatchObject({
      allowanceBasis: 'hub-profile',
      allowanceMinutes: 7,
      levelChanges: 2,
      stepFree: true,
      preview: {
        hub: 'kyoto',
        fromPlaceId: stepFree.fromPlaceId,
        toPlaceId: stepFree.toPlaceId,
        stepFree: true,
      },
    });
    input.hubTransferProfiles = [
      { ...profile, stepFree: { ...stepFree, unconfirmedStepFreeCount: 1 } },
    ];
    const unknown = planRoute(buildRouteNetwork(input), { ...query, sort: 'step_free' })
      .itineraries[0];
    expect(unknown?.stepFree).toBeNull();
    expect(unknown?.warnings.some(({ code }) => code === 'step-free-unverified')).toBe(true);
  });
});
