/**
 * The parts that every hand-made hub shares: names, footprints, and the places and links of one source
 * set. `hub-builder.ts`, `hub-model.ts` and `tokyo/model.ts` add their own way of entering areas.
 */
import type {
  BaseEntity,
  EntityIdPrefix,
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

export type Bounds = readonly [x0: number, z0: number, x1: number, z1: number];
export type Point = readonly [x: number, z: number];
export type Device = 'stairs' | 'escalator' | 'elevator';
/** One flight or lift car. Opening hours and one-way running belong to a device, not to the bank. */
export type Flight =
  | Device
  | { kind: Device; hoursNote?: string; direction?: StationLink['direction']; note?: string };
export type LinkExtra = Partial<
  Pick<
    StationLink,
    | 'gateKind'
    | 'position'
    | 'declaredSpan'
    | 'hoursNote'
    | 'connection'
    | 'direction'
    | 'ways'
    | 'hasSteps'
  >
>;

export function names(ja: string, en: string, zh: string): LocalizedNames {
  return { ja, ja_kana: null, en, zh };
}

/** Join two names with the same separator in every language. */
export function joined(a: LocalizedNames, b: LocalizedNames, separator = ' · ') {
  return names(
    `${a.ja}${separator}${b.ja}`,
    `${a.en}${separator}${b.en}`,
    `${a.zh}${separator}${b.zh}`,
  );
}

const facility = {
  stairs: names('階段', 'Stairs', '楼梯'),
  escalator: names('エスカレーター', 'Escalator', '扶梯'),
  elevator: names('エレベーター', 'Elevator', '电梯'),
  passage: names('連絡通路', 'Passage', '连接通道'),
  ramp: names('スロープ', 'Ramp', '坡道'),
  walkway: names('動く歩道', 'Moving walkway', '自动步道'),
};

export function track(
  number: string,
  side: PlatformSide,
  services: PlatformTrackService[],
  platformDoors?: PlatformTrack['platformDoors'],
): PlatformTrack {
  return { number, side, services, ...(platformDoors ? { platformDoors } : {}) };
}

/** Closed end of a terminal track. */
export function buffer(
  end: PlatformSide,
  sourceId: string,
  note = 'Terminal face. Buffer and track details are schematic.',
): NonNullable<StationPlace['terminus']> {
  return { end, sourceIds: [sourceId], note };
}

export type CreateEntity = <T extends EntityIdPrefix>(
  id: SkId<T>,
  label: LocalizedNames,
  sourceIds: string[],
) => BaseEntity<T>;

export function createEntity(checkedAt: string): CreateEntity {
  return (id, label, sourceIds) => ({
    id,
    names: label,
    externalIds: {},
    provenance: { sourceIds, dataNature: 'manual-verified', lastVerifiedAt: checkedAt },
    validFrom: null,
    validTo: null,
  });
}

export function rect([x0, z0, x1, z1]: Bounds): PlanRect {
  return { x0, z0, x1, z1 };
}

function cut(outer: PlanRect, opening: PlanRect): PlanRect[] {
  const x0 = Math.max(outer.x0, opening.x0);
  const x1 = Math.min(outer.x1, opening.x1);
  const z0 = Math.max(outer.z0, opening.z0);
  const z1 = Math.min(outer.z1, opening.z1);
  if (x0 >= x1 || z0 >= z1) {
    return [outer];
  }
  return [
    { ...outer, x1: x0 },
    { ...outer, x0: x1 },
    { x0, x1, z0: outer.z0, z1: z0 },
    { x0, x1, z0: z1, z1: outer.z1 },
  ].filter((part) => part.x1 > part.x0 && part.z1 > part.z0);
}

const size = (r: PlanRect) => (r.x1 - r.x0) * (r.z1 - r.z0);
const total = (footprint: readonly PlanRect[]) => footprint.reduce((sum, r) => sum + size(r), 0);

/** Middle of the largest rectangle. */
export function middle(footprint: readonly PlanRect[]): PlanPoint {
  const [r] = footprint.toSorted((a, b) => size(b) - size(a));
  if (!r) {
    throw new Error('A place needs a footprint');
  }
  return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
}

/** The places and links entered from one set of sources. */
export function createSector({
  hub,
  complexId,
  entity,
  sourceIds,
}: {
  /** Slug used in place and link IDs. */
  hub: string;
  complexId: SkId<'complex'>;
  entity: CreateEntity;
  sourceIds: string[];
}) {
  const places: StationPlace[] = [];
  const links: StationLink[] = [];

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
    const base = entity(`sk:link:${hub}:${slug}` as const, label, sourceIds);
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
    const label = joined(facility.passage, joined(from.names, to.names, ' → '));
    connect(slug, 'passage', from, to, label, stepFree, extra, note);
  }

  /** Partition the parent slab around a facility stop instead of overlapping two floors. */
  function marker(
    slug: string,
    parent: StationPlace,
    kind: 'landing' | 'entrance',
    label: LocalizedNames,
    [x, z]: Point,
  ) {
    const opening = rect([x - 0.6, z - 0.6, x + 0.6, z + 0.6]);
    const rest = parent.footprint.flatMap((r) => cut(r, opening));
    if (Math.abs(total(parent.footprint) - total(rest) - size(opening)) > 1e-8) {
      throw new Error(`${hub}: ${slug} at ${x}, ${z} does not fit in ${parent.id}`);
    }
    parent.footprint = rest;
    parent.anchor = middle(rest);
    const point: StationPlace = {
      ...parent,
      ...entity(`sk:place:${hub}:${slug}` as const, label, sourceIds),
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

  /** `declaredSpan` is stated by default, so a floor that a flight passes never looks like a stop. */
  function bank(
    slug: string,
    from: StationPlace,
    to: StationPlace,
    label: LocalizedNames,
    low: Point,
    high: Point,
    flights: readonly Flight[],
    declaredSpan: LinkExtra['declaredSpan'] = [from.levelId, to.levelId],
  ) {
    const lowerName = joined(label, names('下端', 'lower landing', '下端'));
    const upperName = joined(label, names('上端', 'upper landing', '上端'));
    const lower = marker(`${slug}-lower`, from, 'landing', lowerName, low);
    const upper = marker(`${slug}-upper`, to, 'landing', upperName, high);
    for (const [index, entry] of flights.entries()) {
      const flight = typeof entry === 'string' ? { kind: entry } : entry;
      connect(
        `${slug}-${flight.kind}`,
        flight.kind,
        lower,
        upper,
        joined(label, facility[flight.kind]),
        flight.kind === 'elevator',
        {
          position: {
            x: (low[0] + high[0]) / 2 + (index - (flights.length - 1) / 2) * 0.4,
            z: (low[1] + high[1]) / 2,
          },
          ...(declaredSpan ? { declaredSpan } : {}),
          ...(flight.hoursNote ? { hoursNote: flight.hoursNote } : {}),
          ...(flight.direction ? { direction: flight.direction } : {}),
        },
        flight.note,
      );
    }
  }

  /**
   * A ramp between two floors, with a moving walkway beside it where a plan draws one. A ramp has no
   * steps, but without a published gradient nobody has called it step-free.
   */
  function slope(
    slug: string,
    from: StationPlace,
    to: StationPlace,
    label: LocalizedNames,
    low: Point,
    high: Point,
    {
      note,
      walkway,
    }: { note?: string; walkway?: { direction: StationLink['direction']; note: string } } = {},
  ) {
    const lowerName = joined(label, names('下端', 'lower end', '下端'));
    const upperName = joined(label, names('上端', 'upper end', '上端'));
    const lower = marker(`${slug}-lower`, from, 'landing', lowerName, low);
    const upper = marker(`${slug}-upper`, to, 'landing', upperName, high);
    connect(
      `${slug}-ramp`,
      'passage',
      lower,
      upper,
      joined(label, facility.ramp),
      null,
      { hasSteps: false, ways: ['ramp'] },
      note,
    );
    if (walkway) {
      connect(
        `${slug}-walkway`,
        'passage',
        lower,
        upper,
        joined(label, facility.walkway),
        null,
        { hasSteps: false, ways: ['moving_walkway'], direction: walkway.direction },
        walkway.note,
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
    stops: readonly (readonly [area: StationPlace, floor: string, at: Point])[],
    { hoursNote, note }: { hoursNote?: string; note?: string } = {},
  ) {
    const landings = stops.map(([parent, floor, at]) => {
      const id = floor.toLowerCase().replaceAll(' ', '-');
      const doors = names(`${floor} のりば`, `${floor} doors`, `${floor} 门口`);
      const place = marker(`${slug}-${id}`, parent, 'landing', joined(label, doors), at);
      return { floor, id, at, place };
    });
    for (const [index, upper] of landings.entries()) {
      const lower = landings[index - 1];
      if (!lower) {
        continue;
      }
      const floors = `${lower.floor}–${upper.floor}`;
      connect(
        `${slug}-${lower.id}-${upper.id}`,
        'elevator',
        lower.place,
        upper.place,
        joined(label, names(`エレベーター ${floors}`, `Elevator ${floors}`, `电梯 ${floors}`)),
        true,
        {
          position: { x: (lower.at[0] + upper.at[0]) / 2, z: (lower.at[1] + upper.at[1]) / 2 },
          declaredSpan: [lower.place.levelId, upper.place.levelId],
          ...(hoursNote ? { hoursNote } : {}),
        },
        note,
      );
    }
  }

  return { places, links, connect, walk, marker, bank, slope, lift };
}
