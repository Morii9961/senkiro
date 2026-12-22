import type {
  PassComparison,
  PassOption,
  PassPrice,
  PassRequirementKind,
  PassSalesChannel,
  PassTravellerCategory,
  PassTripRequest,
  SkId,
  SurchargeType,
} from '@senkiro/contracts';
import { JAPAN_LINES } from '@senkiro/data-japan/lines';
import { JAPAN_STATIONS } from '@senkiro/data-japan/stations';
import {
  comparePassTrip,
  lineSection,
  type PassSegment,
  type PassTripContext,
  type TripTicket,
} from '../../src/passes/index.ts';

/** `西 山陽新幹線 新大阪 岡山`: company (a JR initial or the start of its name), line, two stations. */
export type Section = `${string} ${string} ${string} ${string}`;

const JR_INITIALS: Record<string, string> = {
  北: '北海道旅客',
  東: '東日本旅客',
  海: '東海旅客',
  西: '西日本旅客',
  四: '四国旅客',
  九: '九州旅客',
};

export function section(text: Section): PassSegment {
  const [company = '', lineName = '', from = '', to = ''] = text.split(' ');
  const lines = JAPAN_LINES.filter(
    ({ operatorNameJa, nameJa }) =>
      operatorNameJa.normalize('NFKC').startsWith(JR_INITIALS[company] ?? company) &&
      nameJa.normalize('NFKC').replace(/^\d+号線|[()]/g, '') === lineName,
  );
  const stationId = (name: string) => {
    const found = JAPAN_STATIONS.filter(
      ({ nameJa, lineIds }) => nameJa === name && lineIds.some((id) => id === lines[0]?.id),
    );
    if (found.length === 0) {
      throw new Error(`${name} is not on ${company} ${lineName}`);
    }
    return found[0]?.id as SkId<'station'>;
  };
  const [line] = lines;
  if (line === undefined || lines.length > 1) {
    throw new Error(`${company} ${lineName} names ${lines.length} lines`);
  }
  return lineSection(
    line.id as SkId<'line'>,
    stationId(from),
    stationId(to),
    line.operatorId as SkId<'operator'>,
  );
}

export interface RideSpec {
  train: string;
  /** Sections of the national catalogue, in travel order. */
  over: Section[];
  /** The ordinary fare without charges; omitted = unknown. */
  fare?: number;
  charges?: Partial<Record<SurchargeType, number | null>>;
}

export interface JourneySpec {
  date: string;
  time?: string;
  rides: RideSpec[];
}

export interface TripSpec {
  journeys: JourneySpec[];
  pass: string | string[];
  buy?: string;
  channel?: PassSalesChannel | null;
  category?: PassTravellerCategory;
  statements?: Partial<Record<PassRequirementKind, boolean>>;
  sample?: boolean;
  quoteSection?: PassTripContext['quoteSection'];
  passes?: PassTripContext['passes'];
}

export const VISITOR = { short_term_visitor: true, foreign_passport: true };

export function ride(train: string, over: Section | Section[], fare?: number): RideSpec {
  return { train, over: [over].flat(), ...(fare === undefined ? {} : { fare }) };
}

export function on(date: string, ...rides: RideSpec[]): JourneySpec {
  return { date, rides };
}

export function buildTrip(spec: TripSpec): [PassTripRequest, PassTripContext] {
  const segments = new Map<string, PassSegment>();
  const tickets: TripTicket[] = [];
  const category = spec.category ?? 'adult';
  const journeys = spec.journeys.map((journey, journeyIndex) => {
    const journeyId = `j${journeyIndex}`;
    const rides = journey.rides.map((entry, rideIndex) => {
      const legId = `r${rideIndex}`;
      const sections = entry.over.map(section);
      const [first] = sections;
      const last = sections.at(-1);
      if (first === undefined || last === undefined) {
        throw new Error('a ride needs a section');
      }
      for (const segment of sections) {
        segments.set(segment.id, segment);
      }
      const ticket = (
        kind: TripTicket['kind'],
        surchargeType: SurchargeType | null,
        amountYen: number | null,
      ): TripTicket => ({
        kind,
        surchargeType,
        legs: [{ journeyId, legId }],
        segmentIds: sections.map(({ id }) => id),
        label: kind,
        amountYen,
        unknownReason: amountYen === null ? 'not supplied by the test' : null,
        travellerCategory: category,
        isSample: spec.sample ?? false,
        explanation: [],
      });
      tickets.push(ticket('base_fare', null, entry.fare ?? null));
      const charges = Object.entries(entry.charges ?? {}) as [SurchargeType, number | null][];
      tickets.push(...charges.map(([type, amount]) => ticket('surcharge', type, amount)));
      return {
        legId,
        operatorIds: [...new Set(sections.map(({ operatorId }) => operatorId))],
        railLineIds: sections.flatMap(({ railLineIds }) => [...railLineIds]),
        segmentIds: sections.map(({ id }) => id),
        boardStationId: first.fromStationId,
        alightStationId: last.toStationId,
        servicePatternId: 'sk:service:test:any' as const,
        serviceCategory: entry.train,
        throughServiceId: null,
        surcharges: charges.map(([type]) => type),
      };
    });
    return {
      journeyId,
      departureTime: journey.time ?? null,
      itinerary: {
        itineraryId: journeyId,
        travelDate: journey.date,
        ticketType: 'ordinary_paper' as const,
        rides,
      },
    };
  });
  const [firstDate = '2026-12-23'] = spec.journeys.map(({ date }) => date);
  return [
    {
      traveller: { category, statements: spec.statements ?? VISITOR },
      purchase: { date: spec.buy ?? firstDate, channel: spec.channel ?? null },
      journeys,
      passIds: [spec.pass].flat().map((slug) => `sk:pass:jp:${slug}` as const),
    },
    {
      getSegment: (id) => segments.get(id),
      tickets,
      ...(spec.quoteSection === undefined ? {} : { quoteSection: spec.quoteSection }),
      ...(spec.passes === undefined ? {} : { passes: spec.passes }),
    },
  ];
}

export function compare(spec: TripSpec): PassComparison {
  return comparePassTrip(...buildTrip(spec));
}

export function option(spec: TripSpec): PassOption {
  const [first] = compare(spec).options;
  if (first === undefined) {
    throw new Error('no option');
  }
  return first;
}

/** The coverage of every section, in travel order. */
export function statuses(spec: TripSpec): string[] {
  return option(spec).sections.flatMap(({ status, segmentIds }) => segmentIds.map(() => status));
}

export function pricesOf(prices: readonly PassPrice[]) {
  return prices.map(({ travellerCategory, channel, usageDayType, period, amountYen }) =>
    [
      travellerCategory,
      channel,
      usageDayType,
      `${period.from ?? ''}..${period.to ?? ''}`,
      String(amountYen),
    ].join(' '),
  );
}
