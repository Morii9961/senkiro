/**
 * Rail pass contract (v1.3, P4-W0-S1). It extends `PassProduct` and `PassEligibility` of
 * `fare.ts` with prices, validity, requirements, coverage rules and the multi-day comparison.
 * The engine lives in `@senkiro/fare-engine`; this module holds shapes and honesty guards.
 */
import type { Provenance } from './base.ts';
import {
  citationIssues,
  isBlank,
  isCalendarDate,
  isPlainRecord,
  isWebUrl,
  isYenAmount,
} from './checks.ts';
import { ContractViolationError } from './errors.ts';
import type {
  FareExplanationStep,
  ItineraryFareRequest,
  PassEligibility,
  PassProduct,
  SurchargeType,
} from './fare.ts';
import { isSkId, type SkId } from './ids.ts';
import { isServiceTime } from './service.ts';

// ---------------------------------------------------------------------------
// Product
// ---------------------------------------------------------------------------

/** Where a published term can be read. */
export type RuleCitation = Pick<FareExplanationStep, 'ruleId' | 'articleRef' | 'officialUrl'>;

/** Calendar dates, both ends inclusive, as operators print them. `null` = no published bound. */
export interface PassPeriod {
  from: string | null;
  to: string | null;
}

export const PASS_TRAVELLER_CATEGORIES = ['adult', 'child'] as const;
export type PassTravellerCategory = (typeof PASS_TRAVELLER_CATEGORIES)[number];

export const PASS_SALES_CHANNELS = [
  'official_online',
  'overseas_agent',
  'domestic_counter',
  'ticket_machine',
  'mobile_app',
] as const;
export type PassSalesChannel = (typeof PASS_SALES_CHANNELS)[number];

export interface PassPrice {
  travellerCategory: PassTravellerCategory;
  /** `any` when the price does not depend on the channel. */
  channel: PassSalesChannel | 'any';
  /** Some one-day tickets cost less on Saturdays, Sundays and holidays. */
  usageDayType: 'any' | 'weekday' | 'saturday_holiday';
  /** Purchase dates this price applies to. */
  period: PassPeriod;
  /** `null` when the category is sold but its price could not be verified. */
  amountYen: number | null;
  citation: RuleCitation;
}

export type PassValidity =
  /** Runs without a break from the first day of use. */
  | { kind: 'consecutive_days'; days: number }
  /** Any `days` days, chosen inside the usage period. */
  | { kind: 'flexible_days'; days: number }
  /** Runs from the first use to the minute, e.g. 24, 48 or 72 hours. */
  | { kind: 'consecutive_hours'; hours: number }
  | { kind: 'unknown' };

export const PASS_REQUIREMENT_KINDS = [
  /** Entered Japan with short-term ("Temporary Visitor") status. */
  'short_term_visitor',
  'foreign_passport',
  /** Japanese national resident abroad who can present the required proof. */
  'japanese_resident_abroad',
  'other',
] as const;
export type PassRequirementKind = (typeof PASS_REQUIREMENT_KINDS)[number];

export interface PassRequirement {
  kind: PassRequirementKind;
  summary: string;
  citation: RuleCitation;
}

export const PASS_SUPPLEMENT_KINDS = [
  /** Extra ticket for a train category, e.g. Nozomi and Mizuho with the Japan Rail Pass. */
  'special_train_ticket',
  /** Fare for a section run by another company, typically a third-sector railway. */
  'other_operator_fare',
  /** Add-on sold for the pass itself, e.g. the Seishun 18 Hokkaido Shinkansen option. */
  'option_ticket',
  /** Ordinary limited-express, reserved-seat or Green Car charge. */
  'surcharge',
] as const;
export type PassSupplementKind = (typeof PASS_SUPPLEMENT_KINDS)[number];

/** Published amount between two stations; `null` when required but not verified. */
export interface PassSupplementAmount {
  fromStationId: SkId<'station'>;
  toStationId: SkId<'station'>;
  travellerCategory: PassTravellerCategory;
  amountYen: number | null;
}

/**
 * Exceptions to `coveredSegmentIds` / `coveredLineIds`; a rule wins over both lists.
 * `trainCategories` hold `ServicePattern.serviceCategory` values as printed (`のぞみ`).
 */
export type PassCoverageRule =
  /** The pass covers these trains only together with a supplement. */
  | {
      kind: 'train_supplement';
      trainCategories: string[];
      supplement: PassSupplementKind;
      /** Unlisted station pairs have an unknown amount, never zero. */
      amounts: PassSupplementAmount[];
      citation: RuleCitation;
    }
  /** Another operator's section on the way; its fare is always due. */
  | {
      kind: 'separate_fare_section';
      operatorId: SkId<'operator'>;
      segmentIds: SkId<'segment'>[];
      citation: RuleCitation;
    }
  /**
   * Another operator's section that is free when ridden through between its two ends (Seishun 18
   * and Japan Rail Pass). Boarding or alighting is allowed only at the listed stations;
   * anywhere else the section's fare is due.
   */
  | {
      kind: 'pass_through_section';
      operatorId: SkId<'operator'>;
      segmentIds: SkId<'segment'>[];
      endStationIds: [SkId<'station'>, SkId<'station'>];
      alightingStationIds: SkId<'station'>[];
      citation: RuleCitation;
    };

/** One purchasable variant: every duration, class and area is a product of its own. */
export interface PassProductDetail extends PassProduct {
  /** Shared by the variants of one pass, e.g. the 7, 14 and 21 day products. */
  familyId: string;
  travelClass: 'ordinary' | 'green';
  prices: PassPrice[];
  validity: PassValidity;
  /** When it can be bought; `null` = not established, `[]` = no longer sold. */
  salesPeriods: PassPeriod[] | null;
  /** When it can be used; several entries express blackout dates between them. */
  usagePeriods: PassPeriod[] | null;
  /**
   * All outer entries must hold; each inner array lists alternatives. `[]` = open to everyone,
   * `null` = not established.
   */
  requirements: PassRequirement[][] | null;
  /** Reserved seats included in the price; `unlimited`, a count, or `null` when unknown. */
  includedSeatReservations: 'unlimited' | number | null;
  coverageRules: PassCoverageRule[];
  /** The page with the official terms. */
  termsUrl: string;
}

function periodIssues(period: PassPeriod, label: string): string[] {
  const { from, to } = period;
  const valid =
    (from === null || isCalendarDate(from)) &&
    (to === null || isCalendarDate(to)) &&
    (from === null || to === null || from <= to);
  return valid ? [] : [`${label} is not a valid date range`];
}

function periodsOverlap(a: PassPeriod, b: PassPeriod): boolean {
  return (
    (a.from === null || b.to === null || a.from <= b.to) &&
    (b.from === null || a.to === null || b.from <= a.to)
  );
}

function matchesAny<T extends string>(a: T | 'any', b: T | 'any'): boolean {
  return a === 'any' || b === 'any' || a === b;
}

function isPositiveInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}

/**
 * Validates a pass data pack entry: traceable terms, no two prices for the same purchase, and
 * no segment that is both covered and an exception.
 */
export function assertPassProductDetail(pass: PassProductDetail): void {
  const issues: string[] = [];
  if (!isSkId(pass.id, 'pass')) {
    issues.push(`id ${JSON.stringify(pass.id)} is not a pass SkId`);
  }
  if (isBlank(pass.familyId)) {
    issues.push('familyId must not be blank');
  }
  if (!isWebUrl(pass.termsUrl)) {
    issues.push('termsUrl must be a web address');
  }

  const { validity } = pass;
  const days =
    validity.kind === 'consecutive_days' || validity.kind === 'flexible_days'
      ? validity.days
      : null;
  if (
    (days !== null && !isPositiveInteger(days)) ||
    (validity.kind === 'consecutive_hours' && !isPositiveInteger(validity.hours))
  ) {
    issues.push('validity needs a positive whole number');
  }
  if (pass.validityDays !== days) {
    issues.push(`validityDays must be ${days} to match validity`);
  }
  const seats = pass.includedSeatReservations;
  if (typeof seats === 'number' && (!Number.isSafeInteger(seats) || seats < 0)) {
    issues.push('includedSeatReservations must be a whole number');
  }

  for (const name of ['salesPeriods', 'usagePeriods'] as const) {
    for (const [index, period] of (pass[name] ?? []).entries()) {
      issues.push(...periodIssues(period, `${name}[${index}]`));
    }
  }

  const cite = ({ ruleId, articleRef, officialUrl }: RuleCitation, label: string) => {
    if (isBlank(ruleId) || isBlank(articleRef) || !isWebUrl(officialUrl)) {
      issues.push(`${label} needs ruleId, articleRef and officialUrl`);
    }
  };
  for (const [index, price] of pass.prices.entries()) {
    const label = `prices[${index}]`;
    cite(price.citation, label);
    issues.push(...periodIssues(price.period, `${label}.period`));
    if (price.amountYen !== null && !isYenAmount(price.amountYen)) {
      issues.push(`${label}.amountYen must be a whole-yen amount or null`);
    }
    const clash = pass.prices.findIndex(
      (other, position) =>
        position < index &&
        other.travellerCategory === price.travellerCategory &&
        matchesAny(other.channel, price.channel) &&
        matchesAny(other.usageDayType, price.usageDayType) &&
        periodsOverlap(other.period, price.period),
    );
    if (clash !== -1) {
      issues.push(`prices[${clash}] and ${label} apply to the same purchase`);
    }
  }
  if (
    pass.officialPriceYen !== null &&
    !pass.prices.some(
      ({ travellerCategory, amountYen }) =>
        travellerCategory === 'adult' && amountYen === pass.officialPriceYen,
    )
  ) {
    issues.push('officialPriceYen must be null or one of the adult prices');
  }

  for (const [index, alternatives] of (pass.requirements ?? []).entries()) {
    if (alternatives.length === 0) {
      issues.push(`requirements[${index}] lists no alternative`);
    }
    for (const { summary, citation } of alternatives) {
      cite(citation, `requirements[${index}]`);
      if (isBlank(summary)) {
        issues.push(`requirements[${index}] needs a summary`);
      }
    }
  }

  const classified = new Set<string>(pass.coveredSegmentIds);
  for (const [index, rule] of pass.coverageRules.entries()) {
    const label = `coverageRules[${index}]`;
    cite(rule.citation, label);
    if (rule.kind === 'train_supplement') {
      if (rule.trainCategories.length === 0) {
        issues.push(`${label} names no train category`);
      }
      for (const category of rule.trainCategories) {
        if (pass.excludedTrainCategories.includes(category)) {
          issues.push(`${label}: ${JSON.stringify(category)} is also in excludedTrainCategories`);
        }
      }
      if (rule.amounts.some(({ amountYen }) => amountYen !== null && !isYenAmount(amountYen))) {
        issues.push(`${label} has an amount that is neither whole yen nor null`);
      }
      continue;
    }
    if (rule.segmentIds.length === 0) {
      issues.push(`${label} names no segment`);
    }
    for (const segmentId of rule.segmentIds) {
      if (classified.has(segmentId)) {
        issues.push(`${label}: ${segmentId} already has another coverage`);
      }
      classified.add(segmentId);
    }
    if (rule.kind === 'pass_through_section' && rule.endStationIds[0] === rule.endStationIds[1]) {
      issues.push(`${label} needs two different end stations`);
    }
  }
  if (issues.length > 0) {
    throw new ContractViolationError('INVALID_PASS_PRODUCT', issues);
  }
}

// ---------------------------------------------------------------------------
// Multi-day comparison: request
// ---------------------------------------------------------------------------

export interface PassTraveller {
  category: PassTravellerCategory;
  /**
   * What the traveller stated. A missing key means "not stated", which leads to
   * `PassEligibility.eligible: 'unverified'`, never to an assumption.
   */
  statements: Partial<Record<PassRequirementKind, boolean>>;
}

export interface PassTripJourney {
  /** Unique within the trip. Leg IDs repeat between itineraries, so legs are named by both. */
  journeyId: string;
  /** Service time `HH:MM` of the first departure; `null` when unknown. Hour-based passes need it. */
  departureTime: string | null;
  /** The same request that prices this journey with single tickets. */
  itinerary: ItineraryFareRequest;
}

export interface PassTripRequest {
  traveller: PassTraveller;
  /** Selects the price. With a `null` channel, a price that differs by channel is unknown. */
  purchase: { date: string; channel: PassSalesChannel | null };
  /** In travel order; `itinerary.travelDate` gives the day. */
  journeys: PassTripJourney[];
  passIds: SkId<'pass'>[];
}

export interface PassTripLegRef {
  journeyId: string;
  legId: string;
}

function legKey({ journeyId, legId }: PassTripLegRef): string {
  return JSON.stringify([journeyId, legId]);
}

function requireHonest(issues: readonly string[]): void {
  if (issues.length > 0) {
    throw new ContractViolationError('DISHONEST_PASS_COMPARISON', issues);
  }
}

export function assertPassTripRequest(request: PassTripRequest): void {
  const issues: string[] = [];
  const { journeys, passIds, purchase } = request;
  if (!isCalendarDate(purchase.date)) {
    issues.push('purchase.date must be a YYYY-MM-DD calendar date');
  }
  if (journeys.length === 0) {
    issues.push('a trip needs at least one journey');
  }
  if (new Set(passIds).size !== passIds.length || !passIds.every((id) => isSkId(id, 'pass'))) {
    issues.push('passIds must be distinct pass SkIds');
  }
  const journeyIds = new Set<string>();
  let previousDate = '';
  for (const { journeyId, departureTime, itinerary } of journeys) {
    if (isBlank(journeyId) || journeyIds.has(journeyId)) {
      issues.push(`journeyId ${JSON.stringify(journeyId)} is blank or repeated`);
    }
    journeyIds.add(journeyId);
    if (departureTime !== null && !isServiceTime(departureTime)) {
      issues.push(`journey ${journeyId} has an invalid departureTime`);
    }
    if (!isCalendarDate(itinerary.travelDate)) {
      issues.push(`journey ${journeyId} has an invalid travelDate`);
    } else if (itinerary.travelDate < previousDate) {
      issues.push(`journey ${journeyId} is out of travel order`);
    } else {
      previousDate = itinerary.travelDate;
    }
    const legIds = itinerary.rides.map(({ legId }) => legId);
    if (legIds.length === 0 || legIds.some(isBlank) || new Set(legIds).size !== legIds.length) {
      issues.push(`journey ${journeyId} needs rides with distinct leg IDs`);
    }
  }
  requireHonest(issues);
}

// ---------------------------------------------------------------------------
// Costs that cannot hide an unknown
// ---------------------------------------------------------------------------

export type PassCostKind =
  /** An ordinary ticket in the comparison without a pass. */
  | 'single_fare'
  | 'pass_price'
  /** Paid on top of the pass for a `supplement_required` section. */
  | 'supplement'
  /** An ordinary ticket for a section the pass does not cover. */
  | 'separate_fare';

export interface PassCostItem {
  itemId: string;
  kind: PassCostKind;
  label: string;
  /** Set for `supplement` items only. */
  supplement: PassSupplementKind | null;
  surchargeType: SurchargeType | null;
  /** The legs this item pays for; empty for `pass_price`. One ticket may pay for several. */
  legs: PassTripLegRef[];
  /** `null` = owed, but the amount is unknown. */
  amountYen: number | null;
  /** Required when `amountYen` is `null`. */
  unknownReason: string | null;
  explanation: FareExplanationStep[];
}

/** The total is a number only when every item is known. Build it with {@link totalPassCost}. */
export type PassCost =
  | { items: PassCostItem[]; totalAmountYen: number; unknownItemIds: [] }
  | { items: PassCostItem[]; totalAmountYen: null; unknownItemIds: [string, ...string[]] };

/**
 * Adds up cost items. One unknown amount makes the whole total `null` and is listed in
 * `unknownItemIds`; it is never counted as zero.
 */
export function totalPassCost(items: PassCostItem[]): PassCost {
  const [first, ...rest] = items
    .filter(({ amountYen }) => amountYen === null)
    .map(({ itemId }) => itemId);
  const cost: PassCost =
    first === undefined
      ? {
          items,
          totalAmountYen: items.reduce((sum, { amountYen }) => sum + (amountYen ?? 0), 0),
          unknownItemIds: [],
        }
      : { items, totalAmountYen: null, unknownItemIds: [first, ...rest] };
  assertHonestPassCost(cost);
  return cost;
}

function passCostIssues(cost: PassCost, label: string): string[] {
  const issues: string[] = [];
  const { items, totalAmountYen } = cost;
  const unknownItemIds: readonly string[] = cost.unknownItemIds;
  if (items.length === 0) {
    issues.push(`${label} has no items`);
  }
  if (new Set(items.map(({ itemId }) => itemId)).size !== items.length) {
    issues.push(`${label} repeats an itemId`);
  }
  let sum = 0;
  const unknown: string[] = [];
  for (const item of items) {
    const name = `${label} item ${JSON.stringify(item.itemId)}`;
    if (item.amountYen === null) {
      unknown.push(item.itemId);
      if (isBlank(item.unknownReason)) {
        issues.push(`${name} must say why its amount is unknown`);
      }
    } else if (!isYenAmount(item.amountYen)) {
      issues.push(`${name} needs a whole-yen amount or null`);
    } else {
      sum += item.amountYen;
      if (item.unknownReason !== null) {
        issues.push(`${name} has an amount and an unknownReason`);
      }
    }
    if ((item.supplement !== null) !== (item.kind === 'supplement')) {
      issues.push(`${name} must name a supplement exactly when its kind is supplement`);
    }
    if ((item.legs.length === 0) !== (item.kind === 'pass_price')) {
      issues.push(`${name} must name its legs, and a pass price names none`);
    }
  }
  if (
    unknownItemIds.length !== unknown.length ||
    unknown.some((itemId, index) => unknownItemIds[index] !== itemId)
  ) {
    issues.push(`${label}.unknownItemIds must list every item without an amount`);
  }
  if (unknown.length > 0 && totalAmountYen !== null) {
    issues.push(`${label} must have a null total while an amount is unknown`);
  }
  if (unknown.length === 0 && totalAmountYen !== sum) {
    issues.push(`${label} items sum to ${sum} yen but totalAmountYen is ${totalAmountYen}`);
  }
  return issues;
}

export function assertHonestPassCost(cost: PassCost): void {
  requireHonest(passCostIssues(cost, 'cost'));
}

// ---------------------------------------------------------------------------
// Coverage and comparison result
// ---------------------------------------------------------------------------

export const PASS_COVERAGE_STATUSES = [
  'covered',
  /** The pass is valid together with the referenced supplements. */
  'supplement_required',
  /** The pass is of no use here; an ordinary ticket is needed. */
  'not_covered',
  /** The rules or the ride data do not settle it. Never treated as covered. */
  'unverified',
] as const;
export type PassCoverageStatus = (typeof PASS_COVERAGE_STATUSES)[number];

/** A run of consecutive segments inside one ride leg that share one coverage status. */
export interface PassSectionCoverage extends PassTripLegRef {
  /** The sections of a leg, in order, add up to exactly the leg's `segmentIds`. */
  segmentIds: SkId<'segment'>[];
  status: PassCoverageStatus;
  reason: string;
  /** `PassCostItem.itemId`s owed for this section; empty when covered. */
  costItemIds: string[];
  /** Cites the pass terms applied; may be empty only when unverified. */
  explanation: FareExplanationStep[];
}

export interface PassOption {
  passId: SkId<'pass'>;
  /**
   * `uncoveredSegmentIds` lists the segments of the `not_covered` sections, and
   * `requiredSupplements` the surcharge types of the `supplement` items.
   */
  eligibility: PassEligibility;
  /** Travel dates on which the pass is used, ascending. Journeys on other dates are not covered. */
  usedDates: string[];
  sections: PassSectionCoverage[];
  /** Pass price, supplements and separate fares. */
  cost: PassCost;
  /** See {@link passSavingYen}. */
  savingYen: number | null;
}

export interface PassComparison {
  singleTickets: PassCost;
  /** One option per requested pass, in request order; none is left out silently. */
  options: PassOption[];
  disclaimers: string[];
  provenance: Provenance;
}

/**
 * Single tickets minus the pass option; positive when the pass is cheaper. `null` when either
 * total is unknown, or when the traveller may not buy the pass.
 */
export function passSavingYen(
  singleTickets: PassCost,
  option: PassCost,
  eligible: PassEligibility['eligible'],
): number | null {
  return singleTickets.totalAmountYen === null ||
    option.totalAmountYen === null ||
    eligible === false
    ? null
    : singleTickets.totalAmountYen - option.totalAmountYen;
}

function sameMembers(a: readonly string[], b: readonly string[]): boolean {
  const left = new Set(a);
  const right = new Set(b);
  return left.size === right.size && [...left].every((value) => right.has(value));
}

interface TripLeg {
  segmentIds: readonly string[];
  travelDate: string;
}

function passOptionIssues(
  option: PassOption,
  legs: ReadonlyMap<string, TripLeg>,
  singleTickets: PassCost,
): string[] {
  const { passId, eligibility, usedDates, sections, cost, savingYen } = option;
  const label = `option ${passId}`;
  const issues = passCostIssues(cost, label);
  const items = new Map(cost.items.map((item) => [item.itemId, item]));
  if (cost.items.some(({ kind }) => kind === 'single_fare')) {
    issues.push(`${label} must not contain single_fare items`);
  }
  if (!cost.items.some(({ kind }) => kind === 'pass_price')) {
    issues.push(`${label} must contain the pass price`);
  }

  const travelDates = new Set([...legs.values()].map(({ travelDate }) => travelDate));
  if (
    usedDates.some(
      (date, index) =>
        !travelDates.has(date) || (index > 0 && date <= (usedDates[index - 1] ?? '')),
    )
  ) {
    issues.push(`${label}.usedDates must be ascending travel dates of the trip`);
  }

  const segmentsByLeg = new Map<string, string[]>();
  const referenced = new Set<string>();
  for (const [index, section] of sections.entries()) {
    const name = `${label} section ${index}`;
    const key = legKey(section);
    const leg = legs.get(key);
    if (leg === undefined) {
      issues.push(`${name} names an unknown leg`);
      continue;
    }
    segmentsByLeg.set(key, [...(segmentsByLeg.get(key) ?? []), ...section.segmentIds]);
    const { status, costItemIds } = section;
    if (!(PASS_COVERAGE_STATUSES as readonly string[]).includes(status)) {
      issues.push(`${name} has unknown status ${JSON.stringify(status)}`);
    }
    if (isBlank(section.reason)) {
      issues.push(`${name} must state a reason`);
    }
    if (section.segmentIds.length === 0 && status !== 'unverified') {
      issues.push(`${name} has no segments and can only be unverified`);
    }
    if (status !== 'unverified' || section.explanation.length > 0) {
      issues.push(...citationIssues(section.explanation, name));
    }
    if (
      (status === 'covered' || status === 'supplement_required') &&
      !usedDates.includes(leg.travelDate)
    ) {
      issues.push(`${name} is ${status} on ${leg.travelDate}, when the pass is not used`);
    }

    const owed = costItemIds.map((itemId) => items.get(itemId));
    for (const itemId of costItemIds) {
      referenced.add(itemId);
    }
    if (owed.some((item) => !item?.legs.some((ref) => legKey(ref) === key))) {
      issues.push(`${name} refers to a cost item that does not pay for its leg`);
    }
    const kinds = owed.map((item) => item?.kind);
    const consistent = {
      covered: owed.length === 0,
      supplement_required: owed.length > 0 && kinds.every((kind) => kind === 'supplement'),
      not_covered: owed.length > 0 && kinds.every((kind) => kind === 'separate_fare'),
      unverified: owed.some((item) => item?.amountYen === null),
    }[status];
    if (consistent === false) {
      issues.push(
        `${name} is ${status} but its cost items do not say so (${
          kinds.join(', ') || 'none'
        }); an unverified section needs an item without an amount`,
      );
    }
  }
  for (const [key, leg] of legs) {
    const listed = segmentsByLeg.get(key);
    if (
      listed === undefined ||
      listed.length !== leg.segmentIds.length ||
      listed.some((segmentId, index) => segmentId !== leg.segmentIds[index])
    ) {
      issues.push(`${label} does not account for every segment of leg ${key}`);
    }
  }
  for (const { itemId, kind } of cost.items) {
    if (kind !== 'pass_price' && !referenced.has(itemId)) {
      issues.push(`${label} item ${JSON.stringify(itemId)} belongs to no section`);
    }
  }

  if (eligibility.passId !== passId) {
    issues.push(`${label} carries the eligibility of ${eligibility.passId}`);
  }
  if (eligibility.eligible !== true && isBlank(eligibility.reason)) {
    issues.push(`${label} must say why eligibility is not confirmed`);
  }
  const uncovered = sections
    .filter(({ status }) => status === 'not_covered')
    .flatMap(({ segmentIds }) => segmentIds);
  if (!sameMembers(eligibility.uncoveredSegmentIds, uncovered)) {
    issues.push(`${label}.eligibility.uncoveredSegmentIds contradicts the sections`);
  }
  const surcharges = cost.items.flatMap(({ kind, surchargeType }) =>
    kind === 'supplement' && surchargeType !== null ? [surchargeType] : [],
  );
  if (!sameMembers(eligibility.requiredSupplements, surcharges)) {
    issues.push(`${label}.eligibility.requiredSupplements contradicts the cost items`);
  }
  if (savingYen !== passSavingYen(singleTickets, cost, eligibility.eligible)) {
    issues.push(`${label}.savingYen does not follow from the totals`);
  }
  return issues;
}

/**
 * Checks a comparison against the trip it answers. An unknown amount anywhere makes the total
 * and the saving `null`; every leg is paid for once by single tickets; every segment has a
 * coverage status; and no uncovered, supplemented or unverified section lacks its cost item.
 */
export function assertPassComparison(comparison: PassComparison, request: PassTripRequest): void {
  assertPassTripRequest(request);
  const issues = passCostIssues(comparison.singleTickets, 'singleTickets');
  const legs = new Map<string, TripLeg>();
  for (const { journeyId, itinerary } of request.journeys) {
    for (const { legId, segmentIds } of itinerary.rides) {
      legs.set(legKey({ journeyId, legId }), { segmentIds, travelDate: itinerary.travelDate });
    }
  }

  const paid = comparison.singleTickets.items.flatMap((item) => item.legs.map(legKey));
  if (comparison.singleTickets.items.some(({ kind }) => kind !== 'single_fare')) {
    issues.push('singleTickets may contain only single_fare items');
  }
  if (new Set(paid).size !== paid.length || !sameMembers(paid, [...legs.keys()])) {
    issues.push('singleTickets must pay for every leg exactly once');
  }

  const answered = comparison.options.map(({ passId }) => passId);
  if (
    answered.length !== request.passIds.length ||
    answered.some((passId, index) => passId !== request.passIds[index])
  ) {
    issues.push('options must answer every requested pass in request order');
  }
  for (const option of comparison.options) {
    issues.push(...passOptionIssues(option, legs, comparison.singleTickets));
  }
  if (!isPlainRecord(comparison.provenance)) {
    issues.push('comparison needs provenance');
  }
  requireHonest(issues);
}
