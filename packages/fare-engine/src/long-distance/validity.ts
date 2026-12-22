import type { BillingLeg } from './route.ts';
import { stationsOf } from './route.ts';
import {
  RULE_STATIONS,
  type StationId,
  SUBURBAN_AREAS,
  type SuburbanAreaTag,
  samePlace,
} from './stations.ts';
import { wholeKm } from './tariffs.ts';

/**
 * Shinkansen sections that Article 156 (2) leaves inside the Osaka suburban area. Every other
 * Shinkansen ride takes a ticket out of its area.
 */
const OSAKA_SHINKANSEN: readonly (readonly StationId[])[] = [
  [RULE_STATIONS.米原, RULE_STATIONS.京都, RULE_STATIONS.新大阪],
  [RULE_STATIONS.西明石, RULE_STATIONS.姫路, RULE_STATIONS.相生],
];

/** The suburban area both ends and the whole route lie in, or `null` (Article 156 (2)). */
export function suburbanAreaOf(route: readonly BillingLeg[]): SuburbanAreaTag | null {
  const stations = stationsOf(route);
  for (const [tag, area] of SUBURBAN_AREAS) {
    const isInside =
      stations.length > 0 &&
      stations.every((id) => area.has(id)) &&
      route.every(
        ({ isShinkansen, fromStationId, toStationId }) =>
          !isShinkansen ||
          (tag === 'suburban:osaka' &&
            OSAKA_SHINKANSEN.some((section) =>
              [fromStationId, toStationId].every((end) => section.some((id) => samePlace(id, end))),
            )),
      );
    if (isInside) {
      return tag;
    }
  }
  return null;
}

/** Article 154: days a one-way ticket is valid, by the operating km the fare is counted over. */
export function validityDaysFor(billedOperatingKm: number, isSuburban: boolean): number {
  const km = wholeKm(billedOperatingKm);
  return isSuburban || km <= 100 ? 1 : 1 + Math.ceil(km / 200);
}
