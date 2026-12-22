/**
 * What an operation log means as journey tables. The merge rule itself is `resolveSyncOps` of
 * the contract; this adds the parts it leaves to the database: full validation, tickets whose
 * ride is gone, and the municipality aggregate. The server's export and the merge into SQLite
 * both follow it, which is what makes every replica end up the same.
 */
import {
  type CommemorativeTicket,
  isCountableVisit,
  type MunicipalityVisit,
  type RideSyncFacts,
  readSyncEntityState,
  resolveSyncOps,
  type SyncOp,
  type SyncOpLogEntry,
} from '@senkiro/contracts';
import { JOURNEY_BACKUP_COLUMNS, type JourneyBackup, validateSnapshot } from './backup.ts';
import { SCHEMA_VERSION } from './ddl.ts';

/** Entity state that the local tables can hold, reduced to their columns. */
export type StorableState =
  | { kind: 'tombstone' }
  | { kind: 'ride'; facts: StorableRideFacts }
  /** `rideId` is as collected. A ticket keeps it only while that ride exists. */
  | { kind: 'ticket'; ticket: CommemorativeTicket };

export interface StorableRideFacts
  extends Pick<JourneyBackup, 'rideSegments' | 'visitedStations' | 'municipalityVisits'> {
  ride: RideSyncFacts['ride'];
}

type Table = keyof typeof JOURNEY_BACKUP_COLUMNS;

function toColumns<T extends Table>(table: T, row: object): JourneyBackup[T][number] {
  return Object.fromEntries(
    JOURNEY_BACKUP_COLUMNS[table].map((column) => [
      column,
      (row as Record<string, unknown>)[column],
    ]),
  ) as unknown as JourneyBackup[T][number];
}

const EMPTY: JourneyBackup = {
  schemaVersion: SCHEMA_VERSION,
  rides: [],
  rideSegments: [],
  visitedStations: [],
  municipalityVisits: [],
  tickets: [],
  opLog: [],
};

/**
 * Runs the same validation as restoring a backup on a single operation. `null` means that this
 * version cannot store the state: the operation stays in the log and changes no table.
 */
export function readStorableState(op: SyncOp): StorableState | null {
  try {
    const state = readSyncEntityState(op);
    if (state.kind === 'tombstone') {
      return state;
    }
    if (state.kind === 'ride') {
      const { ride, segments, visits, municipalityVisits } = state.facts;
      const valid = validateSnapshot({
        ...EMPTY,
        rides: [ride],
        rideSegments: segments,
        visitedStations: visits,
        municipalityVisits,
      });
      return {
        kind: 'ride',
        facts: {
          ride: toColumns('rides', valid.rides[0] as object),
          rideSegments: valid.rideSegments.map((row) => toColumns('rideSegments', row)),
          visitedStations: valid.visitedStations.map((row) => toColumns('visitedStations', row)),
          municipalityVisits: valid.municipalityVisits.map((row) =>
            toColumns('municipalityVisits', { ...row, firstVisitedAt: ride.travelDate }),
          ),
        },
      };
    }
    // The ride may be missing or deleted; that decides the link later, not the validity.
    const valid = validateSnapshot({
      ...EMPTY,
      tickets: [{ ...state.ticket, rideId: null }],
      opLog: [{ ...op, syncedAt: null }],
    });
    const { rideId } = state.ticket;
    return {
      kind: 'ticket',
      ticket: { ...toColumns('tickets', valid.tickets[0] as object), rideId },
    };
  } catch {
    return null;
  }
}

export interface EntityWinner {
  entityType: SyncOp['entityType'];
  entityId: string;
  winner: SyncOp;
  state: StorableState;
}

/**
 * The winner of every entity among the operations this version can store. Unreadable ones are
 * reported and passed over, so that a single bad operation cannot hide an entity's last good
 * state. An entity without any readable operation has no winner.
 */
export function resolveStorableOps(ops: Iterable<SyncOp>): {
  winners: EntityWinner[];
  unreadable: string[];
} {
  const byEntity = new Map<string, SyncOp[]>();
  for (const op of ops) {
    const key = `${op.entityType}\n${op.entityId}`;
    const group = byEntity.get(key);
    if (group) {
      group.push(op);
    } else {
      byEntity.set(key, [op]);
    }
  }
  const winners: EntityWinner[] = [];
  const unreadable: string[] = [];
  for (const group of byEntity.values()) {
    let candidates = group;
    while (candidates.length > 0) {
      const winner = resolveSyncOps(candidates)[0]?.winner as SyncOp;
      const state = readStorableState(winner);
      if (state !== null) {
        const { entityType, entityId } = winner;
        winners.push({ entityType, entityId, winner, state });
        break;
      }
      unreadable.push(winner.opId);
      candidates = candidates.filter(({ opId }) => opId !== winner.opId);
    }
  }
  return { winners, unreadable };
}

const isEligible = ({ ride }: StorableRideFacts) => ride.provenance.dataNature !== 'synthetic';

/**
 * First visit per municipality: real rides before synthetic ones, then travel date, then ride
 * ID, as `refreshMunicipalityVisits` orders them. Names come from that ride's own evidence and
 * not from whichever ride a device happened to store first, so replicas agree on them too.
 */
export function firstMunicipalityVisits(
  rides: Iterable<StorableRideFacts>,
): Map<string, MunicipalityVisit> {
  const ordered = [...rides].sort(
    (a, b) =>
      Number(isEligible(b)) - Number(isEligible(a)) ||
      (a.ride.travelDate < b.ride.travelDate ? -1 : 0) ||
      (a.ride.travelDate > b.ride.travelDate ? 1 : 0) ||
      (a.ride.id < b.ride.id ? -1 : 1),
  );
  const first = new Map<string, MunicipalityVisit>();
  for (const { visitedStations, municipalityVisits } of ordered) {
    for (const visit of municipalityVisits) {
      const { municipalityCode } = visit;
      if (
        !first.has(municipalityCode) &&
        visitedStations.some(
          (station) => station.municipalityCode === municipalityCode && isCountableVisit(station),
        )
      ) {
        first.set(municipalityCode, visit);
      }
    }
  }
  return first;
}

const by =
  <T>(...keys: ((row: T) => string)[]) =>
  (a: T, b: T) => {
    for (const key of keys) {
      const [left, right] = [key(a), key(b)];
      if (left !== right) {
        return left < right ? -1 : 1;
      }
    }
    return 0;
  };

/** The JSON backup that a device holding exactly these operations would export. */
export function buildJourneyBackup(opLog: readonly SyncOpLogEntry[]): JourneyBackup {
  const rides: StorableRideFacts[] = [];
  const tickets: CommemorativeTicket[] = [];
  for (const { state } of resolveStorableOps(opLog).winners) {
    if (state.kind === 'ride') {
      rides.push(state.facts);
    } else if (state.kind === 'ticket') {
      tickets.push(state.ticket);
    }
  }
  const alive = new Set<string>(rides.map(({ ride }) => ride.id));
  // The same orders as `exportJourneyJson`, so equal content is equal text.
  return {
    schemaVersion: SCHEMA_VERSION,
    rides: rides.map(({ ride }) => ride).sort(by(({ id }) => id)),
    rideSegments: rides
      .flatMap(({ rideSegments }) => rideSegments)
      .sort(
        by(
          (row) => row.rideId,
          (row) => row.segmentId,
          (row) => row.direction,
        ),
      ),
    visitedStations: rides
      .flatMap(({ visitedStations }) => visitedStations)
      .sort(
        by(
          (row) => row.rideId,
          (row) => row.stationId,
          (row) => row.visitKind,
        ),
      ),
    municipalityVisits: [...firstMunicipalityVisits(rides).values()].sort(
      by((row) => row.municipalityCode),
    ),
    tickets: tickets
      .map((ticket) =>
        ticket.rideId === null || alive.has(ticket.rideId) ? ticket : { ...ticket, rideId: null },
      )
      .sort(by(({ id }) => id)),
    opLog: opLog.map((op) => toColumns('opLog', op)).sort(by(({ opId }) => opId)),
  };
}
