import type { SkId, StationHubDataset, StationPlace } from '@senkiro/contracts';
import type { IndoorGraph } from '../graph/build.ts';
import { findStationRoutesFrom } from './search.ts';

export interface PlatformTransfer {
  platform: StationPlace;
  gatePasses: number;
  levelChanges: number;
}

/** Most transfers listed for one platform (Lab B). */
export const MAX_TRANSFERS = 8;

function linesAt(place: StationPlace) {
  return new Set(
    (place.tracks ?? []).flatMap(({ services }) => services.map(({ railLineId }) => railLineId)),
  );
}

/**
 * Transfers from a platform to the platforms of the complex that serve a line it does not
 * (Lab B's detail sheet): the gate passes and level changes of the standard route there,
 * fewest first. Derived from the route search, so schematic — not an official transfer
 * guide, and silent on walking time. Unreachable platforms are left out.
 */
export function platformTransfers(
  graph: IndoorGraph,
  dataset: StationHubDataset,
  platformId: SkId<'place'>,
): PlatformTransfer[] {
  const platform = dataset.places.find(({ id }) => id === platformId);
  if (platform?.kind !== 'platform') {
    return [];
  }
  const lines = linesAt(platform);
  if (lines.size === 0) {
    return [];
  }
  const routeTo = findStationRoutesFrom(graph, {
    complexId: dataset.complex.id,
    fromPlaceId: platformId,
    mode: 'standard',
  });
  return dataset.places
    .flatMap((other, order) => {
      if (
        other.kind !== 'platform' ||
        other.id === platformId ||
        ![...linesAt(other)].some((line) => !lines.has(line))
      ) {
        return [];
      }
      const route = routeTo(other.id);
      return route.reachable
        ? [
            {
              platform: other,
              gatePasses: route.gatePasses,
              levelChanges: route.levelChanges,
              steps: route.steps.length,
              order,
            },
          ]
        : [];
    })
    .sort(
      (a, b) =>
        a.gatePasses - b.gatePasses ||
        a.levelChanges - b.levelChanges ||
        a.steps - b.steps ||
        a.order - b.order,
    )
    .slice(0, MAX_TRANSFERS)
    .map(({ platform: to, gatePasses, levelChanges }) => ({
      platform: to,
      gatePasses,
      levelChanges,
    }));
}
