import type { SkId, SourceRecord, TrackGraph } from '@senkiro/contracts';

const RETRIEVED_AT = '2026-12-01';

function officialNameSource(
  id: SkId<'source'>,
  title: string,
  publisher: string,
  url: string,
  notes: string,
): SourceRecord & { readonly id: SkId<'source'> } {
  return {
    id,
    title,
    publisher,
    url,
    retrievedAt: RETRIEVED_AT,
    sourceDate: null,
    license: 'Official operator publication. Factual station names only.',
    licenseUrl: null,
    commercialUse: 'conditional',
    redistribution: 'no',
    shareAlike: false,
    attributionText: `${publisher} ${title}`,
    notes,
  };
}

const source = {
  jrWestEki: officialNameSource(
    'sk:source:kansai:station-names-jr-west-eki',
    'JRおでかけネット 駅情報',
    'JR西日本',
    'https://www.jr-odekake.net/railroad/eki/',
    'Verified station hiragana reading (ekiSignBox__furigana) and romanized English station name (ekiSignBox__romanization) on eki.jr-odekake.net.',
  ),
  jrWestScMap: officialNameSource(
    'sk:source:kansai:station-names-jr-west-sc-map',
    'JR线 路线图（简体中文・京阪神地区）',
    'JR西日本',
    'https://www.westjr.co.jp/global/sc/timetable/pdf/ubn_sc.pdf',
    'Verified official Simplified Chinese station names and Urban Network English labels.',
  ),
  hankyuJa: officialNameSource(
    'sk:source:kansai:station-names-hankyu-ja',
    '路線・駅情報（各駅ページ見出し・よみがな）',
    '阪急電鉄',
    'https://www.hankyu.co.jp/station/kyoto/index.html',
    'Verified official hiragana reading on each Hankyu /station/<slug>.html header.',
  ),
  hankyuEn: officialNameSource(
    'sk:source:kansai:station-names-hankyu-en',
    'Lines and Stations (English)',
    '阪急電鉄',
    'https://www.hankyu.co.jp/en/station/index.html',
    'Verified official English station names.',
  ),
  hankyuCh: officialNameSource(
    'sk:source:kansai:station-names-hankyu-ch',
    '路线・车站（简体中文）',
    '阪急電鉄',
    'https://www.hankyu.co.jp/ch/station/index.html',
    'Verified official Simplified Chinese station names.',
  ),
  keihanStation: officialNameSource(
    'sk:source:kansai:station-names-keihan-station',
    '各駅情報（ふりがな・ローマ字）・営業キロ程',
    '京阪電気鉄道',
    'https://www.keihan.co.jp/traffic/station/',
    'Verified official hiragana readings and English romanization on /traffic/station/<id>/info.html and kirotei.html.',
  ),
  keihanCnMap: officialNameSource(
    'sk:source:kansai:station-names-keihan-cn-map',
    '路线图・停靠车站（简体中文）',
    '京阪電気鉄道',
    'https://www.keihan.co.jp/travel/cn/pdf/trains/information-for-travelers/routemap_and_stations.pdf',
    'Verified official Simplified Chinese station names across Keihan Main, Oto, Nakanoshima, and Keishin lines.',
  ),
  kintetsuJa: officialNameSource(
    'sk:source:kansai:station-names-kintetsu-ja',
    '路線図・駅情報（駅名・よみがな）',
    '近畿日本鉄道',
    'https://www.kintetsu.co.jp/station/',
    'Verified official hiragana station readings.',
  ),
  kintetsuEn: officialNameSource(
    'sk:source:kansai:station-names-kintetsu-en',
    'Timetable Station Stop Lists (English)',
    '近畿日本鉄道',
    'https://eki.kintetsu.co.jp/english/T1',
    'Verified official English station names on Kintetsu Nara and Kyoto line local stop pages.',
  ),
  kintetsuZh: officialNameSource(
    'sk:source:kansai:station-names-kintetsu-zh',
    '列车时刻表停车站（简体中文）',
    '近畿日本鉄道',
    'https://eki.kintetsu.co.jp/chinese-kan/T1',
    'Verified official Simplified Chinese station names on Kintetsu Nara and Kyoto line local stop pages.',
  ),
  hanshinStops: officialNameSource(
    'sk:source:kansai:station-names-hanshin-stops',
    '停車駅のご案内（日英路線図）',
    '阪神電気鉄道',
    'https://www.hanshin.co.jp/station/pdf/stopstation.pdf',
    'Verified official English station names including Naruo-Mukogawajoshidai-Mae.',
  ),
  hanshinEn: officialNameSource(
    'sk:source:kansai:station-names-hanshin-en',
    'Route Map (English)',
    '阪神電気鉄道',
    'https://www.hanshin.co.jp/global/en/pdf/map.pdf',
    'Verified official English station names across Hanshin Main and Namba lines.',
  ),
  hanshinCin: officialNameSource(
    'sk:source:kansai:station-names-hanshin-cin',
    '路线图（简体中文）',
    '阪神電気鉄道',
    'https://www.hanshin.co.jp/global/cin/pdf/map.pdf',
    'Verified official Simplified Chinese station names (Naruo-Mukogawajoshidai-Mae excluded where pre-2019 label remains).',
  ),
  kyotoJaEn: officialNameSource(
    'sk:source:kansai:station-names-kyoto-ja-en',
    '地下鉄路線案内（ひらがな・英語表記）',
    '京都市交通局',
    'https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/tika/tika_route_info.html',
    'Verified official hiragana readings and English names for Karasuma and Tozai line stations.',
  ),
  kyotoSc: officialNameSource(
    'sk:source:kansai:station-names-kyoto-sc',
    '地铁所需时间（简体中文站名）',
    '京都市交通局',
    'https://www2.city.kyoto.lg.jp/kotsu/webguide/sc/tika/travel_time.html',
    'Verified official Simplified Chinese station names in Kyoto Municipal Subway selector.',
  ),
  osakaMetroJa: officialNameSource(
    'sk:source:kansai:station-names-osaka-metro-ja',
    '路線情報（各駅情報）',
    'Osaka Metro',
    'https://subway.osakametro.co.jp/station_guide/',
    'Verified official hiragana notation printed directly on station guide list (Abiko, Nakamozu).',
  ),
  osakaMetroEn: officialNameSource(
    'sk:source:kansai:station-names-osaka-metro-en',
    'Routes and Stations (English)',
    'Osaka Metro',
    'https://subway.osakametro.co.jp/en/station_guide/',
    'Verified official English station names.',
  ),
  osakaMetroCn: officialNameSource(
    'sk:source:kansai:station-names-osaka-metro-cn',
    '路线信息（各站信息・简体中文）',
    'Osaka Metro',
    'https://subway.osakametro.co.jp/cn/station_guide/',
    'Verified official Simplified Chinese station names.',
  ),
} as const;

export const KANSAI_STATION_NAME_SOURCES: readonly SourceRecord[] = Object.values(source);

export interface StationNameEntry {
  readonly ja_kana?: string;
  readonly en?: string;
  readonly zh?: string;
  readonly sourceIds: readonly SkId<'source'>[];
}

export const KANSAI_COVERAGE_STATION_NAMES: Readonly<Record<SkId<'station'>, StationNameEntry>> = {
  // kyoto (25)
  // 国際会館
  'sk:station:kansai:kyoto-subway-ksj-005791': {
    ja_kana: 'こくさいかいかん',
    en: 'Kokusaikaikan',
    zh: '国际会馆',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 松ヶ崎
  'sk:station:kansai:kyoto-subway-ksj-005827': {
    ja_kana: 'まつがさき',
    en: 'Matsugasaki',
    zh: '松崎',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 北山
  'sk:station:kansai:kyoto-subway-ksj-005829': {
    ja_kana: 'きたやま',
    en: 'Kitayama',
    zh: '北山',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 北大路
  'sk:station:kansai:kyoto-subway-ksj-005845': {
    ja_kana: 'きたおおじ',
    en: 'Kitaoji',
    zh: '北大路',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 鞍馬口
  'sk:station:kansai:kyoto-subway-ksj-005863': {
    ja_kana: 'くらまぐち',
    en: 'Kuramaguchi',
    zh: '鞍马口',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 今出川
  'sk:station:kansai:kyoto-subway-ksj-005877': {
    ja_kana: 'いまでがわ',
    en: 'Imadegawa',
    zh: '今出川',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 丸太町
  'sk:station:kansai:kyoto-subway-ksj-005929': {
    ja_kana: 'まるたまち',
    en: 'Marutamachi',
    zh: '丸太町',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 二条
  'sk:station:kansai:kyoto-subway-ksj-005949': {
    ja_kana: 'にじょう',
    en: 'Nijo',
    zh: '二条',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 二条城前
  'sk:station:kansai:kyoto-subway-ksj-005950': {
    ja_kana: 'にじょうじょうまえ',
    en: 'Nijojo-mae',
    zh: '二条城前',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 西大路御池
  'sk:station:kansai:kyoto-subway-ksj-005957': {
    ja_kana: 'にしおおじおいけ',
    en: 'Nishioji Oike',
    zh: '西大路御池',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 太秦天神川
  'sk:station:kansai:kyoto-subway-ksj-005959': {
    ja_kana: 'うずまさてんじんがわ',
    en: 'Uzumasa Tenjingawa',
    zh: '太秦天神川',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 京都市役所前
  'sk:station:kansai:kyoto-subway-ksj-005960': {
    ja_kana: 'きょうとしやくしょまえ',
    en: 'Kyoto Shiyakusho-mae',
    zh: '京都市役所前',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 烏丸御池
  'sk:station:kansai:kyoto-subway-ksj-005962': {
    ja_kana: 'からすまおいけ',
    en: 'Karasuma Oike',
    zh: '乌丸御池',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 東山
  'sk:station:kansai:kyoto-subway-ksj-005969': {
    ja_kana: 'ひがしやま',
    en: 'Higashiyama',
    zh: '东山',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 蹴上
  'sk:station:kansai:kyoto-subway-ksj-005978': {
    ja_kana: 'けあげ',
    en: 'Keage',
    zh: '蹴上',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 五条
  'sk:station:kansai:kyoto-subway-ksj-006029': {
    ja_kana: 'ごじょう',
    en: 'Gojo',
    zh: '五条',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 東野
  'sk:station:kansai:kyoto-subway-ksj-006091': {
    ja_kana: 'ひがしの',
    en: 'Higashino',
    zh: '东野',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 九条
  'sk:station:kansai:kyoto-subway-ksj-006102': {
    ja_kana: 'くじょう',
    en: 'Kujo',
    zh: '九条',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 椥辻
  'sk:station:kansai:kyoto-subway-ksj-006125': {
    ja_kana: 'なぎつじ',
    en: 'Nagitsuji',
    zh: '椥辻',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 十条
  'sk:station:kansai:kyoto-subway-ksj-006126': {
    ja_kana: 'じゅうじょう',
    en: 'Jujo',
    zh: '十条',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // くいな橋
  'sk:station:kansai:kyoto-subway-ksj-006157': {
    ja_kana: 'くいなばし',
    en: 'Kuinabashi',
    zh: '水鸡桥',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 小野
  'sk:station:kansai:kyoto-subway-ksj-006162': {
    ja_kana: 'おの',
    en: 'Ono',
    zh: '小野',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 醍醐
  'sk:station:kansai:kyoto-subway-ksj-006192': {
    ja_kana: 'だいご',
    en: 'Daigo',
    zh: '醍醐',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 石田
  'sk:station:kansai:kyoto-subway-ksj-006212': {
    ja_kana: 'いしだ',
    en: 'Ishida',
    zh: '石田',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // 六地蔵
  'sk:station:kansai:kyoto-subway-ksj-006224': {
    ja_kana: 'ろくじぞう',
    en: 'Rokujizo',
    zh: '六地藏',
    sourceIds: [source.kyotoJaEn.id, source.kyotoSc.id],
  },
  // hankyu (45)
  // 大宮
  'sk:station:kansai:hankyu-ksj-005995': {
    ja_kana: 'おおみや',
    en: 'Omiya',
    zh: '大宫',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 西院
  'sk:station:kansai:hankyu-ksj-005996': {
    ja_kana: 'さいいん',
    en: 'Saiin',
    zh: '西院',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 西京極
  'sk:station:kansai:hankyu-ksj-006045': {
    ja_kana: 'にしきょうごく',
    en: 'Nishikyogoku',
    zh: '西京极',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 桂
  'sk:station:kansai:hankyu-ksj-006103': {
    ja_kana: 'かつら',
    en: 'Katsura',
    zh: '桂',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 洛西口
  'sk:station:kansai:hankyu-ksj-006156': {
    ja_kana: 'らくさいぐち',
    en: 'Rakusaiguchi',
    zh: '洛西口',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 東向日
  'sk:station:kansai:hankyu-ksj-006180': {
    ja_kana: 'ひがしむこう',
    en: 'Higashi-muko',
    zh: '东向日',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 西向日
  'sk:station:kansai:hankyu-ksj-006216': {
    ja_kana: 'にしむこう',
    en: 'Nishi-muko',
    zh: '西向日',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 長岡天神
  'sk:station:kansai:hankyu-ksj-006253': {
    ja_kana: 'ながおかてんじん',
    en: 'Nagaoka-tenjin',
    zh: '长冈天神',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 西山天王山
  'sk:station:kansai:hankyu-ksj-006279': {
    ja_kana: 'にしやまてんのうざん',
    en: 'Nishiyama-tennozan',
    zh: '西山天王山',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 大山崎
  'sk:station:kansai:hankyu-ksj-006330': {
    ja_kana: 'おおやまざき',
    en: 'Oyamazaki',
    zh: '大山崎',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 水無瀬
  'sk:station:kansai:hankyu-ksj-006369': {
    ja_kana: 'みなせ',
    en: 'Minase',
    zh: '水无濑',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 上牧
  'sk:station:kansai:hankyu-ksj-006383': {
    ja_kana: 'かんまき',
    en: 'Kammaki',
    zh: '上牧',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 高槻市
  'sk:station:kansai:hankyu-ksj-006440': {
    ja_kana: 'たかつきし',
    en: 'Takatsuki-shi',
    zh: '高槻市',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 富田
  'sk:station:kansai:hankyu-ksj-006475': {
    ja_kana: 'とんだ',
    en: 'Tonda',
    zh: '富田',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 総持寺
  'sk:station:kansai:hankyu-ksj-006508': {
    ja_kana: 'そうじじ',
    en: 'Sojiji',
    zh: '总持寺',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 北千里
  'sk:station:kansai:hankyu-ksj-006543': {
    ja_kana: 'きたせんり',
    en: 'Kita-senri',
    zh: '北千里',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 茨木市
  'sk:station:kansai:hankyu-ksj-006562': {
    ja_kana: 'いばらきし',
    en: 'Ibaraki-shi',
    zh: '茨木市',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 山田
  'sk:station:kansai:hankyu-ksj-006604': {
    ja_kana: 'やまだ',
    en: 'Yamada',
    zh: '山田',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 南茨木
  'sk:station:kansai:hankyu-ksj-006612': {
    ja_kana: 'みなみいばらき',
    en: 'Minami-ibaraki',
    zh: '南茨木',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 南千里
  'sk:station:kansai:hankyu-ksj-006668': {
    ja_kana: 'みなみせんり',
    en: 'Minami-senri',
    zh: '南千里',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 摂津市
  'sk:station:kansai:hankyu-ksj-006695': {
    ja_kana: 'せっつし',
    en: 'Settsu-shi',
    zh: '摄津市',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 千里山
  'sk:station:kansai:hankyu-ksj-006716': {
    ja_kana: 'せんりやま',
    en: 'Senriyama',
    zh: '千里山',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 正雀
  'sk:station:kansai:hankyu-ksj-006726': {
    ja_kana: 'しょうじゃく',
    en: 'Shojaku',
    zh: '正雀',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 関大前
  'sk:station:kansai:hankyu-ksj-006740': {
    ja_kana: 'かんだいまえ',
    en: 'Kandai-mae',
    zh: '关大前',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 豊津
  'sk:station:kansai:hankyu-ksj-006772': {
    ja_kana: 'とよつ',
    en: 'Toyotsu',
    zh: '丰津',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 吹田
  'sk:station:kansai:hankyu-ksj-006798': {
    ja_kana: 'すいた',
    en: 'Suita',
    zh: '吹田',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 相川
  'sk:station:kansai:hankyu-ksj-006807': {
    ja_kana: 'あいかわ',
    en: 'Aikawa',
    zh: '相川',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 塚口
  'sk:station:kansai:hankyu-ksj-006820': {
    ja_kana: 'つかぐち',
    en: 'Tsukaguchi',
    zh: '冢口',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 園田
  'sk:station:kansai:hankyu-ksj-006826': {
    ja_kana: 'そのだ',
    en: 'Sonoda',
    zh: '园田',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 武庫之荘
  'sk:station:kansai:hankyu-ksj-006828': {
    ja_kana: 'むこのそう',
    en: 'Mukonoso',
    zh: '武库之庄',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 上新庄
  'sk:station:kansai:hankyu-ksj-006833': {
    ja_kana: 'かみしんじょう',
    en: 'Kami-shinjo',
    zh: '上新庄',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 下新庄
  'sk:station:kansai:hankyu-ksj-006849': {
    ja_kana: 'しもしんじょう',
    en: 'Shimo-shinjo',
    zh: '下新庄',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 西宮北口
  'sk:station:kansai:hankyu-ksj-006852': {
    ja_kana: 'にしのみやきたぐち',
    en: 'Nishinomiya-kitaguchi',
    zh: '西宫北口',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 夙川
  'sk:station:kansai:hankyu-ksj-006862': {
    ja_kana: 'しゅくがわ',
    en: 'Shukugawa',
    zh: '夙川',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 芦屋川
  'sk:station:kansai:hankyu-ksj-006895': {
    ja_kana: 'あしやがわ',
    en: 'Ashiyagawa',
    zh: '芦屋川',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 神崎川
  'sk:station:kansai:hankyu-ksj-006916': {
    ja_kana: 'かんざきがわ',
    en: 'Kanzakigawa',
    zh: '神崎川',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 崇禅寺
  'sk:station:kansai:hankyu-ksj-006924': {
    ja_kana: 'そうぜんじ',
    en: 'Sozenji',
    zh: '崇禅寺',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 岡本
  'sk:station:kansai:hankyu-ksj-006930': {
    ja_kana: 'おかもと',
    en: 'Okamoto',
    zh: '冈本',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 柴島
  'sk:station:kansai:hankyu-ksj-006931': {
    ja_kana: 'くにじま',
    en: 'Kunijima',
    zh: '柴岛',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 南方
  'sk:station:kansai:hankyu-ksj-006948': {
    ja_kana: 'みなみかた',
    en: 'Minamikata',
    zh: '南方',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 御影
  'sk:station:kansai:hankyu-ksj-006951': {
    ja_kana: 'みかげ',
    en: 'Mikage',
    zh: '御影',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 六甲
  'sk:station:kansai:hankyu-ksj-006976': {
    ja_kana: 'ろっこう',
    en: 'Rokko',
    zh: '六甲',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 王子公園
  'sk:station:kansai:hankyu-ksj-007024': {
    ja_kana: 'おうじこうえん',
    en: 'Oji-koen',
    zh: '王子公园',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 中津
  'sk:station:kansai:hankyu-ksj-007026': {
    ja_kana: 'なかつ',
    en: 'Nakatsu',
    zh: '中津',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // 春日野道
  'sk:station:kansai:hankyu-ksj-007067': {
    ja_kana: 'かすがのみち',
    en: 'Kasuganomichi',
    zh: '春日野道',
    sourceIds: [source.hankyuJa.id, source.hankyuEn.id, source.hankyuCh.id],
  },
  // kintetsu (45)
  // 東寺
  'sk:station:kansai:kintetsu-ksj-006099': {
    ja_kana: 'とうじ',
    en: 'Toji',
    zh: '东寺',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 十条
  'sk:station:kansai:kintetsu-ksj-006120': {
    ja_kana: 'じゅうじょう',
    en: 'Jujo',
    zh: '十条',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 上鳥羽口
  'sk:station:kansai:kintetsu-ksj-006149': {
    ja_kana: 'かみとばぐち',
    en: 'Kamitobaguchi',
    zh: '上鸟羽口',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 伏見
  'sk:station:kansai:kintetsu-ksj-006203': {
    ja_kana: 'ふしみ',
    en: 'Fushimi',
    zh: '伏见',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 近鉄丹波橋
  'sk:station:kansai:kintetsu-ksj-006219': {
    ja_kana: 'きんてつたんばばし',
    en: 'Kintetsu-Tambabashi',
    zh: '近铁丹波桥',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 桃山御陵前
  'sk:station:kansai:kintetsu-ksj-006225': {
    ja_kana: 'ももやまごりょうまえ',
    en: 'Momoyamagoryomae',
    zh: '桃山御陵前',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 向島
  'sk:station:kansai:kintetsu-ksj-006275': {
    ja_kana: 'むかいじま',
    en: 'Mukaijima',
    zh: '向岛',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 小倉
  'sk:station:kansai:kintetsu-ksj-006324': {
    ja_kana: 'おぐら',
    en: 'Ogura',
    zh: '小仓',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 伊勢田
  'sk:station:kansai:kintetsu-ksj-006355': {
    ja_kana: 'いせだ',
    en: 'Iseda',
    zh: '伊势田',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 大久保
  'sk:station:kansai:kintetsu-ksj-006378': {
    ja_kana: 'おおくぼ',
    en: 'Okubo',
    zh: '大久保',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 久津川
  'sk:station:kansai:kintetsu-ksj-006400': {
    ja_kana: 'くつかわ',
    en: 'Kutsukawa',
    zh: '久津川',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 寺田
  'sk:station:kansai:kintetsu-ksj-006431': {
    ja_kana: 'てらだ',
    en: 'Terada',
    zh: '寺田',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 富野荘
  'sk:station:kansai:kintetsu-ksj-006464': {
    ja_kana: 'とのしょう',
    en: 'Tonosho',
    zh: '富野庄',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 新田辺
  'sk:station:kansai:kintetsu-ksj-006538': {
    ja_kana: 'しんたなべ',
    en: 'Shin-Tanabe',
    zh: '新田边',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 興戸
  'sk:station:kansai:kintetsu-ksj-006593': {
    ja_kana: 'こうど',
    en: 'Kodo',
    zh: '兴户',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 三山木
  'sk:station:kansai:kintetsu-ksj-006634': {
    ja_kana: 'みやまき',
    en: 'Miyamaki',
    zh: '三山木',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 近鉄宮津
  'sk:station:kansai:kintetsu-ksj-006671': {
    ja_kana: 'きんてつみやづ',
    en: 'Kintetsu-Miyazu',
    zh: '近铁宫津',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 狛田
  'sk:station:kansai:kintetsu-ksj-006711': {
    ja_kana: 'こまだ',
    en: 'Komada',
    zh: '狛田',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 新祝園
  'sk:station:kansai:kintetsu-ksj-006795': {
    ja_kana: 'しんほうその',
    en: 'Shin-Hosono',
    zh: '新祝园',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 木津川台
  'sk:station:kansai:kintetsu-ksj-006848': {
    ja_kana: 'きづがわだい',
    en: 'Kizugawadai',
    zh: '木津川台',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 山田川
  'sk:station:kansai:kintetsu-ksj-006888': {
    ja_kana: 'やまだがわ',
    en: 'Yamadagawa',
    zh: '山田川',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 高の原
  'sk:station:kansai:kintetsu-ksj-006955': {
    ja_kana: 'たかのはら',
    en: 'Takanohara',
    zh: '高之原',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 平城
  'sk:station:kansai:kintetsu-ksj-007072': {
    ja_kana: 'へいじょう',
    en: 'Heijo',
    zh: '平城',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 菖蒲池
  'sk:station:kansai:kintetsu-ksj-007088': {
    ja_kana: 'あやめいけ',
    en: 'Ayameike',
    zh: '菖蒲池',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 学園前
  'sk:station:kansai:kintetsu-ksj-007094': {
    ja_kana: 'がくえんまえ',
    en: 'Gakuemmae',
    zh: '学园前',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 富雄
  'sk:station:kansai:kintetsu-ksj-007112': {
    ja_kana: 'とみお',
    en: 'Tomio',
    zh: '富雄',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 大和西大寺
  'sk:station:kansai:kintetsu-ksj-007117': {
    ja_kana: 'やまとさいだいじ',
    en: 'Yamato-Saidaiji',
    zh: '大和西大寺',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 生駒
  'sk:station:kansai:kintetsu-ksj-007122': {
    ja_kana: 'いこま',
    en: 'Ikoma',
    zh: '生驹',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 東生駒
  'sk:station:kansai:kintetsu-ksj-007138': {
    ja_kana: 'ひがしいこま',
    en: 'Higashi-Ikoma',
    zh: '东生驹',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 新大宮
  'sk:station:kansai:kintetsu-ksj-007176': {
    ja_kana: 'しんおおみや',
    en: 'Shin-Omiya',
    zh: '新大宫',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 石切
  'sk:station:kansai:kintetsu-ksj-007178': {
    ja_kana: 'いしきり',
    en: 'Ishikiri',
    zh: '石切',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 額田
  'sk:station:kansai:kintetsu-ksj-007256': {
    ja_kana: 'ぬかた',
    en: 'Nukata',
    zh: '额田',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 枚岡
  'sk:station:kansai:kintetsu-ksj-007287': {
    ja_kana: 'ひらおか',
    en: 'Hiraoka',
    zh: '枚冈',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 近鉄日本橋
  'sk:station:kansai:kintetsu-ksj-007317': {
    ja_kana: 'きんてつにっぽんばし',
    en: 'Kintetsu-Nippombashi',
    zh: '近铁日本桥',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 大阪上本町
  'sk:station:kansai:kintetsu-ksj-007323': {
    ja_kana: 'おおさかうえほんまち',
    en: 'Osaka-Uehommachi',
    zh: '大阪上本町',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 鶴橋
  'sk:station:kansai:kintetsu-ksj-007330': {
    ja_kana: 'つるはし',
    en: 'Tsuruhashi',
    zh: '鹤桥',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 今里
  'sk:station:kansai:kintetsu-ksj-007342': {
    ja_kana: 'いまざと',
    en: 'Imazato',
    zh: '今里',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 河内永和
  'sk:station:kansai:kintetsu-ksj-007345': {
    ja_kana: 'かわちえいわ',
    en: 'Kawachi-Eiwa',
    zh: '河内永和',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 布施
  'sk:station:kansai:kintetsu-ksj-007347': {
    ja_kana: 'ふせ',
    en: 'Fuse',
    zh: '布施',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 河内小阪
  'sk:station:kansai:kintetsu-ksj-007350': {
    ja_kana: 'かわちこさか',
    en: 'Kawachi-Kosaka',
    zh: '河内小阪',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 八戸ノ里
  'sk:station:kansai:kintetsu-ksj-007351': {
    ja_kana: 'やえのさと',
    en: 'Yaenosato',
    zh: '八户之里',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 若江岩田
  'sk:station:kansai:kintetsu-ksj-007354': {
    ja_kana: 'わかえいわた',
    en: 'Wakae-Iwata',
    zh: '若江岩田',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 河内花園
  'sk:station:kansai:kintetsu-ksj-007359': {
    ja_kana: 'かわちはなぞの',
    en: 'Kawachi-Hanazono',
    zh: '河内花园',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 東花園
  'sk:station:kansai:kintetsu-ksj-007363': {
    ja_kana: 'ひがしはなぞの',
    en: 'Higashi-Hanazono',
    zh: '东花园',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // 瓢箪山
  'sk:station:kansai:kintetsu-ksj-007365': {
    ja_kana: 'ひょうたんやま',
    en: 'Hyotan-yama',
    zh: '瓢箪山',
    sourceIds: [source.kintetsuJa.id, source.kintetsuEn.id, source.kintetsuZh.id],
  },
  // keihan (45)
  // 出町柳
  'sk:station:kansai:keihan-ksj-005876': {
    ja_kana: 'でまちやなぎ',
    en: 'Demachiyanagi',
    zh: '出町柳',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 神宮丸太町
  'sk:station:kansai:keihan-ksj-005918': {
    ja_kana: 'じんぐうまるたまち',
    en: 'Jingu-marutamachi',
    zh: '神宫丸太町',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // びわ湖浜大津
  'sk:station:kansai:keihan-ksj-005954': {
    ja_kana: 'びわこはまおおつ',
    en: 'Biwako-hamaotsu',
    zh: '琵琶湖滨大津',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 上栄町
  'sk:station:kansai:keihan-ksj-005987': {
    ja_kana: 'かみさかえまち',
    en: 'Kamisakaemachi',
    zh: '上荣町',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 清水五条
  'sk:station:kansai:keihan-ksj-006021': {
    ja_kana: 'きよみずごじょう',
    en: 'Kiyomizu-gojo',
    zh: '清水五条',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 大谷
  'sk:station:kansai:keihan-ksj-006037': {
    ja_kana: 'おおたに',
    en: 'Otani',
    zh: '大谷',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 四宮
  'sk:station:kansai:keihan-ksj-006047': {
    ja_kana: 'しのみや',
    en: 'Shinomiya',
    zh: '四宫',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 追分
  'sk:station:kansai:keihan-ksj-006048': {
    ja_kana: 'おいわけ',
    en: 'Oiwake',
    zh: '追分',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 鳥羽街道
  'sk:station:kansai:keihan-ksj-006121': {
    ja_kana: 'とばかいどう',
    en: 'Tobakaido',
    zh: '鸟羽街道',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 伏見稲荷
  'sk:station:kansai:keihan-ksj-006137': {
    ja_kana: 'ふしみいなり',
    en: 'Fushimi-inari',
    zh: '伏见稻荷',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 龍谷大前深草
  'sk:station:kansai:keihan-ksj-006154': {
    ja_kana: 'りゅうこくだいまえふかくさ',
    en: 'Ryukokudai-mae-fukakusa',
    zh: '龙谷大前深草',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 藤森
  'sk:station:kansai:keihan-ksj-006169': {
    ja_kana: 'ふじのもり',
    en: 'Fujinomori',
    zh: '藤森',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 墨染
  'sk:station:kansai:keihan-ksj-006198': {
    ja_kana: 'すみぞめ',
    en: 'Sumizome',
    zh: '墨染',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 丹波橋
  'sk:station:kansai:keihan-ksj-006217': {
    ja_kana: 'たんばばし',
    en: 'Tambabashi',
    zh: '丹波桥',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 伏見桃山
  'sk:station:kansai:keihan-ksj-006230': {
    ja_kana: 'ふしみももやま',
    en: 'Fushimi-momoyama',
    zh: '伏见桃山',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 中書島
  'sk:station:kansai:keihan-ksj-006245': {
    ja_kana: 'ちゅうしょじま',
    en: 'Chushojima',
    zh: '中书岛',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 淀
  'sk:station:kansai:keihan-ksj-006293': {
    ja_kana: 'よど',
    en: 'Yodo',
    zh: '淀',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 石清水八幡宮
  'sk:station:kansai:keihan-ksj-006351': {
    ja_kana: 'いわしみずはちまんぐう',
    en: 'Iwashimizu-hachimangu',
    zh: '石清水八幡宫',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 橋本
  'sk:station:kansai:keihan-ksj-006356': {
    ja_kana: 'はしもと',
    en: 'Hashimoto',
    zh: '桥本',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 樟葉
  'sk:station:kansai:keihan-ksj-006407': {
    ja_kana: 'くずは',
    en: 'Kuzuha',
    zh: '樟叶',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 牧野
  'sk:station:kansai:keihan-ksj-006455': {
    ja_kana: 'まきの',
    en: 'Makino',
    zh: '牧野',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 御殿山
  'sk:station:kansai:keihan-ksj-006495': {
    ja_kana: 'ごてんやま',
    en: 'Goten-yama',
    zh: '御殿山',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 枚方市
  'sk:station:kansai:keihan-ksj-006563': {
    ja_kana: 'ひらかたし',
    en: 'Hirakatashi',
    zh: '枚方市',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 枚方公園
  'sk:station:kansai:keihan-ksj-006580': {
    ja_kana: 'ひらかたこうえん',
    en: 'Hirakata-koen',
    zh: '枚方公园',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 光善寺
  'sk:station:kansai:keihan-ksj-006642': {
    ja_kana: 'こうぜんじ',
    en: 'Kozenji',
    zh: '光善寺',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 香里園
  'sk:station:kansai:keihan-ksj-006699': {
    ja_kana: 'こうりえん',
    en: 'Korien',
    zh: '香里园',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 寝屋川市
  'sk:station:kansai:keihan-ksj-006776': {
    ja_kana: 'ねやがわし',
    en: 'Neyagawashi',
    zh: '寝屋川市',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 萱島
  'sk:station:kansai:keihan-ksj-006845': {
    ja_kana: 'かやしま',
    en: 'Kayashima',
    zh: '萱岛',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 大和田
  'sk:station:kansai:keihan-ksj-006861': {
    ja_kana: 'おおわだ',
    en: 'Owada',
    zh: '大和田',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 古川橋
  'sk:station:kansai:keihan-ksj-006874': {
    ja_kana: 'ふるかわばし',
    en: 'Furukawabashi',
    zh: '古川桥',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 門真市
  'sk:station:kansai:keihan-ksj-006885': {
    ja_kana: 'かどまし',
    en: 'Kadomashi',
    zh: '门真市',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 西三荘
  'sk:station:kansai:keihan-ksj-006892': {
    ja_kana: 'にしさんそう',
    en: 'Nishisanso',
    zh: '西三庄',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 守口市
  'sk:station:kansai:keihan-ksj-006900': {
    ja_kana: 'もりぐちし',
    en: 'Moriguchishi',
    zh: '守口市',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 土居
  'sk:station:kansai:keihan-ksj-006927': {
    ja_kana: 'どい',
    en: 'Doi',
    zh: '土居',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 滝井
  'sk:station:kansai:keihan-ksj-006933': {
    ja_kana: 'たきい',
    en: 'Takii',
    zh: '滝井',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 千林
  'sk:station:kansai:keihan-ksj-006953': {
    ja_kana: 'せんばやし',
    en: 'Sembayashi',
    zh: '千林',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 森小路
  'sk:station:kansai:keihan-ksj-006977': {
    ja_kana: 'もりしょうじ',
    en: 'Morishoji',
    zh: '森小路',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 関目
  'sk:station:kansai:keihan-ksj-007013': {
    ja_kana: 'せきめ',
    en: 'Sekime',
    zh: '关目',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 野江
  'sk:station:kansai:keihan-ksj-007036': {
    ja_kana: 'のえ',
    en: 'Noe',
    zh: '野江',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 大江橋
  'sk:station:kansai:keihan-ksj-007110': {
    ja_kana: 'おおえばし',
    en: 'Oebashi',
    zh: '大江桥',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 渡辺橋
  'sk:station:kansai:keihan-ksj-007114': {
    ja_kana: 'わたなべばし',
    en: 'Watanabebashi',
    zh: '渡边桥',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // なにわ橋
  'sk:station:kansai:keihan-ksj-007132': {
    ja_kana: 'なにわばし',
    en: 'Naniwabashi',
    zh: '难波桥',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 中之島
  'sk:station:kansai:keihan-ksj-007140': {
    ja_kana: 'なかのしま',
    en: 'Nakanoshima',
    zh: '中之岛',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 北浜
  'sk:station:kansai:keihan-ksj-007141': {
    ja_kana: 'きたはま',
    en: 'Kitahama',
    zh: '北滨',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // 天満橋
  'sk:station:kansai:keihan-ksj-007148': {
    ja_kana: 'てんまばし',
    en: 'Temmabashi',
    zh: '天满桥',
    sourceIds: [source.keihanStation.id, source.keihanCnMap.id],
  },
  // jr_west (49)
  // 西大路
  'sk:station:kansai:jr-west-ksj-006096': {
    ja_kana: 'にしおおじ',
    en: 'Nishioji',
    zh: '西大路',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 桂川
  'sk:station:kansai:jr-west-ksj-006152': {
    ja_kana: 'かつらがわ',
    en: 'Katsuragawa',
    zh: '桂川',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 向日町
  'sk:station:kansai:jr-west-ksj-006178': {
    ja_kana: 'むこうまち',
    en: 'Mukomachi',
    zh: '向日町',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 長岡京
  'sk:station:kansai:jr-west-ksj-006258': {
    ja_kana: 'ながおかきょう',
    en: 'Nagaokakyo',
    zh: '长冈京',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 山崎
  'sk:station:kansai:jr-west-ksj-006329': {
    ja_kana: 'やまざき',
    en: 'Yamazaki',
    zh: '山崎',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 島本
  'sk:station:kansai:jr-west-ksj-006359': {
    ja_kana: 'しまもと',
    en: 'Shimamoto',
    zh: '岛本',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 高槻
  'sk:station:kansai:jr-west-ksj-006432': {
    ja_kana: 'たかつき',
    en: 'Takatsuki',
    zh: '高槻',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 摂津富田
  'sk:station:kansai:jr-west-ksj-006467': {
    ja_kana: 'せっつとんだ',
    en: 'Settsu-Tonda',
    zh: '摄津富田',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // JR総持寺
  'sk:station:kansai:jr-west-ksj-006498': {
    ja_kana: 'じぇいあーるそうじじ',
    en: 'JR-Sojiji',
    zh: 'JR总持寺',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 茨木
  'sk:station:kansai:jr-west-ksj-006567': {
    ja_kana: 'いばらき',
    en: 'Ibaraki',
    zh: '茨木',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 千里丘
  'sk:station:kansai:jr-west-ksj-006672': {
    ja_kana: 'せんりおか',
    en: 'Senrioka',
    zh: '千里丘',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 岸辺
  'sk:station:kansai:jr-west-ksj-006721': {
    ja_kana: 'きしべ',
    en: 'Kishibe',
    zh: '岸边',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 吹田
  'sk:station:kansai:jr-west-ksj-006779': {
    ja_kana: 'すいた',
    en: 'Suita',
    zh: '吹田',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 東淀川
  'sk:station:kansai:jr-west-ksj-006878': {
    ja_kana: 'ひがしよどがわ',
    en: 'Higashi-Yodogawa',
    zh: '东淀川',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 甲子園口
  'sk:station:kansai:jr-west-ksj-006879': {
    ja_kana: 'こうしえんぐち',
    en: 'Koshienguchi',
    zh: '甲子园口',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // さくら夙川
  'sk:station:kansai:jr-west-ksj-006880': {
    ja_kana: 'さくらしゅくがわ',
    en: 'Sakura Shukugawa',
    zh: '樱花夙川',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 西宮
  'sk:station:kansai:jr-west-ksj-006881': {
    ja_kana: 'にしのみや',
    en: 'Nishinomiya',
    zh: '西宫',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 立花
  'sk:station:kansai:jr-west-ksj-006886': {
    ja_kana: 'たちばな',
    en: 'Tachibana',
    zh: '立花',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 芦屋
  'sk:station:kansai:jr-west-ksj-006908': {
    ja_kana: 'あしや',
    en: 'Ashiya',
    zh: '芦屋',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 尼崎
  'sk:station:kansai:jr-west-ksj-006918': {
    ja_kana: 'あまがさき',
    en: 'Amagasaki',
    zh: '尼崎',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 甲南山手
  'sk:station:kansai:jr-west-ksj-006926': {
    ja_kana: 'こうなんやまて',
    en: 'Konan-Yamate',
    zh: '甲南山手',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 加島
  'sk:station:kansai:jr-west-ksj-006935': {
    ja_kana: 'かしま',
    en: 'Kashima',
    zh: '加岛',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 摂津本山
  'sk:station:kansai:jr-west-ksj-006941': {
    ja_kana: 'せっつもとやま',
    en: 'Settsu-Motoyama',
    zh: '摄津本山',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 住吉
  'sk:station:kansai:jr-west-ksj-006974': {
    ja_kana: 'すみよし',
    en: 'Sumiyoshi',
    zh: '住吉',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 六甲道
  'sk:station:kansai:jr-west-ksj-007004': {
    ja_kana: 'ろっこうみち',
    en: 'Rokkomichi',
    zh: '六甲道',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 塚本
  'sk:station:kansai:jr-west-ksj-007009': {
    ja_kana: 'つかもと',
    en: 'Tsukamoto',
    zh: '冢本',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 御幣島
  'sk:station:kansai:jr-west-ksj-007011': {
    ja_kana: 'みてじま',
    en: 'Mitejima',
    zh: '御币岛',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 摩耶
  'sk:station:kansai:jr-west-ksj-007033': {
    ja_kana: 'まや',
    en: 'Maya',
    zh: '摩耶',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 灘
  'sk:station:kansai:jr-west-ksj-007046': {
    ja_kana: 'なだ',
    en: 'Nada',
    zh: '滩',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 桜ノ宮
  'sk:station:kansai:jr-west-ksj-007050': {
    ja_kana: 'さくらのみや',
    en: 'Sakuranomiya',
    zh: '樱之宫',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 天満
  'sk:station:kansai:jr-west-ksj-007051': {
    ja_kana: 'てんま',
    en: 'Temma',
    zh: '天满',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 大阪天満宮
  'sk:station:kansai:jr-west-ksj-007090': {
    ja_kana: 'おおさかてんまんぐう',
    en: 'Osakatemmangu',
    zh: '大阪天满宫',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 福島
  'sk:station:kansai:jr-west-ksj-007091': {
    ja_kana: 'ふくしま',
    en: 'Fukushima',
    zh: '福岛',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 海老江
  'sk:station:kansai:jr-west-ksj-007102': {
    ja_kana: 'えびえ',
    en: 'Ebie',
    zh: '海老江',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 新福島
  'sk:station:kansai:jr-west-ksj-007104': {
    ja_kana: 'しんふくしま',
    en: 'Shin-Fukushima',
    zh: '新福岛',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 大阪城北詰
  'sk:station:kansai:jr-west-ksj-007107': {
    ja_kana: 'おおさかじょうきたづめ',
    en: 'Osakajokitazume',
    zh: '大阪城北诘',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 野田
  'sk:station:kansai:jr-west-ksj-007159': {
    ja_kana: 'のだ',
    en: 'Noda',
    zh: '野田',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 大阪城公園
  'sk:station:kansai:jr-west-ksj-007164': {
    ja_kana: 'おおさかじょうこうえん',
    en: 'Osakajokoen',
    zh: '大阪城公园',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 西九条
  'sk:station:kansai:jr-west-ksj-007187': {
    ja_kana: 'にしくじょう',
    en: 'Nishi-Kujo',
    zh: '西九条',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 森ノ宮
  'sk:station:kansai:jr-west-ksj-007202': {
    ja_kana: 'もりのみや',
    en: 'Morinomiya',
    zh: '森之宫',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 玉造
  'sk:station:kansai:jr-west-ksj-007260': {
    ja_kana: 'たまつくり',
    en: 'Tamatsukuri',
    zh: '玉造',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 弁天町
  'sk:station:kansai:jr-west-ksj-007285': {
    ja_kana: 'べんてんちょう',
    en: 'Bentencho',
    zh: '弁天町',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 大正
  'sk:station:kansai:jr-west-ksj-007327': {
    ja_kana: 'たいしょう',
    en: 'Taisho',
    zh: '大正',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 鶴橋
  'sk:station:kansai:jr-west-ksj-007330': {
    ja_kana: 'つるはし',
    en: 'Tsuruhashi',
    zh: '鹤桥',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 芦原橋
  'sk:station:kansai:jr-west-ksj-007379': {
    ja_kana: 'あしはらばし',
    en: 'Ashiharabashi',
    zh: '芦原桥',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 桃谷
  'sk:station:kansai:jr-west-ksj-007380': {
    ja_kana: 'ももだに',
    en: 'Momodani',
    zh: '桃谷',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 今宮
  'sk:station:kansai:jr-west-ksj-007407': {
    ja_kana: 'いまみや',
    en: 'Imamiya',
    zh: '今宫',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 新今宮
  'sk:station:kansai:jr-west-ksj-007423': {
    ja_kana: 'しんいまみや',
    en: 'Shin-Imamiya',
    zh: '新今宫',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // 寺田町
  'sk:station:kansai:jr-west-ksj-007434': {
    ja_kana: 'てらだちょう',
    en: 'Teradacho',
    zh: '寺田町',
    sourceIds: [source.jrWestEki.id, source.jrWestScMap.id],
  },
  // osaka_metro (63)
  // 江坂
  'sk:station:kansai:osaka-metro-ksj-006800': {
    en: 'Esaka',
    zh: '江坂',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 大日
  'sk:station:kansai:osaka-metro-ksj-006835': {
    en: 'Dainichi',
    zh: '大日',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 東三国
  'sk:station:kansai:osaka-metro-ksj-006869': {
    en: 'Higashimikuni',
    zh: '东三国',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 守口
  'sk:station:kansai:osaka-metro-ksj-006883': {
    en: 'Moriguchi',
    zh: '守口',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 太子橋今市
  'sk:station:kansai:osaka-metro-ksj-006922': {
    en: 'Taishibashi-Imaichi',
    zh: '太子桥今市',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 西中島南方
  'sk:station:kansai:osaka-metro-ksj-006942': {
    en: 'Nishinakajima-Minamigata',
    zh: '西中岛南方',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 千林大宮
  'sk:station:kansai:osaka-metro-ksj-006952': {
    en: 'Sembayashi-Omiya',
    zh: '千林大宫',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 関目高殿
  'sk:station:kansai:osaka-metro-ksj-007002': {
    en: 'Sekime-Takadono',
    zh: '关目高殿',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 中津
  'sk:station:kansai:osaka-metro-ksj-007016': {
    en: 'Nakatsu',
    zh: '中津',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 野江内代
  'sk:station:kansai:osaka-metro-ksj-007030': {
    en: 'Noe-Uchindai',
    zh: '野江内代',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 都島
  'sk:station:kansai:osaka-metro-ksj-007032': {
    en: 'Miyakojima',
    zh: '都岛',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 中崎町
  'sk:station:kansai:osaka-metro-ksj-007040': {
    en: 'Nakazakicho',
    zh: '中崎町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 扇町
  'sk:station:kansai:osaka-metro-ksj-007061': {
    en: 'Ogimachi',
    zh: '扇町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 南森町
  'sk:station:kansai:osaka-metro-ksj-007087': {
    en: 'Minamimorimachi',
    zh: '南森町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 北浜
  'sk:station:kansai:osaka-metro-ksj-007141': {
    en: 'Kitahama',
    zh: '北滨',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 肥後橋
  'sk:station:kansai:osaka-metro-ksj-007143': {
    en: 'Higobashi',
    zh: '肥后桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 天満橋
  'sk:station:kansai:osaka-metro-ksj-007148': {
    en: 'Temmabashi',
    zh: '天满桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 堺筋本町
  'sk:station:kansai:osaka-metro-ksj-007190': {
    en: 'Sakaisuji-Hommachi',
    zh: '堺筋本町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 谷町四丁目
  'sk:station:kansai:osaka-metro-ksj-007194': {
    en: 'Tanimachi 4-chome',
    zh: '谷町四丁目',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 本町
  'sk:station:kansai:osaka-metro-ksj-007195': {
    en: 'Hommachi',
    zh: '本町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 阿波座
  'sk:station:kansai:osaka-metro-ksj-007198': {
    en: 'Awaza',
    zh: '阿波座',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 緑橋
  'sk:station:kansai:osaka-metro-ksj-007201': {
    en: 'Midoribashi',
    zh: '绿桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 森ノ宮
  'sk:station:kansai:osaka-metro-ksj-007202': {
    en: 'Morinomiya',
    zh: '森之宫',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 深江橋
  'sk:station:kansai:osaka-metro-ksj-007226': {
    en: 'Fukaebashi',
    zh: '深江桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 長田
  'sk:station:kansai:osaka-metro-ksj-007232': {
    en: 'Nagata',
    zh: '长田',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 高井田
  'sk:station:kansai:osaka-metro-ksj-007235': {
    en: 'Takaida',
    zh: '高井田',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 谷町六丁目
  'sk:station:kansai:osaka-metro-ksj-007245': {
    en: 'Tanimachi 6-chome',
    zh: '谷町六丁目',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 心斎橋
  'sk:station:kansai:osaka-metro-ksj-007252': {
    en: 'Shinsaibashi',
    zh: '心斋桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 九条
  'sk:station:kansai:osaka-metro-ksj-007253': {
    en: 'Kujo',
    zh: '九条',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 長堀橋
  'sk:station:kansai:osaka-metro-ksj-007254': {
    en: 'Nagahoribashi',
    zh: '长堀桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 四ツ橋
  'sk:station:kansai:osaka-metro-ksj-007268': {
    en: 'Yotsubashi',
    zh: '四桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 弁天町
  'sk:station:kansai:osaka-metro-ksj-007285': {
    en: 'Bentencho',
    zh: '弁天町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 谷町九丁目
  'sk:station:kansai:osaka-metro-ksj-007306': {
    en: 'Tanimachi 9-chome',
    zh: '谷町九丁目',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 日本橋
  'sk:station:kansai:osaka-metro-ksj-007312': {
    en: 'Nippombashi',
    zh: '日本桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 朝潮橋
  'sk:station:kansai:osaka-metro-ksj-007370': {
    en: 'Asashiobashi',
    zh: '朝潮桥',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 大国町
  'sk:station:kansai:osaka-metro-ksj-007395': {
    en: 'Daikokucho',
    zh: '大国町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 恵美須町
  'sk:station:kansai:osaka-metro-ksj-007399': {
    en: 'Ebisucho',
    zh: '惠美须町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 大阪港
  'sk:station:kansai:osaka-metro-ksj-007409': {
    en: 'Osakako',
    zh: '大阪港',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 動物園前
  'sk:station:kansai:osaka-metro-ksj-007430': {
    en: 'Dobutsuen-mae',
    zh: '动物园前',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 花園町
  'sk:station:kansai:osaka-metro-ksj-007454': {
    en: 'Hanazonocho',
    zh: '花园町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 阿倍野
  'sk:station:kansai:osaka-metro-ksj-007460': {
    en: 'Abeno',
    zh: '阿倍野',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // コスモスクエア
  'sk:station:kansai:osaka-metro-ksj-007464': {
    en: 'Cosmosquare',
    zh: '宇宙广场',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 天下茶屋
  'sk:station:kansai:osaka-metro-ksj-007483': {
    en: 'Tengachaya',
    zh: '天下茶屋',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 文の里
  'sk:station:kansai:osaka-metro-ksj-007486': {
    en: 'Fuminosato',
    zh: '文之里',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 岸里
  'sk:station:kansai:osaka-metro-ksj-007493': {
    en: 'Kishinosato',
    zh: '岸里',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 昭和町
  'sk:station:kansai:osaka-metro-ksj-007499': {
    en: 'Showacho',
    zh: '昭和町',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 田辺
  'sk:station:kansai:osaka-metro-ksj-007519': {
    en: 'Tanabe',
    zh: '田边',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 玉出
  'sk:station:kansai:osaka-metro-ksj-007533': {
    en: 'Tamade',
    zh: '玉出',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 西田辺
  'sk:station:kansai:osaka-metro-ksj-007540': {
    en: 'Nishitanabe',
    zh: '西田边',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 駒川中野
  'sk:station:kansai:osaka-metro-ksj-007543': {
    en: 'Komagawa-Nakano',
    zh: '驹川中野',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 北加賀屋
  'sk:station:kansai:osaka-metro-ksj-007544': {
    en: 'Kitakagaya',
    zh: '北加贺屋',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 平野
  'sk:station:kansai:osaka-metro-ksj-007546': {
    en: 'Hirano',
    zh: '平野',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 長居
  'sk:station:kansai:osaka-metro-ksj-007576': {
    en: 'Nagai',
    zh: '长居',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 住之江公園
  'sk:station:kansai:osaka-metro-ksj-007580': {
    en: 'Suminoekoen',
    zh: '住之江公园',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 喜連瓜破
  'sk:station:kansai:osaka-metro-ksj-007581': {
    en: 'Kire-Uriwari',
    zh: '喜连瓜破',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 出戸
  'sk:station:kansai:osaka-metro-ksj-007582': {
    en: 'Deto',
    zh: '出户',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 長原
  'sk:station:kansai:osaka-metro-ksj-007594': {
    en: 'Nagahara',
    zh: '长原',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 八尾南
  'sk:station:kansai:osaka-metro-ksj-007618': {
    en: 'Yao-minami',
    zh: '八尾南',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 北花田
  'sk:station:kansai:osaka-metro-ksj-007647': {
    en: 'Kitahanada',
    zh: '北花田',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 新金岡
  'sk:station:kansai:osaka-metro-ksj-007690': {
    en: 'Shinkanaoka',
    zh: '新金冈',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 四天王寺前夕陽ヶ丘
  'sk:station:kansai:osaka-metro-ksj-007382': {
    en: 'Shitennoji-mae Yuhigaoka',
    zh: '四天王寺前夕阳丘',
    sourceIds: [source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 我孫子
  'sk:station:kansai:osaka-metro-ksj-007611': {
    ja_kana: 'あびこ',
    en: 'Abiko',
    zh: '我孙子',
    sourceIds: [source.osakaMetroJa.id, source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // 中百舌鳥
  'sk:station:kansai:osaka-metro-ksj-007711': {
    ja_kana: 'なかもず',
    en: 'Nakamozu',
    zh: '中百舌鸟',
    sourceIds: [source.osakaMetroJa.id, source.osakaMetroEn.id, source.osakaMetroCn.id],
  },
  // hanshin (38)
  // 西宮
  'sk:station:kansai:hanshin-ksj-006894': {
    en: 'Nishinomiya',
    zh: '西宫',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 香櫨園
  'sk:station:kansai:hanshin-ksj-006907': {
    en: 'Koroen',
    zh: '香栌园',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 今津
  'sk:station:kansai:hanshin-ksj-006917': {
    en: 'Imazu',
    zh: '今津',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 打出
  'sk:station:kansai:hanshin-ksj-006921': {
    en: 'Uchide',
    zh: '打出',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 芦屋
  'sk:station:kansai:hanshin-ksj-006936': {
    en: 'Ashiya',
    zh: '芦屋',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 久寿川
  'sk:station:kansai:hanshin-ksj-006939': {
    en: 'Kusugawa',
    zh: '久寿川',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 甲子園
  'sk:station:kansai:hanshin-ksj-006954': {
    en: 'Koshien',
    zh: '甲子园',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 深江
  'sk:station:kansai:hanshin-ksj-006963': {
    en: 'Fukae',
    zh: '深江',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 鳴尾・武庫川女子大前
  'sk:station:kansai:hanshin-ksj-006975': {
    en: 'Naruo-Mukogawajoshidai-Mae',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id],
  },
  // 武庫川
  'sk:station:kansai:hanshin-ksj-006980': {
    en: 'Mukogawa',
    zh: '武库川',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 尼崎
  'sk:station:kansai:hanshin-ksj-006981': {
    en: 'Amagasaki',
    zh: '尼崎',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 杭瀬
  'sk:station:kansai:hanshin-ksj-006986': {
    en: 'Kuise',
    zh: '杭濑',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 出屋敷
  'sk:station:kansai:hanshin-ksj-006987': {
    en: 'Deyashiki',
    zh: '出屋敷',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 尼崎センタープール前
  'sk:station:kansai:hanshin-ksj-006988': {
    en: 'Amagasaki-Centerpool-Mae',
    zh: '尼崎汽艇比赛场前',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 青木
  'sk:station:kansai:hanshin-ksj-006991': {
    en: 'Ogi',
    zh: '青木',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 大物
  'sk:station:kansai:hanshin-ksj-006996': {
    en: 'Daimotsu',
    zh: '大物',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 御影
  'sk:station:kansai:hanshin-ksj-007003': {
    en: 'Mikage',
    zh: '御影',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 魚崎
  'sk:station:kansai:hanshin-ksj-007005': {
    en: 'Uozaki',
    zh: '鱼崎',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 石屋川
  'sk:station:kansai:hanshin-ksj-007006': {
    en: 'Ishiyagawa',
    zh: '石屋川',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 住吉
  'sk:station:kansai:hanshin-ksj-007007': {
    en: 'Sumiyoshi',
    zh: '住吉',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 千船
  'sk:station:kansai:hanshin-ksj-007014': {
    en: 'Chibune',
    zh: '千船',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 新在家
  'sk:station:kansai:hanshin-ksj-007020': {
    en: 'Shinzaike',
    zh: '新在家',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 大石
  'sk:station:kansai:hanshin-ksj-007034': {
    en: 'Oishi',
    zh: '大石',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 出来島
  'sk:station:kansai:hanshin-ksj-007037': {
    en: 'Dekijima',
    zh: '出来岛',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 西灘
  'sk:station:kansai:hanshin-ksj-007047': {
    en: 'Nishinada',
    zh: '西滩',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 姫島
  'sk:station:kansai:hanshin-ksj-007057': {
    en: 'Himejima',
    zh: '姬岛',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 岩屋
  'sk:station:kansai:hanshin-ksj-007058': {
    en: 'Iwaya',
    zh: '岩屋',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 福
  'sk:station:kansai:hanshin-ksj-007077': {
    en: 'Fuku',
    zh: '福',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 春日野道
  'sk:station:kansai:hanshin-ksj-007078': {
    en: 'Kasuganomichi',
    zh: '春日野道',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 福島
  'sk:station:kansai:hanshin-ksj-007091': {
    en: 'Fukushima',
    zh: '福岛',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 淀川
  'sk:station:kansai:hanshin-ksj-007097': {
    en: 'Yodogawa',
    zh: '淀川',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 野田
  'sk:station:kansai:hanshin-ksj-007109': {
    en: 'Noda',
    zh: '野田',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 伝法
  'sk:station:kansai:hanshin-ksj-007156': {
    en: 'Dempo',
    zh: '传法',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 千鳥橋
  'sk:station:kansai:hanshin-ksj-007177': {
    en: 'Chidoribashi',
    zh: '千鸟桥',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 西九条
  'sk:station:kansai:hanshin-ksj-007187': {
    en: 'Nishikujo',
    zh: '西九条',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 九条
  'sk:station:kansai:hanshin-ksj-007253': {
    en: 'Kujo',
    zh: '九条',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // ドーム前
  'sk:station:kansai:hanshin-ksj-007283': {
    en: 'Dome-Mae',
    zh: '圆顶球场前',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
  // 桜川
  'sk:station:kansai:hanshin-ksj-007294': {
    en: 'Sakuragawa',
    zh: '樱川',
    sourceIds: [source.hanshinStops.id, source.hanshinEn.id, source.hanshinCin.id],
  },
};

function uniqueStrings<T extends string>(items: readonly T[]): T[] {
  return [...new Set(items)];
}

/**
 * Fill verified trilingual station names (`ja_kana`, `en`, `zh`) on Kansai coverage-set
 * stations without overwriting existing populated fields in generated `kansaiStations`.
 */
export function applyKansaiStationNames(graph: TrackGraph): TrackGraph {
  const existingSourceIds = new Set(graph.sources.map((s) => s.id));
  const newSources = KANSAI_STATION_NAME_SOURCES.filter((s) => !existingSourceIds.has(s.id));

  return {
    ...graph,
    sources: [...graph.sources, ...newSources],
    stations: graph.stations.map((station) => {
      const entry = KANSAI_COVERAGE_STATION_NAMES[station.id];
      if (!entry) {
        return station;
      }
      const nextNames = {
        ja: station.names.ja,
        ja_kana: station.names.ja_kana ?? entry.ja_kana ?? null,
        en: station.names.en ?? entry.en ?? null,
        zh: station.names.zh ?? entry.zh ?? null,
      };
      return {
        ...station,
        names: nextNames,
        provenance: {
          ...station.provenance,
          sourceIds: uniqueStrings([...station.provenance.sourceIds, ...entry.sourceIds]),
          lastVerifiedAt: RETRIEVED_AT,
        },
      };
    }),
  };
}
