/**
 * The trip of the break-even comparison. It is put together over several visits to Route and the
 * ride log, so it stays in this browser until the traveller clears it.
 */
import {
  type ItineraryFareRide,
  isSkId,
  PASS_REQUIREMENT_KINDS,
  PASS_SALES_CHANNELS,
  type PassTraveller,
  type PassTripRequest,
  type SkId,
  type TicketType,
} from '@senkiro/contracts';
import { z } from 'zod';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { RideService } from './pass-engine.ts';

export interface TripEntry {
  id: string;
  date: string;
  /** Departure `HH:MM`; `null` when not stated. Passes counted in hours need it. */
  time: string | null;
  ticketType: TicketType;
  rides: ItineraryFareRide[];
  source: 'route' | 'record';
  /**
   * A saved ride does not say which train it was. These trains fit; until one is chosen the
   * ride has a blank category, and nothing is compared.
   */
  trains?: RideService[];
}

export interface TripConditions {
  /** `null` follows the trip: today, or its first day when that is in the past. */
  purchaseDate: string | null;
  channel: PassTripRequest['purchase']['channel'];
  category: PassTraveller['category'];
  statements: PassTraveller['statements'];
}

interface TripState {
  entries: TripEntry[];
  conditions: TripConditions;
  add: (entries: readonly Omit<TripEntry, 'id'>[]) => void;
  change: (id: string, patch: Partial<Pick<TripEntry, 'date' | 'time' | 'ticketType'>>) => void;
  /** Puts changed entries in order. Not while a date is typed: its row would move away. */
  settle: () => void;
  chooseTrain: (id: string, service: RideService) => void;
  remove: (id: string) => void;
  clear: () => void;
  setConditions: (patch: Partial<TripConditions>) => void;
}

const NO_CONDITIONS: TripConditions = {
  purchaseDate: null,
  channel: null,
  category: 'adult',
  statements: {},
};

const id = <T extends Parameters<typeof isSkId>[1]>(kind: T) =>
  z.custom<SkId<NonNullable<T>>>((value) => isSkId(value, kind));
const service = {
  servicePatternId: id('service'),
  serviceCategory: z.string(),
  throughServiceId: id('through').nullable(),
  surcharges: z.array(z.custom<RideService['surcharges'][number]>((v) => typeof v === 'string')),
};
const date = z.string().regex(/^\d{4}-\d\d-\d\d$/);

/** What an earlier version, or another program, left in the storage is not trusted. */
const savedTrip = z.object({
  entries: z.array(
    z.object({
      id: z.string(),
      date,
      time: z
        .string()
        .regex(/^\d\d:\d\d$/)
        .nullable(),
      ticketType: z.custom<TicketType>((v) => v === 'ic_card' || v === 'ordinary_paper'),
      source: z.enum(['route', 'record']),
      trains: z.array(z.object(service)).optional(),
      rides: z
        .array(
          z.object({
            legId: z.string(),
            operatorIds: z.array(id('operator')),
            railLineIds: z.array(id('line')),
            segmentIds: z.array(id('segment')),
            boardStationId: id('station'),
            alightStationId: id('station'),
            ...service,
          }),
        )
        .min(1),
    }),
  ),
  conditions: z.object({
    purchaseDate: date.nullable(),
    channel: z.enum(PASS_SALES_CHANNELS).nullable(),
    category: z.enum(['adult', 'child']),
    statements: z.partialRecord(z.enum(PASS_REQUIREMENT_KINDS), z.boolean()),
  }),
});

/** Contract order: by date; within a day by time, and journeys without a time stay last. */
function inTravelOrder(entries: readonly TripEntry[]): TripEntry[] {
  const key = (entry: TripEntry) => `${entry.date} ${entry.time ?? '~'}`;
  return [...entries].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
}

export const useTrip = create<TripState>()(
  persist(
    (set) => ({
      entries: [],
      conditions: NO_CONDITIONS,
      add: (added) =>
        set(({ entries }) => ({
          entries: inTravelOrder([
            ...entries,
            ...added.map((entry) => ({ ...entry, id: crypto.randomUUID() })),
          ]),
        })),
      change: (entryId, patch) =>
        set(({ entries }) => ({
          entries: entries.map((entry) => (entry.id === entryId ? { ...entry, ...patch } : entry)),
        })),
      settle: () => set(({ entries }) => ({ entries: inTravelOrder(entries) })),
      chooseTrain: (entryId, train) =>
        set(({ entries }) => ({
          entries: entries.map((entry) =>
            entry.id === entryId
              ? { ...entry, rides: entry.rides.map((ride) => ({ ...ride, ...train })) }
              : entry,
          ),
        })),
      remove: (entryId) =>
        set(({ entries }) => ({ entries: entries.filter((entry) => entry.id !== entryId) })),
      clear: () => set({ entries: [], conditions: NO_CONDITIONS }),
      setConditions: (patch) =>
        set(({ conditions }) => ({ conditions: { ...conditions, ...patch } })),
    }),
    {
      name: 'senkiro.pass-trip.v1',
      storage: createJSONStorage(() => localStorage),
      partialize: ({ entries, conditions }) => ({ entries, conditions }),
      merge: (saved, current) => {
        const trip = savedTrip.safeParse(saved);
        return trip.success ? { ...current, ...(trip.data as Partial<TripState>) } : current;
      },
    },
  ),
);

export function needsTrain({ rides }: TripEntry): boolean {
  return rides.some(({ serviceCategory }) => serviceCategory === '');
}

export function purchaseDateOf(
  { entries, conditions }: Pick<TripState, 'entries' | 'conditions'>,
  today: string,
): string {
  return conditions.purchaseDate ?? [today, ...entries.map(({ date }) => date)].sort()[0] ?? today;
}

/** `null` while there is nothing to compare or a train is still open. */
export function tripRequest(
  trip: Pick<TripState, 'entries' | 'conditions'>,
  passIds: SkId<'pass'>[],
  today: string,
): PassTripRequest | null {
  const { entries, conditions } = trip;
  if (entries.length === 0 || entries.some(needsTrain)) {
    return null;
  }
  return {
    traveller: { category: conditions.category, statements: conditions.statements },
    purchase: { date: purchaseDateOf(trip, today), channel: conditions.channel },
    passIds,
    journeys: inTravelOrder(entries).map(
      ({ id: journeyId, date: travelDate, time, ticketType, rides }) => ({
        journeyId,
        departureTime: time,
        itinerary: { itineraryId: journeyId, travelDate, ticketType, rides },
      }),
    ),
  };
}
