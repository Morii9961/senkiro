import {
  assertPassComparison,
  assertPassTripRequest,
  type FareExplanationStep,
  type PassComparison,
  type PassCostItem,
  type PassEligibility,
  type PassOption,
  type PassSectionCoverage,
  type PassTravellerCategory,
  type PassTripLegRef,
  type PassTripRequest,
  passSavingYen,
  type SkId,
  type SurchargeType,
  serviceTimeToMinutes,
  totalPassCost,
} from '@senkiro/contracts';
import {
  judgeCoverage,
  type PassSegment,
  type SectionVerdict,
  type SupplementNeed,
  type TripLeg,
  traceRide,
} from './coverage.ts';
import { PASS_DEFINITIONS } from './products.ts';
import { type PassClause, type PassDefinition, type SegmentId, stepOf } from './terms.ts';
import {
  refKey,
  refOf,
  type SingleItem,
  singleTicketItems,
  type TripTicket,
  ticketProblem,
} from './tickets.ts';
import {
  isWithin,
  latestStart,
  type PassWindow,
  priceOf,
  type TripTiming,
  type UseOfPass,
  windowsOf,
} from './validity.ts';

/** A stretch of the trip that the pass does not cover, for which an ordinary ticket is due. */
export interface PassSectionFareRequest {
  /** Consecutive sections, in travel order; several legs when one fare pays for them. */
  portions: (PassTripLegRef & { segmentIds: SegmentId[]; surcharges: SurchargeType[] })[];
  travelDate: string;
  travellerCategory: PassTravellerCategory;
}

export interface PassSectionFare {
  /** Fare and charges of exactly these sections; `null` when it is not known. */
  amountYen: number | null;
  unknownReason: string | null;
  isSample: boolean;
  explanation: FareExplanationStep[];
}

export interface PassTripContext {
  /** Network data of the rides, e.g. `TrackGraphIndex.getSegment` or `lineSection` results. */
  getSegment(id: SegmentId): PassSegment | undefined;
  /** What the trip costs without a pass; see `ticketsFromItineraryFare`. */
  tickets: readonly TripTicket[];
  /**
   * Prices a stretch that no supplied ticket pays for by itself. Without it, a ride that the
   * pass covers in part has an unknown cost.
   */
  quoteSection?(request: PassSectionFareRequest): PassSectionFare | undefined;
  /** Replaces the built-in products. */
  passes?: readonly PassDefinition[];
}

interface Trip {
  request: PassTripRequest;
  context: PassTripContext;
  legs: TripLeg[];
  timings: TripTiming[];
  singles: SingleItem[];
}

// ---------------------------------------------------------------------------
// Eligibility
// ---------------------------------------------------------------------------

type Buyer = Pick<PassEligibility, 'eligible' | 'reason'>;

function buyerOf(
  definition: PassDefinition,
  { traveller, purchase }: PassTripRequest,
  fitsPurchase: boolean,
): Buyer {
  const { requirements, salesPeriods } = definition.product;
  if (salesPeriods !== null && !salesPeriods.some((period) => isWithin(period, purchase.date))) {
    return { eligible: false, reason: 'The pass is not on sale on the purchase date.' };
  }
  const { statements } = traveller;
  const results = (requirements ?? []).map((alternatives) => {
    const known = alternatives.map(({ kind }) =>
      kind === 'japanese_resident_abroad' &&
      statements[kind] === true &&
      purchase.channel !== 'overseas_agent'
        ? purchase.channel === null
          ? undefined
          : false
        : statements[kind],
    );
    const ok = known.includes(true) ? true : known.includes(undefined) ? undefined : false;
    return { ok, summary: alternatives.map(({ summary }) => summary).join(' Or: ') };
  });
  const refused = results.find(({ ok }) => ok === false);
  if (refused !== undefined) {
    return { eligible: false, reason: refused.summary };
  }
  if (!fitsPurchase) {
    const latest = latestStart(definition, purchase);
    return {
      eligible: false,
      reason:
        latest === null
          ? 'Every day of the trip on which the pass could be used is before the purchase.'
          : `Bought on ${purchase.date}, the pass has to be started between that day and ${latest}.`,
    };
  }
  if (requirements === null) {
    return { eligible: 'unverified', reason: 'No published rule on who may buy it was found.' };
  }
  if (salesPeriods === null) {
    return { eligible: 'unverified', reason: 'The sales period is not established.' };
  }
  const open = results.find(({ ok }) => ok === undefined);
  return open === undefined
    ? { eligible: true, reason: 'The stated facts meet the published conditions.' }
    : { eligible: 'unverified', reason: `Not confirmed: ${open.summary}` };
}

// ---------------------------------------------------------------------------
// Cost of one way to use the pass
// ---------------------------------------------------------------------------

interface JudgedLeg {
  leg: TripLeg;
  verdicts: SectionVerdict[];
}

function outOfWindow(clause: PassClause, use: UseOfPass, usable: boolean): SectionVerdict {
  const unknown = use === 'unknown';
  const reason = unknown
    ? 'The terms or the departure time do not settle whether the pass is still valid.'
    : usable
      ? 'The pass is not valid at this time.'
      : 'The trip has no day inside the period of use of the pass.';
  return {
    status: unknown ? 'unverified' : 'not_covered',
    reason,
    explanation: [stepOf(clause, unknown ? 'WARNING' : 'REJECTED', reason)],
    needs: [],
  };
}

function judgeLegs(definition: PassDefinition, trip: Trip, window: PassWindow | null): JudgedLeg[] {
  const { terms, product } = definition;
  const validityAt = ({ journeyIndex, rideIndex }: TripLeg): UseOfPass =>
    window?.validityAt(journeyIndex, rideIndex) ?? 'out';
  const verdicts = judgeCoverage(
    definition,
    trip.legs.filter((leg) => validityAt(leg) !== 'out'),
    trip.request.traveller.category,
  );
  const usable = window !== null || product.usagePeriods === null;
  return trip.legs.map((leg) => {
    const use = validityAt(leg);
    const judged = verdicts.get(leg);
    if (judged === undefined) {
      return { leg, verdicts: leg.sections.map(() => outOfWindow(terms.validity, use, usable)) };
    }
    return {
      leg,
      verdicts: judged.map((verdict) =>
        use === 'unknown' && verdict.status !== 'not_covered' && verdict.status !== 'unverified'
          ? outOfWindow(terms.validity, use, usable)
          : verdict,
      ),
    };
  });
}

type CostEntry = PassCostItem & { legs: PassTripLegRef[] };

class CostItems {
  readonly items = new Map<string, CostEntry>();

  /** Adds an item or, when it exists, lets it pay for one more leg. Returns its ID. */
  owe(item: Omit<PassCostItem, 'legs' | 'label'> & { label: string }, leg: TripLeg): string {
    const ref = refOf(leg);
    const known = this.items.get(item.itemId);
    if (known === undefined) {
      this.items.set(item.itemId, { ...item, legs: [ref] });
    } else if (!known.legs.some((other) => refKey(other) === refKey(ref))) {
      known.legs.push(ref);
    }
    return item.itemId;
  }
}

function supplementItem(
  need: SupplementNeed,
  { leg, verdicts }: JudgedLeg,
  { context, request }: Trip,
): Omit<PassCostItem, 'legs'> {
  let amountYen = need.amount === 'single_ticket' ? null : need.amount;
  let { unknownReason } = need;
  if (need.amount === 'single_ticket') {
    const key = refKey(refOf(leg));
    const ticket = context.tickets.find(
      ({ kind, surchargeType, legs }) =>
        kind === 'surcharge' &&
        surchargeType === need.surchargeType &&
        legs.length === 1 &&
        legs.every((ref) => refKey(ref) === key),
    );
    const isWhole = verdicts.every(
      ({ status }) => status === 'covered' || status === 'supplement_required',
    );
    if (!isWhole) {
      unknownReason = 'The pass covers only part of this ride, so its charge is not known.';
    } else if (ticket !== undefined) {
      const problem = ticketProblem(ticket, request.traveller.category);
      amountYen = problem === null ? ticket.amountYen : null;
      unknownReason = problem ?? unknownReason;
    }
  }
  return {
    itemId: need.key,
    kind: 'supplement',
    label: need.label,
    supplement: need.supplement,
    surchargeType: need.surchargeType,
    amountYen,
    unknownReason: amountYen === null ? unknownReason : null,
    explanation: [stepOf(need.clause)],
  };
}

interface Portion {
  leg: TripLeg;
  segmentIds: SegmentId[];
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/** The ordinary fare for a stretch that the pass leaves out. */
function separateFare(
  portions: readonly Portion[],
  { context, request }: Trip,
): Pick<PassCostItem, 'amountYen' | 'unknownReason' | 'explanation'> {
  const { category } = request.traveller;
  const [first] = portions;
  const keys = portions.map(({ leg }) => refKey(refOf(leg)));
  const segmentIds = portions.flatMap((portion) => portion.segmentIds);
  const charges = portions.flatMap(({ leg }) =>
    leg.ride.surcharges.filter((type) => type !== 'none'),
  );
  const ticket = context.tickets.find(
    (entry) =>
      entry.kind === 'base_fare' &&
      entry.segmentIds !== null &&
      sameList(entry.segmentIds, segmentIds) &&
      sameList(entry.legs.map(refKey), keys),
  );
  if (ticket !== undefined && charges.length === 0) {
    const problem = ticketProblem(ticket, category);
    return {
      amountYen: problem === null ? ticket.amountYen : null,
      unknownReason: problem,
      explanation: ticket.explanation,
    };
  }
  const quoted = context.quoteSection?.({
    portions: portions.map(({ leg, segmentIds: ids }) => ({
      ...refOf(leg),
      segmentIds: ids,
      surcharges: leg.ride.surcharges,
    })),
    travelDate: first?.leg.journey.itinerary.travelDate ?? '',
    travellerCategory: category,
  });
  if (quoted === undefined || quoted.isSample || quoted.amountYen === null) {
    return {
      amountYen: null,
      unknownReason:
        (quoted?.isSample
          ? 'Only a sample fare exists for this stretch, so it is not compared.'
          : quoted?.unknownReason) ?? 'The fare for this stretch alone is not known.',
      explanation: quoted?.explanation ?? [],
    };
  }
  return { amountYen: quoted.amountYen, unknownReason: null, explanation: quoted.explanation };
}

interface Evaluated {
  option: PassOption;
  /** Amounts that are certainly owed but unknown. */
  owedUnknown: number;
  /** Sections that may or may not cost something. */
  openUnknown: number;
  knownYen: number;
  coveredSections: number;
  startDate: string;
}

function evaluate(
  definition: PassDefinition,
  trip: Trip,
  window: PassWindow | null,
  buyer: Buyer,
): Evaluated {
  const { product } = definition;
  const { request, singles } = trip;
  const judged = judgeLegs(definition, trip, window);
  const costs = new CostItems();

  const price = priceOf(definition, request, window?.startDate ?? null);
  const passItem: PassCostItem = {
    itemId: 'pass',
    kind: 'pass_price',
    label: product.names.en ?? product.id,
    supplement: null,
    surchargeType: null,
    legs: [],
    amountYen: price.amountYen,
    unknownReason: price.amountYen === null ? price.reason : null,
    explanation:
      price.price === null
        ? []
        : [stepOf({ ...price.price.citation, summary: 'Published price of the pass.' })],
  };

  const separateIds = new Map<TripLeg, string[]>();
  const singleOf = (leg: TripLeg) => singles.findIndex(({ legs }) => legs.includes(leg));
  // A fare whose legs all lie outside the pass is simply bought as without one.
  const uncovered = new Set(
    judged
      .filter(
        ({ verdicts }) =>
          verdicts.length > 0 && verdicts.every(({ status }) => status === 'not_covered'),
      )
      .map(({ leg }) => leg),
  );
  for (const { item, legs } of singles.filter(({ legs: all }) =>
    all.every((leg) => uncovered.has(leg)),
  )) {
    const itemId = `ordinary:${item.itemId}`;
    for (const leg of legs) {
      costs.owe({ ...item, itemId, kind: 'separate_fare' }, leg);
      separateIds.set(
        leg,
        leg.sections.map(() => itemId),
      );
    }
  }
  // Elsewhere, consecutive uncovered sections paid for by one ordinary fare belong together.
  let stretch: Portion[] = [];
  let stretchIndex = 0;
  const closeStretch = () => {
    const [first] = stretch;
    if (first !== undefined) {
      const itemId = `separate:${stretchIndex}`;
      stretchIndex += 1;
      const fare = separateFare(stretch, trip);
      for (const { leg } of stretch) {
        costs.owe(
          {
            itemId,
            kind: 'separate_fare',
            label: 'Ordinary ticket',
            supplement: null,
            surchargeType: null,
            ...fare,
          },
          leg,
        );
      }
    }
    stretch = [];
  };
  for (const { leg, verdicts } of judged) {
    if (separateIds.has(leg)) {
      closeStretch();
      continue;
    }
    const previous = stretch.at(-1);
    if (previous !== undefined && singleOf(previous.leg) !== singleOf(leg)) {
      closeStretch();
    }
    const ids = verdicts.map((verdict, index) => {
      if (verdict.status !== 'not_covered') {
        closeStretch();
        return '';
      }
      const last = stretch.at(-1);
      const segmentId = leg.sections[index]?.segmentId as SegmentId;
      if (last?.leg === leg) {
        last.segmentIds.push(segmentId);
      } else {
        stretch.push({ leg, segmentIds: [segmentId] });
      }
      return `separate:${stretchIndex}`;
    });
    separateIds.set(leg, ids);
  }
  closeStretch();

  const sections: PassSectionCoverage[] = [];
  for (const entry of judged) {
    const { leg, verdicts } = entry;
    const unverifiedItem = (reason: string, index: number) =>
      costs.owe(
        {
          itemId: `open:${refKey(refOf(leg))}:${index}`,
          kind: 'separate_fare',
          label: 'Possibly an ordinary ticket',
          supplement: null,
          surchargeType: null,
          amountYen: null,
          unknownReason: reason,
          explanation: [],
        },
        leg,
      );
    if (verdicts.length === 0) {
      const reason = 'The ride has no sections in the network data, so its coverage is not known.';
      sections.push({
        ...refOf(leg),
        segmentIds: [],
        status: 'unverified',
        reason,
        costItemIds: [unverifiedItem(reason, 0)],
        explanation: [stepOf(definition.terms.area, 'WARNING', reason)],
      });
    }
    for (const [index, verdict] of verdicts.entries()) {
      const segmentId = leg.sections[index]?.segmentId as SegmentId;
      const last = sections.at(-1);
      const costItemIds =
        verdict.status === 'not_covered'
          ? [separateIds.get(leg)?.[index] ?? '']
          : verdict.needs.map((need) => costs.owe(supplementItem(need, entry, trip), leg));
      if (
        index > 0 &&
        last !== undefined &&
        last.status === verdict.status &&
        last.reason === verdict.reason &&
        (verdict.status === 'unverified' || sameList(last.costItemIds, costItemIds))
      ) {
        last.segmentIds.push(segmentId);
        continue;
      }
      sections.push({
        ...refOf(leg),
        segmentIds: [segmentId],
        status: verdict.status,
        reason: verdict.reason,
        costItemIds:
          verdict.status === 'unverified' ? [unverifiedItem(verdict.reason, index)] : costItemIds,
        explanation: verdict.explanation,
      });
    }
  }

  const items = [passItem, ...costs.items.values()];
  const cost = totalPassCost(items);
  const usedDates = new Set(
    judged.flatMap(({ leg, verdicts }) =>
      verdicts.some(({ status }) => status === 'covered' || status === 'supplement_required')
        ? [leg.journey.itinerary.travelDate]
        : [],
    ),
  );
  const isOpen = ({ itemId }: PassCostItem) => itemId.startsWith('open:');
  const unknown = items.filter((item) => item !== passItem && item.amountYen === null);
  return {
    option: {
      passId: product.id,
      eligibility: {
        passId: product.id,
        ...buyer,
        uncoveredSegmentIds: [
          ...new Set(
            sections
              .filter(({ status }) => status === 'not_covered')
              .flatMap(({ segmentIds }) => segmentIds),
          ),
        ],
        requiredSupplements: [
          ...new Set(
            items.flatMap(({ kind, surchargeType }) =>
              kind === 'supplement' && surchargeType !== null ? [surchargeType] : [],
            ),
          ),
        ],
      },
      usedDates: [...usedDates].sort(),
      sections,
      cost,
      savingYen: passSavingYen(
        totalPassCost(singles.map(({ item }) => item)),
        cost,
        buyer.eligible,
      ),
    },
    owedUnknown: unknown.filter((item) => !isOpen(item)).length,
    openUnknown: unknown.filter(isOpen).length,
    knownYen: items.reduce((sum, { amountYen }) => sum + (amountYen ?? 0), 0),
    coveredSections: sections
      .filter(({ status }) => status === 'covered' || status === 'supplement_required')
      .reduce((sum, { segmentIds }) => sum + segmentIds.length, 0),
    startDate: window?.startDate ?? '',
  };
}

/**
 * Prefers fewer unknown fares, then the lowest known cost. An open section counts as free here,
 * so that a total is stated only when no other start date could turn out cheaper.
 */
function byCost(a: Evaluated, b: Evaluated): number {
  return (
    a.owedUnknown - b.owedUnknown ||
    a.knownYen - b.knownYen ||
    a.openUnknown - b.openUnknown ||
    b.coveredSections - a.coveredSections ||
    a.startDate.localeCompare(b.startDate)
  );
}

/** Uses single days freely chosen inside the period of use, one more as long as it helps. */
function bestFreeDays(
  definition: PassDefinition,
  trip: Trip,
  days: number,
  windows: readonly PassWindow[],
  buyer: Buyer,
): Evaluated {
  const combine = (chosen: readonly PassWindow[]): PassWindow | null => {
    const [first] = [...chosen].sort((a, b) => a.startDate.localeCompare(b.startDate));
    return first === undefined
      ? null
      : {
          startDate: first.startDate,
          validityAt(journeyIndex, rideIndex) {
            const uses = chosen.map((window) => window.validityAt(journeyIndex, rideIndex));
            return uses.includes('in') ? 'in' : uses.includes('unknown') ? 'unknown' : 'out';
          },
        };
  };
  let chosen: PassWindow[] = [];
  let best = evaluate(definition, trip, null, buyer);
  for (let count = 0; count < days; count += 1) {
    const next = windows
      .filter((window) => !chosen.includes(window))
      .map((window) => {
        const with_ = [...chosen, window];
        return { with_, evaluated: evaluate(definition, trip, combine(with_), buyer) };
      })
      .sort((a, b) => byCost(a.evaluated, b.evaluated))[0];
    if (next === undefined || byCost(next.evaluated, best) >= 0) {
      break;
    }
    chosen = next.with_;
    best = next.evaluated;
  }
  return best;
}

function bestOption(definition: PassDefinition, trip: Trip): PassOption {
  const { validity } = definition.product;
  const startsOnPass = (journeyIndex: number) => {
    const first = trip.legs.find((leg) => leg.journeyIndex === journeyIndex);
    const verdicts =
      first === undefined
        ? undefined
        : judgeCoverage(definition, [first], trip.request.traveller.category).get(first);
    const status = verdicts?.[0]?.status;
    return status === 'covered' || status === 'supplement_required';
  };
  const { windows, fitsPurchase } = windowsOf(
    definition,
    trip.timings,
    trip.request.purchase,
    startsOnPass,
  );
  const buyer = buyerOf(definition, trip.request, fitsPurchase);
  if (validity.kind === 'flexible_days') {
    return bestFreeDays(definition, trip, validity.days, windows, buyer).option;
  }
  const [best] = windows.map((window) => evaluate(definition, trip, window, buyer)).sort(byCost);
  return (best ?? evaluate(definition, trip, null, buyer)).option;
}

// ---------------------------------------------------------------------------
// Comparison
// ---------------------------------------------------------------------------

function definitionOf(passId: SkId<'pass'>, passes: readonly PassDefinition[]): PassDefinition {
  const definition = passes.find(({ product }) => product.id === passId);
  if (definition === undefined) {
    throw new RangeError(`Unknown pass ${passId}`);
  }
  return definition;
}

/**
 * Compares the ordinary tickets of a trip with each requested pass. The pass is used on the days
 * that make the trip cheapest; whatever it leaves out is bought separately. An amount that is not
 * known makes the total and the saving `null`, and so do sample fares.
 */
export function comparePassTrip(
  request: PassTripRequest,
  context: PassTripContext,
): PassComparison {
  assertPassTripRequest(request);
  const legs = request.journeys.flatMap((journey, journeyIndex) =>
    journey.itinerary.rides.map(
      (ride, rideIndex): TripLeg => ({
        journey,
        journeyIndex,
        rideIndex,
        ride,
        sections: traceRide(ride, context.getSegment),
      }),
    ),
  );
  const singles = singleTicketItems(legs, context.tickets, request.traveller.category);
  const trip: Trip = {
    request,
    context,
    legs,
    singles,
    timings: request.journeys.map(({ departureTime, itinerary }) => ({
      travelDate: itinerary.travelDate,
      departure: departureTime === null ? null : serviceTimeToMinutes(departureTime),
    })),
  };
  const passes = context.passes ?? PASS_DEFINITIONS;
  const definitions = request.passIds.map((passId) => definitionOf(passId, passes));

  const disclaimers = [
    'Prices and terms are those published by the operators on the dates given; check them before buying.',
  ];
  if (context.tickets.some(({ isSample }) => isSample)) {
    disclaimers.push(
      'Some fares of this trip are samples, so only the coverage is shown and no saving.',
    );
  }
  if (request.journeys.some(({ departureTime }) => departureTime === null)) {
    disclaimers.push('Journeys without a departure time are taken to start on the travel date.');
  }
  const comparison: PassComparison = {
    singleTickets: totalPassCost(singles.map(({ item }) => item)),
    options: definitions.map((definition) => bestOption(definition, trip)),
    disclaimers,
    provenance: {
      sourceIds: [...new Set(definitions.flatMap(({ product }) => product.provenance.sourceIds))],
      dataNature: 'derived',
      lastVerifiedAt: definitions[0]?.product.provenance.lastVerifiedAt ?? null,
    },
  };
  assertPassComparison(comparison, request);
  return comparison;
}
