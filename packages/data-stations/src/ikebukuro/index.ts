import type { StationHubDataset } from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import { jrEastParts } from './jr-east.ts';
import { levels } from './levels.ts';
import { metroParts } from './metro.ts';
import { publicSectors } from './public.ts';
import { lines, operators, stations } from './registry.ts';
import { seibuParts } from './seibu.ts';
import {
  complexId,
  entity,
  externalLinks,
  jrMap,
  ksjSource,
  metroMap,
  seibuMap,
  sources,
  tobuMap,
  wardOrCity,
} from './sources.ts';
import { tobuParts } from './tobu.ts';

const sectors = [jrEastParts, tobuParts, seibuParts, metroParts, ...publicSectors];

/** North is towards Ueno and Akabane; the West Exits are on the z− side and the East Exits on z+. */
const planNorth = 'x+';

export const ikebukuroHubDataset: StationHubDataset = {
  complex: {
    ...entity(
      complexId,
      { ...names('池袋駅', 'Ikebukuro Station', '池袋站'), ja_kana: 'いけぶくろ' },
      [ksjSource.id, jrMap.id, tobuMap.id, seibuMap.id, metroMap.id],
    ),
    stationIds: stations.map(({ id }) => id),
    coordinates: [139.71107, 35.7294],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '東池袋駅（有楽町線）・北池袋駅（東武東上線）',
        reason: 'Different stations with similar names. No station plan draws a way to them.',
      },
      {
        name: '東武百貨店・西武百貨店・ルミネ・エソラ・PARCO・東武ホープセンター',
        reason:
          'Shops around the passages, with their own stairs, lifts and basement ways. Only what a station plan draws as part of the station is modelled; the stairs down to PARCO B2F at the East Exit (North) are not.',
      },
      {
        name: 'バスターミナル・タクシーのりば・駅前広場',
        reason:
          'Street-level areas outside the station plans. Each exit ends on its own patch of street.',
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
    '駅構内の模式図です。平面の位置・壁・設備の形状は模式的で、距離は測れません。副都心線ホームの上の中二階は、構内図では B2F と書かれていますが、ここでは MB2F と表記しています。商業施設とバスのりばは範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model. Plan positions, walls and equipment are schematic and cannot be measured. The mezzanine above the Fukutoshin Line platform is printed B2F on the plan and called MB2F here. Shops and bus stops are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型。平面位置、墙体和设备均为示意，不能用来量距离。副都心线站台上方的夹层在官方图上标 B2F，本模型写作 MB2F。商场和巴士站不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
};

export const ikebukuroHub = { dataset: ikebukuroHubDataset, planNorth } as const;
