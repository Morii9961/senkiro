import type {
  FareZone,
  LocalizedNames,
  PlanPoint,
  PlanRect,
  PlatformSide,
  PlatformTrack,
  PlatformTrackService,
  SkId,
  StationLink,
  StationPlace,
  StepFree,
} from '@senkiro/contracts';
import { type Floor, levelId } from './levels.ts';
import {
  checkedAt,
  complexId,
  entity,
  type KyotoOperator,
  lineId,
  names,
  recheckedAt,
  stationId,
} from './sources.ts';

export type Bounds = readonly [x0: number, z0: number, x1: number, z1: number];
type Marker = 'landing' | 'entrance';
type Device = 'stairs' | 'escalator' | 'elevator';
type Feature = Pick<StationPlace, 'tracks' | 'terminus'>;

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

export function installed(
  sourceId: string,
  since: string | null = null,
): NonNullable<PlatformTrack['platformDoors']> {
  return {
    status: 'installed',
    since,
    sourceIds: [sourceId],
    note: 'Operator confirms the platform barrier. Components are schematic.',
  };
}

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

export function sector(sourceIds: string[]) {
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
    const parent = fareZone.startsWith('paid:') ? (fareZone.slice(5) as KyotoOperator) : null;
    const place = {
      ...entity(`sk:place:kyoto:${slug}` as const, label, sourceIds),
      complexId,
      levelId: levelId(floor),
      stationId: parent ? stationId(parent) : null,
      fareZone,
      kind,
      manager: parent ? 'railway' : null,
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
    extra: Partial<Pick<StationLink, 'gateKind' | 'position' | 'declaredSpan' | 'hoursNote'>> = {},
  ) {
    links.push({
      ...entity(`sk:link:kyoto:${slug}` as const, label, sourceIds),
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

  function walk(slug: string, from: StationPlace, to: StationPlace, stepFree: StepFree = true) {
    connect(
      slug,
      'passage',
      from,
      to,
      joined(facility.passage, joined(from.names, to.names, ' → '), ' · '),
      stepFree,
    );
  }

  function gate(
    slug: string,
    from: StationPlace,
    to: StationPlace,
    label: LocalizedNames,
    position: PlanPoint,
    stepFree: StepFree,
    gateKind: 'ticket' | 'transfer' = 'ticket',
    hoursNote?: string,
  ) {
    connect(slug, 'gate', from, to, label, stepFree, {
      position,
      gateKind,
      ...(hoursNote ? { hoursNote } : {}),
    });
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
      throw new Error(`Kyoto facility ${slug} does not fit in ${parent.id}`);
    }
    parent.footprint = parent.footprint.flatMap((r) => cut(r, intersection(r, opening)));
    const largest = parent.footprint.toSorted((a, b) => size(b) - size(a))[0];
    if (largest) {
      parent.anchor = middle(largest);
    }
    const point: StationPlace = {
      ...parent,
      ...entity(`sk:place:kyoto:${slug}` as const, label, sourceIds),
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
    devices: readonly Device[],
    span?: [SkId<'level'>, SkId<'level'>],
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
    for (const [index, device] of devices.entries()) {
      connect(
        `${slug}-${device}`,
        device,
        lower,
        upper,
        joined(label, facility[device], ' · '),
        device === 'elevator',
        {
          position: {
            x: (low[0] + high[0]) / 2 + (index - (devices.length - 1) / 2) * 0.4,
            z: (low[1] + high[1]) / 2,
          },
          ...(span ? { declaredSpan: span } : {}),
        },
      );
    }
  }

  /**
   * Record the outcome of a fact re-check on an existing link without changing its ID: downgrade a
   * link the official plan does not show to `connection: 'inferred'`, or set a one-way escalator.
   */
  function qualify(
    slug: string,
    patch: Partial<Pick<StationLink, 'connection' | 'direction'>>,
    note: string,
  ) {
    const id = `sk:link:kyoto:${slug}`;
    const link = links.find((candidate) => candidate.id === id);
    if (!link) {
      throw new Error(`Kyoto link ${id} is missing`);
    }
    Object.assign(link, patch);
    link.provenance = { ...link.provenance, lastVerifiedAt: recheckedAt, note };
  }

  return { places, links, area, walk, gate, entrance, bank, qualify };
}
