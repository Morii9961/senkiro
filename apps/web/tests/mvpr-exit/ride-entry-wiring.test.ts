// @vitest-environment node
/**
 * P3.5-W2 formal ride-entry wiring (journey report §5.2–5.4): Vehicles ledger candidates
 * per confirmed service, and the Route Worker quote over the exact ridden segments.
 */
import type { FareQuote, FareQuoteRequest } from '@senkiro/contracts';
import { describe, expect, it } from 'vitest';
import type { RideEntryContext } from '../../src/features/journey/ride-entry-data.ts';
import {
  createRideEntryDependencies,
  rideVehicleCandidates,
  routeRideQuote,
} from '../../src/features/journey/web-journey-session.ts';
import type { RouteService } from '../../src/slots/slots.tsx';

const AIRPORT_LINE = 'sk:line:kansai:jr-west-kansai-airport';
const context = (patch: Partial<RideEntryContext>): RideEntryContext => ({
  travelDate: '2026-12-04',
  originStationId: 'sk:station:kansai:jr-west-ksj-007958',
  destinationStationId: 'sk:station:kansai:jr-west-ksj-008072',
  lineIds: [AIRPORT_LINE],
  segmentIds: ['sk:segment:kansai:a', 'sk:segment:kansai:b'],
  serviceKey: null,
  routeServiceId: null,
  ...patch,
});

function quoteService(make: (request: FareQuoteRequest) => FareQuote): {
  service: RouteService;
  requests: FareQuoteRequest[];
} {
  const requests: FareQuoteRequest[] = [];
  const service = {
    regions: ['kansai'],
    loadAreas: async () => [],
    plan: () => {
      throw new Error('not used');
    },
    fare: () => {
      throw new Error('not used');
    },
    quote: (request: FareQuoteRequest) => {
      requests.push(request);
      return { id: 'q1', result: Promise.resolve(make(request)) };
    },
    cancel: () => undefined,
  } as unknown as RouteService;
  return { service, requests };
}

const BASE: Omit<FareQuote, 'status' | 'totalAmountYen' | 'breakdown' | 'request'> = {
  id: 'sk:quote:kansai:test',
  statusReason: '',
  isSyntheticTariff: false,
  tariffDisclaimer: null,
  actualPath: null,
  billedPath: null,
  pathsDiffer: false,
  pathDiffSummary: null,
  validityDays: 1,
  stopoverAllowed: false,
  explanation: [],
  ruleVersionUsed: 'jr-west-2026-10',
  provenance: { sourceIds: ['jr-west-fare-table'], dataNature: 'official', lastVerifiedAt: null },
};

describe('Vehicles candidates for a confirmed service', () => {
  it('keeps the Airport Rapid and HARUKA candidates apart', () => {
    const rapid = rideVehicleCandidates(context({ serviceKey: 'w0-airport-rapid' }));
    const haruka = rideVehicleCandidates(context({ serviceKey: 'w0-haruka' }));
    expect(rapid.map(({ id }) => id).sort()).toEqual([
      'sk:vehicle:jp:jr-west-223',
      'sk:vehicle:jp:jr-west-225',
    ]);
    expect(haruka.map(({ id }) => id)).toEqual(['sk:vehicle:jp:jr-west-281']);
    // 271 has no catalogue ID yet, so it is not offered as a candidate.
    expect(haruka.some(({ id }) => id.includes('271'))).toBe(false);
    for (const candidate of [...rapid, ...haruka]) {
      expect(candidate.sourceRefs.length).toBeGreaterThan(0);
    }
  });

  it('drops a series that entered service after the ride date', () => {
    const before = rideVehicleCandidates(
      context({ serviceKey: 'w0-airport-rapid', travelDate: '2015-06-01' }),
    );
    expect(before.map(({ id }) => id)).toEqual(['sk:vehicle:jp:jr-west-225']);
  });

  it('offers nothing for an unmapped service or a line outside the rule', () => {
    expect(rideVehicleCandidates(context({ serviceKey: 'unknown' }))).toEqual([]);
    expect(
      rideVehicleCandidates(
        context({ serviceKey: 'w0-airport-rapid', lineIds: ['sk:line:kansai:other'] }),
      ),
    ).toEqual([]);
  });
});

describe('Route quote for the ridden segments', () => {
  it('quotes the exact segments and returns a verified amount with sources', async () => {
    const { service, requests } = quoteService((request) => ({
      ...BASE,
      request,
      status: 'OK',
      totalAmountYen: 380,
      breakdown: [
        {
          label: '普通運賃',
          productKind: 'base_fare',
          operatorId: 'sk:operator:jp:jr-west',
          distanceKm: 11.1,
          amountYen: 380,
          dataNature: 'official',
          notes: '',
        },
      ],
    }));
    const quote = await routeRideQuote(service)({ ...context({}), product: null });
    expect(requests[0]).toMatchObject({
      actualSegmentIds: ['sk:segment:kansai:a', 'sk:segment:kansai:b'],
      travelDate: '2026-12-04',
      ticketType: 'ordinary_paper',
    });
    expect(quote).toMatchObject({ status: 'verified', amountYen: 380 });
    expect(quote?.sourceRefs).toEqual(['jr-west-fare-table', 'jr-west-2026-10']);
  });

  it('returns no quote when Route cannot price the ride', async () => {
    const { service } = quoteService((request) => ({
      ...BASE,
      request,
      status: 'MISSING_DATA',
      totalAmountYen: null,
      breakdown: [],
    }));
    expect(await routeRideQuote(service)({ ...context({}), product: null })).toBeNull();
  });

  it('wires mixed dates, the quote and the candidates together', () => {
    const { service } = quoteService(() => {
      throw new Error('not called');
    });
    const deps = createRideEntryDependencies(service);
    expect(deps.supportsMixedDates).toBe(true);
    expect(deps.quote).toBeTypeOf('function');
    expect(deps.vehicleCandidates).toBe(rideVehicleCandidates);
    expect(deps.products?.(context({}))).toEqual([]);
    expect(createRideEntryDependencies(undefined).quote).toBeUndefined();
  });
});
