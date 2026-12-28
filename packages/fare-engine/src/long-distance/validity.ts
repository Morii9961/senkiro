import type { BillingLeg } from './route.ts';
import { stationsOf } from './route.ts';
import { SUBURBAN_AREA_STATIONS } from './station-tables.ts';
import {
  type PlaceSet,
  parseStationTable,
  placeSet,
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

/** 奥羽本線 福島–新庄: a limited express there takes the ticket out of the Sendai area. */
const OU_LINE: PlaceSet = placeSet(
  [...parseStationTable(SUBURBAN_AREA_STATIONS['suburban:sendai'])].flatMap(([id, name]) =>
    `福島 笹木野 庭坂 板谷 峠 大沢 関根 米沢 置賜 高畠 赤湯 中川 羽前中山 かみのやま温泉
茂吉記念館前 蔵王 山形 北山形 羽前千歳 南出羽 漆山 高擶 天童南 天童 乱川 神町 さくらんぼ東根 東根 村山
袖崎 大石田 北大石田 芦沢 舟形 新庄`
      .split(/\s+/)
      .includes(name)
      ? [id]
      : [],
  ),
);

const isOuLimitedExpress = ({ isLimitedExpress, fromStationId, toStationId }: BillingLeg) =>
  isLimitedExpress === true && OU_LINE.has(fromStationId) && OU_LINE.has(toStationId);

/** The suburban area both ends and the whole route lie in, or `null` (Article 156 (2)). */
export function suburbanAreaOf(route: readonly BillingLeg[]): SuburbanAreaTag | null {
  const stations = stationsOf(route);
  for (const [tag, area] of SUBURBAN_AREAS) {
    const isInside =
      stations.length > 0 &&
      stations.every((id) => area.has(id)) &&
      !(tag === 'suburban:sendai' && route.some(isOuLimitedExpress)) &&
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
