import {
  type CommemorativeTicket,
  type LocalizedNames,
  parseSkId,
  type SkId,
  type SyncOpLogEntry,
} from '@senkiro/contracts';
import { validateTicket } from './validation.ts';

export interface ConnectionTicketLeg {
  readonly rideId: SkId<'ride'>;
  readonly originStationId: SkId<'station'>;
  readonly destinationStationId: SkId<'station'>;
  readonly originNames: LocalizedNames;
  readonly destinationNames: LocalizedNames;
  readonly operatorId: SkId<'operator'>;
  readonly operatorNames: LocalizedNames;
  readonly operatorCategory: 'jr' | 'private';
  /** Verified transfer from the previous ride, when the stations differ. */
  readonly interchangeId: SkId<'interchange'> | null;
  readonly updatedAt: string;
  readonly segments: readonly {
    id: SkId<'segment'>;
    direction: 'forward' | 'reverse';
  }[];
}

/** Historical coverage carried by the ticket's collect event, including after ride removal. */
export interface ConnectionTicketCoverage {
  readonly version: 1;
  readonly travelDate: string;
  readonly trackVersion: string;
  readonly legs: readonly [ConnectionTicketLeg, ConnectionTicketLeg, ...ConnectionTicketLeg[]];
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function names(value: unknown): value is LocalizedNames {
  return (
    record(value) &&
    ['ja', 'ja_kana', 'en', 'zh'].every(
      (key) => value[key] === null || typeof value[key] === 'string',
    )
  );
}

/** Compares snapshots from JSON and SQL without depending on property order. */
export function comparable(value: unknown): string {
  return JSON.stringify(value, (_key, field: unknown) =>
    record(field)
      ? Object.fromEntries(Object.entries(field).sort(([a], [b]) => a.localeCompare(b)))
      : field,
  );
}

export function validateConnectionCoverage(
  value: unknown,
  ticket: CommemorativeTicket,
): asserts value is ConnectionTicketCoverage {
  const fail = () => {
    throw new Error('Invalid connection-ticket coverage.');
  };
  if (
    !record(value) ||
    value.version !== 1 ||
    value.travelDate !== ticket.travelDate ||
    typeof value.trackVersion !== 'string' ||
    !value.trackVersion.trim() ||
    !Array.isArray(value.legs) ||
    value.legs.length < 2 ||
    ticket.rideId !== null ||
    ticket.partSet !== null ||
    ticket.seatClassLabel !== null ||
    (ticket.fareProductKind !== 'jr-fare' && ticket.fareProductKind !== 'private-fare') ||
    ticket.face?.styleId !== 'renraku-jr-private' ||
    [ticket.face.issuerLabel, ticket.face.amountYen].some(
      ({ status, value, sourceRef }) =>
        status !== 'missing' || value !== null || sourceRef !== null,
    )
  ) {
    return fail();
  }

  const rides = new Set<string>();
  const operators = new Map<string, string>();
  let previous: Record<string, unknown> | undefined;
  let changes = 0;
  for (const leg of value.legs as unknown[]) {
    if (
      !record(leg) ||
      typeof leg.updatedAt !== 'string' ||
      !Number.isFinite(Date.parse(leg.updatedAt)) ||
      !names(leg.originNames) ||
      !names(leg.destinationNames) ||
      !names(leg.operatorNames) ||
      (leg.operatorCategory !== 'jr' && leg.operatorCategory !== 'private') ||
      !Array.isArray(leg.segments) ||
      !leg.segments.length
    ) {
      return fail();
    }
    const rideId = parseSkId(leg.rideId, 'ride').id;
    const operatorId = parseSkId(leg.operatorId, 'operator').id;
    parseSkId(leg.originStationId, 'station');
    parseSkId(leg.destinationStationId, 'station');
    if (previous && previous.destinationStationId !== leg.originStationId) {
      parseSkId(leg.interchangeId, 'interchange');
    } else if (leg.interchangeId !== null) {
      return fail();
    }
    if (
      rides.has(rideId) ||
      (operators.has(operatorId) && operators.get(operatorId) !== leg.operatorCategory)
    ) {
      return fail();
    }
    rides.add(rideId);
    operators.set(operatorId, leg.operatorCategory);
    if (previous && previous.operatorId !== operatorId) {
      changes += 1;
    }
    for (const segment of leg.segments as unknown[]) {
      if (
        !record(segment) ||
        (segment.direction !== 'forward' && segment.direction !== 'reverse')
      ) {
        return fail();
      }
      parseSkId(segment.id, 'segment');
    }
    previous = leg;
  }
  if (
    operators.size !== 2 ||
    new Set(operators.values()).size !== 2 ||
    changes !== 1 ||
    ticket.fareProductKind !==
      (value.legs[0].operatorCategory === 'jr' ? 'jr-fare' : 'private-fare') ||
    comparable(value.legs[0].originNames) !== comparable(ticket.displayOrigin) ||
    comparable(value.legs.at(-1).destinationNames) !== comparable(ticket.displayDestination)
  ) {
    fail();
  }
}

/**
 * Marked events are all-or-nothing. An unmarked historical C13 is a regular ticket.
 *
 * Sync adds three situations that a single device never produced:
 * - One backup restored on two devices yields the same collection twice under two `opId`s.
 *   Identical events count once.
 * - The ticket was deleted on another device while its collection stays in the log. That event
 *   is skipped here; a backup is checked as a whole in `validateSnapshot`.
 * - A foreign client stored an event this version cannot read. It is ignored once it carries
 *   `syncedAt`, because it cannot be taken back and must not lock the album. Events of this
 *   device are still held to the strict rules.
 */
export function readConnectionCoverages(
  tickets: readonly CommemorativeTicket[],
  operations: readonly (Pick<SyncOpLogEntry, 'entityType' | 'entityId' | 'op' | 'payloadJson'> & {
    syncedAt?: string | null;
  })[],
): ReadonlyMap<SkId<'ticket'>, ConnectionTicketCoverage> {
  const byId = new Map<string, CommemorativeTicket>(tickets.map((ticket) => [ticket.id, ticket]));
  const coverages = new Map<SkId<'ticket'>, ConnectionTicketCoverage>();
  const markedEvents = new Map<string, string>();
  const collections = new Map<string, { events: Set<string>; synced: boolean }>();
  for (const operation of operations) {
    if (operation.payloadJson === null) {
      continue;
    }
    const payload: unknown = JSON.parse(operation.payloadJson);
    if (!record(payload)) {
      continue;
    }
    const synced = typeof operation.syncedAt === 'string';
    if (operation.entityType === 'ticket' && payload.action === 'collect') {
      const known = collections.get(operation.entityId) ?? { events: new Set(), synced: true };
      known.events.add(operation.payloadJson);
      known.synced &&= synced;
      collections.set(operation.entityId, known);
    }
    if (!Object.hasOwn(payload, 'connectionCoverage')) {
      continue;
    }
    const ticket = byId.get(operation.entityId);
    if (operation.entityType === 'ticket' && !ticket) {
      continue;
    }
    if (ticket && markedEvents.get(ticket.id) === operation.payloadJson) {
      continue;
    }
    try {
      if (
        !ticket ||
        operation.entityType !== 'ticket' ||
        operation.op !== 'upsert' ||
        payload.action !== 'collect' ||
        comparable(payload.ticket) !== comparable(ticket) ||
        coverages.has(ticket.id)
      ) {
        throw new Error('The connection-ticket event conflicts with the saved ticket.');
      }
      validateConnectionCoverage(payload.connectionCoverage, ticket);
    } catch (error) {
      if (synced) {
        continue;
      }
      throw error;
    }
    coverages.set(ticket.id, payload.connectionCoverage);
    markedEvents.set(ticket.id, operation.payloadJson);
  }
  for (const id of coverages.keys()) {
    const known = collections.get(id);
    if (known?.events.size !== 1 && known?.synced !== true) {
      throw new Error('A connection ticket must have exactly one collection event.');
    }
  }
  return coverages;
}

/**
 * A marked event may lack its ticket if the ticket was deleted, or if this version cannot read
 * the event and therefore never showed the ticket. The latter must not depend on `syncedAt`:
 * leaving an account clears that, and the backup made afterwards has to stay restorable.
 */
export function requireCollectedTickets(
  tickets: readonly CommemorativeTicket[],
  operations: readonly Pick<
    SyncOpLogEntry,
    'entityType' | 'entityId' | 'op' | 'payloadJson' | 'syncedAt'
  >[],
): void {
  const explained = new Set<string>(tickets.map(({ id }) => id));
  for (const { entityType, entityId, op } of operations) {
    if (entityType === 'ticket' && op === 'delete') {
      explained.add(entityId);
    }
  }
  for (const { entityType, entityId, payloadJson, syncedAt } of operations) {
    if (entityType !== 'ticket' || payloadJson === null || explained.has(entityId)) {
      continue;
    }
    const payload: unknown = JSON.parse(payloadJson);
    if (
      record(payload) &&
      Object.hasOwn(payload, 'connectionCoverage') &&
      syncedAt === null &&
      isReadableCollection(payload)
    ) {
      throw new Error('The connection-ticket event conflicts with the saved ticket.');
    }
  }
}

function isReadableCollection({ ticket, connectionCoverage }: Record<string, unknown>): boolean {
  try {
    validateConnectionCoverage(connectionCoverage, validateTicket(ticket as CommemorativeTicket));
    return true;
  } catch {
    return false;
  }
}
