import type {
  LocalizedNames,
  LonLat,
  Operator,
  RailLine,
  SkId,
  Station,
  StationHubDataset,
} from '@senkiro/contracts';
import { names } from '../hub-kit/hub-model.ts';
import { hankyu, hanshin } from './hankyu-hanshin.ts';
import { jrWest } from './jr-west.ts';
import { kaigan, portLiner, seishin } from './kobe-city.ts';
import { levels } from './levels.ts';
import { passages } from './public.ts';
import {
  cityMap,
  complexId,
  entity,
  externalLinks,
  kaiganMap,
  ksjSource,
  operatorId,
  operatorSources,
  type SannomiyaOperator,
  type SannomiyaStation,
  sources,
  stationIds,
  wardOrCity,
} from './sources.ts';

const sectors = [jrWest, hankyu, hanshin, seishin, kaigan, portLiner, passages];

function operator(
  slug: SannomiyaOperator,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
): Operator {
  return {
    ...entity(operatorId(slug), label, [operatorSources[slug].id]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Sannomiya only.',
  };
}

const operators = [
  operator('jr-west', names('JR西日本', 'JR West', 'JR西日本'), 'jr', '#0072bc'),
  operator('hankyu', names('阪急電鉄', 'Hankyu Railway', '阪急电铁'), 'private', '#8b1c42'),
  operator(
    'hanshin',
    names('阪神電気鉄道', 'Hanshin Electric Railway', '阪神电气铁道'),
    'private',
    '#1c3f94',
  ),
  operator(
    'kobe-subway',
    names('神戸市営地下鉄', 'Kobe Municipal Subway', '神户市营地铁'),
    'metro',
    '#009371',
  ),
  operator(
    'port-liner',
    names('神戸新交通', 'Kobe New Transit', '神户新交通'),
    'third_sector',
    '#138e71',
  ),
];

function line(
  id: SkId<'line'>,
  owner: SannomiyaOperator,
  station: SannomiyaStation,
  label: LocalizedNames,
  color: string,
  stationCodePrefix: string,
  lineClass: RailLine['lineClass'],
): RailLine {
  return {
    ...entity(id, label, [operatorSources[owner].id]),
    operatorId: operatorId(owner),
    color,
    stationCodePrefix,
    lineClass,
    stationIds: [stationIds[station]],
    coverageStatus: 'partial',
  };
}

/**
 * IDs, names and colours of the first four follow the Kansai registry. The subway colours are those
 * of the title bars on the operator's plans; the Port Liner green is read off its station sign. The
 * registry has no class for automated guideways.
 */
const lines = [
  line(
    'sk:line:kansai:jr-west-kobe',
    'jr-west',
    'jr-west',
    names('JR神戸線', 'JR Kobe Line', 'JR神户线'),
    '#0071bb',
    'A',
    'trunk',
  ),
  line(
    'sk:line:kansai:hankyu-kobe',
    'hankyu',
    'hankyu',
    names('阪急神戸線', 'Hankyu Kobe Line', '阪急神户线'),
    '#006aa7',
    'HK',
    'private',
  ),
  line(
    'sk:line:kansai:hankyu-kobe-kosoku',
    'hankyu',
    'hankyu',
    names('阪急神戸高速線', 'Hankyu Kobe Kosoku Line', '阪急神户高速线'),
    '#006aa7',
    'HK',
    'private',
  ),
  line(
    'sk:line:kansai:hanshin-main',
    'hanshin',
    'hanshin',
    names('阪神本線', 'Hanshin Main Line', '阪神本线'),
    '#0075c2',
    'HS',
    'private',
  ),
  line(
    'sk:line:jp:ksj-9b7979b8db',
    'kobe-subway',
    'kobe-subway',
    names('西神・山手線', 'Seishin-Yamate Line', '西神・山手线'),
    '#009371',
    'S',
    'metro',
  ),
  line(
    'sk:line:jp:ksj-6a3e0a4224',
    'kobe-subway',
    'kobe-subway-kaigan',
    names('海岸線', 'Kaigan Line', '海岸线'),
    '#0070ac',
    'K',
    'metro',
  ),
  line(
    'sk:line:jp:ksj-382a76fa53',
    'port-liner',
    'port-liner',
    names('ポートライナー', 'Port Liner', '港湾人工岛线'),
    '#138e71',
    'P',
    'unknown',
  ),
];

function station(
  slug: SannomiyaStation,
  owner: SannomiyaOperator,
  label: LocalizedNames,
  ksj: string,
  ksjGroup: string,
  coordinates: LonLat,
  stationCode: string,
  source = operatorSources[owner],
): Station {
  const id = stationIds[slug];
  return {
    ...entity(id, label, [ksjSource.id, source.id]),
    externalIds: { ksj, ksjGroup },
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

const stations = [
  station(
    'jr-west',
    'jr-west',
    names('三ノ宮駅（JR）', 'Sannomiya Station (JR)', '三宫站（JR）'),
    '007105',
    '007105',
    [135.19504, 34.6948],
    'JR-A61',
  ),
  station(
    'hankyu',
    'hankyu',
    names('神戸三宮駅（阪急）', 'Kobe-Sannomiya Station (Hankyu)', '神户三宫站（阪急）'),
    '007120,007121',
    '007120',
    [135.19286, 34.69315],
    'HK-16',
  ),
  station(
    'hanshin',
    'hanshin',
    names('神戸三宮駅（阪神）', 'Kobe-Sannomiya Station (Hanshin)', '神户三宫站（阪神）'),
    '007116',
    '007120',
    [135.19533, 34.69386],
    'HS-32',
  ),
  station(
    'kobe-subway',
    'kobe-subway',
    names('三宮駅（西神・山手線）', 'Sannomiya Station (Subway)', '三宫站（西神・山手线）'),
    '007115',
    '007108',
    [135.19242, 34.69389],
    'S03',
  ),
  station(
    'kobe-subway-kaigan',
    'kobe-subway',
    names('三宮・花時計前駅', 'Sannomiya-Hanadokeimae Station', '三宮・花時計前站'),
    '007139',
    '007139',
    [135.19597, 34.69181],
    'K01',
    kaiganMap,
  ),
  station(
    'port-liner',
    'port-liner',
    names('三宮駅（ポートライナー）', 'Sannomiya Station (Port Liner)', '三宫站（港湾人工岛线）'),
    '007108',
    '007108',
    [135.19529, 34.69451],
    'P01',
  ),
];

/**
 * Every line here runs from south-west to north-east. The operators' plans lay them out horizontally
 * with north up, and so does the model: z− is the mountain side, north-west to north on the ground.
 */
const planNorth = 'z-';

export const sannomiyaHubDataset: StationHubDataset = {
  complex: {
    ...entity(
      complexId,
      {
        ...names('三ノ宮・神戸三宮', 'Sannomiya / Kobe-Sannomiya', '三宫·神户三宫'),
        ja_kana: 'さんのみや・こうべさんのみや',
      },
      [ksjSource.id, ...new Set([cityMap, ...Object.values(operatorSources)].map(({ id }) => id))],
    ),
    stationIds: stations.map(({ id }) => id),
    coordinates: [135.19504, 34.6948],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '元町駅（JR・阪神）・旧居留地・大丸前駅',
        reason:
          'The next stations west. Underground passages lead towards them, but they are separate stations.',
      },
      {
        name: 'JR三ノ宮駅 新駅ビル・新バスターミナル（工事中）',
        reason:
          'Under construction. The city plan already draws them; they are not modelled until they open.',
      },
      {
        name: '三宮バスターミナル・ミント神戸・サンシティビル',
        reason: 'Bus terminal and shopping buildings beside the deck, outside this model.',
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
    '駅構内の模式図です。階表記はモデル内で統一しています。平面の位置・方位・壁・設備の形状は模式的で、距離は測れません。JR三ノ宮駅周辺は工事中で通路が変わることがあります。商業施設・バスターミナルと一部の出口は範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model with unified floor labels. Plan positions, directions, walls and equipment are schematic and cannot be measured. Works around JR Sannomiya may change the passages. Shops, bus terminals and some exits are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型采用统一楼层标号。平面位置、方位、墙体和设备均为示意，不能用来量距离。JR三宫站周边正在施工，通道可能改变。商店、巴士总站和部分出口不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const sannomiyaHub = { dataset: sannomiyaHubDataset, planNorth } as const;
