import { type JourneyAccess, makeLocalizedNames, parseSkId, type SkId } from '@senkiro/contracts';
import {
  appendSyncOperation,
  commemorativeTickets,
  createJourneyDb,
  ELIGIBLE_RIDE_SQL,
  type JourneyDb,
  type LocalDbDriver,
  readConnectionCoverages,
  rideRecords,
  syncOpLog,
  validateConnectionCoverage,
  validateTicket,
} from '@senkiro/local-db';
import { and, eq, or, sql } from 'drizzle-orm';
import { type JourneyCatalog, validOn } from './catalog.ts';
import {
  type JourneyConnectionTicketAccess,
  resolveConnectionCoverage,
} from './connection-tickets.ts';
import { canonicalJson, JourneyStoreError, journeyResult, validateInput } from './result.ts';

type TicketAccess = Pick<JourneyAccess, 'readTicketCandidate' | 'saveTicket' | 'listTickets'> &
  JourneyConnectionTicketAccess;

const marked = sql`json_type(${syncOpLog.payloadJson}, '$.connectionCoverage') IS NOT NULL`;

function loadTicket(db: JourneyDb, id: SkId<'ticket'>) {
  return db.select().from(commemorativeTickets).where(eq(commemorativeTickets.id, id)).get();
}

function collectionOperations(db: JourneyDb, id?: SkId<'ticket'>) {
  const collects = or(
    marked,
    and(
      eq(syncOpLog.entityType, 'ticket'),
      sql`json_extract(${syncOpLog.payloadJson}, '$.action') = 'collect'`,
    ),
  );
  return db
    .select()
    .from(syncOpLog)
    .where(id === undefined ? collects : and(collects, eq(syncOpLog.entityId, id)));
}

async function readAlbum(db: JourneyDb) {
  const tickets = await db.select().from(commemorativeTickets).orderBy(commemorativeTickets.id);
  const coverage = readConnectionCoverages(tickets, await collectionOperations(db));
  return { tickets, coverage };
}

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
        const existing = await loadTicket(db, ticket.id);
        const coverage = readConnectionCoverages(
          existing ? [existing] : [],
          await collectionOperations(db, ticket.id),
        );
        if (coverage.has(ticket.id)) {
          throw new JourneyStoreError(
            'CONFLICT',
            'This ID belongs to a connection-ticket collection.',
          );
        }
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

    readConnectionCoverage(query, orderedRideIds) {
      return transaction((db) => resolveConnectionCoverage(db, catalogs, query, orderedRideIds));
    },

    saveConnectionTicket(input) {
      return transaction(async (db) => {
        const { ticket: draft, coverage, query } = structuredClone(input);
        const ticket = validateInput(() => {
          const validated = validateTicket(draft);
          parseSkId(validated.id, 'ticket');
          validateConnectionCoverage(coverage, validated);
          return validated;
        });
        const existing = await loadTicket(db, ticket.id);
        const saved = readConnectionCoverages(
          existing ? [existing] : [],
          await collectionOperations(db, ticket.id),
        );
        if (existing) {
          if (
            canonicalJson(saved.get(ticket.id)) !== canonicalJson(coverage) ||
            canonicalJson(existing) !== canonicalJson(ticket)
          ) {
            throw new JourneyStoreError(
              'CONFLICT',
              'This ticket ID already has a different collectible.',
            );
          }
          return existing;
        }

        const current = await resolveConnectionCoverage(
          db,
          catalogs,
          query,
          coverage.legs.map((leg) => leg.rideId),
        );
        if (canonicalJson(current) !== canonicalJson(coverage)) {
          throw new JourneyStoreError(
            'CONFLICT',
            'Ride facts changed. Confirm the covered rides again.',
          );
        }
        await db.insert(commemorativeTickets).values(ticket);
        await appendSyncOperation(db, nodeId, now(), 'ticket', ticket.id, {
          action: 'collect',
          ticket,
          connectionCoverage: current,
        });
        return ticket;
      });
    },

    listTicketAlbum() {
      return transaction(readAlbum);
    },

    listTickets() {
      return transaction(async (db) => (await readAlbum(db)).tickets);
    },
  };
}
