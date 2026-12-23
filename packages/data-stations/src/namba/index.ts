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
import { jrWest } from './jr-west.ts';
import { kintetsuHanshin } from './kintetsu-hanshin.ts';
import { levels } from './levels.ts';
import { nankai } from './nankai.ts';
import { osakaMetro } from './osaka-metro.ts';
import { passages } from './public.ts';
import {
  cityMap,
  complexId,
  entity,
  externalLinks,
  ksjSource,
  type NambaOperator,
  operatorId,
  operatorSources,
  sources,
  stationIds,
  wardOrCity,
} from './sources.ts';

const sectors = [osakaMetro, kintetsuHanshin, jrWest, nankai, passages];

function operator(
  slug: NambaOperator,
  label: LocalizedNames,
  category: Operator['category'],
  brandColor: string,
): Operator {
  return {
    ...entity(operatorId(slug), label, [operatorSources[slug].id]),
    category,
    brandColor,
    coverageStatus: 'partial',
    coverageNotes: 'Namba only.',
  };
}

const operators = [
  operator('osaka-metro', names('Osaka Metro', 'Osaka Metro', '大阪地铁'), 'metro', '#0099d9'),
  operator('kintetsu', names('近畿日本鉄道', 'Kintetsu Railway', '近铁电铁'), 'private', '#b81d24'),
  operator(
    'hanshin',
    names('阪神電気鉄道', 'Hanshin Electric Railway', '阪神电气铁道'),
    'private',
    '#1c3f94',
  ),
  operator('jr-west', names('JR西日本', 'JR West', 'JR西日本'), 'jr', '#0072bc'),
  operator(
    'nankai',
    names('南海電気鉄道', 'Nankai Electric Railway', '南海电气铁道'),
    'private',
    '#00508f',
  ),
];

function line(
  id: SkId<'line'>,
  owner: NambaOperator,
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
    stationIds: [stationIds[owner]],
    coverageStatus: 'partial',
  };
}

/** IDs, names and colours of the first six follow the Kansai registry. */
const lines = [
  line(
    'sk:line:kansai:osaka-metro-midosuji',
    'osaka-metro',
    names('御堂筋線', 'Midosuji Line', '御堂筋线'),
    '#c92136',
    'M',
    'metro',
  ),
  line(
    'sk:line:kansai:osaka-metro-yotsubashi',
    'osaka-metro',
    names('四つ橋線', 'Yotsubashi Line', '四桥线'),
    '#006bac',
    'Y',
    'metro',
  ),
  line(
    'sk:line:kansai:osaka-metro-sennichimae',
    'osaka-metro',
    names('千日前線', 'Sennichimae Line', '千日前线'),
    '#e56db1',
    'S',
    'metro',
  ),
  line(
    'sk:line:kansai:kintetsu-namba',
    'kintetsu',
    names('近鉄難波線', 'Kintetsu Namba Line', '近铁难波线'),
    '#b81d24',
    'A',
    'private',
  ),
  line(
    'sk:line:kansai:hanshin-namba',
    'hanshin',
    names('阪神なんば線', 'Hanshin Namba Line', '阪神难波线'),
    '#e85d04',
    'HS',
    'private',
  ),
  line(
    'sk:line:kansai:jr-west-yamatoji',
    'jr-west',
    names('大和路線', 'Yamatoji Line', '大和路线'),
    '#00834a',
    'Q',
    'trunk',
  ),
  line(
    'sk:line:jp:ksj-fbd393afc0',
    'nankai',
    names('南海本線', 'Nankai Line', '南海本线'),
    '#1e6bae',
    'NK',
    'private',
  ),
  line(
    'sk:line:jp:ksj-ab14f6ce36',
    'nankai',
    names('空港線', 'Airport Line', '机场线'),
    '#a27cb0',
    'NK',
    'private',
  ),
  line(
    'sk:line:jp:ksj-c22da2867a',
    'nankai',
    names('高野線', 'Koya Line', '高野线'),
    '#33974d',
    'NK',
    'private',
  ),
];

function station(
  owner: NambaOperator,
  label: LocalizedNames,
  ksj: string,
  ksjGroup: string,
  coordinates: LonLat,
  stationCode: string,
  ward: string,
): Station {
  const id = stationIds[owner];
  return {
    ...entity(id, label, [ksjSource.id, operatorSources[owner].id]),
    externalIds: { ksj, ksjGroup },
    operatorId: operatorId(owner),
    railLineIds: lines.filter((entry) => entry.stationIds.includes(id)).map((entry) => entry.id),
    stationComplexId: complexId,
    stationCode,
    coordinates,
    municipalityCode: null,
    wardOrCity: ward,
    fareZoneTags: [],
  };
}

const stations = [
  station(
    'osaka-metro',
    names('なんば駅（Osaka Metro）', 'Namba Station (Osaka Metro)', '难波站（大阪地铁）'),
    '007305,007320,007322',
    '007305',
    [135.49925, 34.66722],
    'M20',
    '大阪市中央区',
  ),
  station(
    'kintetsu',
    names('大阪難波駅（近鉄）', 'Osaka-Namba Station (Kintetsu)', '大阪难波站（近铁）'),
    '007309',
    '007308',
    [135.4991, 34.66704],
    'A01',
    '大阪市中央区',
  ),
  station(
    'hanshin',
    names('大阪難波駅（阪神）', 'Osaka-Namba Station (Hanshin)', '大阪难波站（阪神）'),
    '007308',
    '007308',
    [135.4991, 34.66704],
    'HS-41',
    '大阪市中央区',
  ),
  station(
    'jr-west',
    names('JR難波駅', 'JR Namba Station', 'JR难波站'),
    '007321',
    '007321',
    [135.49529, 34.66637],
    'JR-Q17',
    '大阪市浪速区',
  ),
  station(
    'nankai',
    names('難波駅（南海）', 'Namba Station (Nankai)', '难波站（南海）'),
    '007356',
    '007356',
    [135.50235, 34.66299],
    'NK01',
    '大阪市中央区',
  ),
];

/** North, towards Dotonbori, is z−; the Midosuji Line runs along z. */
const planNorth = 'z-';

export const nambaHubDataset: StationHubDataset = {
  complex: {
    ...entity(
      complexId,
      {
        ...names('大阪難波・なんば', 'Osaka-Namba / Namba', '大阪难波·难波'),
        ja_kana: 'おおさかなんば・なんば',
      },
      [ksjSource.id, cityMap.id, ...Object.values(operatorSources).map(({ id }) => id)].filter(
        (id, index, all) => all.indexOf(id) === index,
      ),
    ),
    stationIds: stations.map(({ id }) => id),
    coordinates: [135.49925, 34.66722],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '日本橋駅（Osaka Metro）・近鉄日本橋駅',
        reason:
          'The next stations east. Namba Walk continues to them, but they are separate stations and only its western half is modelled.',
      },
      {
        name: '桜川駅（Osaka Metro・阪神）・汐見橋駅（南海）',
        reason: 'The next stations west. They do not share a concourse with Namba.',
      },
      {
        name: 'なにわ筋線（工事中）',
        reason: 'Under construction; the works keep exit 26-D closed. Not modelled until it opens.',
      },
      {
        name: 'OCATバスターミナル・なんば高速バスターミナル',
        reason: 'Bus terminals above JR Namba and Nankai Namba, outside this model.',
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
    '駅構内の模式図です。階表記はモデル内で統一しています。平面の位置・壁・設備の形状は模式的で、距離は測れません。商業施設・地下街の店舗・バスターミナルと一部の出口は範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model with unified floor labels. Plan positions, walls and equipment are schematic and cannot be measured. Shops, bus terminals and some exits are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型采用统一楼层标号。平面位置、墙体和设备均为示意，不能用来量距离。商店、巴士总站和部分出口不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const nambaHub = { dataset: nambaHubDataset, planNorth } as const;
