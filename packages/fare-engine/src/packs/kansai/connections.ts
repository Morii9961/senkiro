import type { FareRule, SkId, TicketType } from '@senkiro/contracts';
import type { TrackGraphIndex } from '@senkiro/domain-core';
import { fareRule, officialSource } from './sources.ts';

const hankyuSource = officialSource(
  'hankyu-metro-connection',
  '阪急電鉄・Osaka Metro',
  '相互乗り入れ区間の私鉄運賃',
  'https://subway.osakametro.co.jp/guide/fare/various_fares/mutual_price/price_sogo.php/1000',
);
const hankyuPaper = officialSource(
  'hankyu-connection-rules',
  '阪急電鉄',
  '連絡運輸等関連規則',
  'https://www.hankyu.co.jp/traveler/12_renraku.pdf',
);
const kyotoSource = officialSource(
  'kyoto-subway-connection-fares',
  '京都市交通局',
  '定期券以外の運賃（地下鉄）',
  'https://www.city.kyoto.lg.jp/kotsu/page/0000240757.html',
  '2026-11-10',
);
const hanshinSource = officialSource(
  'hanshin-kintetsu-connection',
  '阪神電気鉄道',
  '阪神線 連絡運輸取扱規則',
  'https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-contacttransportation.pdf',
  '2025-01-19',
);
const kyotoIc = officialSource(
  'kyoto-subway-connection-ic',
  '京都市交通局',
  '市政のあらまし 交通事業',
  'https://www2.city.kyoto.lg.jp/shikai/img/joho/kankobutsu/aramashi/R7/15.pdf#page=7',
);
const kintetsuIc = officialSource(
  'kintetsu-connection-ic',
  '近畿日本鉄道',
  'IC乗車券利用規程',
  'https://www.kintetsu.co.jp/gyoumu/ic/kitei.pdf?260108=#page=2',
);
export const kansaiConnectionSources = [
  hankyuSource,
  hankyuPaper,
  kyotoSource,
  kyotoIc,
  kintetsuIc,
  hanshinSource,
];

const rules = {
  hankyu: fareRule(
    'hankyu-metro-connection',
    'hankyu',
    'cross_company',
    hankyuSource,
    '阪急・Osaka Metro 天神橋筋六丁目 乗継割引',
    'Apply the two short-distance operator discounts on the published station pairs.',
    '2025-01-19',
  ),
  hankyuPaper: fareRule(
    'hankyu-metro-paper-connection',
    'hankyu',
    'cross_company',
    hankyuPaper,
    '阪急 連絡運輸等関連規則 第3条の2・大阪地下鉄',
    'Sum the verified ordinary fares on an eligible Hankyu–Metro through paper ticket.',
    '2025-01-19',
  ),
  takeda: fareRule(
    'kyoto-kintetsu-takeda-connection',
    'kyoto-subway',
    'cross_company',
    kyotoSource,
    '京都市交通局 地下鉄・近鉄連絡普通運賃（竹田駅経由）',
    'Use the applicable Kyoto Subway and Kintetsu ordinary connection discounts.',
    '2025-10-01',
  ),
  misasagi: fareRule(
    'kyoto-keihan-misasagi-connection',
    'kyoto-subway',
    'cross_company',
    kyotoSource,
    '京都市交通局 地下鉄・京阪電鉄大津線連絡普通運賃（御陵駅経由）',
    'Use the applicable Kyoto Subway and Keihan Otsu ordinary connection discounts.',
    '2025-10-01',
  ),
  namba: fareRule(
    'hanshin-kintetsu-namba-connection',
    'hanshin',
    'cross_company',
    hanshinSource,
    '阪神線 連絡運輸取扱規則 第7条・別表1第4号',
    'Sum the verified ordinary fares for an eligible Osaka-Namba through paper ticket.',
    '2025-01-19',
  ),
};
for (const rule of [rules.takeda, rules.misasagi]) {
  rule.provenance.sourceIds.push(kyotoIc.id);
}
rules.takeda.provenance.sourceIds.push(kintetsuIc.id);
export const kansaiConnectionRules = Object.values(rules);

type Portion = { operatorId: SkId<'operator'>; from: SkId<'station'>; to: SkId<'station'> };
interface Connection {
  rule: FareRule;
  discounts: ReadonlyMap<SkId<'operator'>, number>;
}

const hankyu = 'sk:operator:jp:hankyu';
const metro = 'sk:operator:jp:osaka-metro';
const subway = 'sk:operator:jp:kyoto-subway';
const kintetsu = 'sk:operator:jp:kintetsu';
const keihan = 'sk:operator:jp:keihan';
const hanshin = 'sk:operator:jp:hanshin';

function connection(rule: FareRule, discounts: [SkId<'operator'>, number][] = []): Connection {
  return { rule, discounts: new Map(discounts) };
}

export function kansaiConnection(
  first: Portion,
  second: Portion,
  ticketType: TicketType,
  date: string,
  graph: TrackGraphIndex,
): Connection | undefined {
  const portions = new Map([
    [first.operatorId, { endpoint: first.from, boundary: first.to }],
    [second.operatorId, { endpoint: second.to, boundary: second.from }],
  ]);
  const matches = (operator: SkId<'operator'>, station: string) =>
    portions.get(operator)?.boundary === `sk:station:kansai:${station}`;
  const end = (operator: SkId<'operator'>) => portions.get(operator)?.endpoint;
  const name = (operator: SkId<'operator'>) => {
    const id = end(operator);
    return id
      ? (graph
          .getStation(id)
          ?.names.ja?.split('（')[0]
          ?.replace(/^京都駅$/, '京都') ?? '')
      : '';
  };

  if (
    matches(hankyu, 'hankyu-tenjimbashisuji-rokuchome') &&
    matches(metro, 'osaka-metro-tenjimbashisuji-rokuchome') &&
    date >= '2025-01-19'
  ) {
    const hankyuEnd = name(hankyu);
    const metroEnd = name(metro);
    const metroDiscount = [
      '扇町',
      '南森町',
      '北浜',
      '堺筋本町',
      '野江内代',
      '都島',
      '中崎町',
      '東梅田',
      '中津',
      '梅田',
      '西梅田',
    ].includes(metroEnd);
    if (['柴島', '淡路'].includes(hankyuEnd) && metroDiscount) {
      return connection(rules.hankyu, [
        [hankyu, 10],
        [metro, 10],
      ]);
    }
    // The ordinary paper connection only covers the published sales range.
    if (
      ticketType === 'ordinary_paper' &&
      !['大阪梅田', '十三', '南方', '中津'].includes(hankyuEnd) &&
      ![
        '淀屋橋',
        '梅田',
        '中津',
        '西中島南方',
        '新大阪',
        '東三国',
        '江坂',
        '東梅田',
        '肥後橋',
        '西梅田',
        '野田阪神',
        '玉川',
      ].includes(metroEnd)
    ) {
      return connection(rules.hankyuPaper);
    }
  }

  if (
    matches(kintetsu, 'kintetsu-takeda') &&
    matches(subway, 'kyoto-subway-takeda') &&
    date >= '2025-10-01'
  ) {
    const nearby = ['九条', '十条', 'くいな橋'].includes(name(subway));
    const shortKintetsu = ['伏見', '近鉄丹波橋', '桃山御陵前'].includes(name(kintetsu));
    if (nearby && shortKintetsu) {
      return connection(rules.takeda, [
        [subway, 10],
        [kintetsu, 10],
      ]);
    }
    if ((nearby || name(subway) === '京都') && (shortKintetsu || name(kintetsu) === '向島')) {
      return connection(rules.takeda, [[subway, 10]]);
    }
    if (
      [
        '伏見',
        '近鉄丹波橋',
        '桃山御陵前',
        '向島',
        '小倉',
        '伊勢田',
        '大久保',
        '久津川',
        '寺田',
        '富野荘',
        '新田辺',
        '興戸',
        '三山木',
        '近鉄宮津',
        '狛田',
        '新祝園',
        '木津川台',
        '山田川',
        '高の原',
        '平城',
        '大和西大寺',
        '菖蒲池',
        '学園前',
        '富雄',
        '東生駒',
        '生駒',
        '新大宮',
        '近鉄奈良',
      ].includes(name(kintetsu))
    ) {
      return connection(rules.takeda);
    }
  }

  if (
    matches(keihan, 'keihan-misasagi') &&
    matches(subway, 'kyoto-subway-misasagi') &&
    date >= '2025-10-01'
  ) {
    const shortKeihan = ['京阪山科', '四宮', '追分', '大谷'].includes(name(keihan));
    const fartherKeihan = ['上栄町', 'びわ湖浜大津'].includes(name(keihan));
    if (['東山', '蹴上'].includes(name(subway)) && shortKeihan) {
      return connection(rules.misasagi, [
        [subway, 60],
        [keihan, 30],
      ]);
    }
    if (
      (name(subway) === '三条京阪' && (shortKeihan || fartherKeihan)) ||
      (['東山', '蹴上'].includes(name(subway)) && fartherKeihan)
    ) {
      return connection(rules.misasagi, [
        [subway, 50],
        [keihan, 20],
      ]);
    }
  }

  if (
    matches(hanshin, 'hanshin-osaka-namba') &&
    matches(kintetsu, 'kintetsu-osaka-namba') &&
    ticketType === 'ordinary_paper' &&
    date >= '2025-01-19' &&
    end(hanshin) !== 'sk:station:kansai:hanshin-osaka-umeda'
  ) {
    const kintetsuEnd = end(kintetsu);
    const lines = kintetsuEnd ? graph.getStation(kintetsuEnd)?.railLineIds : undefined;
    if (
      lines?.some((id) => /^sk:line:kansai:kintetsu-(namba|nara|osaka)$/.test(id)) ||
      ['高の原', '平城'].includes(name(kintetsu))
    ) {
      return connection(rules.namba);
    }
  }

  return undefined;
}
