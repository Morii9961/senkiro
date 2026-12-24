import type {
  FareZone,
  LocalizedNames,
  SkId,
  StationLevel,
  StationPlace,
  StepFree,
} from '@senkiro/contracts';
import {
  type Bounds,
  createEntity,
  createSector,
  type Flight,
  joined,
  type LinkExtra,
  middle,
  names,
  type Point,
  rect,
} from './parts.ts';

/** Entry helpers for a hand-made hub: areas of several rectangles, notes and numbered street exits. */
export { type Bounds, createEntity, names, type Point, track } from './parts.ts';

type Feature = Partial<Pick<StationPlace, 'tracks' | 'terminus' | 'manager'>> & { note?: string };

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
    const { places, links, connect, marker, bank, lift, ...parts } = createSector({
      hub,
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

    const walk = (
      slug: string,
      from: StationPlace,
      to: StationPlace,
      stepFree: StepFree = true,
      note?: string,
      extra: LinkExtra = {},
    ) => parts.walk(slug, from, to, stepFree, extra, note);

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

    const entrance = (slug: string, parent: StationPlace, label: LocalizedNames, at: Point) =>
      marker(slug, parent, 'entrance', label, at);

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

    return { places, links, area, walk, gate, entrance, bank, slope: parts.slope, lift, exit };
  }

  return { entity, levelId, level, sector };
}
