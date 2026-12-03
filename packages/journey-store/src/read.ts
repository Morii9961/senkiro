import {
  COUNTABLE_VISIT_SQL_PREDICATE,
  computeJourneyCoverage,
  type JourneyQuery,
  type JourneySnapshot,
  type SkId,
  type StationMunicipalityEvidence,
} from '@senkiro/contracts';
import {
  createJourneyDb,
  ELIGIBLE_RIDE_SQL,
  type LocalDbConnection,
  rideRecords,
  rideSegments,
  visitedStations,
} from '@senkiro/local-db';
import { desc, sql } from 'drizzle-orm';
import { catalogScope, type JourneyCatalog, validOn } from './catalog.ts';

function groupByRide<T extends { rideId: SkId<'ride'> }>(rows: readonly T[]) {
  const groups = new Map<SkId<'ride'>, T[]>();
  for (const row of rows) {
    const group = groups.get(row.rideId) ?? [];
    group.push(row);
    groups.set(row.rideId, group);
  }
  return groups;
}

interface VerifiedVisit extends StationMunicipalityEvidence {
  rideId: SkId<'ride'>;
}

async function readHighlights(
  connection: LocalDbConnection,
  rideIds: string,
  mappedSegments: readonly [SkId<'ride'>, SkId<'segment'>, SkId<'segment'>][],
  evidence: readonly VerifiedVisit[],
) {
  const rows = await connection.execute(
    `WITH eligible AS (
       SELECT id, vehicle_series_id FROM ride_records
       WHERE ${ELIGIBLE_RIDE_SQL} AND id IN (SELECT value FROM json_each(?))
     ), areas AS (
       SELECT DISTINCT json_extract(value, '$.municipalityCode') AS municipality_code,
                       json_extract(value, '$.prefectureCode') AS prefecture_code
       FROM json_each(?)
       JOIN visited_stations AS visit
         ON visit.ride_id = json_extract(value, '$.rideId')
         AND visit.station_id = json_extract(value, '$.stationId')
         AND visit.municipality_code = json_extract(value, '$.municipalityCode')
       WHERE ${COUNTABLE_VISIT_SQL_PREDICATE}
         AND visit.ride_id IN (SELECT id FROM eligible)
     )
     SELECT DISTINCT 'segment' AS kind, json_extract(mapped.value, '$[2]') AS id
       FROM json_each(?) AS mapped
       JOIN ride_segments AS ridden
         ON ridden.ride_id = json_extract(mapped.value, '$[0]')
         AND ridden.segment_id = json_extract(mapped.value, '$[1]')
       WHERE ridden.ride_id IN (SELECT id FROM eligible)
     UNION ALL
     SELECT DISTINCT 'station', station_id FROM visited_stations
       WHERE ride_id IN (SELECT id FROM eligible) AND ${COUNTABLE_VISIT_SQL_PREDICATE}
     UNION ALL
     SELECT DISTINCT 'municipality', municipality_code FROM areas
     UNION ALL
     SELECT DISTINCT 'prefecture', prefecture_code FROM areas
     UNION ALL
     SELECT DISTINCT 'vehicle', vehicle_series_id FROM eligible WHERE vehicle_series_id IS NOT NULL
     ORDER BY kind, id`,
    [rideIds, JSON.stringify(evidence), JSON.stringify(mappedSegments)],
  );
  function keys(kind: string) {
    return rows.flatMap(([type, id]) => (type === kind && typeof id === 'string' ? [id] : []));
  }
  return {
    segmentIds: keys('segment') as SkId<'segment'>[],
    stationIds: keys('station') as SkId<'station'>[],
    municipalityCodes: keys('municipality'),
    prefectureCodes: keys('prefecture'),
    vehicleSeriesIds: keys('vehicle') as SkId<'vehicle'>[],
  };
}

export async function readSnapshot(
  connection: LocalDbConnection,
  catalogs: readonly JourneyCatalog[],
  query: JourneyQuery,
): Promise<JourneySnapshot> {
  const catalog = catalogs.find(
    (candidate) =>
      candidate.region === query.region &&
      candidate.trackVersion === query.trackVersion &&
      candidate.municipalityVersion === query.municipalityVersion,
  );
  const scope = catalogScope(catalog, query);
  const db = createJourneyDb(connection);
  const rides = catalog
    ? (
        await db
          .select()
          .from(rideRecords)
          .where(sql.raw(ELIGIBLE_RIDE_SQL))
          .orderBy(desc(rideRecords.travelDate), rideRecords.id)
      ).filter(scope.includesRide)
    : [];
  const rideIds = JSON.stringify(rides.map(({ id }) => id));
  const segments = groupByRide(
    await db
      .select()
      .from(rideSegments)
      .where(sql`${rideSegments.rideId} IN (SELECT value FROM json_each(${rideIds}))`)
      .orderBy(rideSegments.segmentId, rideSegments.direction),
  );
  const visits = groupByRide(
    await db
      .select()
      .from(visitedStations)
      .where(sql`${visitedStations.rideId} IN (SELECT value FROM json_each(${rideIds}))`)
      .orderBy(visitedStations.stationId, visitedStations.visitKind),
  );

  const evidence: VerifiedVisit[] = [];
  const mappedSegments: [SkId<'ride'>, SkId<'segment'>, SkId<'segment'>][] = [];
  const timeline = rides.map((ride) => {
    const stationRows = visits.get(ride.id) ?? [];
    const municipalities = new Map<SkId<'station'>, StationMunicipalityEvidence>();
    for (const visit of stationRows) {
      if (!catalog || visit.municipalityCode === null || municipalities.has(visit.stationId)) {
        continue;
      }
      const place = catalog.stationMunicipality(visit.stationId, ride.travelDate);
      const area = catalog.municipalities.get(visit.municipalityCode);
      if (
        place?.municipalityCode === visit.municipalityCode &&
        area?.prefectureCode === place.prefectureCode &&
        area.provenance.sourceIds.length > 0 &&
        area.provenance.dataNature !== 'synthetic' &&
        area.provenance.dataNature !== 'unknown' &&
        validOn(area, ride.travelDate)
      ) {
        municipalities.set(visit.stationId, place);
        if (validOn(area, query.catalogDate)) {
          evidence.push({ ...place, rideId: ride.id });
        }
      }
    }
    for (const id of new Set(ride.segmentIds)) {
      const resolved = scope.mapSegment(id, ride.travelDate);
      if (resolved !== null) {
        mappedSegments.push([ride.id, id, resolved]);
      }
    }
    return {
      ride,
      segments: segments.get(ride.id) ?? [],
      visits: stationRows.map(({ municipalityCode: _code, ...visit }) => visit),
      municipalities: [...municipalities.values()],
    };
  });

  const highlights = await readHighlights(connection, rideIds, mappedSegments, evidence);
  const coverage = computeJourneyCoverage(scope.segments, highlights.segmentIds);
  return {
    query,
    timeline,
    coverage,
    highlights,
    counts: {
      riddenSegments: highlights.segmentIds.length,
      visitedStations: highlights.stationIds.length,
      municipalities: highlights.municipalityCodes.length,
      prefectures: highlights.prefectureCodes.length,
      vehicleSeries: highlights.vehicleSeriesIds.length,
    },
  };
}
