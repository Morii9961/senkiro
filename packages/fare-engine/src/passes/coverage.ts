import {
  type FareExplanationStep,
  type ItineraryFareRide,
  makeSkId,
  type PassCoverageRule,
  type PassCoverageStatus,
  type PassSupplementKind,
  type PassTravellerCategory,
  type PassTripJourney,
  parseSkId,
  type SkId,
  type SurchargeType,
} from '@senkiro/contracts';
import { type StationId, samePlace } from '../long-distance/stations.ts';
import {
  isKnownLine,
  type LineId,
  type PassAreaPart,
  type PassClause,
  type PassDefinition,
  type PassTerms,
  type SegmentId,
  stepOf,
  type ThroughCorridor,
  throughPlaceOf,
  trainClassOf,
} from './terms.ts';

/** What the comparison has to know about a section; a `TrackSegment` satisfies it. */
export interface PassSegment {
  id: SegmentId;
  fromStationId: StationId;
  toStationId: StationId;
  railLineIds: readonly LineId[];
  operatorId: SkId<'operator'>;
}

/**
 * A section between two stations of one line, for railways without a segment catalogue. A section
 * that crosses the edge of a pass area cannot be judged, so split it at the boundary station.
 */
export function lineSection(
  railLineId: LineId,
  fromStationId: StationId,
  toStationId: StationId,
  operatorId: SkId<'operator'>,
): PassSegment {
  const slug = [railLineId, fromStationId, toStationId].map((id) => parseSkId(id).slug).join('--');
  return {
    id: makeSkId('segment', parseSkId(railLineId).scope, slug),
    fromStationId,
    toStationId,
    railLineIds: [railLineId],
    operatorId,
  };
}

/** One section as it is ridden. */
export interface RiddenSection {
  segmentId: SegmentId;
  segment: PassSegment | null;
  lines: readonly LineId[];
  /** `null` when the sections of the ride do not join up. */
  ends: { from: StationId; to: StationId } | null;
}

export interface TripLeg {
  journey: PassTripJourney;
  journeyIndex: number;
  rideIndex: number;
  ride: ItineraryFareRide;
  sections: RiddenSection[];
}

/** An amount owed on top of the pass. Needs with one key are paid once. */
export interface SupplementNeed {
  key: string;
  supplement: PassSupplementKind;
  surchargeType: SurchargeType | null;
  label: string;
  /** `single_ticket` = the charge of the ordinary ticket, when the whole ride is covered. */
  amount: number | null | 'single_ticket';
  unknownReason: string;
  clause: PassClause;
}

export interface SectionVerdict {
  status: PassCoverageStatus;
  reason: string;
  explanation: FareExplanationStep[];
  needs: SupplementNeed[];
}

function verdict(
  status: PassCoverageStatus,
  clause: PassClause,
  reason: string,
  needs: SupplementNeed[] = [],
): SectionVerdict {
  const applied = status === 'covered' || status === 'supplement_required';
  const step = applied ? 'APPLIED' : status === 'not_covered' ? 'REJECTED' : 'WARNING';
  return {
    status,
    reason,
    needs,
    explanation: [
      stepOf(clause, step),
      ...[...new Map(needs.map((need) => [need.clause.ruleId, need.clause])).values()].map((owed) =>
        stepOf(owed),
      ),
    ],
  };
}

/**
 * Orients the sections of a ride from its boarding station on. Two railways may number the
 * station between them apart, so a change of railway does not break the ride.
 */
export function traceRide(
  ride: ItineraryFareRide,
  getSegment: (id: SegmentId) => PassSegment | undefined,
): RiddenSection[] {
  const segments = ride.segmentIds.map((id) => getSegment(id) ?? null);
  const touches = (segment: PassSegment, stationId: StationId) =>
    samePlace(segment.fromStationId, stationId) || samePlace(segment.toStationId, stationId);
  let current: StationId | null = ride.boardStationId;
  let broken = false;
  const sections = segments.map((segment, index): RiddenSection => {
    const segmentId = ride.segmentIds[index] as SegmentId;
    if (segment === null) {
      current = null;
      return { segmentId, segment, lines: [], ends: null };
    }
    const used = segment.railLineIds.filter((id) => ride.railLineIds.includes(id));
    const lines = used.length > 0 ? used : segment.railLineIds;
    const next = segments[index + 1];
    const previous = segments[index - 1];
    let from: StationId | null = null;
    if (current !== null && touches(segment, current)) {
      from = samePlace(segment.fromStationId, current)
        ? segment.fromStationId
        : segment.toStationId;
    } else if (index > 0 && (current === null || previous?.operatorId !== segment.operatorId)) {
      const onward = next ?? null;
      const reversed =
        onward === null
          ? samePlace(segment.fromStationId, ride.alightStationId)
          : touches(onward, segment.fromStationId) && !touches(onward, segment.toStationId);
      from = reversed ? segment.toStationId : segment.fromStationId;
    } else {
      broken = true;
    }
    const to = from === segment.fromStationId ? segment.toStationId : segment.fromStationId;
    current = to;
    return { segmentId, segment, lines, ends: from === null ? null : { from, to } };
  });
  const last = sections.at(-1)?.ends;
  if (broken || (last && !samePlace(last.to, ride.alightStationId))) {
    return sections.map((section) => ({ ...section, ends: null }));
  }
  return sections;
}

function overlaps(lines: ReadonlySet<LineId>, ids: readonly LineId[]): boolean {
  return ids.some((id) => lines.has(id));
}

function crossesEdge({ stations, edges }: PassAreaPart, segment: PassSegment): boolean {
  const ends = [segment.fromStationId, segment.toStationId];
  const inside = ends.filter((id) => stations.has(id));
  return inside.length === 1 && inside.every((id) => !edges.has(id));
}

function judgeArea(terms: PassTerms, { segment, lines }: RiddenSection): SectionVerdict {
  const { area } = terms;
  if (segment === null) {
    return verdict('unverified', area, 'This section is not in the supplied network data.');
  }
  const bothIn = (stations: ReadonlySet<StationId>) =>
    stations.has(segment.fromStationId) && stations.has(segment.toStationId);
  const parts = terms.parts.filter((part) => overlaps(part.lines, lines));
  if (overlaps(terms.lines, lines) || parts.some(({ stations }) => bothIn(stations))) {
    return verdict('covered', area, 'Inside the area of the pass.');
  }
  const open = terms.open.find(
    (part) => overlaps(part.lines, lines) && (part.stations === null || bothIn(part.stations)),
  );
  if (open !== undefined) {
    return verdict('unverified', open.clause, open.clause.summary);
  }
  if (lines.length === 0 || lines.some((id) => !isKnownLine(id))) {
    return verdict('unverified', area, 'This line was not checked against the area of the pass.');
  }
  if (parts.some((part) => crossesEdge(part, segment))) {
    return verdict(
      'unverified',
      area,
      'This section crosses the edge of the pass area; split it at the boundary station.',
    );
  }
  return verdict('not_covered', area, 'Outside the area of the pass.');
}

const LEG_CHARGE_LABELS: Partial<Record<SurchargeType, string>> = {
  limited_express_non_reserved: 'Express charge (unreserved)',
  limited_express_reserved: 'Express charge (reserved)',
  green_car: 'Green Car charge',
  gran_class: 'GranClass charge',
  privace: 'PRiVACE seat',
  premium_car: 'Premium Car seat',
  kintetsu_limited_express: 'Kintetsu express charge',
  hinotori: 'Hinotori charge',
  hinotori_regular: 'Hinotori charge (regular)',
  hinotori_premium: 'Hinotori charge (premium)',
  a_seat: 'A-Seat',
};

const HIGHER_CLASSES: readonly SurchargeType[] = ['green_car', 'gran_class'];
const EXPRESS_CHARGES: readonly SurchargeType[] = [
  'limited_express_non_reserved',
  'limited_express_reserved',
];

/** These two are ordinary rapid trains in spite of their names, not liners with a ticket. */
function matchesCategory(category: string, names: readonly string[]): boolean {
  const printed = category.replace(/マリンライナー|シーサイドライナー/, '');
  return names.some((name) => printed.includes(name));
}

export function listedCharges({ surcharges }: ItineraryFareRide): SurchargeType[] {
  return [...new Set(surcharges)].filter((type) => type !== 'none');
}

type TrainSupplementRule = Extract<PassCoverageRule, { kind: 'train_supplement' }>;

function legKeyOf({ journey, ride }: TripLeg): string {
  return JSON.stringify([journey.journeyId, ride.legId]);
}

/** Charges for the seat or the train that the pass does not include. */
function chargesOwed(
  { terms }: PassDefinition,
  leg: TripLeg,
  trainIsCharged: PassClause | null,
): SupplementNeed[] {
  const listed = listedCharges(leg.ride);
  const beyond = (type: SurchargeType) => !terms.includedCharges.has(type);
  const higherClass = listed.some((type) => HIGHER_CLASSES.includes(type) && beyond(type));
  const owed = listed.filter(
    (type) =>
      trainIsCharged !== null || beyond(type) || (higherClass && EXPRESS_CHARGES.includes(type)),
  );
  const key = `charge:${legKeyOf(leg)}`;
  const from = trainIsCharged ?? terms.charges;
  if (owed.length === 0) {
    return trainIsCharged === null
      ? []
      : [
          {
            key,
            supplement: 'surcharge',
            surchargeType: null,
            label: 'Charge for this train',
            amount: null,
            unknownReason: 'This train needs its own ticket, and no charge was supplied.',
            clause: from,
          },
        ];
  }
  return owed.map((type) => ({
    key: `${key}:${type}`,
    supplement: 'surcharge',
    surchargeType: type,
    label: LEG_CHARGE_LABELS[type] ?? 'Seat charge',
    amount: 'single_ticket',
    unknownReason: 'The amount of this charge is not known.',
    clause: from,
  }));
}

interface TrainRun {
  from: StationId;
  to: StationId;
}

function specialTicket(
  { product, terms }: PassDefinition,
  rule: TrainSupplementRule,
  leg: TripLeg,
  run: TrainRun | null,
  category: PassTravellerCategory,
): SupplementNeed {
  const shared = leg.journey.itinerary.rides.some(
    (ride) =>
      ride !== leg.ride &&
      ride.throughServiceId !== null &&
      ride.throughServiceId === leg.ride.throughServiceId,
  );
  const isPair = (a: StationId, b: StationId) =>
    run !== null &&
    throughPlaceOf(a) === throughPlaceOf(run.from) &&
    throughPlaceOf(b) === throughPlaceOf(run.to);
  const amount = shared
    ? undefined
    : rule.amounts.find(
        ({ fromStationId, toStationId, travellerCategory }) =>
          travellerCategory === category &&
          (isPair(fromStationId, toStationId) || isPair(toStationId, fromStationId)),
      );
  return {
    key: `train:${legKeyOf(leg)}`,
    supplement: rule.supplement,
    surchargeType: null,
    label: `${rule.trainCategories.join(' / ')}: ticket used with ${product.names.en ?? product.id}`,
    amount: amount?.amountYen ?? null,
    unknownReason: 'No price is published for this train between these two stations.',
    clause: { ...rule.citation, summary: terms.trains.summary },
  };
}

/** Refines `covered` by the train and the seat. */
function judgeTrain(
  definition: PassDefinition,
  leg: TripLeg,
  index: number,
  category: PassTravellerCategory,
): SectionVerdict {
  const { product, terms } = definition;
  const { ride, sections } = leg;
  const { trains } = terms;
  const section = sections[index];
  const express = terms.expressSections.find(
    ({ stations }) => stations.has(ride.boardStationId) && stations.has(ride.alightStationId),
  );
  if (express !== undefined && trainClassOf(ride.serviceCategory) === 'express') {
    return listedCharges(ride).every((type) => type === 'limited_express_non_reserved')
      ? verdict('covered', express.clause, 'Express trains are allowed for rides here.')
      : verdict('unverified', express.clause, 'The terms name only unreserved seats here.');
  }
  if (terms.openTrains?.test(ride.serviceCategory)) {
    return verdict('unverified', trains, 'The terms do not say whether this train is included.');
  }
  if (matchesCategory(ride.serviceCategory, product.excludedTrainCategories)) {
    return verdict('not_covered', trains, `The pass is not valid on ${ride.serviceCategory}.`);
  }
  if (terms.refusedGreenCars?.test(ride.serviceCategory) && ride.surcharges.includes('green_car')) {
    return verdict('not_covered', terms.charges, 'The pass is not valid in this Green Car.');
  }
  const known = terms.knownTrains.find(
    ({ lines }) => lines === null || overlaps(lines, section?.lines ?? []),
  );
  if (known !== undefined && !known.pattern.test(ride.serviceCategory)) {
    return verdict(
      'unverified',
      known.clause,
      'The train category is not one that the terms of the pass name.',
    );
  }
  const rule = product.coverageRules.find(
    (entry): entry is TrainSupplementRule =>
      entry.kind === 'train_supplement' &&
      matchesCategory(ride.serviceCategory, entry.trainCategories),
  );
  if (rule !== undefined && rule.supplement !== 'surcharge') {
    if (listedCharges(ride).some((type) => terms.chargesWithoutSupplement.has(type))) {
      return verdict(
        'not_covered',
        { ...rule.citation, summary: trains.summary },
        'The ticket that goes with the pass is not sold for this class.',
      );
    }
    const first = sections[0]?.ends;
    const last = sections.at(-1)?.ends;
    const run = first && last ? { from: first.from, to: last.to } : null;
    const needs = [
      specialTicket(definition, rule, leg, run, category),
      ...chargesOwed(definition, leg, null),
    ];
    return verdict('supplement_required', trains, 'This train needs a separate ticket.', needs);
  }
  const charged = terms.chargedTrains.find(
    ({ operatorIds, pattern }) =>
      section?.segment != null &&
      operatorIds.has(section.segment.operatorId) &&
      pattern.test(ride.serviceCategory),
  );
  const chargedBy =
    rule !== undefined ? { ...rule.citation, summary: terms.charges.summary } : charged?.clause;
  const needs = chargesOwed(definition, leg, chargedBy ?? null);
  return needs.length === 0
    ? verdict('covered', terms.area, 'Inside the area of the pass.')
    : verdict(
        'supplement_required',
        terms.area,
        'The pass covers the fare; the charge for the train or seat is extra.',
        needs,
      );
}

interface DaySection {
  leg: TripLeg;
  index: number;
  section: RiddenSection;
}

function joins(a: DaySection | undefined, b: DaySection | undefined): boolean {
  return (
    a?.section.ends != null &&
    b?.section.ends != null &&
    throughPlaceOf(a.section.ends.to) === throughPlaceOf(b.section.ends.from)
  );
}

/** Whether the ride over the corridor meets its conditions; `null` when the data do not say. */
function corridorAllows(
  corridor: ThroughCorridor,
  day: readonly DaySection[],
  start: number,
  end: number,
): { ok: boolean | null; reason: string } {
  const run = day.slice(start, end + 1);
  const first = run[0]?.section.ends;
  const last = run.at(-1)?.section.ends;
  if (!first || !last) {
    return { ok: null, reason: 'The sections of this ride do not join up.' };
  }
  const from = throughPlaceOf(first.from);
  const to = throughPlaceOf(last.to);
  const isPair = corridor.pairs.some(
    ([a, b]) => (a === from && b === to) || (a === to && b === from),
  );
  if (!isPair) {
    return { ok: false, reason: 'The ride does not run between the listed stations.' };
  }
  if (corridor.trains !== 'any') {
    const classes = run.map(({ leg }) => trainClassOf(leg.ride.serviceCategory));
    if (corridor.trains === 'local' && classes.includes('express')) {
      return { ok: false, reason: 'Only local trains may be used on this section.' };
    }
    if (classes.includes('unknown')) {
      return { ok: null, reason: 'The train category does not say whether the train may be used.' };
    }
  }
  if (corridor.feeders !== null) {
    const before = day[start - 1];
    const after = day[end + 1];
    if (before?.section.segment === null || after?.section.segment === null) {
      return { ok: null, reason: 'The rides before and after are not in the network data.' };
    }
    const comes =
      joins(before, run[0]) &&
      overlaps(corridor.feeders[from] ?? new Set(), before?.section.lines ?? []);
    const goes =
      joins(run.at(-1), after) &&
      overlaps(corridor.feeders[to] ?? new Set(), after?.section.lines ?? []);
    if (!comes || !goes) {
      return {
        ok: false,
        reason: 'Not a ride through from one listed JR line to another on the same day.',
      };
    }
  }
  return { ok: true, reason: corridor.clause.summary };
}

function optionNeed(
  { product }: PassDefinition,
  corridor: ThroughCorridor,
  date: string,
  ride: number,
  category: PassTravellerCategory,
): SupplementNeed {
  const amount = product.coverageRules
    .filter((rule): rule is TrainSupplementRule => rule.kind === 'train_supplement')
    .find(({ supplement }) => supplement === 'option_ticket')
    ?.amounts.find(({ travellerCategory }) => travellerCategory === category);
  return {
    key: `option:${date}:${ride}`,
    supplement: 'option_ticket',
    surchargeType: null,
    label: 'Option ticket for the Hokkaido Shinkansen',
    amount: amount?.amountYen ?? null,
    unknownReason: 'The price of the option ticket is not known.',
    clause: corridor.clause,
  };
}

/** Rides over other railways, which depend on what comes before and after on the same day. */
function judgeCorridors(
  definition: PassDefinition,
  legs: readonly TripLeg[],
  category: PassTravellerCategory,
): Map<RiddenSection, SectionVerdict> {
  const verdicts = new Map<RiddenSection, SectionVerdict>();
  const days = new Map<string, DaySection[]>();
  for (const leg of legs) {
    const { travelDate } = leg.journey.itinerary;
    const day = days.get(travelDate) ?? [];
    day.push(...leg.sections.map((section, index) => ({ leg, index, section })));
    days.set(travelDate, day);
  }
  for (const [date, day] of days) {
    const optionRides = { first_part: 0, second_part: 0 };
    for (const corridor of definition.terms.corridors) {
      const on = (entry: DaySection | undefined) =>
        entry !== undefined && overlaps(corridor.lines, entry.section.lines);
      for (let start = 0; start < day.length; start += 1) {
        if (!on(day[start])) {
          continue;
        }
        let end = start;
        while (on(day[end + 1]) && joins(day[end], day[end + 1])) {
          const here = day[end];
          const next = day[end + 1];
          const place = here?.section.ends ? throughPlaceOf(here.section.ends.to) : '';
          if (
            here?.leg.journeyIndex !== next?.leg.journeyIndex &&
            !corridor.stops.includes(place)
          ) {
            break;
          }
          end += 1;
        }
        let { ok, reason } = corridorAllows(corridor, day, start, end);
        let needs: SupplementNeed[] = [];
        if (corridor.option !== null && ok) {
          optionRides[corridor.option] += 1;
          const ride = optionRides[corridor.option];
          if (corridor.option === 'second_part' && ride > optionRides.first_part) {
            ok = false;
            reason = 'The option ticket needs a ride on the Hokkaido Shinkansen on the same day.';
          } else {
            needs = [optionNeed(definition, corridor, date, ride, category)];
          }
        }
        const status =
          ok === null
            ? 'unverified'
            : !ok
              ? 'not_covered'
              : needs.length > 0
                ? 'supplement_required'
                : 'covered';
        for (const { section } of day.slice(start, end + 1)) {
          verdicts.set(section, verdict(status, corridor.clause, reason, needs));
        }
        start = end;
      }
    }
  }
  return verdicts;
}

/**
 * Judges every section of the legs that are ridden while the pass is valid. A rule for a single
 * section wins over the lines of the pass, and nothing is covered that no published term covers.
 */
export function judgeCoverage(
  definition: PassDefinition,
  legs: readonly TripLeg[],
  category: PassTravellerCategory,
): Map<TripLeg, SectionVerdict[]> {
  const { product, terms } = definition;
  const corridors = judgeCorridors(definition, legs, category);
  const covered = new Set<string>(product.coveredSegmentIds);
  const result = new Map<TripLeg, SectionVerdict[]>();
  for (const leg of legs) {
    result.set(
      leg,
      leg.sections.map((section, index) => {
        const through = corridors.get(section);
        if (through !== undefined) {
          return through;
        }
        if (section.segment !== null && section.ends === null) {
          return verdict('unverified', terms.area, 'The sections of this ride do not join up.');
        }
        const area = covered.has(section.segmentId)
          ? verdict('covered', terms.area, 'Inside the area of the pass.')
          : judgeArea(terms, section);
        return area.status === 'covered' ? judgeTrain(definition, leg, index, category) : area;
      }),
    );
  }
  return result;
}
