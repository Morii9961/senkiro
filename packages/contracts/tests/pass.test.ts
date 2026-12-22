import { describe, expect, it } from 'vitest';
import {
  assertHonestPassCost,
  assertPassComparison,
  assertPassProductDetail,
  assertPassTripRequest,
  ContractViolationError,
  type FareExplanationStep,
  type ItineraryFareRide,
  makeLocalizedNames,
  type PassComparison,
  type PassCost,
  type PassCostItem,
  type PassOption,
  type PassPrice,
  type PassProductDetail,
  type PassSectionCoverage,
  type PassTripRequest,
  passSavingYen,
  type RuleCitation,
  totalPassCost,
} from '../src/index.ts';
import { testProvenance } from './fixtures.ts';

// Structural placeholders only. No amount, section or term below is a railway fact.
const PASS = 'sk:pass:jp:test-pass' as const;
const citation: RuleCitation = {
  ruleId: 'test-term',
  articleRef: 'test article 1',
  officialUrl: 'https://example.com/terms',
};
const step: FareExplanationStep = {
  ...citation,
  applied: true,
  status: 'APPLIED',
  reason: 'fixture term',
};
const seg = (slug: string) => `sk:segment:jp:${slug}` as const;
const sta = (slug: string) => `sk:station:jp:${slug}` as const;

function price(overrides: Partial<PassPrice> = {}): PassPrice {
  return {
    travellerCategory: 'adult',
    channel: 'any',
    usageDayType: 'any',
    period: { from: null, to: null },
    amountYen: 1000,
    citation,
    ...overrides,
  };
}

function product(overrides: Partial<PassProductDetail> = {}): PassProductDetail {
  return {
    id: PASS,
    externalIds: {},
    names: makeLocalizedNames({ ja: '試験パス' }),
    provenance: testProvenance,
    validFrom: null,
    validTo: null,
    issuerOperatorId: 'sk:operator:jp:test-operator',
    validityDays: 5,
    coveredSegmentIds: [seg('jr-1'), seg('jr-2')],
    coveredLineIds: [],
    excludedTrainCategories: [],
    requiresSupplementFor: [],
    officialPriceYen: 1000,
    rulesSummary: 'fixture',
    familyId: 'test-family',
    travelClass: 'ordinary',
    prices: [price(), price({ travellerCategory: 'child', amountYen: null })],
    validity: { kind: 'consecutive_days', days: 5 },
    salesPeriods: [{ from: '2026-12-01', to: '2026-12-31' }],
    usagePeriods: [
      { from: '2026-12-10', to: '2026-12-27' },
      { from: '2027-01-07', to: null },
    ],
    requirements: [
      [
        { kind: 'short_term_visitor', summary: 'fixture', citation },
        { kind: 'japanese_resident_abroad', summary: 'fixture', citation },
      ],
    ],
    includedSeatReservations: 'unlimited',
    coverageRules: [
      {
        kind: 'train_supplement',
        trainCategories: ['のぞみ', 'みずほ'],
        supplement: 'special_train_ticket',
        amounts: [
          {
            fromStationId: sta('a'),
            toStationId: sta('b'),
            travellerCategory: 'adult',
            amountYen: null,
          },
        ],
        citation,
      },
      {
        kind: 'separate_fare_section',
        operatorId: 'sk:operator:jp:test-third-sector',
        segmentIds: [seg('third-1')],
        citation,
      },
      {
        kind: 'pass_through_section',
        operatorId: 'sk:operator:jp:test-third-sector',
        segmentIds: [seg('through-1'), seg('through-2')],
        endStationIds: [sta('c'), sta('e')],
        alightingStationIds: [sta('c'), sta('e')],
        citation,
      },
    ],
    termsUrl: 'https://example.com/terms',
    ...overrides,
  };
}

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

describe('assertPassProductDetail', () => {
  it('expresses supplements, third-sector fares and pass-through sections', () => {
    expect(issuesOf(() => assertPassProductDetail(product()))).toBe('');
  });

  it('distinguishes consecutive days, flexible days and hours', () => {
    for (const [validity, validityDays] of [
      [{ kind: 'consecutive_days', days: 7 }, 7],
      [{ kind: 'flexible_days', days: 3 }, 3],
      [{ kind: 'consecutive_hours', hours: 72 }, null],
      [{ kind: 'unknown' }, null],
    ] as const) {
      expect(issuesOf(() => assertPassProductDetail(product({ validity, validityDays })))).toBe('');
    }
    expect(
      issuesOf(() =>
        assertPassProductDetail(product({ validity: { kind: 'consecutive_hours', hours: 72 } })),
      ),
    ).toMatch(/validityDays must be null/);
    expect(
      issuesOf(() => assertPassProductDetail(product({ validity: { kind: 'unknown' } }))),
    ).toMatch(/validityDays/);
  });

  it('refuses two prices for one purchase but allows a dated price change', () => {
    const before = price({ period: { from: null, to: '2026-12-31' } });
    const after = price({ period: { from: '2027-01-01', to: null }, amountYen: 1100 });
    expect(issuesOf(() => assertPassProductDetail(product({ prices: [before, after] })))).toBe('');
    const overlapping = price({ period: { from: '2026-12-31', to: null }, amountYen: 1100 });
    expect(
      issuesOf(() => assertPassProductDetail(product({ prices: [before, overlapping] }))),
    ).toMatch(/same purchase/);
    const online = price({ channel: 'official_online', amountYen: 900 });
    const counter = price({ channel: 'domestic_counter' });
    expect(issuesOf(() => assertPassProductDetail(product({ prices: [online, counter] })))).toBe(
      '',
    );
    expect(issuesOf(() => assertPassProductDetail(product({ prices: [online, price()] })))).toMatch(
      /same purchase/,
    );
  });

  it('refuses contradictions and untraceable terms', () => {
    const [supplement, separate] = product().coverageRules;
    if (supplement === undefined || separate === undefined) {
      throw new Error('fixture');
    }
    for (const [overrides, message] of [
      [{ officialPriceYen: 1234 }, /officialPriceYen/],
      [{ excludedTrainCategories: ['のぞみ'] }, /excludedTrainCategories/],
      [{ coveredSegmentIds: [seg('third-1')] }, /another coverage/],
      [{ coverageRules: [separate, separate] }, /another coverage/],
      [{ requirements: [[]] }, /no alternative/],
      [{ salesPeriods: [{ from: '2026-12-31', to: '2026-12-01' }] }, /date range/],
      [{ usagePeriods: [{ from: '2026-02-30', to: null }] }, /date range/],
      [{ termsUrl: 'see brochure' }, /termsUrl/],
      [{ prices: [price({ amountYen: 10.5 })], officialPriceYen: null }, /whole-yen/],
      [{ includedSeatReservations: -1 }, /includedSeatReservations/],
      [
        { coverageRules: [{ ...supplement, citation: { ...citation, officialUrl: '' } }] },
        /officialUrl/,
      ],
    ] as const) {
      expect(
        issuesOf(() => assertPassProductDetail(product(overrides as Partial<PassProductDetail>))),
      ).toMatch(message);
    }
  });
});

function item(overrides: Partial<PassCostItem> & Pick<PassCostItem, 'itemId'>): PassCostItem {
  return {
    kind: 'single_fare',
    label: 'fixture',
    supplement: null,
    surchargeType: null,
    legs: [{ journeyId: 'day1', legId: 'r0' }],
    amountYen: 100,
    unknownReason: null,
    explanation: [],
    ...overrides,
  };
}

describe('totalPassCost', () => {
  it('adds up known amounts, zero included', () => {
    const cost = totalPassCost([
      item({ itemId: 'a', amountYen: 0 }),
      item({ itemId: 'b', amountYen: 250 }),
    ]);
    expect(cost).toMatchObject({ totalAmountYen: 250, unknownItemIds: [] });
  });

  it('gives a null total and names the unknown items, for every combination of unknowns', () => {
    const ids = ['a', 'b', 'c', 'd'];
    for (let mask = 1; mask < 2 ** ids.length; mask += 1) {
      const isUnknown = (index: number) => Math.floor(mask / 2 ** index) % 2 === 1;
      const cost = totalPassCost(
        ids.map((itemId, index) =>
          item(
            isUnknown(index)
              ? { itemId, amountYen: null, unknownReason: 'not published' }
              : { itemId },
          ),
        ),
      );
      expect(cost.totalAmountYen).toBeNull();
      expect(cost.unknownItemIds).toEqual(ids.filter((_id, index) => isUnknown(index)));
    }
  });

  it('refuses hand-made totals that hide an unknown amount', () => {
    const items = [
      item({ itemId: 'a' }),
      item({ itemId: 'b', amountYen: null, unknownReason: 'not published' }),
    ];
    for (const [forged, message] of [
      [{ items, totalAmountYen: 100, unknownItemIds: [] }, /null total while an amount/],
      [{ items, totalAmountYen: 100, unknownItemIds: ['b'] }, /null total while an amount/],
      [{ items, totalAmountYen: null, unknownItemIds: ['a'] }, /unknownItemIds/],
      [{ items: items.slice(0, 1), totalAmountYen: 90, unknownItemIds: [] }, /sum to 100/],
      [{ items: items.slice(0, 1), totalAmountYen: null, unknownItemIds: [] }, /sum to 100/],
      [{ items: [], totalAmountYen: 0, unknownItemIds: [] }, /no items/],
    ] as const) {
      expect(issuesOf(() => assertHonestPassCost(forged as unknown as PassCost))).toMatch(message);
    }
    expect(issuesOf(() => totalPassCost([item({ itemId: 'a', amountYen: null })]))).toMatch(
      /why its amount is unknown/,
    );
    expect(issuesOf(() => totalPassCost([item({ itemId: 'a' }), item({ itemId: 'a' })]))).toMatch(
      /repeats an itemId/,
    );
  });
});

function ride(legId: string, segments: string[], serviceCategory = '特急'): ItineraryFareRide {
  return {
    legId,
    operatorIds: ['sk:operator:jp:test-operator'],
    railLineIds: [],
    segmentIds: segments.map(seg),
    boardStationId: sta('a'),
    alightStationId: sta('b'),
    servicePatternId: 'sk:service:jp:test',
    serviceCategory,
    throughServiceId: null,
    surcharges: [],
  };
}

const trip: PassTripRequest = {
  traveller: { category: 'adult', statements: { short_term_visitor: true } },
  purchase: { date: '2026-12-22', channel: null },
  passIds: [PASS],
  journeys: [
    {
      journeyId: 'day1',
      departureTime: '09:00',
      itinerary: {
        itineraryId: 'itin-00000001',
        travelDate: '2026-12-24',
        ticketType: 'ordinary_paper',
        // Leg IDs repeat between journeys on purpose.
        rides: [ride('r0', ['jr-1'], 'のぞみ'), ride('r1', ['jr-2', 'third-1'])],
      },
    },
    {
      journeyId: 'day9',
      departureTime: null,
      itinerary: {
        itineraryId: 'itin-00000002',
        travelDate: '2027-01-01',
        ticketType: 'ordinary_paper',
        rides: [ride('r0', ['jr-1'])],
      },
    },
  ],
};

const day1r0 = { journeyId: 'day1', legId: 'r0' };
const day1r1 = { journeyId: 'day1', legId: 'r1' };
const day9r0 = { journeyId: 'day9', legId: 'r0' };

function section(overrides: Partial<PassSectionCoverage>): PassSectionCoverage {
  return {
    ...day1r0,
    segmentIds: [seg('jr-1')],
    status: 'covered',
    reason: 'fixture',
    costItemIds: [],
    explanation: [step],
    ...overrides,
  };
}

const optionItems: PassCostItem[] = [
  item({ itemId: 'pass', kind: 'pass_price', legs: [], amountYen: 1000 }),
  item({
    itemId: 'nozomi',
    kind: 'supplement',
    supplement: 'special_train_ticket',
    legs: [day1r0],
    amountYen: 50,
  }),
  item({
    itemId: 'third-sector',
    kind: 'supplement',
    supplement: 'other_operator_fare',
    legs: [day1r1],
    amountYen: 30,
  }),
  item({ itemId: 'after-expiry', kind: 'separate_fare', legs: [day9r0], amountYen: 400 }),
];
const sections: PassSectionCoverage[] = [
  section({ status: 'supplement_required', costItemIds: ['nozomi'] }),
  section({ ...day1r1, segmentIds: [seg('jr-2')] }),
  section({
    ...day1r1,
    segmentIds: [seg('third-1')],
    status: 'supplement_required',
    costItemIds: ['third-sector'],
  }),
  section({ ...day9r0, status: 'not_covered', costItemIds: ['after-expiry'] }),
];

function comparison(
  option: Partial<PassOption> = {},
  overrides: Partial<PassComparison> = {},
): PassComparison {
  const singleTickets = totalPassCost([
    item({ itemId: 'itin-1', legs: [day1r0, day1r1], amountYen: 2000 }),
    item({ itemId: 'itin-2', legs: [day9r0], amountYen: 400 }),
  ]);
  const cost = option.cost ?? totalPassCost(optionItems);
  const eligibility = {
    passId: PASS,
    eligible: true,
    reason: 'fixture',
    uncoveredSegmentIds: [seg('jr-1')],
    requiredSupplements: [],
    ...option.eligibility,
  };
  return {
    singleTickets,
    options: [
      {
        passId: PASS,
        usedDates: ['2026-12-24'],
        sections,
        savingYen: passSavingYen(singleTickets, cost, eligibility.eligible),
        ...option,
        cost,
        eligibility,
      },
    ],
    disclaimers: [],
    provenance: testProvenance,
    ...overrides,
  };
}

/** The same option with one amount made unknown. */
function withUnknown(itemId: string): PassCost {
  return totalPassCost(
    optionItems.map((entry) =>
      entry.itemId === itemId
        ? { ...entry, amountYen: null, unknownReason: 'not published' }
        : entry,
    ),
  );
}

describe('assertPassComparison', () => {
  it('compares single tickets with a pass, its supplements and separate fares', () => {
    const result = comparison();
    expect(issuesOf(() => assertPassComparison(result, trip))).toBe('');
    expect(result.options[0]).toMatchObject({ cost: { totalAmountYen: 1480 }, savingYen: 920 });
  });

  it('turns total and saving to null when any single amount of the option is unknown', () => {
    for (const { itemId } of optionItems) {
      const result = comparison({ cost: withUnknown(itemId) });
      expect(
        issuesOf(() => assertPassComparison(result, trip)),
        itemId,
      ).toBe('');
      expect(result.options[0]).toMatchObject({
        cost: { totalAmountYen: null, unknownItemIds: [itemId] },
        savingYen: null,
      });
      const forged = comparison({ cost: withUnknown(itemId), savingYen: 920 });
      expect(
        issuesOf(() => assertPassComparison(forged, trip)),
        itemId,
      ).toMatch(/savingYen/);
    }
  });

  it('gives no saving when a single ticket is unpriced', () => {
    const singleTickets = totalPassCost([
      item({ itemId: 'itin-1', legs: [day1r0, day1r1], amountYen: 2000 }),
      item({ itemId: 'itin-2', legs: [day9r0], amountYen: null, unknownReason: 'no tariff' }),
    ]);
    const honest = comparison({ savingYen: null }, { singleTickets });
    expect(issuesOf(() => assertPassComparison(honest, trip))).toBe('');
    expect(
      issuesOf(() => assertPassComparison(comparison({ savingYen: 520 }, { singleTickets }), trip)),
    ).toMatch(/savingYen/);
  });

  it('gives no saving for a pass the traveller may not buy', () => {
    const base = comparison().options[0]?.eligibility;
    if (base === undefined) {
      throw new Error('fixture');
    }
    const refused = comparison({ eligibility: { ...base, eligible: false } });
    expect(refused.options[0]?.savingYen).toBeNull();
    expect(issuesOf(() => assertPassComparison(refused, trip))).toBe('');
    const unverified = comparison({ eligibility: { ...base, eligible: 'unverified' } });
    expect(unverified.options[0]?.savingYen).toBe(920);
  });

  it('refuses an unverified section that costs nothing', () => {
    const doubtful = sections.map((entry, index) =>
      index === 1 ? { ...entry, status: 'unverified' as const, explanation: [] } : entry,
    );
    expect(issuesOf(() => assertPassComparison(comparison({ sections: doubtful }), trip))).toMatch(
      /unverified section needs an item without an amount/,
    );
    const cost = totalPassCost([
      ...optionItems,
      item({
        itemId: 'doubtful',
        kind: 'separate_fare',
        legs: [day1r1],
        amountYen: null,
        unknownReason: 'coverage not settled',
      }),
    ]);
    const honest = doubtful.map((entry, index) =>
      index === 1 ? { ...entry, costItemIds: ['doubtful'] } : entry,
    );
    expect(issuesOf(() => assertPassComparison(comparison({ sections: honest, cost }), trip))).toBe(
      '',
    );
  });

  it('refuses sections that omit, repeat or contradict something', () => {
    const replace = (index: number, change: Partial<PassSectionCoverage>) => ({
      sections: sections.map((entry, at) => (at === index ? { ...entry, ...change } : entry)),
    });
    for (const [option, message] of [
      [{ sections: sections.slice(0, 2) }, /every segment of leg/],
      [{ sections: [...sections, section({})] }, /every segment of leg/],
      [replace(1, { segmentIds: [] }), /can only be unverified/],
      [replace(0, { costItemIds: [] }), /do not say so/],
      [replace(0, { status: 'covered' }), /do not say so/],
      [replace(3, { costItemIds: ['pass'] }), /does not pay for its leg/],
      [replace(3, { costItemIds: ['missing'] }), /does not pay for its leg/],
      [replace(3, { status: 'covered', costItemIds: [] }), /when the pass is not used/],
      [replace(1, { explanation: [] }), /cite at least one rule/],
      [replace(1, { legId: 'r7' }), /unknown leg/],
      [{ usedDates: ['2026-12-25'] }, /usedDates/],
      [{ cost: totalPassCost(optionItems.slice(1)) }, /must contain the pass price/],
    ] as [Partial<PassOption>, RegExp][]) {
      expect(issuesOf(() => assertPassComparison(comparison(option), trip))).toMatch(message);
    }
  });

  it('refuses charges that belong to no section and legs nobody pays for', () => {
    const orphan = totalPassCost([
      ...optionItems,
      item({ itemId: 'orphan', kind: 'separate_fare', legs: [day1r1] }),
    ]);
    expect(issuesOf(() => assertPassComparison(comparison({ cost: orphan }), trip))).toMatch(
      /belongs to no section/,
    );
    for (const legs of [[day1r0], [day1r0, day1r1, day9r0, day9r0]]) {
      const singleTickets = totalPassCost([item({ itemId: 'itin-1', legs })]);
      expect(issuesOf(() => assertPassComparison(comparison({}, { singleTickets }), trip))).toMatch(
        /every leg exactly once/,
      );
    }
  });

  it('answers every requested pass', () => {
    expect(issuesOf(() => assertPassComparison(comparison({}, { options: [] }), trip))).toMatch(
      /every requested pass/,
    );
  });
});

describe('assertPassTripRequest', () => {
  it('accepts repeated leg IDs across journeys but not within one', () => {
    expect(issuesOf(() => assertPassTripRequest(trip))).toBe('');
    const [first] = trip.journeys;
    if (first === undefined) {
      throw new Error('fixture');
    }
    const twice = { ...first.itinerary, rides: [ride('r0', ['jr-1']), ride('r0', ['jr-2'])] };
    for (const journeys of [
      [],
      [first, first],
      [...trip.journeys].reverse(),
      [{ ...first, itinerary: twice }],
      [{ ...first, itinerary: { ...first.itinerary, travelDate: '2026-02-30' } }],
      [{ ...first, departureTime: '9am' }],
    ]) {
      expect(issuesOf(() => assertPassTripRequest({ ...trip, journeys }))).not.toBe('');
    }
    expect(issuesOf(() => assertPassTripRequest({ ...trip, passIds: [PASS, PASS] }))).toMatch(
      /distinct/,
    );
  });
});
