import type {
  AppRegion,
  JourneyQuery,
  Municipality,
  RailLine,
  RideRecord,
  SkId,
  Station,
  StationMunicipalityEvidence,
  TrackSegment,
} from '@senkiro/contracts';

type CatalogSegment = Pick<
  TrackSegment,
  'id' | 'operatorId' | 'railLineIds' | 'operatingKm' | 'validFrom' | 'validTo'
>;
type CatalogLine = Pick<RailLine, 'id' | 'operatorId'>;
type CatalogStation = Pick<Station, 'id' | 'names' | 'validFrom' | 'validTo'>;

export interface JourneyCatalog {
  region: AppRegion;
  trackVersion: string;
  municipalityVersion: string;
  segments: readonly CatalogSegment[];
  lines: readonly CatalogLine[];
  stations: readonly CatalogStation[];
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
    return { segments: [], includesRide: () => false };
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
  const lines = new Map(catalog.lines.map((line) => [line.id, line]));
  const stationIds = new Set(catalog.stations.map(({ id }) => id));

  function includesRide(ride: RideRecord) {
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
  return { segments, includesRide };
}
