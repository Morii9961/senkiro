/**
 * Brings the journey tables in line with the operation log after operations arrived from the
 * server. The outcome is the one `buildJourneyBackup` defines, whatever order pages came in.
 */
import {
  type CommemorativeTicket,
  isSameSyncOp,
  type MunicipalityVisit,
  type SyncOpLogEntry,
} from '@senkiro/contracts';
import { and, eq, getTableColumns, inArray, or, type SQL, sql } from 'drizzle-orm';
import type { SQLiteTable } from 'drizzle-orm/sqlite-core';
import { countableVisit, exportJourneyJson, type JourneyBackup } from './backup.ts';
import { createJourneyDb, insertRows, type JourneyDb } from './db.ts';
import type { LocalDbConnection } from './driver.ts';
import { appendSyncOperation } from './hlc.ts';
import {
  commemorativeTickets,
  municipalityVisits,
  rideRecords,
  rideSegments,
  syncOpLog,
  visitedStations,
} from './schema.ts';
import {
  buildJourneyBackup,
  type EntityWinner,
  readStorableState,
  resolveStorableOps,
} from './sync-fold.ts';
import { readSyncOps, rekeyConflictingOp } from './sync-log.ts';
import { createInstallationId, readUnreadableOps, saveUnreadableOps } from './sync-state.ts';
import { comparable } from './ticket-connection-coverage.ts';
import { ELIGIBLE_RIDE_SQL } from './validation.ts';

const CHUNK = 500;

async function inChunks<T, R>(
  values: Iterable<T>,
  query: (chunk: T[]) => PromiseLike<R[]>,
): Promise<R[]> {
  const all = [...values];
  const rows: R[] = [];
  for (let index = 0; index < all.length; index += CHUNK) {
    rows.push(...(await query(all.slice(index, index + CHUNK))));
  }
  return rows;
}

/** `ON CONFLICT DO UPDATE` with every column of the incoming row. */
function incoming(table: SQLiteTable): Record<string, SQL> {
  return Object.fromEntries(
    Object.entries(getTableColumns(table)).map(([key, { name }]) => [
      key,
      sql.raw(`excluded."${name}"`),
    ]),
  );
}

async function readWinners(
  db: JourneyDb,
  entityType: 'ride' | 'ticket',
  entityIds: Iterable<string>,
): Promise<{ winners: EntityWinner[]; unreadable: string[] }> {
  const ops = await inChunks(entityIds, (chunk) =>
    db
      .select()
      .from(syncOpLog)
      .where(and(eq(syncOpLog.entityType, entityType), inArray(syncOpLog.entityId, chunk))),
  );
  return resolveStorableOps(ops);
}

/**
 * Recomputes municipality rows from the rides that qualify for them, `null` meaning all. The
 * journey store keeps the names of whichever ride it stored first; replicas need the names of
 * the ride that a row points to.
 */
export async function refreshSyncedMunicipalities(
  connection: LocalDbConnection,
  codes: ReadonlySet<string> | null,
): Promise<void> {
  const db = createJourneyDb(connection);
  const open = new Set(codes);
  if (codes === null) {
    const { municipalityCode } = visitedStations;
    for (const { code } of await db
      .selectDistinct({ code: municipalityCode })
      .from(visitedStations)) {
      if (code !== null) {
        open.add(code);
      }
    }
    for (const { code } of await db
      .select({ code: municipalityVisits.municipalityCode })
      .from(municipalityVisits)) {
      open.add(code);
    }
  }
  const rows: MunicipalityVisit[] = [];
  // Nearly always settled by the first rank. A ride may lack its own evidence row in a crafted
  // backup, and the next ride in order then speaks for the municipality.
  for (let rank = 1, remaining = new Set(open); remaining.size > 0; rank += 1) {
    const ranked = db.$with('ranked').as(
      db
        .selectDistinct({
          code: sql<string>`${visitedStations.municipalityCode}`.as('code'),
          rideId: sql<MunicipalityVisit['triggeredByRideId']>`${rideRecords.id}`.as('ranked_ride'),
          date: sql<string>`${rideRecords.travelDate}`.as('ranked_date'),
          rank: sql<number>`dense_rank() over (
            partition by ${visitedStations.municipalityCode}
            order by case when ${sql.raw(ELIGIBLE_RIDE_SQL)} then 0 else 1 end,
              ${rideRecords.travelDate}, ${rideRecords.id}
          )`.as('ride_rank'),
        })
        .from(visitedStations)
        .innerJoin(rideRecords, eq(rideRecords.id, visitedStations.rideId))
        .where(and(sql`${visitedStations.municipalityCode} is not null`, countableVisit)),
    );
    const current = await inChunks(remaining, (chunk) =>
      db
        .with(ranked)
        .select()
        .from(ranked)
        .where(and(eq(ranked.rank, rank), inArray(ranked.code, chunk))),
    );
    const { winners } = await readWinners(db, 'ride', new Set(current.map(({ rideId }) => rideId)));
    const evidence = new Map(
      winners.map(({ entityId, state }) => [
        entityId,
        state.kind === 'ride' ? state.facts.municipalityVisits : [],
      ]),
    );
    remaining = new Set();
    for (const { code, rideId, date } of current) {
      const visit = evidence.get(rideId)?.find(({ municipalityCode }) => municipalityCode === code);
      if (visit === undefined) {
        remaining.add(code);
      } else {
        rows.push({ ...visit, firstVisitedAt: date, triggeredByRideId: rideId });
      }
    }
  }
  const found = new Set(rows.map(({ municipalityCode }) => municipalityCode));
  const gone = [...open].filter((code) => !found.has(code));
  for (let index = 0; index < gone.length; index += CHUNK) {
    await db
      .delete(municipalityVisits)
      .where(inArray(municipalityVisits.municipalityCode, gone.slice(index, index + CHUNK)));
  }
  await insertRows(rows, (chunk) =>
    db
      .insert(municipalityVisits)
      .values(chunk)
      .onConflictDoUpdate({
        target: municipalityVisits.municipalityCode,
        set: incoming(municipalityVisits),
      }),
  );
}

/**
 * Writes the winning state of the given entities and of those that could not be shown before,
 * which an app update may have changed. Entities without a readable state are left alone.
 * Returns the operations that still cannot be shown and remembers them.
 */
async function materialize(
  connection: LocalDbConnection,
  rideIds: ReadonlySet<string>,
  ticketIds: ReadonlySet<string>,
): Promise<string[]> {
  const db = createJourneyDb(connection);
  const waiting = await readSyncOps(connection, await readUnreadableOps(connection));
  const withWaiting = (type: SyncOpLogEntry['entityType'], ids: Iterable<string>) =>
    new Set([
      ...ids,
      ...waiting.filter((op) => op.entityType === type).map(({ entityId }) => entityId),
    ]);
  const { winners: rides, unreadable: unreadableRides } = await readWinners(
    db,
    'ride',
    withWaiting('ride', rideIds),
  );
  const live = rides.flatMap(({ state }) => (state.kind === 'ride' ? [state.facts] : []));
  const settled = rides.map(({ entityId }) => entityId as `sk:ride:${string}:${string}`);
  const dead = rides
    .filter(({ state }) => state.kind !== 'ride')
    .map(({ entityId }) => entityId as `sk:ride:${string}:${string}`);

  const codes = new Set<string>();
  const collect = (rows: readonly { municipalityCode: string | null }[]) => {
    for (const { municipalityCode } of rows) {
      if (municipalityCode !== null) {
        codes.add(municipalityCode);
      }
    }
  };
  for (let index = 0; index < settled.length; index += CHUNK) {
    const chunk = settled.slice(index, index + CHUNK);
    collect(
      await db
        .selectDistinct({ municipalityCode: visitedStations.municipalityCode })
        .from(visitedStations)
        .where(inArray(visitedStations.rideId, chunk)),
    );
    await db.delete(visitedStations).where(inArray(visitedStations.rideId, chunk));
    await db.delete(rideSegments).where(inArray(rideSegments.rideId, chunk));
  }
  await insertRows(
    live.map(({ ride }) => ride),
    (rows) =>
      db
        .insert(rideRecords)
        .values(rows)
        .onConflictDoUpdate({ target: rideRecords.id, set: incoming(rideRecords) }),
  );
  await insertRows(
    live.flatMap((facts) => facts.rideSegments),
    (rows) => db.insert(rideSegments).values(rows),
  );
  const visits = live.flatMap((facts) => facts.visitedStations);
  collect(visits);
  await insertRows(visits, (rows) => db.insert(visitedStations).values(rows));
  // A municipality row holds its ride in place, so it has to move on before the ride goes.
  await refreshSyncedMunicipalities(connection, codes);
  for (let index = 0; index < dead.length; index += CHUNK) {
    await db.delete(rideRecords).where(inArray(rideRecords.id, dead.slice(index, index + CHUNK)));
  }

  // Tickets whose ride came or went change with it, although nothing was said about them.
  const linked = await inChunks(settled, (chunk) =>
    db
      .selectDistinct({ id: syncOpLog.entityId })
      .from(syncOpLog)
      .where(
        and(
          eq(syncOpLog.entityType, 'ticket'),
          or(
            inArray(sql`json_extract(${syncOpLog.payloadJson}, '$.ticket.rideId')`, chunk),
            inArray(sql`json_extract(${syncOpLog.payloadJson}, '$.rideId')`, chunk),
          ),
        ),
      ),
  );
  const { winners: tickets, unreadable: unreadableTickets } = await readWinners(
    db,
    'ticket',
    withWaiting('ticket', [...ticketIds, ...linked.map(({ id }) => id)]),
  );
  const collected = tickets.flatMap(({ state }) => (state.kind === 'ticket' ? [state.ticket] : []));
  const referenced = new Set(collected.flatMap(({ rideId }) => rideId ?? []));
  const alive = new Set<string>(
    (
      await inChunks(referenced, (chunk) =>
        db.select({ id: rideRecords.id }).from(rideRecords).where(inArray(rideRecords.id, chunk)),
      )
    ).map(({ id }) => id),
  );
  await insertRows(
    collected.map(
      (ticket): CommemorativeTicket =>
        ticket.rideId === null || alive.has(ticket.rideId) ? ticket : { ...ticket, rideId: null },
    ),
    (rows) =>
      db
        .insert(commemorativeTickets)
        .values(rows)
        .onConflictDoUpdate({
          target: commemorativeTickets.id,
          set: incoming(commemorativeTickets),
        }),
  );
  const removed = tickets
    .filter(({ state }) => state.kind !== 'ticket')
    .map(({ entityId }) => entityId as `sk:ticket:${string}:${string}`);
  for (let index = 0; index < removed.length; index += CHUNK) {
    await db
      .delete(commemorativeTickets)
      .where(inArray(commemorativeTickets.id, removed.slice(index, index + CHUNK)));
  }
  const unreadable = [...unreadableRides, ...unreadableTickets].sort();
  await saveUnreadableOps(connection, unreadable);
  return unreadable;
}

/** Shows what an app update has made readable. Returns the operations that still are not. */
export function retryUnreadableOps(connection: LocalDbConnection): Promise<string[]> {
  return materialize(connection, new Set(), new Set());
}

export interface MergeResult {
  /** Operations this installation did not have yet. */
  added: number;
  /** `opId`s in the whole log that this version cannot show. They are kept for a later one. */
  unreadable: string[];
}

/**
 * Adds operations of the server to the log and updates the entities they are about. Run it in
 * one transaction with `saveSyncCursor`: a stored cursor promises that its page is stored too.
 */
export async function mergePulledOps(
  connection: LocalDbConnection,
  ops: readonly SyncOpLogEntry[],
  createNodeId: () => string = createInstallationId,
): Promise<MergeResult> {
  const db = createJourneyDb(connection);
  const known = new Map(
    (
      await inChunks(ops, (chunk) =>
        db
          .select()
          .from(syncOpLog)
          .where(
            inArray(
              syncOpLog.opId,
              chunk.map(({ opId }) => opId),
            ),
          ),
      )
    ).map((row) => [row.opId, row]),
  );
  const added: SyncOpLogEntry[] = [];
  for (const op of ops) {
    const local = known.get(op.opId);
    if (local !== undefined && isSameSyncOp(local, op)) {
      if (local.syncedAt !== op.syncedAt) {
        await db
          .update(syncOpLog)
          .set({ syncedAt: op.syncedAt })
          .where(eq(syncOpLog.opId, op.opId));
      }
      continue;
    }
    if (local !== undefined) {
      // Another installation shares our node ID and was first. Both operations are real.
      await rekeyConflictingOp(connection, local.opId, createNodeId());
    }
    added.push(op);
  }
  await insertRows(added, (rows) => db.insert(syncOpLog).values(rows));
  const idsOf = (type: SyncOpLogEntry['entityType']) =>
    new Set(added.filter(({ entityType }) => entityType === type).map(({ entityId }) => entityId));
  const unreadable = await materialize(connection, idsOf('ride'), idsOf('ticket'));
  return { added: added.length, unreadable };
}

interface TableRide extends Pick<JourneyBackup, 'rideSegments' | 'visitedStations'> {
  ride: JourneyBackup['rides'][number];
}

function ridesOf(tables: JourneyBackup): Map<string, TableRide> {
  const rides = new Map<string, TableRide>(
    tables.rides.map((ride) => [ride.id, { ride, rideSegments: [], visitedStations: [] }]),
  );
  for (const row of tables.rideSegments) {
    rides.get(row.rideId)?.rideSegments.push(row);
  }
  for (const row of tables.visitedStations) {
    rides.get(row.rideId)?.visitedStations.push(row);
  }
  return rides;
}

/**
 * Only operations are synced, so whatever the tables hold beyond them would silently stay
 * behind: a restored backup may carry rides without their history, or tickets whose stored
 * operation is no longer valid. Such rows get an operation of their own. Where the tables are
 * merely behind the log, they catch up. Returns the number of new operations.
 */
export async function reconcileLogWithTables(
  connection: LocalDbConnection,
  installationId: string,
  now: number,
): Promise<number> {
  const db = createJourneyDb(connection);
  const tables = JSON.parse(await exportJourneyJson(db)) as JourneyBackup;
  const logged = buildJourneyBackup(tables.opLog);
  const mentioned = new Set(tables.opLog.map(({ entityId }) => entityId));
  const opIds = new Set(tables.opLog.map(({ opId }) => opId));
  const behind = { ride: new Set<string>(), ticket: new Set<string>() };
  let written = 0;

  /** Whether the log already holds this state, which then lost to a later operation. */
  const isLogged = (entityId: string, matches: (op: SyncOpLogEntry) => boolean) =>
    mentioned.has(entityId) && tables.opLog.some((op) => op.entityId === entityId && matches(op));

  async function record(
    entityType: 'ride' | 'ticket',
    entityId: string,
    payload: unknown,
    lastChange: number,
  ) {
    written += 1;
    if (mentioned.has(entityId)) {
      // The log never held this, but it is what the user sees here now.
      await appendSyncOperation(db, installationId, now, entityType, entityId, payload);
      return;
    }
    // Dated by its last change, so that a later edit on another device still wins.
    const time = Number.isSafeInteger(lastChange) ? Math.min(Math.max(lastChange, 0), now) : 0;
    let counter = 0;
    while (opIds.has(`upsert:${time}-${counter}-${installationId}`)) {
      counter += 1;
    }
    const hlc = `${time}-${counter}-${installationId}`;
    const opId = `upsert:${hlc}`;
    opIds.add(opId);
    await db.insert(syncOpLog).values({
      opId,
      hlc,
      entityType,
      entityId,
      op: 'upsert',
      payloadJson: JSON.stringify(payload),
      syncedAt: null,
      createdAt: new Date(now).toISOString(),
    });
  }

  const actualRides = ridesOf(tables);
  const loggedRides = ridesOf(logged);
  const places = new Map(tables.municipalityVisits.map((row) => [row.municipalityCode, row]));
  for (const [id, actual] of actualRides) {
    if (comparable(actual) === comparable(loggedRides.get(id))) {
      continue;
    }
    const states = (op: SyncOpLogEntry) => ridesOf(buildJourneyBackup([op])).get(id);
    if (isLogged(id, (op) => comparable(states(op)) === comparable(actual))) {
      behind.ride.add(id);
      continue;
    }
    const { ride, rideSegments: segments, visitedStations: visits } = actual;
    const codes = new Set(visits.flatMap(({ municipalityCode }) => municipalityCode ?? []));
    await record(
      'ride',
      id,
      {
        ride,
        segments,
        visits,
        municipalityVisits: [...codes].flatMap((code) => {
          const place = places.get(code);
          return place === undefined
            ? []
            : [{ ...place, firstVisitedAt: ride.travelDate, triggeredByRideId: ride.id }];
        }),
      },
      Date.parse(ride.updatedAt),
    );
  }
  const loggedTickets = new Map(logged.tickets.map((ticket) => [ticket.id, ticket]));
  const actualTickets = new Set<string>();
  for (const ticket of tables.tickets) {
    actualTickets.add(ticket.id);
    if (comparable(ticket) === comparable(loggedTickets.get(ticket.id))) {
      continue;
    }
    const matches = (op: SyncOpLogEntry) => {
      const state = readStorableState(op);
      // A deleted ride clears the link in the table only.
      const rideId = ticket.rideId ?? (state?.kind === 'ticket' ? state.ticket.rideId : null);
      return (
        state?.kind === 'ticket' && comparable(state.ticket) === comparable({ ...ticket, rideId })
      );
    };
    if (isLogged(ticket.id, matches)) {
      behind.ticket.add(ticket.id);
    } else {
      await record('ticket', ticket.id, ticket, 0);
    }
  }
  for (const id of loggedRides.keys()) {
    if (!actualRides.has(id)) {
      behind.ride.add(id);
    }
  }
  for (const id of loggedTickets.keys()) {
    if (!actualTickets.has(id)) {
      behind.ticket.add(id);
    }
  }
  await saveUnreadableOps(connection, resolveStorableOps(tables.opLog).unreadable);
  await materialize(connection, behind.ride, behind.ticket);
  return written;
}
