import type {
  AppRegion,
  JourneyQuery,
  Municipality,
  Provenance,
  RailLine,
  RideRecord,
  SkId,
  Station,
  StationMunicipalityEvidence,
  TrackGraph,
  TrackSegment,
} from '@senkiro/contracts';

type CatalogSegment = Pick<
  TrackSegment,
  'id' | 'operatorId' | 'railLineIds' | 'operatingKm' | 'validFrom' | 'validTo'
>;
type CatalogLine = Pick<RailLine, 'id' | 'operatorId'>;
type CatalogStation = Pick<Station, 'id' | 'names' | 'validFrom' | 'validTo'>;

export interface JourneySegmentMapping {
  historicalId: SkId<'segment'>;
  currentId: SkId<'segment'>;
  /** Inclusive start and exclusive end of the historical alignment. */
  validFrom: string | null;
  validTo: string | null;
  provenance: Provenance;
}

export interface JourneyCatalog {
  region: AppRegion;
  trackVersion: string;
  municipalityVersion: string;
  segments: readonly CatalogSegment[];
  segmentMappings?: readonly JourneySegmentMapping[];
  lines: readonly CatalogLine[];
  stations: readonly CatalogStation[];
  /** Exact, sourced facts used by extended connection-ticket collection. */
  connectionGraph?: Pick<TrackGraph, 'segments' | 'operators' | 'interchanges'>;
  municipalities: ReadonlyMap<string, Municipality>;
  /** Resolve actual station membership in this catalog at the time of the ride. */
  stationMunicipality(stationId: SkId<'station'>, date: string): StationMunicipalityEvidence | null;
}

export function validOn(
  { validFrom, validTo }: { validFrom: string | null; validTo: string | null },
  date: string,
): boolean {
  return (validFrom === null || validFrom <= date) && (validTo === null || date < validTo);
}

export function catalogScope(catalog: JourneyCatalog | undefined, query: JourneyQuery) {
  if (!catalog || query.lineIds?.length === 0 || query.operatorIds?.length === 0) {
    return { segments: [], includesRide: () => false, mapSegment: () => null };
  }

  const lineIds = query.lineIds && new Set(query.lineIds);
  const operatorIds = query.operatorIds && new Set(query.operatorIds);
  const matches = ({
    operatorId,
    railLineIds,
  }: Pick<CatalogSegment, 'operatorId' | 'railLineIds'>) =>
    (!operatorIds || operatorIds.has(operatorId)) &&
    (!lineIds || railLineIds.some((lineId) => lineIds.has(lineId)));
  const segments = catalog.segments.filter(
    (segment) => matches(segment) && validOn(segment, query.catalogDate),
  );
  const trackById = new Map(catalog.segments.map((segment) => [segment.id, segment]));
  const activeIds = new Set(segments.map(({ id }) => id));
  const mappings = new Map<SkId<'segment'>, JourneySegmentMapping[]>();
  for (const mapping of catalog.segmentMappings ?? []) {
    if (
      mapping.provenance.sourceIds.length > 0 &&
      mapping.provenance.dataNature !== 'synthetic' &&
      mapping.provenance.dataNature !== 'unknown'
    ) {
      const entries = mappings.get(mapping.historicalId) ?? [];
      entries.push(mapping);
      mappings.set(mapping.historicalId, entries);
    }
  }
  const lines = new Map(catalog.lines.map((line) => [line.id, line]));
  const stationIds = new Set(catalog.stations.map(({ id }) => id));

  function mapSegment(id: SkId<'segment'>, travelDate: string): SkId<'segment'> | null {
    const direct = trackById.get(id);
    if (direct && validOn(direct, travelDate) && validOn(direct, query.catalogDate)) {
      return activeIds.has(id) ? id : null;
    }
    const targets = new Set(
      (mappings.get(id) ?? [])
        .filter((mapping) => validOn(mapping, travelDate))
        .map(({ currentId }) => currentId),
    );
    const [target] = targets;
    return targets.size === 1 && target && activeIds.has(target) ? target : null;
  }

  function includesRide(ride: RideRecord) {
    if (ride.segmentIds.some((id) => mapSegment(id, ride.travelDate) !== null)) {
      return true;
    }
    const known = ride.segmentIds.flatMap((id) => {
      const segment = trackById.get(id);
      return segment ? [segment] : [];
    });
    if (known.length > 0) {
      return known.some(matches);
    }
    if (!lineIds && !operatorIds) {
      return stationIds.has(ride.originStationId) || stationIds.has(ride.destinationStationId);
    }
    const line = ride.lineId && lines.get(ride.lineId);
    return Boolean(line && matches({ operatorId: line.operatorId, railLineIds: [line.id] }));
  }
  return { segments, includesRide, mapSegment };
}
