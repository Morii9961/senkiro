import type { LineClass } from '@senkiro/contracts';
import { type BillingLeg, operatingKmOf, stationsOf } from './route.ts';
import { DESIGNATED_SECTION_STATIONS } from './station-tables.ts';
import {
  type PlaceSet,
  parseStationTable,
  placeSet,
  type StationId,
  samePlace,
} from './stations.ts';

interface DesignatedSection {
  ends: readonly [StationId, StationId];
  /** Stations of the line whose distance is not counted. */
  alternative: PlaceSet;
  operatingKm: number;
  fareKm: number | null;
  lineClass: LineClass;
}

/**
 * Billed distances of Article 69 (1). Tokyo–Soga is left out: both of its lines are 43.0 km long.
 * Source of the km: JR西日本「きっぷのルール」 p. 46.
 */
const BILLED: Record<
  keyof typeof DESIGNATED_SECTION_STATIONS,
  Pick<DesignatedSection, 'operatingKm' | 'fareKm' | 'lineClass'>
> = {
  'onuma-mori': { operatingKm: 22.5, fareKm: null, lineClass: 'trunk' },
  'nippori-akabane': { operatingKm: 7.4, fareKm: null, lineClass: 'trunk' },
  'akabane-omiya': { operatingKm: 17.1, fareKm: null, lineClass: 'trunk' },
  'shinagawa-tsurumi': { operatingKm: 14.9, fareKm: null, lineClass: 'trunk' },
  'yamashina-omishiotsu': { operatingKm: 74.1, fareKm: null, lineClass: 'trunk' },
  'osaka-tennoji': { operatingKm: 10.7, fareKm: null, lineClass: 'trunk' },
  'mihara-kaitaichi': { operatingKm: 65, fareKm: null, lineClass: 'trunk' },
  'iwakuni-kushigahama': { operatingKm: 43.7, fareKm: 48.1, lineClass: 'local_line' },
};

export const DESIGNATED_SECTIONS: readonly DesignatedSection[] = Object.entries(
  DESIGNATED_SECTION_STATIONS,
).map(([key, table]) => {
  const [from, to, ...alternative] = parseStationTable(table).keys();
  if (from === undefined || to === undefined) {
    throw new Error(`Designated section ${key} has no ends.`);
  }
  return {
    ends: [from, to],
    alternative: placeSet(alternative),
    ...BILLED[key as keyof typeof BILLED],
  };
});

/**
 * Replaces a ride over the uncounted line by the counted one. The section must be ridden from end
 * to end on that line alone; a route that uses both lines stays as it is (Article 69, proviso).
 */
export function applyDesignatedSections(route: readonly BillingLeg[]): {
  route: BillingLeg[];
  replaced: DesignatedSection[];
} {
  let billed = [...route];
  const replaced: DesignatedSection[] = [];
  for (const section of DESIGNATED_SECTIONS) {
    const stations = stationsOf(billed);
    // A loop that starts at an end of the section reaches this station twice.
    const visits = stations.flatMap((id, index) =>
      section.ends.some((end) => samePlace(id, end)) ? [index] : [],
    );
    const stretches = visits.slice(1).map((stop, index) => ({ start: visits[index] ?? -1, stop }));
    const isAlternative = ({ start, stop }: { start: number; stop: number }) => {
      const inside = stations.slice(start + 1, stop);
      return (
        inside.length > 0 &&
        inside.every((id) => section.alternative.has(id)) &&
        billed.slice(start, stop).every(({ isShinkansen }) => !isShinkansen)
      );
    };
    const stretch = stretches.find(isAlternative);
    const firstLeg = billed[stretch?.start ?? -1];
    if (
      stretch === undefined ||
      firstLeg === undefined ||
      stretches.some(
        (other) =>
          other !== stretch &&
          operatingKmOf(billed.slice(other.start, other.stop)) === section.operatingKm,
      )
    ) {
      continue;
    }
    const { start, stop } = stretch;
    const { operatingKm, fareKm, lineClass } = section;
    billed = [
      ...billed.slice(0, start),
      {
        fromStationId: stations[start] as StationId,
        toStationId: stations[stop] as StationId,
        operatorId: firstLeg.operatorId,
        operatingKm,
        fareKm,
        isShinkansen: false,
        lineClass,
      },
      ...billed.slice(stop),
    ];
    replaced.push(section);
  }
  return { route: billed, replaced };
}
