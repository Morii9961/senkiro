import {
  type ConfirmJourneyRidesInput,
  type JourneyAccess,
  type JourneyRideInput,
  type JourneyWriteReceipt,
  parseSkId,
  type SkId,
} from '@senkiro/contracts';
import {
  appendSyncOperation,
  createJourneyDb,
  type JourneyDb,
  type LocalDbDriver,
  prepareRideFacts,
  readHlc,
  readRideFacts,
  refreshMunicipalityVisits,
  rideRecords,
  syncOpLog,
  visitedStations,
  writeRideFacts,
} from '@senkiro/local-db';
import { and, eq, sql } from 'drizzle-orm';
import { canonicalJson, JourneyStoreError, journeyResult, validateInput } from './result.ts';

type WriteAccess = Pick<JourneyAccess, 'confirmRides' | 'editRide' | 'undoRide' | 'deleteRide'>;
type PreparedRide = ReturnType<typeof prepareRideFacts>;

function receipt(...rideIds: SkId<'ride'>[]): JourneyWriteReceipt {
  return { rideIds };
}

function prepareInput(input: JourneyRideInput): PreparedRide {
  return validateInput(() => {
    const facts = prepareRideFacts(input);
    if (facts.segments.length === 0) {
      throw new Error('Select at least one ridden segment.');
    }
    if (
      new Set(facts.segments.map(({ segmentId, direction }) => `${segmentId}:${direction}`))
        .size !== facts.segments.length ||
      new Set(facts.visits.map(({ stationId, visitKind }) => `${stationId}:${visitKind}`)).size !==
        facts.visits.length
    ) {
      throw new Error('Duplicate segment or station evidence.');
    }
    return facts;
  });
}

async function requireRide(db: JourneyDb, id: SkId<'ride'>) {
  validateInput(() => parseSkId(id, 'ride'));
  const current = await readRideFacts(db, id);
  if (!current) {
    throw new JourneyStoreError('NOT_FOUND', 'Ride not found.');
  }
  return current;
}

function affectedCodes(before: JourneyRideInput, next?: PreparedRide) {
  return [...(before.municipalities ?? []), ...(next?.municipalityVisits ?? [])].map(
    ({ municipalityCode }) => municipalityCode,
  );
}

async function removeRide(db: JourneyDb, current: JourneyRideInput) {
  await db.delete(visitedStations).where(eq(visitedStations.rideId, current.ride.id));
  await refreshMunicipalityVisits(db, affectedCodes(current));
  await db.delete(rideRecords).where(eq(rideRecords.id, current.ride.id));
}

type RideJournal =
  | { action: 'edit'; before: JourneyRideInput }
  | { action: 'undo'; reverses: string }
  | { action: 'confirm' }
  | { action?: undefined; ride?: unknown };

async function latestUndoable(db: JourneyDb, id: SkId<'ride'>) {
  const journal = await db
    .select()
    .from(syncOpLog)
    .where(and(eq(syncOpLog.entityType, 'ride'), eq(syncOpLog.entityId, id)));
  const reversed = new Set<string>();
  const sorted = journal
    .map((row) => ({ row, ...readHlc(row.hlc) }))
    .sort((a, b) => b.time - a.time || b.counter - a.counter || b.row.hlc.localeCompare(a.row.hlc));
  for (const { row } of sorted) {
    if (row.payloadJson === null) {
      break;
    }
    const entry = JSON.parse(row.payloadJson) as RideJournal | null;
    if (entry?.action === 'undo') {
      reversed.add(entry.reverses);
    } else if (!reversed.has(row.opId)) {
      if (entry?.action === 'edit') {
        return { opId: row.opId, before: entry.before };
      }
      if (entry?.action === 'confirm' || entry?.ride) {
        return { opId: row.opId, before: null };
      }
    }
  }
  throw new JourneyStoreError('NOT_FOUND', 'No undoable operation for this ride.');
}

export function createJourneyWrites(
  driver: LocalDbDriver,
  nodeId: string,
  now: () => number,
): WriteAccess {
  const transaction = <T, I>(input: I, work: (db: JourneyDb, snapshot: I) => Promise<T>) =>
    journeyResult(() => {
      const snapshot = validateInput(() => structuredClone(input));
      return driver.transaction((connection) => work(createJourneyDb(connection), snapshot));
    });

  return {
    confirmRides(input: ConfirmJourneyRidesInput) {
      return transaction(input, async (db, { confirmationKey, travelDate, legs }) => {
        if (
          typeof confirmationKey !== 'string' ||
          !confirmationKey.trim() ||
          !Array.isArray(legs) ||
          !legs.length
        ) {
          throw new JourneyStoreError(
            'INVALID_INPUT',
            'A confirmation key and at least one leg are required.',
          );
        }

        const submitted = validateInput(() => canonicalJson({ travelDate, legs }));
        const replay = await db
          .select({ payload: syncOpLog.payloadJson })
          .from(syncOpLog)
          .where(
            and(
              eq(syncOpLog.entityType, 'ride'),
              sql`json_extract(${syncOpLog.payloadJson}, '$.confirmation.key') = ${confirmationKey}`,
            ),
          )
          .get();
        if (replay?.payload) {
          const confirmation = (
            JSON.parse(replay.payload) as {
              confirmation: { submitted: string; rideIds: SkId<'ride'>[] };
            }
          ).confirmation;
          if (confirmation.submitted !== submitted) {
            throw new JourneyStoreError(
              'CONFLICT',
              'This key already confirmed different ride facts.',
            );
          }
          return receipt(...confirmation.rideIds);
        }
        const facts = legs.map(prepareInput);
        const rideIds = facts.map(({ ride }) => ride.id);
        if (
          new Set(rideIds).size !== rideIds.length ||
          facts.some(({ ride }) => ride.travelDate !== travelDate)
        ) {
          throw new JourneyStoreError(
            'INVALID_INPUT',
            'Each leg needs a unique ride ID and the confirmation date.',
          );
        }

        for (const [index, fact] of facts.entries()) {
          const { ride } = fact;
          const existing = await db
            .select({ id: rideRecords.id })
            .from(rideRecords)
            .where(eq(rideRecords.id, ride.id))
            .get();
          const historical = await db
            .select({ id: syncOpLog.opId })
            .from(syncOpLog)
            .where(and(eq(syncOpLog.entityType, 'ride'), eq(syncOpLog.entityId, ride.id)))
            .get();
          if (existing || historical) {
            throw new JourneyStoreError('CONFLICT', 'A leg uses an existing ride ID.');
          }
          await writeRideFacts(db, fact);
          await refreshMunicipalityVisits(
            db,
            fact.municipalityVisits.map(({ municipalityCode }) => municipalityCode),
          );
          await appendSyncOperation(db, nodeId, now(), 'ride', ride.id, {
            ...fact,
            action: 'confirm',
            ...(index === 0 ? { confirmation: { key: confirmationKey, submitted, rideIds } } : {}),
          });
        }
        return receipt(...rideIds);
      });
    },

    editRide(input) {
      return transaction(input, async (db, snapshot) => {
        const facts = prepareInput(snapshot);
        const before = await requireRide(db, facts.ride.id);
        facts.ride.createdAt = before.ride.createdAt;
        const time = now();
        facts.ride.updatedAt = new Date(time).toISOString();
        await writeRideFacts(db, facts, true);
        await refreshMunicipalityVisits(db, affectedCodes(before, facts));
        await appendSyncOperation(db, nodeId, time, 'ride', facts.ride.id, {
          ...facts,
          action: 'edit',
          before,
        });
        return receipt(facts.ride.id);
      });
    },

    undoRide(rideId) {
      return transaction(rideId, async (db, id) => {
        const current = await requireRide(db, id);
        const { opId, before } = await latestUndoable(db, id);
        const time = now();
        const journal = { action: 'undo', reverses: opId };
        if (before) {
          if (before.ride.id !== id) {
            throw new Error('Undo history refers to another ride.');
          }
          const facts = prepareRideFacts(before);
          await writeRideFacts(db, facts, true);
          await refreshMunicipalityVisits(db, affectedCodes(current, facts));
          await appendSyncOperation(db, nodeId, time, 'ride', id, { ...facts, ...journal });
        } else {
          await removeRide(db, current);
          await appendSyncOperation(db, nodeId, time, 'ride', id, journal, 'delete');
        }
        return receipt(id);
      });
    },

    deleteRide(rideId) {
      return transaction(rideId, async (db, id) => {
        const current = await requireRide(db, id);
        await removeRide(db, current);
        await appendSyncOperation(db, nodeId, now(), 'ride', id, null, 'delete');
        return receipt(id);
      });
    },
  };
}
