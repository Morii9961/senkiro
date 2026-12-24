import type { LocalizedNames, LonLat, Operator, RailLine, Station } from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import {
  complexId,
  entity,
  type IkebukuroOperator,
  jrMap,
  ksjSource,
  lineId,
  metroMap,
  metroMapEn,
  metroMapZh,
  operatorId,
  seibuMap,
  stationId,
  tobuMap,
  tobuStation,
  wardOrCity,
  wikipedia,
} from './sources.ts';

function operator(
  slug: IkebukuroOperator,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
  sourceId: string,
): Operator {
  return {
    ...entity(operatorId(slug), label, [sourceId]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Ikebukuro Station only.',
  };
}

export const operators = [
  operator('jr-east', names('JR東日本', 'JR East', 'JR东日本'), 'jr', '#378640', jrMap.id),
  operator('tobu', names('東武鉄道', 'Tobu Railway', '东武铁道'), 'private', '#0F6CC3', tobuMap.id),
  operator(
    'seibu',
    names('西武鉄道', 'Seibu Railway', '西武铁道'),
    'private',
    '#0067C0',
    seibuMap.id,
  ),
  operator(
    'tokyo-metro',
    names('東京メトロ', 'Tokyo Metro', '东京地铁'),
    'metro',
    '#00A7DB',
    metroMap.id,
  ),
];

function line(
  slug: string,
  owner: IkebukuroOperator,
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string | null,
  lineClass: RailLine['lineClass'],
  sourceIds: string[],
): RailLine {
  return {
    ...entity(lineId(slug), label, sourceIds),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: [stationId(owner)],
    coverageStatus: 'partial',
  };
}

const metroNames = [metroMap.id, metroMapEn.id, metroMapZh.id];
/** IDs shared with the Kanto registry or with other hubs keep the colour used there. */
export const lines = [
  line(
    'jr-east-yamanote',
    'jr-east',
    names('山手線', 'Yamanote Line', '山手线'),
    '#7fb62e',
    'JY',
    'trunk',
    [jrMap.id],
  ),
  // The Shinjuku pack’s ID. On paper the tracks to Akabane are the Akabane Line.
  line(
    'jr-east-saikyo',
    'jr-east',
    names('埼京線', 'Saikyo Line', '埼京线'),
    '#1f9d8b',
    'JA',
    'trunk',
    [jrMap.id],
  ),
  line(
    'jr-east-shonan-shinjuku',
    'jr-east',
    names('湘南新宿ライン', 'Shonan-Shinjuku Line', '湘南新宿线'),
    '#d6453d',
    'JS',
    'trunk',
    [jrMap.id],
  ),
  line(
    'tobu-tojo',
    'tobu',
    names('東武東上線', 'Tobu Tojo Line', '东武东上线'),
    '#004098',
    'TJ',
    'private',
    [tobuMap.id, tobuStation.id],
  ),
  line(
    'seibu-ikebukuro',
    'seibu',
    names('西武池袋線', 'Seibu Ikebukuro Line', '西武池袋线'),
    '#FF6600',
    'SI',
    'private',
    [seibuMap.id],
  ),
  line(
    'tokyo-metro-marunouchi',
    'tokyo-metro',
    names('丸ノ内線', 'Marunouchi Line', '丸之内线'),
    '#e2392f',
    'M',
    'metro',
    metroNames,
  ),
  line(
    'tokyo-metro-yurakucho',
    'tokyo-metro',
    names('有楽町線', 'Yurakucho Line', '有乐町线'),
    '#C1A470',
    'Y',
    'metro',
    metroNames,
  ),
  line(
    'tokyo-metro-fukutoshin',
    'tokyo-metro',
    names('副都心線', 'Fukutoshin Line', '副都心线'),
    '#9C5E31',
    'F',
    'metro',
    metroNames,
  ),
];

function station(
  owner: IkebukuroOperator,
  label: LocalizedNames,
  ksj: string,
  coordinates: LonLat,
  stationCode: string,
  sourceIds: string[],
): Station {
  const id = stationId(owner);
  return {
    ...entity(id, label, [ksjSource.id, ...sourceIds]),
    externalIds: { ksj, ksjGroup: '003390' },
    operatorId: operatorId(owner),
    railLineIds: lines.filter((entry) => entry.stationIds.includes(id)).map((entry) => entry.id),
    stationComplexId: complexId,
    stationCode,
    coordinates,
    municipalityCode: null,
    wardOrCity,
    fareZoneTags: [],
  };
}

export const stations = [
  station(
    'jr-east',
    names('池袋駅（JR東日本）', 'Ikebukuro Station (JR East)', '池袋站（JR东日本）'),
    '003390,003391',
    [139.7105, 35.72903],
    'JY13',
    [jrMap.id],
  ),
  station(
    'tobu',
    names('池袋駅（東武鉄道）', 'Ikebukuro Station (Tobu)', '池袋站（东武铁道）'),
    '003381',
    [139.71106, 35.73099],
    'TJ01',
    [tobuMap.id, tobuStation.id, wikipedia.id],
  ),
  station(
    'seibu',
    names('池袋駅（西武鉄道）', 'Ikebukuro Station (Seibu)', '池袋站（西武铁道）'),
    '003418',
    [139.71075, 35.72749],
    'SI01',
    [seibuMap.id],
  ),
  // The Yurakucho Line platform is numbered Y09 and the Fukutoshin Line platform F09.
  station(
    'tokyo-metro',
    names('池袋駅（東京メトロ）', 'Ikebukuro Station (Tokyo Metro)', '池袋站（东京地铁）'),
    '003389,003400,003379',
    [139.71196, 35.73008],
    'M25',
    [metroMap.id],
  ),
];
