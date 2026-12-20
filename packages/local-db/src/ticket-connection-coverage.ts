import {
  type CommemorativeTicket,
  type LocalizedNames,
  parseSkId,
  type SkId,
  type SyncOpLogEntry,
} from '@senkiro/contracts';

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
function comparable(value: unknown): string {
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

/** Marked events are all-or-nothing. An unmarked historical C13 is a regular ticket. */
export function readConnectionCoverages(
  tickets: readonly CommemorativeTicket[],
  operations: readonly Pick<SyncOpLogEntry, 'entityType' | 'entityId' | 'op' | 'payloadJson'>[],
): ReadonlyMap<SkId<'ticket'>, ConnectionTicketCoverage> {
  const byId = new Map<string, CommemorativeTicket>(tickets.map((ticket) => [ticket.id, ticket]));
  const coverages = new Map<SkId<'ticket'>, ConnectionTicketCoverage>();
  const collectionCounts = new Map<string, number>();
  for (const operation of operations) {
    if (operation.payloadJson === null) {
      continue;
    }
    const payload: unknown = JSON.parse(operation.payloadJson);
    if (!record(payload)) {
      continue;
    }
    if (operation.entityType === 'ticket' && payload.action === 'collect') {
      collectionCounts.set(operation.entityId, (collectionCounts.get(operation.entityId) ?? 0) + 1);
    }
    if (!Object.hasOwn(payload, 'connectionCoverage')) {
      continue;
    }
    const ticket = byId.get(operation.entityId);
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
    coverages.set(ticket.id, payload.connectionCoverage);
  }
  for (const id of coverages.keys()) {
    if (collectionCounts.get(id) !== 1) {
      throw new Error('A connection ticket must have exactly one collection event.');
    }
  }
  return coverages;
}
