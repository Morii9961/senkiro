import {
  type CommemorativeTicket,
  type JourneyQuery,
  type JourneyResult,
  type Provenance,
  parseSkId,
  type SkId,
} from '@senkiro/contracts';
import {
  type ConnectionTicketCoverage,
  type ConnectionTicketLeg,
  type JourneyDb,
  readRideFacts,
  syncOpLog,
} from '@senkiro/local-db';
import { sql } from 'drizzle-orm';
import { catalogScope, type JourneyCatalog, validOn } from './catalog.ts';
import { JourneyStoreError, validateInput } from './result.ts';

export interface SaveConnectionTicketInput {
  readonly query: JourneyQuery;
  readonly coverage: ConnectionTicketCoverage;
  readonly ticket: CommemorativeTicket;
}

export interface JourneyConnectionTicketAccess {
  readConnectionCoverage(
    query: JourneyQuery,
    orderedRideIds: readonly SkId<'ride'>[],
  ): Promise<JourneyResult<ConnectionTicketCoverage>>;
  saveConnectionTicket(
    input: SaveConnectionTicketInput,
  ): Promise<JourneyResult<CommemorativeTicket>>;
  listTicketAlbum(): Promise<
    JourneyResult<{
      readonly tickets: readonly CommemorativeTicket[];
      readonly coverage: ReadonlyMap<SkId<'ticket'>, ConnectionTicketCoverage>;
    }>
  >;
}

function sourced(provenance: Provenance): boolean {
  return (
    provenance.sourceIds.length > 0 &&
    provenance.dataNature !== 'unknown' &&
    provenance.dataNature !== 'synthetic'
  );
}

function invalid(message: string): never {
  throw new JourneyStoreError('INVALID_INPUT', message);
}

export async function resolveConnectionCoverage(
  db: JourneyDb,
  catalogs: readonly JourneyCatalog[],
  query: JourneyQuery,
  rideIds: readonly SkId<'ride'>[],
): Promise<ConnectionTicketCoverage> {
  if (rideIds.length < 2 || new Set(rideIds).size !== rideIds.length) {
    invalid('Select at least two distinct rides.');
  }
  validateInput(() => {
    for (const id of rideIds) {
      parseSkId(id, 'ride');
    }
  });
  const catalog = catalogs.find(
    (item) =>
      item.region === query.region &&
      item.trackVersion === query.trackVersion &&
      item.municipalityVersion === query.municipalityVersion,
  );
  if (!catalog?.connectionGraph) {
    invalid('The verified connection catalog is unavailable.');
  }
  const { segments, operators, interchanges } = catalog.connectionGraph;
  const { includesRide } = catalogScope(catalog, query);
  const legs: ConnectionTicketLeg[] = [];
  let travelDate: string | undefined;
  for (const id of rideIds) {
    const facts = await readRideFacts(db, id);
    if (!facts || !includesRide(facts.ride)) {
      invalid('A selected ride is unavailable.');
    }
    const { ride } = facts;
    const selfReported =
      ride.provenance.dataNature === 'unknown' &&
      ride.provenance.sourceIds.includes('sk:source:user:self-reported');
    if (!selfReported && !sourced(ride.provenance)) {
      invalid('A selected ride is unavailable or unverified.');
    }
    travelDate ??= ride.travelDate;
    if (ride.travelDate !== travelDate) {
      invalid('All covered rides must have the same travel date.');
    }
    const date = travelDate;
    const origin = catalog.stations.find(
      (station) => station.id === ride.originStationId && validOn(station, date),
    );
    const destination = catalog.stations.find(
      (station) => station.id === ride.destinationStationId && validOn(station, date),
    );
    if (!origin || !destination) {
      invalid('A selected ride has unverified endpoints.');
    }

    const byId = new Map(facts.segments.map((item) => [item.segmentId, item]));
    if (
      !ride.segmentIds.length ||
      facts.segments.length !== ride.segmentIds.length ||
      new Set(ride.segmentIds).size !== ride.segmentIds.length
    ) {
      invalid('A selected ride has incomplete track evidence.');
    }
    let cursor = origin.id;
    let operatorId: SkId<'operator'> | undefined;
    const path = ride.segmentIds.map((segmentId) => {
      const segment = segments.find((item) => item.id === segmentId);
      const direction = byId.get(segmentId)?.direction;
      if (
        !segment ||
        !validOn(segment, date) ||
        !sourced(segment.provenance) ||
        (direction !== 'forward' && direction !== 'reverse') ||
        (ride.lineId !== null && !segment.railLineIds.includes(ride.lineId))
      ) {
        invalid('A selected ride has unknown or inconsistent track evidence.');
      }
      const [from, to] =
        direction === 'forward'
          ? [segment.fromStationId, segment.toStationId]
          : [segment.toStationId, segment.fromStationId];
      operatorId ??= segment.operatorId;
      if (cursor !== from || operatorId !== segment.operatorId) {
        invalid('A selected ride has disconnected track or inconsistent operators.');
      }
      cursor = to;
      return { id: segmentId, direction };
    });
    if (cursor !== destination.id) {
      invalid('The selected ride does not reach its recorded destination.');
    }
    const operator = operators.find(
      (item) => item.id === operatorId && validOn(item, date) && sourced(item.provenance),
    );
    if (!operator || (operator.category !== 'jr' && operator.category !== 'private')) {
      invalid('A selected ride does not have a verified JR or private railway operator.');
    }

    const previous = legs.at(-1);
    let interchangeId: SkId<'interchange'> | null = null;
    if (previous && previous.destinationStationId !== origin.id) {
      const from = previous.destinationStationId;
      const to = origin.id;
      const transfer = interchanges.find(
        (edge) =>
          ((edge.fromStationId === from && edge.toStationId === to) ||
            (edge.fromStationId === to && edge.toStationId === from)) &&
          validOn(edge, date) &&
          sourced(edge.provenance),
      );
      if (!transfer) {
        invalid('The selected rides do not have a verified direct transfer in this order.');
      }
      interchangeId = transfer.id;
    }
    legs.push({
      rideId: ride.id,
      originStationId: origin.id,
      destinationStationId: destination.id,
      originNames: origin.names,
      destinationNames: destination.names,
      operatorId: operator.id,
      operatorCategory: operator.category,
      operatorNames: operator.names,
      interchangeId,
      updatedAt: ride.updatedAt,
      segments: path,
    });
  }

  const [first, second, ...rest] = legs;
  if (!first || !second || !travelDate) {
    invalid('Select at least two distinct rides.');
  }
  const operatorsInOrder = legs.filter(
    (leg, index) => legs[index - 1]?.operatorId !== leg.operatorId,
  );
  if (
    operatorsInOrder.length !== 2 ||
    operatorsInOrder[0]?.operatorCategory === operatorsInOrder[1]?.operatorCategory
  ) {
    invalid(
      'Select consecutive rides on one JR operator and one private railway with a single operator change.',
    );
  }

  // A known submission sequence can disprove an otherwise plausible skip, but never confirms ticket coverage.
  const batches = await db
    .select({
      rideIds: sql<string>`json_extract(${syncOpLog.payloadJson}, '$.confirmation.rideIds')`,
    })
    .from(syncOpLog)
    .where(sql`
    ${syncOpLog.entityType} = 'ride' AND json_type(${syncOpLog.payloadJson}, '$.confirmation.rideIds') = 'array'
  `);
  for (const { rideIds: encoded } of batches) {
    const batch = (JSON.parse(encoded) as unknown[]).filter(
      (id): id is string => typeof id === 'string',
    );
    const positions = rideIds.flatMap((id, index) => (batch.includes(id) ? [index] : []));
    const start = positions[0];
    const end = positions.at(-1);
    if (start !== undefined && end !== undefined) {
      const originalStart = batch.indexOf(rideIds[start] ?? '');
      const expected = batch.slice(originalStart, originalStart + end - start + 1);
      const actual = rideIds.slice(start, end + 1);
      if (expected.length !== actual.length || actual.some((id, index) => expected[index] !== id)) {
        invalid('The covered selection skips or reorders rides within a recorded sequence.');
      }
    }
  }

  return {
    version: 1,
    travelDate,
    trackVersion: query.trackVersion,
    legs: [first, second, ...rest],
  };
}
