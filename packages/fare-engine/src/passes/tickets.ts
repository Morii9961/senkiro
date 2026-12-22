import type {
  FareExplanationStep,
  FareQuote,
  ItineraryFare,
  ItineraryFareRequest,
  ItineraryFareRide,
  PassCostItem,
  PassTravellerCategory,
  PassTripLegRef,
  SurchargeType,
} from '@senkiro/contracts';
import { listedCharges, type TripLeg } from './coverage.ts';
import { trainClassOf } from './terms.ts';

/** An ordinary ticket, or a charge ticket, that the trip needs without a pass. */
export interface TripTicket {
  kind: 'base_fare' | 'surcharge';
  /** For charge tickets; `null` when the kind of charge is not known. */
  surchargeType: SurchargeType | null;
  /** The legs it pays for; one fare may cover several. */
  legs: PassTripLegRef[];

  label: string;
  amountYen: number | null;
  /** Required when `amountYen` is `null`. */
  unknownReason: string | null;
  travellerCategory: PassTravellerCategory;
  /** Made-up example fares. They are never compared with the price of a pass. */
  isSample: boolean;
  explanation: FareExplanationStep[];
}

/** A ticket priced by the fare engine, which knows adult fares only. */
export function ticketFromQuote(legs: PassTripLegRef[], quote: FareQuote): TripTicket {
  const surchargeType = quote.request.surchargeType ?? null;
  return {
    kind: surchargeType === null ? 'base_fare' : 'surcharge',
    surchargeType,
    legs,
    label: surchargeType === null ? 'Fare' : 'Charge',
    amountYen: quote.totalAmountYen,
    unknownReason: quote.status === 'OK' ? null : quote.statusReason,
    travellerCategory: 'adult',
    isSample: quote.isSyntheticTariff,
    explanation: quote.explanation,
  };
}

/** Turns the fare of one journey into tickets. */
export function ticketsFromItineraryFare(journeyId: string, fare: ItineraryFare): TripTicket[] {
  return fare.components.map(({ kind, legIds, quote }) => ({
    ...ticketFromQuote(
      legIds.map((legId) => ({ journeyId, legId })),
      quote,
    ),
    // A charge that could not be chosen carries no type.
    kind,
  }));
}

/** A stretch of the trip that the pass does not cover, for which an ordinary ticket is due. */
export interface PassSectionFareRequest {
  journeyId: string;
  /**
   * Consecutive parts of rides, in travel order. One item per leg; only the sections, end
   * stations, railways and lines of the uncovered part are kept in it.
   */
  rides: ItineraryFareRide[];
  travelDate: string;
  ticketType: ItineraryFareRequest['ticketType'];
  travellerCategory: PassTravellerCategory;
}

export interface PassSectionFare {
  /** Fare and charges of exactly these sections; `null` when it is not known. */
  amountYen: number | null;
  unknownReason: string | null;
  isSample: boolean;
  explanation: FareExplanationStep[];
}

/** Prices uncovered stretches with the itinerary fare engine. */
export function quoteSectionsWith(
  calculate: (request: ItineraryFareRequest) => ItineraryFare,
): (request: PassSectionFareRequest) => PassSectionFare {
  return ({ journeyId, rides, travelDate, ticketType, travellerCategory }) => {
    const fare = calculate({ itineraryId: `${journeyId}:section`, travelDate, ticketType, rides });
    const quotes = fare.components.map(({ quote }) => quote);
    const isAdult = travellerCategory === 'adult';
    return {
      amountYen: isAdult ? fare.totalAmountYen : null,
      unknownReason: isAdult
        ? fare.totalAmountYen === null
          ? fare.statusReason
          : null
        : 'The fare engine knows adult fares only.',
      isSample: quotes.some(({ isSyntheticTariff }) => isSyntheticTariff),
      explanation: quotes.flatMap(({ explanation }) => explanation),
    };
  };
}

export function refKey({ journeyId, legId }: PassTripLegRef): string {
  return JSON.stringify([journeyId, legId]);
}

export function refOf({ journey, ride }: TripLeg): PassTripLegRef {
  return { journeyId: journey.journeyId, legId: ride.legId };
}

/** Why the amount of a ticket cannot be used for this traveller; `null` when it can. */
export function ticketProblem(ticket: TripTicket, category: PassTravellerCategory): string | null {
  if (ticket.isSample) {
    return 'Only a sample fare exists for this ride, so it is not compared.';
  }
  if (ticket.travellerCategory !== category) {
    return `The fare was worked out for another traveller category than ${category}.`;
  }
  return ticket.amountYen === null
    ? (ticket.unknownReason ?? 'The amount of this ticket is not known.')
    : null;
}

/** The ordinary tickets of legs that share a fare, as one item of the comparison. */
export interface SingleItem {
  item: PassCostItem;
  legs: TripLeg[];
}

const NEEDS_EXPRESS_TICKET = /^sk:operator:jp:(jr-|ksj-(17d69347c6|75fa109132|da98884836)$)/;
const EXPRESS_TICKETS: readonly SurchargeType[] = [
  'limited_express_non_reserved',
  'limited_express_reserved',
  'green_car',
  'gran_class',
];

/** What is missing from the tickets of a leg; an incomplete sum would understate the fare. */
function missingTicket(leg: TripLeg, tickets: readonly TripTicket[]): string | null {
  if (!tickets.some(({ kind }) => kind === 'base_fare')) {
    return 'No fare was supplied for this ride.';
  }
  const charges = listedCharges(leg.ride);
  if (
    charges.some(
      (type) =>
        !tickets.some(({ kind, surchargeType }) => kind === 'surcharge' && surchargeType === type),
    )
  ) {
    return 'The fare does not include every charge of this ride.';
  }
  const isJrExpress =
    leg.ride.operatorIds.some((id) => NEEDS_EXPRESS_TICKET.test(id)) &&
    trainClassOf(leg.ride.serviceCategory) === 'express';
  return isJrExpress && !charges.some((type) => EXPRESS_TICKETS.includes(type))
    ? 'This train needs an express ticket, and none was chosen.'
    : null;
}

/** Groups the tickets so that every leg is paid for exactly once. */
export function singleTicketItems(
  legs: readonly TripLeg[],
  tickets: readonly TripTicket[],
  category: PassTravellerCategory,
): SingleItem[] {
  const groupOf = new Map<string, string>();
  const rootOf = (key: string): string => {
    const parent = groupOf.get(key) ?? key;
    return parent === key ? key : rootOf(parent);
  };
  for (const { legs: paid } of tickets) {
    const [first, ...rest] = paid.map(refKey);
    for (const other of first === undefined ? [] : rest) {
      groupOf.set(rootOf(other), rootOf(first ?? other));
    }
  }
  const groups = new Map<string, TripLeg[]>();
  for (const leg of legs) {
    const root = rootOf(refKey(refOf(leg)));
    groups.set(root, [...(groups.get(root) ?? []), leg]);
  }
  return [...groups.values()].map((members, index) => {
    const keys = new Set(members.map((leg) => refKey(refOf(leg))));
    const own = tickets.filter((ticket) => ticket.legs.some((ref) => keys.has(refKey(ref))));
    const strangers = own.some((ticket) => ticket.legs.some((ref) => !keys.has(refKey(ref))));
    const problem =
      members
        .map((leg) =>
          missingTicket(
            leg,
            own.filter((ticket) => ticket.legs.some((ref) => refKey(ref) === refKey(refOf(leg)))),
          ),
        )
        .find((reason) => reason !== null) ??
      own.map((ticket) => ticketProblem(ticket, category)).find((reason) => reason !== null) ??
      (strangers ? 'A ticket also pays for rides outside this trip.' : null);
    return {
      legs: members,
      item: {
        itemId: `single:${index}`,
        kind: 'single_fare',
        label: own.length === 1 ? (own[0]?.label ?? 'Ticket') : 'Tickets',
        supplement: null,
        surchargeType: null,
        legs: members.map(refOf),
        amountYen:
          problem === null ? own.reduce((sum, { amountYen }) => sum + (amountYen ?? 0), 0) : null,
        unknownReason: problem,
        explanation: own.flatMap(({ explanation }) => explanation),
      },
    };
  });
}
