import { describe, expect, it } from 'vitest';
import { assertRouteItinerary, isItineraryId, parseRoutePlaceRef } from '../src/route.ts';
import { itinerary, ride, transfer } from './route-fixtures.ts';

describe('route references', () => {
  it('parses only station, complex and area fixture IDs', () => {
    expect(parseRoutePlaceRef('sk:station:test:a')).toEqual({
      kind: 'station',
      stationId: 'sk:station:test:a',
    });
    expect(parseRoutePlaceRef('sk:complex:test:a')).toEqual({
      kind: 'complex',
      complexId: 'sk:complex:test:a',
    });
    expect(parseRoutePlaceRef('sk:area:test:a')).toEqual({
      kind: 'area',
      areaId: 'sk:area:test:a',
    });
    expect(parseRoutePlaceRef('sk:place:test:a')).toBeNull();
    expect(parseRoutePlaceRef('sk:area:a')).toBeNull();
  });

  it('recognizes only 8–16 lowercase hexadecimal digits after itin-', () => {
    expect(isItineraryId('itin-0123abcd')).toBe(true);
    expect(isItineraryId('itin-0123456789abcdef')).toBe(true);
    for (const bad of [
      'itin-0123abc',
      'itin-0123456789abcdef0',
      'itin-0123ABCd',
      'itin-0123abcd\n',
      null,
    ]) {
      expect(isItineraryId(bad)).toBe(false);
    }
  });
});

describe('assertRouteItinerary', () => {
  const first = ride('r0', 'sk:station:test:a', 'sk:station:test:b');
  const last = ride('r1', 'sk:station:test:b', 'sk:station:test:c');

  it('accepts an honest frequency itinerary and a ride-only itinerary', () => {
    expect(() => assertRouteItinerary(itinerary())).not.toThrow();
    const direct = ride('r0', 'sk:station:test:a', 'sk:station:test:c');
    expect(() =>
      assertRouteItinerary(
        itinerary({ legs: [direct], transfers: 0, stepFree: true, gatePasses: 0 }),
      ),
    ).not.toThrow();
  });

  it.each([
    [transfer(), last],
    [first, transfer()],
  ])('rejects a transfer at either end', (...legs) => {
    expect(() => assertRouteItinerary(itinerary({ legs }))).toThrow(/start and end with a ride/);
  });

  it('rejects non-alternating legs', () => {
    expect(() => assertRouteItinerary(itinerary({ legs: [first, last] }))).toThrow(/alternate/);
  });

  it.each([
    { departureTime: '24:00' },
    { arrivalTime: '24:04' },
    { trainNumber: 'test-1' },
    { tripId: 'sk:trip:test:a' as const },
  ])('rejects trip details on a frequency leg: %o', (detail) => {
    const legs = [{ ...first, ...detail }, transfer(), last];
    expect(() => assertRouteItinerary(itinerary({ legs }))).toThrow(/frequency rides/);
  });

  it('rejects treating unknown accessibility as verified', () => {
    expect(() => assertRouteItinerary(itinerary({ stepFree: true }))).toThrow(
      /stepFree must match/,
    );
  });

  it('lets a false step-free result dominate unknown and sums verified gate counts', () => {
    const legs = [
      first,
      transfer({ gatePasses: 1 }),
      last,
      transfer({
        id: 't1',
        fromStationId: 'sk:station:test:c',
        toStationId: 'sk:station:test:c',
        stepFree: false,
        gatePasses: 2,
      }),
      ride('r2', 'sk:station:test:c', 'sk:station:test:d'),
    ];
    const value = itinerary({
      legs,
      destinationStationId: 'sk:station:test:d',
      transfers: 2,
      stepFree: false,
      gatePasses: 3,
    });
    expect(() => assertRouteItinerary(value)).not.toThrow();
    expect(() => assertRouteItinerary({ ...value, stepFree: null })).toThrow(/stepFree must match/);
    expect(() => assertRouteItinerary({ ...value, gatePasses: 1 })).toThrow(
      /gatePasses must match/,
    );
  });

  it('rejects substituting a gate count for unknown', () => {
    expect(() => assertRouteItinerary(itinerary({ gatePasses: 0 }))).toThrow(
      /gatePasses must match/,
    );
  });

  it('rejects a numeric walking time in the type and at runtime', () => {
    const leg = transfer();
    // @ts-expect-error — Phase 2 walkingMinutes only permits null.
    leg.walkingMinutes = 3;
    expect(() => assertRouteItinerary(itinerary({ legs: [first, leg, last] }))).toThrow(
      /walkingMinutes/,
    );
  });
});
