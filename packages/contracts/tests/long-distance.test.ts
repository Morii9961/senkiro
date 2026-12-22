import { describe, expect, it } from 'vitest';
import {
  assertCityZoneResult,
  assertHonestFareQuote,
  assertSplitTicketResult,
  assertStopoverResult,
  type CityZoneEndpoint,
  type CityZoneResult,
  ContractViolationError,
  FARE_QUOTE_STATUSES,
  type FareExplanationStep,
  type FareQuote,
  type FareQuoteDraft,
  type FareQuoteRequest,
  findSplitRouteRefusals,
  type SplitTicketPart,
  type SplitTicketResult,
  type StopoverResult,
} from '../src/index.ts';
import { breakdownItem, quoteDraft, testProvenance } from './fixtures.ts';

// Structural placeholders only: stations, distances and amounts are not railway facts.
const sta = (slug: string) => `sk:station:jp:${slug}` as const;
const seg = (slug: string) => `sk:segment:jp:${slug}` as const;
const UNDECIDED = FARE_QUOTE_STATUSES.filter((status) => status !== 'OK');

const step: FareExplanationStep = {
  ruleId: 'test-rule',
  articleRef: 'test article 86',
  officialUrl: 'https://example.com/rules',
  applied: true,
  status: 'APPLIED',
  reason: 'fixture rule',
};
const request: FareQuoteRequest = {
  originStationId: sta('a'),
  destinationStationId: sta('d'),
  travelDate: '2026-12-22',
  ticketType: 'ordinary_paper',
};
const common = {
  request,
  statusReason: '',
  explanation: [step],
  ruleVersionUsed: 'test-version',
  provenance: testProvenance,
};
const zone = {
  zoneTag: 'city-zone:test',
  centralStationId: sta('centre'),
  moreThanKm: 200,
  upToKm: null,
};

function issuesOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    if (error instanceof ContractViolationError) {
      return error.issues.join('\n');
    }
    throw error;
  }
  return '';
}

describe('assertCityZoneResult', () => {
  const applied: CityZoneEndpoint = {
    stationId: sta('a'),
    outcome: 'applied',
    zone,
    centralStationKm: 200.1,
    billedStationId: sta('centre'),
  };
  const outside: CityZoneEndpoint = {
    stationId: sta('d'),
    outcome: 'not_in_zone',
    zone: null,
    centralStationKm: null,
    billedStationId: sta('d'),
  };
  const decided = (origin: Partial<CityZoneEndpoint>, destination = outside): CityZoneResult => ({
    ...common,
    status: 'OK',
    origin: { ...applied, ...origin },
    destination,
    billedOperatingKm: 200.1,
  });

  it('accepts applied and not-applied decisions alike as OK', () => {
    for (const origin of [
      {},
      { outcome: 'distance_out_of_range', centralStationKm: 200, billedStationId: sta('a') },
      { outcome: 'route_reenters_zone', billedStationId: sta('a') },
    ] as Partial<CityZoneEndpoint>[]) {
      expect(issuesOf(() => assertCityZoneResult(decided(origin)))).toBe('');
    }
    const same = { outcome: 'same_zone', zone, centralStationKm: null } as const;
    expect(
      issuesOf(() =>
        assertCityZoneResult(
          decided({ ...same, billedStationId: sta('a') }, { ...outside, ...same }),
        ),
      ),
    ).toBe('');
  });

  it('decides by the central station distance, with an exclusive lower bound', () => {
    expect(issuesOf(() => assertCityZoneResult(decided({ centralStationKm: 200 })))).toMatch(
      /applied at 200 km/,
    );
    const loop = { ...zone, moreThanKm: 100, upToKm: 200 };
    expect(
      issuesOf(() => assertCityZoneResult(decided({ zone: loop, centralStationKm: 200 }))),
    ).toBe('');
    for (const centralStationKm of [100, 200.1]) {
      expect(
        issuesOf(() => assertCityZoneResult(decided({ zone: loop, centralStationKm }))),
      ).toMatch(/km from the central station/);
    }
    expect(
      issuesOf(() =>
        assertCityZoneResult(
          decided({ outcome: 'distance_out_of_range', billedStationId: sta('a') }),
        ),
      ),
    ).toMatch(/distance_out_of_range at 200.1 km/);
  });

  it('refuses inconsistent endpoints', () => {
    for (const [origin, message] of [
      [{ billedStationId: sta('a') }, /must be billed at/],
      [{ centralStationKm: null }, /needs the distance/],
      [{ zone: null }, /name its zone/],
      [{ stationId: sta('x') }, /not the requested station/],
      [{ outcome: 'same_zone', billedStationId: sta('a') }, /both ends/],
    ] as [Partial<CityZoneEndpoint>, RegExp][]) {
      expect(issuesOf(() => assertCityZoneResult(decided(origin)))).toMatch(message);
    }
  });

  it('carries no decision, a reason and a citation for every other status', () => {
    for (const status of UNDECIDED) {
      const refused: CityZoneResult = {
        ...common,
        status,
        statusReason: 'distance unknown',
        origin: null,
        destination: null,
        billedOperatingKm: null,
      };
      expect(
        issuesOf(() => assertCityZoneResult(refused)),
        status,
      ).toBe('');
      expect(issuesOf(() => assertCityZoneResult({ ...refused, statusReason: ' ' }))).toMatch(
        /must state a statusReason/,
      );
      const leaking = { ...refused, billedOperatingKm: 210 } as unknown as CityZoneResult;
      expect(
        issuesOf(() => assertCityZoneResult(leaking)),
        status,
      ).toMatch(/must not carry a decision/);
      const uncited = issuesOf(() => assertCityZoneResult({ ...refused, explanation: [] }));
      expect(uncited, status).toBe(status === 'ERROR' ? '' : 'result must cite at least one rule');
    }
  });

  it('requires an article and an official address on every step', () => {
    for (const broken of [{ articleRef: '' }, { officialUrl: 'rulebook' }, { reason: ' ' }]) {
      const result = { ...decided({}), explanation: [step, { ...step, ...broken }] };
      expect(issuesOf(() => assertCityZoneResult(result as CityZoneResult))).toMatch(
        /explanation\[1\]/,
      );
    }
  });
});

describe('assertStopoverResult', () => {
  const decided: StopoverResult = {
    ...common,
    status: 'OK',
    stopoverAllowed: true,
    refusal: null,
    validityDays: 3,
    stations: [
      { stationId: sta('b'), allowed: true, refusal: null },
      { stationId: sta('c'), allowed: false, refusal: 'within_ticket_zone' },
    ],
  };
  const asked = [sta('b'), sta('c')];

  it('decides the ticket and every requested station', () => {
    expect(issuesOf(() => assertStopoverResult(decided, asked))).toBe('');
    const none: StopoverResult = {
      ...decided,
      stopoverAllowed: false,
      refusal: 'within_suburban_area',
      validityDays: 1,
      stations: [],
    };
    expect(issuesOf(() => assertStopoverResult(none, []))).toBe('');
    expect(issuesOf(() => assertStopoverResult({ ...none, refusal: null }, []))).toMatch(
      /name a refusal/,
    );
    expect(
      issuesOf(() => assertStopoverResult({ ...none, stations: decided.stations }, asked)),
    ).toMatch(/without stopovers/);
  });

  it('refuses unanswered stations and impossible validity', () => {
    expect(issuesOf(() => assertStopoverResult(decided, [sta('b')]))).toMatch(/every requested/);
    expect(issuesOf(() => assertStopoverResult(decided, [...asked].reverse()))).toMatch(
      /every requested/,
    );
    for (const validityDays of [0, 1.5]) {
      expect(issuesOf(() => assertStopoverResult({ ...decided, validityDays }, asked))).toMatch(
        /validityDays/,
      );
    }
  });

  it('carries no decision for any other status', () => {
    for (const status of UNDECIDED) {
      const refused: StopoverResult = {
        ...common,
        status,
        statusReason: 'unknown',
        stopoverAllowed: null,
        refusal: null,
        validityDays: null,
        stations: [],
      };
      expect(
        issuesOf(() => assertStopoverResult(refused, asked)),
        status,
      ).toBe('');
      const leaking = { ...refused, validityDays: 2 } as unknown as StopoverResult;
      expect(
        issuesOf(() => assertStopoverResult(leaking, asked)),
        status,
      ).toMatch(/must not carry a decision/);
    }
  });
});

describe('split tickets', () => {
  const route = [seg('ab'), seg('bc'), seg('cd')];

  function quote(from: string, to: string, amount: number | null): FareQuote {
    const draft: FareQuoteDraft = quoteDraft({
      request: { ...request, originStationId: sta(from), destinationStationId: sta(to) },
      ...(amount === null
        ? { status: 'MISSING_DATA', totalAmountYen: null, breakdown: [] }
        : { totalAmountYen: amount, breakdown: [breakdownItem(amount)] }),
    });
    assertHonestFareQuote(draft);
    return draft;
  }
  function part(from: string, to: string, segments: string[], amount: number | null = 100) {
    return {
      originStationId: sta(from),
      destinationStationId: sta(to),
      segmentIds: segments.map(seg),
      quote: quote(from, to, amount),
    } satisfies SplitTicketPart;
  }
  const parts = [part('a', 'b', ['ab']), part('b', 'd', ['bc', 'cd'], 150)];
  const base = { ...common, segmentIds: route, throughTicket: quote('a', 'd', 300) };
  const approved: SplitTicketResult = {
    ...base,
    status: 'OK',
    parts,
    totalAmountYen: 250,
    savingYen: 50,
    refusals: [],
  };

  it('accepts contiguous, fully priced parts, dearer ones included', () => {
    expect(issuesOf(() => assertSplitTicketResult(approved))).toBe('');
    const dearer = { ...approved, throughTicket: quote('a', 'd', 200), savingYen: -50 };
    expect(issuesOf(() => assertSplitTicketResult(dearer))).toBe('');
    const unpriced = { ...approved, throughTicket: quote('a', 'd', null) };
    expect(issuesOf(() => assertSplitTicketResult({ ...unpriced, savingYen: null }))).toBe('');
    expect(issuesOf(() => assertSplitTicketResult(unpriced))).toMatch(/savingYen must be null/);
  });

  it('finds gaps, detours and wrong ends', () => {
    for (const [bad, code] of [
      [[part('a', 'b', ['ab']), part('c', 'd', ['cd'])], 'parts_not_contiguous'],
      [[part('a', 'b', ['ab']), part('b', 'c', ['bc'])], 'parts_not_contiguous'],
      [[part('x', 'b', ['ab']), part('b', 'd', ['bc', 'cd'])], 'parts_not_contiguous'],
      [[part('a', 'd', ['ab', 'bc', 'cd'])], 'parts_not_contiguous'],
      [[part('a', 'b', ['ab']), part('b', 'd', ['cd'])], 'route_not_covered'],
      [[part('a', 'b', ['ab', 'bc']), part('b', 'd', ['bc', 'cd'])], 'route_not_covered'],
      [[part('a', 'b', []), part('b', 'd', ['ab', 'bc', 'cd'])], 'route_not_covered'],
      [[], 'parts_not_contiguous'],
    ] as [SplitTicketPart[], string][]) {
      expect(findSplitRouteRefusals(request, route, bad).map((refusal) => refusal.code)).toContain(
        code,
      );
      expect(issuesOf(() => assertSplitTicketResult({ ...approved, parts: bad }))).not.toBe('');
    }
    expect(findSplitRouteRefusals(request, route, parts)).toEqual([]);
  });

  it('never prices a split with an unpriced part', () => {
    const partial = [part('a', 'b', ['ab']), part('b', 'd', ['bc', 'cd'], null)];
    expect(
      issuesOf(() => assertSplitTicketResult({ ...approved, parts: partial, totalAmountYen: 100 })),
    ).toMatch(/cannot contain a part with status MISSING_DATA/);
    const refused: SplitTicketResult = {
      ...base,
      parts: partial,
      status: 'MISSING_DATA',
      statusReason: 'one part has no tariff',
      totalAmountYen: null,
      savingYen: null,
      refusals: [{ code: 'part_not_priced', partIndex: 1, message: 'no tariff' }],
    };
    expect(issuesOf(() => assertSplitTicketResult(refused))).toBe('');
    for (const [change, message] of [
      [{ totalAmountYen: 100 }, /must not expose an amount/],
      [{ savingYen: 200 }, /must not expose an amount/],
      [{ refusals: [] }, /must list its refusals/],
      [{ refusals: [{ code: 'part_not_priced', partIndex: 5, message: 'x' }] }, /existing part/],
      [{ refusals: [{ code: 'because', partIndex: null, message: 'x' }] }, /known code/],
    ] as const) {
      const forged = { ...refused, ...change } as unknown as SplitTicketResult;
      expect(issuesOf(() => assertSplitTicketResult(forged))).toMatch(message);
    }
  });

  it('refuses wrong sums, foreign quotes and surcharges', () => {
    expect(
      issuesOf(() => assertSplitTicketResult({ ...approved, totalAmountYen: 240, savingYen: 60 })),
    ).toMatch(/parts sum to 250/);
    const foreign = [parts[0], { ...parts[1], quote: quote('a', 'd', 150) }] as SplitTicketPart[];
    expect(issuesOf(() => assertSplitTicketResult({ ...approved, parts: foreign }))).toMatch(
      /prices another journey/,
    );
    const throughTicket = quoteDraft({
      breakdown: [breakdownItem(200), { ...breakdownItem(100), productKind: 'surcharge' }],
    });
    assertHonestFareQuote(throughTicket);
    expect(issuesOf(() => assertSplitTicketResult({ ...approved, throughTicket }))).toMatch(
      /base fares only/,
    );
  });
});
