import {
  assertHonestFareQuote,
  createUnpricedFareQuote,
  type FareBreakdownItem,
  type FareExplanationStep,
  type FareQuote,
  type UnpricedFareQuoteStatus,
} from '@senkiro/contracts';
import { createFareQuoteFields } from '../engine.ts';
import { type Billing, type LongDistanceFareInput, resolveBilling } from './billing.ts';
import { FIXED_PAIR_FARES } from './fixed-pairs.ts';
import {
  type BillingLeg,
  distanceOf,
  findRouteIssue,
  indexOnRoute,
  JR_OPERATORS,
  type JrCompany,
  jrCompanyOf,
  type LongDistanceLeg,
  type OperatingKmSource,
  operatingKmOf,
  resolvedPathOf,
  stationsOf,
} from './route.ts';
import { cite, type LongDistanceRule, provenanceOf } from './rules.ts';
import {
  CITY_ZONE_STATIONS,
  SPECIAL_AREA_STATIONS,
  SUBURBAN_AREA_STATIONS,
} from './station-tables.ts';
import {
  NAGOYA_ACCESSIBILITY_SECTION,
  OSAKA_URBAN_SECTION,
  parseStationTable,
  placeOf,
  RULE_STATIONS,
  type StationId,
  samePlace,
} from './stations.ts';
import { type JrTariff, jrCompanyAddition, jrTariffFare } from './tariffs.ts';
import { suburbanAreaOf, validityDaysFor } from './validity.ts';
import { JR_FARE_VERSION } from './version.ts';

/** One part of a fare with the rule it comes from. */
export interface PricedItem {
  label: string;
  company: JrCompany | null;
  km: number | null;
  amountYen: number;
  rule: LongDistanceRule;
  notes: string;
}

type Pricing =
  | { status: 'OK'; items: PricedItem[] }
  | { status: UnpricedFareQuoteStatus; reason: string; steps: FareExplanationStep[] };

function missing(reason: string, rule: LongDistanceRule): Pricing {
  return { status: 'MISSING_DATA', reason, steps: [cite(rule, 'WARNING')] };
}

// ---------------------------------------------------------------------------
// Fixed amounts between two stations (Articles 79 and 80)
// ---------------------------------------------------------------------------

type FixedPairArea = keyof typeof FIXED_PAIR_FARES;

const pairKey = (a: StationId, b: StationId) => [placeOf(a), placeOf(b)].sort().join(' ');

function fixedPairs(area: FixedPairArea, stationTable: string): Map<string, number> {
  const idByName = new Map<string, StationId>();
  for (const [id, name] of parseStationTable(stationTable)) {
    if (!idByName.has(name)) {
      idByName.set(name, id);
    }
  }
  const idFor = (name: string) => {
    const id = idByName.get(name);
    if (id === undefined) {
      throw new Error(`${area} has no station ${name}.`);
    }
    return id;
  };
  const fares = new Map<string, number>();
  for (const line of FIXED_PAIR_FARES[area].trim().split('\n')) {
    const [from = '', yen, ...others] = line.split(' ');
    for (const to of others) {
      fares.set(pairKey(idFor(from), idFor(to)), Number(yen));
    }
  }
  return fares;
}

const TOKYO_PAIRS = fixedPairs(
  'suburban:tokyo',
  // Ōkubo, Shin-Ōkubo and other names occur once in the Tokyo area, so names are unambiguous.
  `${CITY_ZONE_STATIONS['city-zone:tokyo']}\n${SUBURBAN_AREA_STATIONS['suburban:tokyo']}`,
);
const NAGOYA_PAIRS = fixedPairs(
  'nagoya-accessibility',
  SPECIAL_AREA_STATIONS['nagoya-accessibility'],
);
const OSAKA_PAIRS = fixedPairs('osaka-urban', SPECIAL_AREA_STATIONS['osaka-urban']);

/** Article 80 (2): stations whose fare to Shin-Kobe is the fixed one to Kobe. */
const SHIN_KOBE_AS_KOBE = new Set(
  [...parseStationTable(SPECIAL_AREA_STATIONS['osaka-urban'])].flatMap(([id, name]) =>
    '京都 千里丘 岸辺 吹田 茨木 JR総持寺 摂津富田 高槻 山崎 長岡京 向日町 桂川 西大路'
      .split(' ')
      .includes(name)
      ? [placeOf(id)]
      : [],
  ),
);

// ---------------------------------------------------------------------------
// Sections with their own amounts
// ---------------------------------------------------------------------------

/** Article 78 with Article 80: every station lies in the urban section around Osaka. */
function isOsakaUrban(route: readonly BillingLeg[]): boolean {
  const usesShinkansen = route.some(({ isShinkansen }) => isShinkansen);
  return (
    route.every(({ operatorId }) => ['west', 'central'].includes(jrCompanyOf(operatorId) ?? '')) &&
    stationsOf(route).every(
      (id) =>
        OSAKA_URBAN_SECTION.has(id) || (usesShinkansen && samePlace(id, RULE_STATIONS.新神戸)),
    )
  );
}

function priceOsakaUrban(route: readonly BillingLeg[]): Pricing {
  const [from, to] = endsOf(route);
  const { 新神戸, 神戸 } = RULE_STATIONS;
  const asKobe = (id: StationId, other: StationId) =>
    samePlace(id, 新神戸) && SHIN_KOBE_AS_KOBE.has(placeOf(other)) ? 神戸 : id;
  const km = operatingKmOf(route);
  const fixed = OSAKA_PAIRS.get(pairKey(asKobe(from, to), asKobe(to, from)));
  const charge = accessibilityItem('west');
  if (fixed !== undefined) {
    return { status: 'OK', items: [fixedPairItem(fixed, 'west', km), charge] };
  }
  const fare = jrTariffFare('osaka-urban', distanceOf(route));
  return fare.status === 'OK'
    ? {
        status: 'OK',
        items: [
          {
            label: 'JR base fare (urban section around Osaka)',
            company: 'west',
            km,
            amountYen: fare.amountYen,
            rule: 'osakaUrbanFare',
            notes: 'Article 78 rates.',
          },
          charge,
        ],
      }
    : missing(fare.reason, 'osakaUrbanFare');
}

function endsOf(route: readonly BillingLeg[]): [StationId, StationId] {
  const stations = stationsOf(route);
  return [stations[0] as StationId, stations.at(-1) as StationId];
}

function fixedPairItem(amountYen: number, company: JrCompany, km: number): PricedItem {
  return {
    label: 'JR base fare (fixed amount)',
    company,
    km,
    amountYen,
    rule: 'fixedPairFare',
    notes: 'Appended table 2 イの7.',
  };
}

function accessibilityItem(company: JrCompany): PricedItem {
  return {
    label: 'Station accessibility charge',
    company,
    km: null,
    amountYen: 10,
    rule: 'accessibilityCharge',
    notes: 'Article 140, collected together with the fare.',
  };
}

/** JR Central sections with an accessibility charge (Article 140 (1) (2)). */
function isCentralAccessibilitySection(route: readonly BillingLeg[]): boolean {
  if (route.some(({ operatorId }) => jrCompanyOf(operatorId) !== 'central')) {
    return false;
  }
  if (route.every(({ isShinkansen }) => !isShinkansen)) {
    return stationsOf(route).every((id) => NAGOYA_ACCESSIBILITY_SECTION.has(id));
  }
  const { 東京, 品川, 名古屋, 岐阜羽島 } = RULE_STATIONS;
  return (
    route.every(({ isShinkansen }) => isShinkansen) &&
    [
      [東京, 品川],
      [名古屋, 岐阜羽島],
    ].some((section) => stationsOf(route).every((id) => section.some((end) => samePlace(end, id))))
  );
}

function priceCentralAccessibilitySection(
  route: readonly BillingLeg[],
  distances: OperatingKmSource | undefined,
): Pricing {
  const [from, to] = endsOf(route);
  const km = operatingKmOf(route);
  const charge = accessibilityItem('central');
  const { 東京, 品川 } = RULE_STATIONS;
  if ([東京, 品川].every((station) => [from, to].some((end) => samePlace(end, station)))) {
    return {
      status: 'OK',
      items: [
        {
          label: 'JR base fare (fixed amount)',
          company: 'central',
          km,
          amountYen: 170,
          rule: 'tokyoShinagawaShinkansen',
          notes: 'Article 79-2.',
        },
        charge,
      ],
    };
  }
  const distance = distanceOf(route);
  const fixed = NAGOYA_PAIRS.get(pairKey(from, to));
  const fare = jrTariffFare('honshu', distance);
  if (fixed === undefined && fare.status !== 'OK') {
    return missing(fare.reason, 'trunkFare');
  }
  const base: PricedItem =
    fixed !== undefined
      ? fixedPairItem(fixed, 'central', km)
      : {
          label: 'JR base fare',
          company: 'central',
          km,
          amountYen: fare.amountYen ?? 0,
          rule: fare.status === 'OK' ? fare.rule : 'trunkFare',
          notes: 'Honshu rates.',
        };
  // Article 79 (2): the total may not exceed the fare to the first station outside.
  const outside = distances?.kmToFirstStationOutside?.({ fromStationId: from, toStationId: to });
  if (outside === undefined || outside === null) {
    return missing(
      'The 10 yen accessibility charge is limited by the fare to the next station outside its section, and no source gives the distance to that station.',
      'accessibilityCharge',
    );
  }
  if (outside === 'none') {
    return { status: 'OK', items: [base, charge] };
  }
  const limit = jrTariffFare('honshu', { kind: 'trunk', operatingKm: outside, fareKm: null });
  if (limit.status !== 'OK' || distance.kind !== 'trunk' || outside <= km) {
    return missing(
      'The fare to the next station outside the accessibility section could not be calculated.',
      'accessibilityCharge',
    );
  }
  const room = Math.max(0, limit.amountYen - base.amountYen);
  return room >= charge.amountYen
    ? { status: 'OK', items: [base, charge] }
    : {
        status: 'OK',
        items: [
          {
            ...base,
            notes: `${base.notes} No room for the accessibility charge (Article 79 (2)).`,
          },
          ...(room > 0 ? [{ ...charge, amountYen: room }] : []),
        ],
      };
}

/** Article 85-2: sections with an additional fare, and what identifies them on a route. */
const SECTION_SURCHARGES: readonly {
  between: readonly [StationId, StationId];
  /** Stations whose additional fare this amount settles, and which need one when on a route. */
  signs: readonly StationId[];
  company: JrCompany;
  amountYen: number;
}[] = [
  {
    between: [RULE_STATIONS.南千歳, RULE_STATIONS.新千歳空港],
    signs: [RULE_STATIONS.新千歳空港],
    company: 'hokkaido',
    amountYen: 20,
  },
  {
    between: [RULE_STATIONS.日根野, RULE_STATIONS.関西空港],
    signs: [RULE_STATIONS.関西空港, RULE_STATIONS.りんくうタウン],
    company: 'west',
    amountYen: 220,
  },
  {
    between: [RULE_STATIONS.りんくうタウン, RULE_STATIONS.関西空港],
    signs: [RULE_STATIONS.関西空港, RULE_STATIONS.りんくうタウン],
    company: 'west',
    amountYen: 170,
  },
  {
    between: [RULE_STATIONS.日根野, RULE_STATIONS.りんくうタウン],
    signs: [RULE_STATIONS.りんくうタウン],
    company: 'west',
    amountYen: 160,
  },
  {
    between: [RULE_STATIONS.田吉, RULE_STATIONS.宮崎空港],
    signs: [RULE_STATIONS.宮崎空港],
    company: 'kyushu',
    amountYen: 130,
  },
];

function sectionSurcharges(
  route: readonly BillingLeg[],
): { items: PricedItem[] } | { missing: string } {
  const isOn = (id: StationId) => indexOnRoute(route, id) !== -1;
  const items: PricedItem[] = [];
  const add = (company: JrCompany, amountYen: number, [from, to]: readonly StationId[]) =>
    items.push({
      label: 'Additional fare for a section',
      company,
      km: null,
      amountYen,
      rule: 'sectionSurcharge',
      notes: `${from}–${to}`,
    });
  const settled = new Set<StationId>();
  for (const { between, signs, company, amountYen } of SECTION_SURCHARGES) {
    if (between.every(isOn) && !signs.some((id) => settled.has(id))) {
      add(company, amountYen, between);
      for (const id of signs) {
        settled.add(id);
      }
    }
  }
  const unsettled = SECTION_SURCHARGES.flatMap(({ signs }) => signs).find(
    (id) => isOn(id) && !settled.has(id),
  );
  if (unsettled !== undefined) {
    return { missing: `The additional fare at ${unsettled} needs the station where it starts.` };
  }
  const companies = new Set(route.map(({ operatorId }) => jrCompanyOf(operatorId)));
  if (companies.has('shikoku') && companies.size > 1) {
    const section = [RULE_STATIONS.児島, RULE_STATIONS.宇多津];
    if (!section.every(isOn)) {
      return { missing: 'The Seto Ohashi section needs Kojima and Utazu on the route.' };
    }
    add('shikoku', 110, section);
  }
  return { items };
}

const TARIFF_BY_COMPANY: Record<JrCompany, JrTariff> = {
  hokkaido: 'hokkaido',
  east: 'east',
  central: 'honshu',
  west: 'honshu',
  shikoku: 'shikoku',
  kyushu: 'kyushu',
};

const COMPANY_NAMES: Record<JrCompany, string> = {
  hokkaido: 'JR Hokkaido',
  east: 'JR East',
  central: 'JR Central',
  west: 'JR West',
  shikoku: 'JR Shikoku',
  kyushu: 'JR Kyushu',
};

function priceByDistance(route: readonly BillingLeg[]): Pricing {
  const byCompany = new Map<JrCompany, BillingLeg[]>();
  for (const leg of route) {
    const company = jrCompanyOf(leg.operatorId);
    if (company !== null) {
      byCompany.set(company, [...(byCompany.get(company) ?? []), leg]);
    }
  }
  const tariffs = new Set([...byCompany.keys()].map((company) => TARIFF_BY_COMPANY[company]));
  const [onlyTariff] = tariffs;
  const [onlyCompany] = byCompany.keys();
  const isSingleTariff = tariffs.size === 1 && onlyTariff !== undefined;
  const distance = distanceOf(route);
  const base = jrTariffFare(isSingleTariff ? onlyTariff : 'honshu', distance);
  if (base.status !== 'OK') {
    return missing(base.reason, distance.kind === 'trunk' ? 'trunkFare' : 'mixedFare');
  }
  const items: PricedItem[] = [
    {
      label: isSingleTariff ? 'JR base fare' : 'JR base fare (whole distance at Honshu rates)',
      company: byCompany.size === 1 ? (onlyCompany ?? null) : null,
      km: distance.operatingKm,
      amountYen: base.amountYen,
      rule: base.rule,
      notes:
        distance.kind === 'mixed'
          ? `Fare-calculation distance ${distance.fareKm} km.`
          : 'Counted over the operating km.',
    },
  ];
  if (!isSingleTariff) {
    for (const [company, legs] of byCompany) {
      if (company === 'central' || company === 'west') {
        continue;
      }
      const own = distanceOf(legs);
      const addition = jrCompanyAddition(company, own);
      if (addition.status !== 'OK') {
        return missing(addition.reason, 'companySurcharge');
      }
      items.push({
        label: `${COMPANY_NAMES[company]} addition`,
        company,
        km: own.operatingKm,
        amountYen: addition.amountYen,
        rule: 'companySurcharge',
        notes: `Difference between the ${COMPANY_NAMES[company]} and the Honshu fare for its own distance.`,
      });
    }
  }
  return { status: 'OK', items };
}

/** The parts of the full adult fare over a billed route, before any discount. */
export function priceFareItems(
  input: LongDistanceFareInput,
  billed: Extract<Billing, { status: 'OK' }>,
): Pricing {
  const { route } = billed;
  const surcharges = sectionSurcharges(route);
  if ('missing' in surcharges) {
    return missing(surcharges.missing, 'sectionSurcharge');
  }
  const [from, to] = endsOf(route);
  const usesShinkansen = route.some(({ isShinkansen }) => isShinkansen);
  let pricing: Pricing;
  if (isOsakaUrban(route)) {
    pricing = priceOsakaUrban(route);
  } else if (isCentralAccessibilitySection(route)) {
    pricing = priceCentralAccessibilitySection(route, input.distances);
  } else {
    const tokyoPair = TOKYO_PAIRS.get(pairKey(from, to));
    const pair = tokyoPair ?? NAGOYA_PAIRS.get(pairKey(from, to));
    if (pair !== undefined && usesShinkansen) {
      return missing(
        'A fixed fare exists between these stations, but whether it covers the Shinkansen was not settled.',
        'fixedPairFare',
      );
    }
    // A detour between two stations of the Tokyo area is sold at the fare of the shortest route.
    pricing =
      tokyoPair !== undefined && suburbanAreaOf(route) === 'suburban:tokyo'
        ? { status: 'OK', items: [fixedPairItem(tokyoPair, 'east', operatingKmOf(route))] }
        : priceByDistance(route);
  }
  return pricing.status === 'OK'
    ? { status: 'OK', items: [...pricing.items, ...surcharges.items] }
    : pricing;
}

/** Articles 92 and 74-2: 20% off the whole fare of the ticket, then less than 10 yen is dropped. */
export function studentFareYen(fullFareYen: number): number {
  return Math.floor((fullFareYen * 8) / 100) * 10;
}

/**
 * Prices one JR one-way ticket for adults. Anything the recorded rules do not settle, or whose
 * operating km no source gives, comes back without an amount.
 */
export function quoteLongDistanceFare(input: LongDistanceFareInput): FareQuote {
  const { request, route } = input;
  const billed = resolveBilling(input);
  const steps = [...billed.explanation];
  const hasPath = findRouteIssue(route, request.originStationId, request.destinationStationId);
  const actualPath = hasPath === null ? resolvedPathOf(route) : null;
  const fields = createFareQuoteFields(request);
  const base = {
    ...fields,
    id: input.discount === undefined ? fields.id : (`${fields.id}-${input.discount}` as const),
    actualPath,
    explanation: steps,
    ruleVersionUsed: JR_FARE_VERSION.id,
  };
  const refuse = (status: UnpricedFareQuoteStatus, reason: string): FareQuote => {
    const quote = createUnpricedFareQuote(
      { ...base, provenance: provenanceOf(steps) },
      status,
      reason,
    );
    assertHonestFareQuote(quote);
    return quote;
  };
  if (billed.status !== 'OK') {
    return refuse(billed.status, billed.reason);
  }
  const pricing = priceFareItems(input, billed);
  if (pricing.status !== 'OK') {
    steps.push(...pricing.steps);
    return refuse(pricing.status, pricing.reason);
  }

  const billedKm = operatingKmOf(billed.route);
  const suburbanArea = suburbanAreaOf(route);
  if (input.discount === 'student' && billedKm <= 100) {
    steps.push(cite('studentDiscount', 'REJECTED', `${billedKm} km are not more than 100 km.`));
    return refuse(
      'NOT_APPLICABLE',
      `The student discount needs more than 100 operating km; this ticket has ${billedKm} km.`,
    );
  }
  const fullBreakdown: FareBreakdownItem[] = pricing.items.map(
    ({ label, company, km, amountYen, notes }) => ({
      label,
      productKind: 'base_fare',
      operatorId: company === null ? null : JR_OPERATORS[company],
      distanceKm: km,
      amountYen,
      dataNature: 'manual-verified',
      notes,
    }),
  );
  const fullFare = fullBreakdown.reduce((sum, { amountYen }) => sum + (amountYen ?? 0), 0);
  steps.push(...new Map(pricing.items.map(({ rule }) => [rule, cite(rule)])).values());
  let breakdown = fullBreakdown;
  if (input.discount === 'student') {
    // Amounts of a breakdown cannot be negative, so the discounted ticket is one item.
    const operators = new Set(fullBreakdown.map(({ operatorId }) => operatorId));
    breakdown = [
      {
        label: 'JR base fare with student discount',
        productKind: 'base_fare',
        operatorId: operators.size === 1 ? (fullBreakdown[0]?.operatorId ?? null) : null,
        distanceKm: billedKm,
        amountYen: studentFareYen(fullFare),
        dataNature: 'manual-verified',
        notes: `20% off ${fullFare} yen, less than 10 yen dropped.`,
      },
    ];
    steps.push(
      cite(
        'studentDiscount',
        'APPLIED',
        `${billedKm} km are more than 100 km: 20% off ${fullFare} yen.`,
      ),
      cite('noDoubleDiscount'),
    );
  }
  steps.push(
    cite(
      'validity',
      'APPLIED',
      `${billedKm} km are counted${suburbanArea ? `; ${suburbanArea}` : ''}.`,
    ),
  );
  const isSameRoute =
    actualPath !== null &&
    billed.route.length === route.length &&
    billed.route.every(
      (leg, index) => (leg as Partial<LongDistanceLeg>).segmentId === route[index]?.segmentId,
    );
  const quote: FareQuote = {
    ...base,
    status: 'OK',
    statusReason: 'Priced under the JR passenger rules.',
    billedPath: isSameRoute ? actualPath : null,
    pathsDiffer: !isSameRoute,
    pathDiffSummary: isSameRoute
      ? null
      : `The fare is counted from ${endsOf(billed.route).join(' to ')} over ${billedKm} km.`,
    validityDays: validityDaysFor(billedKm, suburbanArea !== null),
    stopoverAllowed: suburbanArea === null && billedKm > 100,
    provenance: provenanceOf(steps),
    totalAmountYen: breakdown.reduce((sum, { amountYen }) => sum + (amountYen ?? 0), 0),
    breakdown,
  };
  assertHonestFareQuote(quote);
  return quote;
}

/**
 * Article 68 (4): the tickets a route takes, one quote each. A route without a loop or turnback
 * gives a single quote.
 */
export function quoteTicketsForRoute(input: LongDistanceFareInput): FareQuote[] {
  const billing = resolveBilling(input);
  return billing.status === 'OK' || billing.tickets === undefined
    ? [quoteLongDistanceFare(input)]
    : billing.tickets.map((route) => {
        const [originStationId, destinationStationId] = endsOf(route);
        return quoteLongDistanceFare({
          ...input,
          route,
          request: { ...input.request, originStationId, destinationStationId },
        });
      });
}
