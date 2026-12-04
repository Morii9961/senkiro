import { type JourneyAccess, makeLocalizedNames, parseSkId, type SkId } from '@senkiro/contracts';
import {
  appendSyncOperation,
  commemorativeTickets,
  createJourneyDb,
  ELIGIBLE_RIDE_SQL,
  type JourneyDb,
  type LocalDbDriver,
  rideRecords,
  syncOpLog,
  validateTicket,
} from '@senkiro/local-db';
import { and, eq, sql } from 'drizzle-orm';
import { type JourneyCatalog, validOn } from './catalog.ts';
import { canonicalJson, JourneyStoreError, journeyResult, validateInput } from './result.ts';

type TicketAccess = Pick<JourneyAccess, 'readTicketCandidate' | 'saveTicket' | 'listTickets'>;

export function createJourneyTickets(
  driver: LocalDbDriver,
  catalogs: readonly JourneyCatalog[],
  nodeId: string,
  now: () => number,
): TicketAccess {
  const transaction = <T>(work: (db: JourneyDb) => Promise<T>) =>
    journeyResult(() => driver.transaction((connection) => work(createJourneyDb(connection))));

  return {
    readTicketCandidate(id) {
      return transaction(async (db) => {
        validateInput(() => parseSkId(id, 'ride'));
        const ride = await db
          .select()
          .from(rideRecords)
          .where(and(eq(rideRecords.id, id), sql.raw(ELIGIBLE_RIDE_SQL)))
          .get();
        if (!ride) {
          return null;
        }
        function names(stationId: SkId<'station'>, date: string) {
          for (const catalog of catalogs) {
            const station = catalog.stations.find((s) => s.id === stationId && validOn(s, date));
            if (station) {
              return station.names;
            }
          }
          return makeLocalizedNames({});
        }
        return {
          ride,
          originNames: names(ride.originStationId, ride.travelDate),
          destinationNames: names(ride.destinationStationId, ride.travelDate),
        };
      });
    },

    saveTicket(draft) {
      return transaction(async (db) => {
        const ticket = validateInput(() => validateTicket(structuredClone(draft)));
        const existing = await db
          .select()
          .from(commemorativeTickets)
          .where(eq(commemorativeTickets.id, ticket.id))
          .get();
        if (existing) {
          const saved = await db
            .select({ payload: syncOpLog.payloadJson })
            .from(syncOpLog)
            .where(
              and(
                eq(syncOpLog.entityType, 'ticket'),
                eq(syncOpLog.entityId, ticket.id),
                sql`json_extract(${syncOpLog.payloadJson}, '$.action') = 'collect'`,
              ),
            )
            .get();
          const original: unknown = saved?.payload
            ? (JSON.parse(saved.payload) as { ticket: unknown }).ticket
            : existing;
          if (canonicalJson(original) !== canonicalJson(ticket)) {
            throw new JourneyStoreError(
              'CONFLICT',
              'This ticket ID already has a different collectible.',
            );
          }
          return existing;
        }
        if (ticket.rideId !== null) {
          const ride = await db
            .select({ id: rideRecords.id })
            .from(rideRecords)
            .where(and(eq(rideRecords.id, ticket.rideId), sql.raw(ELIGIBLE_RIDE_SQL)))
            .get();
          if (!ride) {
            throw new JourneyStoreError(
              'INVALID_INPUT',
              'A new ticket must reference an eligible ride.',
            );
          }
        }
        await db.insert(commemorativeTickets).values(ticket);
        await appendSyncOperation(db, nodeId, now(), 'ticket', ticket.id, {
          action: 'collect',
          ticket,
        });
        return ticket;
      });
    },

    listTickets() {
      return transaction((db) =>
        db.select().from(commemorativeTickets).orderBy(commemorativeTickets.id),
      );
    },
  };
}
