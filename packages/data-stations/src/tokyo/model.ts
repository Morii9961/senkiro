import type {
  FareZone,
  LocalizedNames,
  PlanPoint,
  PlatformTrack,
  PlatformTrackService,
  StationPlace,
  StepFree,
} from '@senkiro/contracts';
import {
  type Bounds,
  createSector,
  type Flight,
  type LinkExtra,
  middle,
  type Point,
  rect,
} from '../hub-kit/parts.ts';
import { type Floor, levelId } from './levels.ts';
import {
  accessGuide,
  checkedAt,
  complexId,
  entity,
  jrDoorPlan,
  lineId,
  stationId,
  type TokyoStation,
} from './sources.ts';

export { type Bounds, buffer, track } from '../hub-kit/parts.ts';

type Feature = Partial<Pick<StationPlace, 'tracks' | 'terminus' | 'manager'>>;
/** Where a lift opens: the area it serves and the plan position of its doors. */
type Stop = readonly [area: StationPlace, floor: Floor, x: number, z: number];

export function service(line: string, towards: LocalizedNames): PlatformTrackService {
  return { railLineId: lineId(line), towards };
}

/** Doors that stand today. Most operators do not say in the guide when they were installed. */
export function installed(
  since: string | null = null,
): NonNullable<PlatformTrack['platformDoors']> {
  return {
    status: 'installed',
    since,
    sourceIds: [accessGuide.id],
    note: 'The accessibility guide lists platform doors on this track. Door positions are schematic.',
  };
}

export function planned(until: string): NonNullable<PlatformTrack['platformDoors']> {
  return {
    status: 'planned',
    since: null,
    sourceIds: [jrDoorPlan.id],
    note: `JR East plans platform doors here by the end of ${until}.`,
  };
}

/**
 * One source set and one station. The station is given and not read from the fare zone, because Tokyo
 * Metro has one zone for two stations and JR East has two zones for one.
 */
export function sector(sourceIds: string[], owner: TokyoStation | null = null) {
  const { places, links, connect, walk, marker, ...parts } = createSector({
    hub: 'tokyo',
    complexId,
    entity,
    sourceIds,
  });

  function area(
    slug: string,
    floor: Floor,
    fareZone: FareZone,
    kind: StationPlace['kind'],
    label: LocalizedNames,
    bounds: Bounds,
    features: Feature = {},
  ): StationPlace {
    const r = rect(bounds);
    const parent = fareZone.startsWith('paid:') ? owner : null;
    const place = {
      ...entity(`sk:place:tokyo:${slug}` as const, label, sourceIds),
      complexId,
      levelId: levelId(floor),
      stationId: parent ? stationId(parent) : null,
      fareZone,
      kind,
      manager: parent ? 'railway' : 'unknown',
      footprint: [r],
      anchor: middle([r]),
      existence: 'verified',
      geometryConfidence: 'schematic',
      asOf: checkedAt,
      ...features,
    } satisfies StationPlace;
    places.push(place);
    return place;
  }

  function gate(
    slug: string,
    from: StationPlace,
    to: StationPlace,
    label: LocalizedNames,
    position: PlanPoint,
    stepFree: StepFree,
    {
      gateKind = 'ticket',
      hoursNote,
      note,
    }: { gateKind?: 'ticket' | 'transfer'; hoursNote?: string; note?: string } = {},
  ) {
    connect(
      slug,
      'gate',
      from,
      to,
      label,
      stepFree,
      { position, gateKind, ...(hoursNote ? { hoursNote } : {}) },
      note,
    );
  }

  function entrance(
    slug: string,
    parent: StationPlace,
    label: LocalizedNames,
    x: number,
    z: number,
  ) {
    return marker(slug, parent, 'entrance', label, [x, z]);
  }

  /** The floors are declared only where a flight passes one of them. */
  function bank(
    slug: string,
    from: StationPlace,
    to: StationPlace,
    label: LocalizedNames,
    low: Point,
    high: Point,
    flights: readonly Flight[],
    span?: [Floor, Floor],
  ) {
    const declared: LinkExtra['declaredSpan'] = span ? [levelId(span[0]), levelId(span[1])] : null;
    parts.bank(slug, from, to, label, low, high, flights, declared);
  }

  const lift = (
    slug: string,
    label: LocalizedNames,
    stops: readonly Stop[],
    notes: { hoursNote?: string; note?: string } = {},
  ) =>
    parts.lift(
      slug,
      label,
      stops.map(([parent, floor, x, z]) => [parent, floor, [x, z]] as const),
      notes,
    );

  return { places, links, area, walk, gate, entrance, bank, lift };
}
