import type { StationHubDataset } from '@senkiro/contracts';
import { names } from '../hub-kit/hub-builder.ts';
import { jrEast, jrEastLines, jrEastOperator, jrEastStation } from './jr-east.ts';
import { keikyu } from './keikyu.ts';
import { levels } from './levels.ts';
import { publicWays } from './public.ts';
import { jrCentral, jrCentralLine, jrCentralOperator, jrCentralStation } from './shinkansen.ts';
import {
  complexId,
  entity,
  jrCentralMap,
  jrLinks,
  jrMap,
  jrSources,
  ksjSource,
  wardOrCity,
} from './sources.ts';

const sectors = [jrEast, jrCentral, ...keikyu.sectors, publicWays];
const stations = [jrEastStation, jrCentralStation, keikyu.station];

/** The platforms run north–south, Tokyo side towards x+. */
const planNorth = 'x+';

export const shinagawaHubDataset: StationHubDataset = {
  complex: {
    ...entity(
      complexId,
      { ...names('品川駅', 'Shinagawa Station', '品川站'), ja_kana: 'しながわ' },
      [ksjSource.id, jrMap.id, jrCentralMap.id, ...keikyu.station.provenance.sourceIds.slice(1)],
    ),
    stationIds: stations.map(({ id }) => id),
    coordinates: [139.73844, 35.62927],
    wardOrCity,
    explicitlyExcluded: [
      {
        name: '高輪ゲートウェイ駅・北品川駅・泉岳寺駅',
        reason: 'The next stations. Kita-Shinagawa is a Keikyu station of its own.',
      },
      {
        name: 'エキュート品川・アトレ品川・ウィング高輪',
        reason:
          'Shops in and beside the station. Only the ways through the concourse are modelled.',
      },
      {
        name: 'リニア中央新幹線 品川駅・東京メトロ南北線 品川駅',
        reason: 'Under construction or planned, and not on any current station plan.',
      },
      {
        name: '京急 地平化後のホーム',
        reason: 'Planned. The elevated station in use today is modelled.',
      },
    ],
  },
  operators: [jrEastOperator, jrCentralOperator, keikyu.operator],
  lines: [...jrEastLines, jrCentralLine, ...keikyu.lines],
  stations,
  levels: [...levels, ...keikyu.levels],
  places: sectors.flatMap(({ places }) => places),
  links: sectors.flatMap(({ links }) => links),
  externalLinks: [...jrLinks, ...keikyu.externalLinks],
  sources: [...jrSources, ...keikyu.sources],
  disclaimer: names(
    '駅構内の模式図です。平面の位置・壁・設備の形状は模式的で、距離は測れません。京急線のホームと跨線橋には公式の階表記がないため、モデル内の名前で示しています。商業施設と工事中の区画は範囲外です。最新の通行・段差情報は各事業者にご確認ください。',
    'Schematic station model. Plan positions, walls and equipment are schematic and cannot be measured. The Keikyu platforms and footbridge have no official floor label, so the model names them itself. Shops and construction areas are outside the model. Check current access and step-free details with each operator.',
    '站内示意模型。平面位置、墙体和设备均为示意，不能用来量距离。京急站台和天桥没有官方层号，这里用模型自己的名称表示。商场和施工区域不在模型内。最新通行及无台阶信息请向各运营方确认。',
  ),
  planNorth,
  paidAreaWays: keikyu.paidAreaWays,
};

export const shinagawaHub = { dataset: shinagawaHubDataset, planNorth } as const;
