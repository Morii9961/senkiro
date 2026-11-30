import type {
  LocalizedNames,
  LonLat,
  Operator,
  RailLine,
  Station,
  StationHubDataset,
} from '@senkiro/contracts';
import { central } from './jr-central.ts';
import { west } from './jr-west.ts';
import { kintetsu } from './kintetsu.ts';
import { levels } from './levels.ts';
import { publicArea } from './public-bus.ts';
import {
  complexId,
  entity,
  externalLinks,
  type KyotoOperator,
  kintetsuNetwork,
  ksjSource,
  lineId,
  names,
  operatorId,
  operatorMaps,
  sources,
  stationId,
  wardOrCity,
} from './sources.ts';
import { subway } from './subway.ts';

const sectors = [west, central, kintetsu, subway, publicArea];

function operator(
  slug: KyotoOperator,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
): Operator {
  return {
    ...entity(operatorId(slug), label, [operatorMaps[slug].id]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Kyoto Station only.',
  };
}

const operators = [
  operator('jr-west', names('JR西日本', 'JR West', 'JR西日本'), 'jr', '#0072bc'),
  operator('jr-central', names('JR東海', 'JR Central', 'JR东海'), 'jr', '#f58220'),
  operator('kintetsu', names('近畿日本鉄道', 'Kintetsu Railway', '近铁电铁'), 'private', '#b81d24'),
  operator(
    'kyoto-subway',
    names('京都市営地下鉄', 'Kyoto Municipal Subway', '京都市营地铁'),
    'metro',
    '#2b8c4b',
  ),
];

function line(
  slug: string,
  owner: KyotoOperator,
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string | null,
  lineClass: RailLine['lineClass'],
): RailLine {
  return {
    ...entity(lineId(slug), label, [operatorMaps[owner].id]),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: [stationId(owner)],
    coverageStatus: 'partial',
  };
}

const lines = [
  line(
    'jr-west-kyoto',
    'jr-west',
    names('JR京都線', 'JR Kyoto Line', 'JR京都线'),
    '#0071bb',
    'A',
    'trunk',
  ),
  line(
    'jr-west-biwako',
    'jr-west',
    names('琵琶湖線', 'Biwako Line', '琵琶湖线'),
    '#0071bb',
    'A',
    'trunk',
  ),
  line(
    'jr-west-nara',
    'jr-west',
    names('奈良線', 'Nara Line', '奈良线'),
    '#a76b39',
    'D',
    'local_line',
  ),
  line(
    'jr-west-sagano',
    'jr-west',
    names('嵯峨野線', 'Sagano Line', '嵯峨野线'),
    '#8061a8',
    'E',
    'local_line',
  ),
  line(
    'jr-west-kosei',
    'jr-west',
    names('湖西線', 'Kosei Line', '湖西线'),
    '#277d8c',
    'B',
    'local_line',
  ),
  line(
    'jr-west-tokaido-express',
    'jr-west',
    names('JR特急', 'JR limited express', 'JR特急'),
    '#718096',
    null,
    'unknown',
  ),
  line(
    'jr-central-tokaido-shinkansen',
    'jr-central',
    names('東海道新幹線', 'Tokaido Shinkansen', '东海道新干线'),
    '#f58220',
    null,
    'shinkansen',
  ),
  line(
    'kintetsu-kyoto',
    'kintetsu',
    names('近鉄京都線', 'Kintetsu Kyoto Line', '近铁京都线'),
    '#b81d24',
    'B',
    'private',
  ),
  line(
    'kyoto-subway-karasuma',
    'kyoto-subway',
    names('烏丸線', 'Karasuma Line', '乌丸线'),
    '#2b8c4b',
    'K',
    'metro',
  ),
];

function station(
  owner: KyotoOperator,
  label: LocalizedNames,
  ksj: string,
  coordinates: LonLat,
  stationCode: string | null,
): Station {
  const id = stationId(owner);
  return {
    ...entity(id, label, [
      ksjSource.id,
      operatorMaps[owner].id,
      ...(owner === 'kintetsu' ? [kintetsuNetwork.id] : []),
    ]),
    externalIds: { ksj },
    operatorId: operatorId(owner),
    railLineIds: lines.filter((line) => line.stationIds.includes(id)).map((line) => line.id),
    stationComplexId: complexId,
    stationCode,
    coordinates,
    municipalityCode: null,
    wardOrCity,
    fareZoneTags: [],
  };
}

const stations = [
  station(
    'jr-west',
    names('京都駅（JR西日本）', 'Kyoto Station (JR West)', '京都站（JR西日本）'),
    '006076,006077,006079',
    [135.76104, 34.98568],
    null,
  ),
  station(
    'jr-central',
    names('京都駅（東海道新幹線）', 'Kyoto Station (Tokaido Shinkansen)', '京都站（东海道新干线）'),
    '006083',
    [135.75684, 34.98459],
    null,
  ),
  station(
    'kintetsu',
    names('京都駅（近鉄）', 'Kyoto Station (Kintetsu)', '京都站（近铁）'),
    '006084',
    [135.75684, 34.98459],
    'B01',
  ),
  station(
    'kyoto-subway',
    names('京都駅（京都市営地下鉄）', 'Kyoto Station (Subway)', '京都站（京都市营地铁）'),
    '006074',
    [135.75992, 34.98621],
    'K11',
  ),
];

const planNorth = 'z-';

export const kyotoHubDataset: StationHubDataset = {
  complex: {
    ...entity(complexId, { ...names('京都駅', 'Kyoto Station', '京都站'), ja_kana: 'きょうと' }, [
      ksjSource.id,
      ...Object.values(operatorMaps).map(({ id }) => id),
    ]),
    stationIds: stations.map(({ id }) => id),
    coordinates: [135.75876, 34.98562],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '阪急 京都河原町駅',
        stationId: 'sk:station:kansai:hankyu-kyoto-kawaramachi',
        reason: 'Separate station in Shijo Kawaramachi, about 2.3 km northeast of JR Kyoto.',
      },
      {
        name: '京阪 祇園四条駅',
        stationId: 'sk:station:kansai:keihan-gion-shijo',
        reason: 'Separate station east of the Kamo River, about 2.4 km northeast of JR Kyoto.',
      },
      {
        name: '阪急 烏丸駅',
        stationId: 'sk:station:kansai:hankyu-karasuma',
        reason: 'Part of the separate Shijo–Karasuma complex, two subway stops north.',
      },
      {
        name: '地下鉄 四条駅',
        stationId: 'sk:station:kansai:kyoto-subway-shijo',
        reason: 'Part of the separate Shijo–Karasuma complex, two subway stops north.',
      },
      {
        name: '京阪 七条駅',
        stationId: 'sk:station:kansai:keihan-shichijo',
        reason: 'Separate station about 1.1 km east. The JR–Keihan interchange is Tofukuji.',
      },
    ],
  },
  operators,
  lines,
  stations,
  levels,
  places: sectors.flatMap(({ places }) => places),
  links: sectors.flatMap(({ links }) => links),
  externalLinks,
  sources,
  disclaimer: names(
    '駅構内の模式図です。階表記はモデル内で統一しています。壁・設備の形状は模式的です。4〜11階の大階段・売場は範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model with unified floor labels. Walls and equipment are schematic. Floors 4–11, the Grand Staircase and department store are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型采用统一楼层标号。墙体和设备为示意构件。4–11F 大阶梯及百货卖场不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const kyotoHub = { dataset: kyotoHubDataset, planNorth } as const;
