import type {
  BaseEntity,
  EntityIdPrefix,
  FareZone,
  LocalizedNames,
  PlanPoint,
  PlanRect,
  PlatformSide,
  PlatformTrack,
  PlatformTrackService,
  SkId,
  StationLevel,
  StationLink,
  StationPlace,
  StepFree,
} from '@senkiro/contracts';

/**
 * Entry helpers for a hand-made hub. Nothing in this file is about Nagoya: the Sapporo hub uses it too.
 */
export type Bounds = readonly [x0: number, z0: number, x1: number, z1: number];
export type Point = readonly [x: number, z: number];
type Marker = 'landing' | 'entrance';
type Device = 'stairs' | 'escalator' | 'elevator';
type Feature = Partial<Pick<StationPlace, 'tracks' | 'terminus' | 'manager'>> & { note?: string };
type LinkExtra = Partial<
  Pick<
    StationLink,
    'gateKind' | 'position' | 'declaredSpan' | 'hoursNote' | 'connection' | 'direction'
  >
>;
/** One flight or lift car. Opening hours belong to a device, not to the bank. */
type Flight = Device | { kind: Device; hoursNote?: string; note?: string };

export function names(ja: string, en: string, zh: string): LocalizedNames {
  return { ja, ja_kana: null, en, zh };
}

function joined(a: LocalizedNames, b: LocalizedNames, separator = ' · ') {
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
};

export function track(
  number: string,
  side: PlatformSide,
  services: PlatformTrackService[],
  platformDoors?: PlatformTrack['platformDoors'],
): PlatformTrack {
  return { number, side, services, ...(platformDoors ? { platformDoors } : {}) };
}

/** `prefix` is the operator or line as passengers read it; numbers are printed in ascending order. */
export function platformNames(
  prefix: LocalizedNames,
  numbers: readonly string[],
  arrivals = false,
) {
  const plural = numbers.length > 1 ? 's' : '';
  return names(
    `${prefix.ja} ${numbers.join('・')}番のりば${arrivals ? '（降車専用）' : ''}`,
    `${prefix.en} Platform${plural} ${numbers.join('·')}${arrivals ? ' (arrivals only)' : ''}`,
    `${prefix.zh} ${numbers.join('·')} 号站台${arrivals ? '（仅下车）' : ''}`,
  );
}

export function createEntity(checkedAt: string) {
  return function entity<T extends EntityIdPrefix>(
    id: SkId<T>,
    label: LocalizedNames,
    sourceIds: string[],
  ): BaseEntity<T> {
    return {
      id,
      names: label,
      externalIds: {},
      provenance: { sourceIds, dataNature: 'manual-verified', lastVerifiedAt: checkedAt },
      validFrom: null,
      validTo: null,
    };
  };
}

function rect([x0, z0, x1, z1]: Bounds): PlanRect {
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

function middle(footprint: readonly PlanRect[]): PlanPoint {
  const [r] = footprint.toSorted((a, b) => size(b) - size(a));
  if (!r) {
    throw new Error('A place needs a footprint');
  }
  return { x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 };
}

export function createHubBuilder<Floor extends string>({
  hub,
  complexId,
  checkedAt,
  stationOf,
}: {
  hub: string;
  complexId: SkId<'complex'>;
  checkedAt: string;
  /** The station that owns a paid area. */
  stationOf: (zone: FareZone) => SkId<'station'>;
}) {
  const entity = createEntity(checkedAt);
  const levelId = (floor: Floor): SkId<'level'> => `sk:level:${hub}:${floor.toLowerCase()}`;

  function level(floor: Floor, ordinal: number, sourceIds: string[], note: string): StationLevel {
    return {
      ...entity(levelId(floor), names(floor, floor, floor), sourceIds),
      complexId,
      label: floor,
      ordinal,
      elevation: ordinal * 4,
      elevationNote: `${note} Schematic elevation in model units.`,
      stationId: null,
      operatorId: null,
    };
  }

  function sector(sourceIds: string[]) {
    const places: StationPlace[] = [];
    const links: StationLink[] = [];

    function area(
      slug: string,
      floor: Floor,
      fareZone: FareZone,
      kind: StationPlace['kind'],
      label: LocalizedNames,
      bounds: Bounds | readonly Bounds[],
      { note, ...features }: Feature = {},
    ): StationPlace {
      const footprint = (typeof bounds[0] === 'number' ? [bounds] : bounds).map((b) =>
        rect(b as Bounds),
      );
      const paid = fareZone.startsWith('paid:');
      const base = entity(`sk:place:${hub}:${slug}` as const, label, sourceIds);
      const place = {
        ...base,
        ...(note ? { provenance: { ...base.provenance, note } } : {}),
        complexId,
        levelId: levelId(floor),
        stationId: paid ? stationOf(fareZone) : null,
        fareZone,
        kind,
        manager: paid ? 'railway' : 'unknown',
        footprint,
        anchor: middle(footprint),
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
      note?: string,
      extra: LinkExtra = {},
    ) {
      connect(
        slug,
        'passage',
        from,
        to,
        joined(facility.passage, joined(from.names, to.names, ' → ')),
        stepFree,
        extra,
        note,
      );
    }

    /** A one-way gate is entered as `from` → `to` with `oneWay`. */
    function gate(
      slug: string,
      from: StationPlace,
      to: StationPlace,
      label: LocalizedNames,
      [x, z]: Point,
      stepFree: StepFree,
      {
        gateKind = 'ticket',
        oneWay = false,
        hoursNote,
        note,
      }: {
        gateKind?: 'ticket' | 'transfer';
        oneWay?: boolean;
        hoursNote?: string;
        note?: string;
      } = {},
    ) {
      connect(
        slug,
        'gate',
        from,
        to,
        label,
        stepFree,
        {
          position: { x, z },
          gateKind,
          ...(oneWay ? { direction: 'forward' as const } : {}),
          ...(hoursNote ? { hoursNote } : {}),
        },
        note,
      );
    }

    /** Partition the parent slab around a facility stop instead of overlapping two floors. */
    function marker(
      slug: string,
      parent: StationPlace,
      kind: Marker,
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

    const entrance = (slug: string, parent: StationPlace, label: LocalizedNames, at: Point) =>
      marker(slug, parent, 'entrance', label, at);

    function bank(
      slug: string,
      from: StationPlace,
      to: StationPlace,
      label: LocalizedNames,
      low: Point,
      high: Point,
      flights: readonly Flight[],
    ) {
      const lower = marker(
        `${slug}-lower`,
        from,
        'landing',
        joined(label, names('下端', 'lower landing', '下端')),
        low,
      );
      const upper = marker(
        `${slug}-upper`,
        to,
        'landing',
        joined(label, names('上端', 'upper landing', '上端')),
        high,
      );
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
            declaredSpan: [from.levelId, to.levelId],
            ...(flight.hoursNote ? { hoursNote: flight.hoursNote } : {}),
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
      stops: readonly (readonly [area: StationPlace, floor: Floor, at: Point])[],
      { hoursNote, note }: { hoursNote?: string; note?: string } = {},
    ) {
      const landings = stops.map(([parent, floor, at]) => ({
        floor,
        at,
        place: marker(
          `${slug}-${floor.toLowerCase()}`,
          parent,
          'landing',
          joined(label, names(`${floor} のりば`, `${floor} doors`, `${floor} 门口`)),
          at,
        ),
      }));
      for (const [index, upper] of landings.entries()) {
        const lower = landings[index - 1];
        if (!lower) {
          continue;
        }
        const floors = `${lower.floor}–${upper.floor}`;
        connect(
          `${slug}-${lower.floor.toLowerCase()}-${upper.floor.toLowerCase()}`,
          'elevator',
          lower.place,
          upper.place,
          joined(label, names(`エレベーター ${floors}`, `Elevator ${floors}`, `电梯 ${floors}`)),
          true,
          {
            position: {
              x: (lower.at[0] + upper.at[0]) / 2,
              z: (lower.at[1] + upper.at[1]) / 2,
            },
            declaredSpan: [lower.place.levelId, upper.place.levelId],
            ...(hoursNote ? { hoursNote } : {}),
          },
          note,
        );
      }
    }

    /**
     * A numbered street exit: a small patch of street with the exit in the middle, the stair head beside
     * it and, where the plan shows one, a lift on the other side. The patches are not joined, because no
     * station plan draws the streets between them. `pavement` draws a longer patch than the default one;
     * it still belongs to this exit alone and joins nothing.
     */
    function exit(
      slug: string,
      below: StationPlace,
      floors: readonly [below: Floor, street: Floor],
      label: LocalizedNames,
      [x, z]: Point,
      stairs: { at: Point; flights?: readonly Flight[] } | null,
      liftNote?: { hoursNote?: string; note?: string },
      pavement: Bounds = [x - 2.4, z - 1.5, x + 2.4, z + 1.5],
    ) {
      const [lowFloor, street] = floors;
      const patch = area(
        `${slug}-street`,
        street,
        'unpaid',
        'passage',
        joined(label, names('地上', 'street level', '地面'), ' '),
        pavement,
      );
      entrance(slug, patch, label, [x, z]);
      if (stairs) {
        bank(
          `${slug}-access`,
          below,
          patch,
          label,
          stairs.at,
          [x - 1.5, z],
          stairs.flights ?? ['stairs'],
        );
      }
      if (liftNote) {
        lift(
          `${slug}-lift`,
          label,
          [
            [below, lowFloor, [x + 1.5, z]],
            [patch, street, [x + 1.5, z]],
          ],
          liftNote,
        );
      }
      return patch;
    }

    return { places, links, area, walk, gate, entrance, bank, lift, exit };
  }

  return { entity, levelId, level, sector };
}
