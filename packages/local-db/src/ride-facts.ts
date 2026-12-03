import {
  isCountableVisit,
  type JourneyRideInput,
  type MunicipalityVisit,
  parseSkId,
  type SkId,
  type StationMunicipalityEvidence,
} from '@senkiro/contracts';
import { and, eq, sql } from 'drizzle-orm';
import { countableVisit } from './backup.ts';
import { insertRows, type JourneyDb } from './db.ts';
import { municipalityVisits, rideRecords, rideSegments, visitedStations } from './schema.ts';
import { validateRide } from './validation.ts';

export function prepareRideFacts({
  ride,
  segments,
  visits,
  municipalities = [],
}: JourneyRideInput) {
  validateRide(ride, segments, visits);
  const byStation = new Map<SkId<'station'>, StationMunicipalityEvidence>();
  for (const place of municipalities) {
    parseSkId(place.stationId, 'station');
    if (
      !place.municipalityCode.trim() ||
      !place.prefectureCode.trim() ||
      (byStation.has(place.stationId) &&
        byStation.get(place.stationId)?.municipalityCode !== place.municipalityCode)
    ) {
      throw new Error(
        'A station municipality must have unambiguous municipality and prefecture codes.',
      );
    }
    byStation.set(place.stationId, place);
  }
  const areas = new Map<string, MunicipalityVisit>();
  const stationRows = visits.map((visit) => {
    const place = isCountableVisit(visit) ? byStation.get(visit.stationId) : undefined;
    if (place) {
      areas.set(place.municipalityCode, {
        municipalityCode: place.municipalityCode,
        names: place.names,
        prefectureCode: place.prefectureCode,
        firstVisitedAt: ride.travelDate,
        triggeredByRideId: ride.id,
      });
    }
    return { ...visit, municipalityCode: place?.municipalityCode ?? null };
  });
  return { ride, segments, visits: stationRows, municipalityVisits: [...areas.values()] };
}

export async function writeRideFacts(
  db: JourneyDb,
  facts: ReturnType<typeof prepareRideFacts>,
  replace = false,
): Promise<void> {
  const { ride, segments, visits, municipalityVisits: qualified } = facts;
  if (replace) {
    await db.update(rideRecords).set(ride).where(eq(rideRecords.id, ride.id));
    await db.delete(rideSegments).where(eq(rideSegments.rideId, ride.id));
    await db.delete(visitedStations).where(eq(visitedStations.rideId, ride.id));
  } else {
    await db.insert(rideRecords).values(ride);
  }
  await insertRows(segments, (rows) => db.insert(rideSegments).values(rows));
  await insertRows(visits, (rows) => db.insert(visitedStations).values(rows));
  for (const visit of qualified) {
    await db
      .insert(municipalityVisits)
      .values(visit)
      .onConflictDoUpdate({
        target: municipalityVisits.municipalityCode,
        set: visit,
        setWhere: sql`(excluded.first_visited_at, excluded.triggered_by_ride_id) < (${municipalityVisits.firstVisitedAt}, ${municipalityVisits.triggeredByRideId})`,
      });
  }
}

export async function readRideFacts(
  db: JourneyDb,
  id: SkId<'ride'>,
): Promise<JourneyRideInput | undefined> {
  const ride = await db.select().from(rideRecords).where(eq(rideRecords.id, id)).get();
  if (!ride) {
    return undefined;
  }
  const segments = await db
    .select()
    .from(rideSegments)
    .where(eq(rideSegments.rideId, id))
    .orderBy(rideSegments.segmentId, rideSegments.direction);
  const stationRows = await db
    .select()
    .from(visitedStations)
    .where(eq(visitedStations.rideId, id))
    .orderBy(visitedStations.stationId, visitedStations.visitKind);
  const municipalities = await db
    .selectDistinct({
      stationId: visitedStations.stationId,
      municipalityCode: municipalityVisits.municipalityCode,
      names: municipalityVisits.names,
      prefectureCode: municipalityVisits.prefectureCode,
    })
    .from(visitedStations)
    .innerJoin(
      municipalityVisits,
      eq(visitedStations.municipalityCode, municipalityVisits.municipalityCode),
    )
    .where(and(eq(visitedStations.rideId, id), countableVisit))
    .orderBy(visitedStations.stationId);
  return {
    ride,
    segments,
    visits: stationRows.map(({ municipalityCode: _code, ...visit }) => visit),
    municipalities,
  };
}

/** Call after replacing/removing station evidence and before deleting the referenced ride. */
export async function refreshMunicipalityVisits(
  db: JourneyDb,
  codes: Iterable<string>,
): Promise<void> {
  for (const code of new Set(codes)) {
    const first = await db
      .select({ id: rideRecords.id, date: rideRecords.travelDate })
      .from(visitedStations)
      .innerJoin(rideRecords, eq(rideRecords.id, visitedStations.rideId))
      .where(and(eq(visitedStations.municipalityCode, code), countableVisit))
      .orderBy(
        sql`CASE json_extract(${rideRecords.provenance}, '$.dataNature')
          WHEN 'official' THEN 0 WHEN 'licensed-third-party' THEN 0 WHEN 'derived' THEN 0
          WHEN 'manual-verified' THEN 0 WHEN 'unknown' THEN 0 ELSE 1 END`,
        rideRecords.travelDate,
        rideRecords.id,
      )
      .limit(1)
      .get();
    if (first) {
      await db
        .update(municipalityVisits)
        .set({ firstVisitedAt: first.date, triggeredByRideId: first.id })
        .where(eq(municipalityVisits.municipalityCode, code));
    } else {
      await db.delete(municipalityVisits).where(eq(municipalityVisits.municipalityCode, code));
    }
  }
}
