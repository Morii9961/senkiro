import type {
  FareZone,
  LocalizedNames,
  PlanPoint,
  PlanRect,
  PlatformSide,
  PlatformTrack,
  PlatformTrackService,
  StationLink,
  StationPlace,
  StepFree,
} from '@senkiro/contracts';
import { type Floor, levelId } from './levels.ts';
import {
  accessGuide,
  checkedAt,
  complexId,
  entity,
  jrDoorPlan,
  lineId,
  names,
  stationId,
  type TokyoStation,
} from './sources.ts';

export type Bounds = readonly [x0: number, z0: number, x1: number, z1: number];
type Marker = 'landing' | 'entrance';
type Device = 'stairs' | 'escalator' | 'elevator';
type Feature = Partial<Pick<StationPlace, 'tracks' | 'terminus' | 'manager'>>;
type LinkExtra = Partial<
  Pick<
    StationLink,
    'gateKind' | 'position' | 'declaredSpan' | 'hoursNote' | 'connection' | 'direction'
  >
>;
/** One flight or lift car. Opening hours and one-way running belong to a device, not to the bank. */
type Flight =
  | Device
  | { kind: Device; hoursNote?: string; direction?: StationLink['direction']; note?: string };
/** Where a lift opens: the area it serves and the plan position of its doors. */
type Stop = readonly [area: StationPlace, floor: Floor, x: number, z: number];

export function track(
  number: string,
  side: PlatformSide,
  services: PlatformTrackService[],
  platformDoors?: PlatformTrack['platformDoors'],
): PlatformTrack {
  return { number, side, services, ...(platformDoors ? { platformDoors } : {}) };
}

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

/** Closed end of a terminal track. */
export function buffer(end: PlatformSide, sourceId: string): NonNullable<StationPlace['terminus']> {
  return {
    end,
    sourceIds: [sourceId],
    note: 'Terminal face. Buffer and track details are schematic.',
  };
}

const facility = {
  stairs: names('階段', 'Stairs', '楼梯'),
  escalator: names('エスカレーター', 'Escalator', '扶梯'),
  elevator: names('エレベーター', 'Elevator', '电梯'),
  passage: names('連絡通路', 'Passage', '连接通道'),
};

function joined(a: LocalizedNames, b: LocalizedNames, separator: string) {
  return names(
    `${a.ja}${separator}${b.ja}`,
    `${a.en}${separator}${b.en}`,
    `${a.zh}${separator}${b.zh}`,
  );
}

function rect([x0, z0, x1, z1]: Bounds): PlanRect {
  return { x0, z0, x1, z1 };
}

function intersection(outer: PlanRect, hole: PlanRect): PlanRect {
  return {
    x0: Math.max(outer.x0, hole.x0),
    x1: Math.min(outer.x1, hole.x1),
    z0: Math.max(outer.z0, hole.z0),
    z1: Math.min(outer.z1, hole.z1),
  };
}

function cut(outer: PlanRect, hole: PlanRect): PlanRect[] {
  if (hole.x0 >= hole.x1 || hole.z0 >= hole.z1) {
    return [outer];
  }
  return [
    { ...outer, x1: hole.x0 },
    { ...outer, x0: hole.x1 },
    { x0: hole.x0, x1: hole.x1, z0: outer.z0, z1: hole.z0 },
    { x0: hole.x0, x1: hole.x1, z0: hole.z1, z1: outer.z1 },
  ].filter((part) => part.x1 > part.x0 && part.z1 > part.z0);
}

function middle(rectangle: PlanRect): PlanPoint {
  return { x: (rectangle.x0 + rectangle.x1) / 2, z: (rectangle.z0 + rectangle.z1) / 2 };
}

const size = (r: PlanRect) => (r.x1 - r.x0) * (r.z1 - r.z0);

/**
 * One source set and one station. The station is given and not read from the fare zone, because Tokyo
 * Metro has one zone for two stations and JR East has two zones for one.
 */
export function sector(sourceIds: string[], owner: TokyoStation | null = null) {
  const places: StationPlace[] = [];
  const links: StationLink[] = [];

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
      anchor: middle(r),
      existence: 'verified',
      geometryConfidence: 'schematic',
      asOf: checkedAt,
      ...features,
    } satisfies StationPlace;
    places.push(place);
    return place;
  }

  function connect(
    slug: string,
    kind: StationLink['kind'],
    from: StationPlace,
    to: StationPlace,
    label: LocalizedNames,
    stepFree: StepFree,
    extra: LinkExtra = {},
    note?: string,
  ) {
    const base = entity(`sk:link:tokyo:${slug}` as const, label, sourceIds);
    links.push({
      ...base,
      ...(note ? { provenance: { ...base.provenance, note } } : {}),
      complexId,
      kind,
      fromPlaceId: from.id,
      toPlaceId: to.id,
      stepFree,
      hasSteps: stepFree === null ? null : !stepFree,
      connection: 'verified',
      direction: kind === 'escalator' ? 'unknown' : 'both',
      ...extra,
    });
  }

  function walk(
    slug: string,
    from: StationPlace,
    to: StationPlace,
    stepFree: StepFree = true,
    extra: LinkExtra = {},
    note?: string,
  ) {
    connect(
      slug,
      'passage',
      from,
      to,
      joined(facility.passage, joined(from.names, to.names, ' → '), ' · '),
      stepFree,
      extra,
      note,
    );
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

  /** Partition the parent slab around a facility stop instead of overlapping two floors. */
  function marker(
    slug: string,
    parent: StationPlace,
    kind: Marker,
    label: LocalizedNames,
    x: number,
    z: number,
  ) {
    const opening = rect([x - 0.6, z - 0.6, x + 0.6, z + 0.6]);
    const overlaps = parent.footprint.map((r) => intersection(r, opening));
    const occupied = overlaps
      .filter((r) => r.x0 < r.x1 && r.z0 < r.z1)
      .reduce((total, r) => total + size(r), 0);
    if (Math.abs(occupied - size(opening)) > 1e-8) {
      throw new Error(`Tokyo facility ${slug} does not fit in ${parent.id}`);
    }
    parent.footprint = parent.footprint.flatMap((r) => cut(r, intersection(r, opening)));
    const largest = parent.footprint.toSorted((a, b) => size(b) - size(a))[0];
    if (largest) {
      parent.anchor = middle(largest);
    }
    const point: StationPlace = {
      ...parent,
      ...entity(`sk:place:tokyo:${slug}` as const, label, sourceIds),
      kind,
      footprint: [opening],
      anchor: { x, z }, // Stops inherit the host station and fare zone.
    };
    delete point.tracks;
    delete point.terminus;
    places.push(point);
    walk(`${slug}-approach`, parent, point);
    return point;
  }

  function entrance(
    slug: string,
    parent: StationPlace,
    label: LocalizedNames,
    x: number,
    z: number,
  ) {
    return marker(slug, parent, 'entrance', label, x, z);
  }

  function bank(
    slug: string,
    from: StationPlace,
    to: StationPlace,
    label: LocalizedNames,
    low: readonly [number, number],
    high: readonly [number, number],
    flights: readonly Flight[],
    span?: [Floor, Floor],
  ) {
    const lower = marker(
      `${slug}-lower`,
      from,
      'landing',
      joined(label, names('下端', 'lower landing', '下端'), ' · '),
      ...low,
    );
    const upper = marker(
      `${slug}-upper`,
      to,
      'landing',
      joined(label, names('上端', 'upper landing', '上端'), ' · '),
      ...high,
    );
    for (const [index, entry] of flights.entries()) {
      const flight = typeof entry === 'string' ? { kind: entry } : entry;
      connect(
        `${slug}-${flight.kind}`,
        flight.kind,
        lower,
        upper,
        joined(label, facility[flight.kind], ' · '),
        flight.kind === 'elevator',
        {
          position: {
            x: (low[0] + high[0]) / 2 + (index - (flights.length - 1) / 2) * 0.4,
            z: (low[1] + high[1]) / 2,
          },
          ...(span ? { declaredSpan: [levelId(span[0]), levelId(span[1])] } : {}),
          ...(flight.hoursNote ? { hoursNote: flight.hoursNote } : {}),
          ...(flight.direction ? { direction: flight.direction } : {}),
        },
        flight.note,
      );
    }
  }

  /**
   * One lift car with any number of stops, listed from the bottom up. Each pair of neighbouring stops
   * becomes one link, so a floor the car skips is declared and never looks like a stop.
   */
  function lift(
    slug: string,
    label: LocalizedNames,
    stops: readonly Stop[],
    { hoursNote, note }: { hoursNote?: string; note?: string } = {},
  ) {
    const landings = stops.map(([area, floor, x, z]) => {
      const stop = joined(
        label,
        names(`${floor} のりば`, `${floor} doors`, `${floor} 门口`),
        ' · ',
      );
      return {
        floor,
        x,
        z,
        place: marker(`${slug}-${floor.toLowerCase()}`, area, 'landing', stop, x, z),
      };
    });
    for (const [index, upper] of landings.entries()) {
      const lower = landings[index - 1];
      if (!lower) {
        continue;
      }
      connect(
        `${slug}-${lower.floor.toLowerCase()}-${upper.floor.toLowerCase()}`,
        'elevator',
        lower.place,
        upper.place,
        joined(
          label,
          names(
            `エレベーター ${lower.floor}–${upper.floor}`,
            `Elevator ${lower.floor}–${upper.floor}`,
            `电梯 ${lower.floor}–${upper.floor}`,
          ),
          ' · ',
        ),
        true,
        {
          position: { x: (lower.x + upper.x) / 2, z: (lower.z + upper.z) / 2 },
          declaredSpan: [levelId(lower.floor), levelId(upper.floor)],
          ...(hoursNote ? { hoursNote } : {}),
        },
        note,
      );
    }
  }

  return { places, links, area, walk, gate, entrance, bank, lift };
}
