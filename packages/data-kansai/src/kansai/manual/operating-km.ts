import type { SkId, SourceRecord, TrackGraph } from '@senkiro/contracts';

const RETRIEVED_AT = '2026-11-30';

function factualSource(
  id: SkId<'source'>,
  title: string,
  publisher: string,
  url: string,
  notes: string,
  sourceDate: string | null = null,
): SourceRecord {
  return {
    id,
    title,
    publisher,
    url,
    retrievedAt: RETRIEVED_AT,
    sourceDate,
    license: 'Official publication. Factual distances only',
    licenseUrl: null,
    commercialUse: 'conditional',
    redistribution: 'no',
    shareAlike: false,
    attributionText: `${publisher} ${title}`,
    notes,
  };
}

const source = {
  jrWestMydia: factualSource(
    'sk:source:jp:jr-west-mydia-operating-km',
    'マイ・ダイヤ（時刻・運賃検索）',
    'JR西日本',
    'https://www.jr-odekake.net/railroad/mydia/',
    'Adjacent station pairs queried individually on 2026-11-30. Conventional train, 21:22 JST departure search, station names and readings confirmed on the JR営業キロ results. The query pairs are the successive stops below.',
  ),
  jrWestAirport: {
    ...factualSource(
      'sk:source:jp:jr-west-airport-operating-km',
      'データで見るJR西日本2025：営業線区',
      'JR西日本',
      'https://www.westjr.co.jp/company/info/issue/data/pdf/data2025_07.pdf#page=2',
      'Kansai-airport Line, page 2: Hineno–Rinku-town 4.2 km and Rinku-town–Kansai-airport 6.9 km (Type II railway business).',
    ),
    retrievedAt: '2026-12-05',
  },
  jrWestSections: factualSource(
    'sk:source:jp:jr-west-operating-km',
    'データで見るJR西日本2025：区間平均通過人員',
    'JR西日本',
    'https://www.westjr.co.jp/company/info/issue/data/pdf/data2025_08.pdf',
    'Published Kyoto–Osaka and Kyobashi–Amagasaki totals.',
  ),
  jrWestKobe: factualSource(
    'sk:source:jp:jr-west-kobe-km',
    'JR西日本 きっぷのルール 2026年12月号',
    'JR西日本',
    'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index15.html',
    'Published Osaka–Sannomiya operating distance.',
  ),
  jrWestLoop: factualSource(
    'sk:source:jp:jr-west-kinki-transport-2023',
    'データで見るJR西日本2023：京阪神近郊の輸送',
    'JR西日本',
    'https://www.westjr.co.jp/company/info/issue/data/pdf/data2023.pdf',
    'Published Osaka Loop Line circuit distance.',
  ),
  jrWestKyotoShinOsaka: factualSource(
    'sk:source:jp:jr-west-kyoto-shinosaka-km',
    'J-WESTチケットレス 設定区間・おねだん',
    'JR西日本',
    'https://tickets.jr-odekake.net/shohindb/view/consumer/tokutoku/download.html?fileId=20251016182529564&newwindow=true',
    'Conventional Kyoto–Shin-Osaka operating distance (39.0 km).',
  ),
  jrCentralRule: factualSource(
    'sk:source:jp:jr-central-line-rules',
    '旅客営業規則 第16条',
    'JR東海',
    'https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000044970.pdf',
    'Article 16 treats the Tokaido Shinkansen and the parallel conventional line as the same line for this station pair.',
  ),
  hankyu: factualSource(
    'sk:source:jp:hankyu-operating-km',
    '旅客営業規則 別表第1号 営業キロ程表',
    '阪急電鉄',
    'https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf',
    "Adjacent pairs and endpoints from the operating-kilometre matrix. The Kyoto Line's direct Osaka-umeda–Juso graph edge uses the published 2.4 km station pair.",
    '2026-03-18',
  ),
  keihan: factualSource(
    'sk:source:jp:keihan-operating-km',
    '営業キロ程',
    '京阪電気鉄道',
    'https://www.keihan.co.jp/traffic/ticket/information/kirotei.html',
    'Adjacent distances use the differences between official cumulative values on the same line.',
  ),
  kintetsu: factualSource(
    'sk:source:jp:kintetsu-operating-km',
    '旅客運賃表・営業キロ程表 旅客営業規則別表第3号',
    '近畿日本鉄道',
    'https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf',
    'Published station-pair data for Kyoto, Nara, Namba and Osaka-Uehommachi–Fuse.',
  ),
  hanshin: factualSource(
    'sk:source:jp:hanshin-operating-km',
    '阪神線 旅客営業規則 別表1号 営業キロ程表',
    '阪神電気鉄道',
    'https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf',
    'Published station-pair data for the Main and Hanshin Namba lines.',
    '2026-03-14',
  ),
  osakaMetroFare: factualSource(
    'sk:source:jp:osaka-metro-fare-km',
    '旅客営業規則 別表2 運賃計算キロ程表',
    'Osaka Metro',
    'https://subway.osakametro.co.jp/guide/libray/unsoyakan/20250119_ryokakueigyoukisoku_bessi.pdf',
    'Only same-line adjacent pairs on routes matching the published operating-kilometre total are used.',
  ),
  osakaMetroTotals: factualSource(
    'sk:source:jp:osaka-metro-operating-totals-2026',
    '有価証券報告書 第9期 鉄道事業の設備',
    '大阪市高速電気軌道',
    'https://disclosure2dl.edinet-fsa.go.jp/searchdocument/pdf/S100YMEB.pdf',
    'Published operating kilometres, including the Midosuji Line endpoint total of 24.5 km.',
    '2026-06-30',
  ),
  osakaMetroChuo: factualSource(
    'sk:source:jp:osaka-metro-chuo-service',
    '中央線のダイヤ改正について',
    'Osaka Metro',
    'https://subway.osakametro.co.jp/news/news_release/20241213_chuo_line_dia.php',
    'Published Nagata–Cosmosquare operating section total of 17.9 km before the extension.',
    '2024-12-13',
  ),
  kyotoSubwayTotals: factualSource(
    'sk:source:kyoto:kyoto-subway-white-paper-2024',
    '令和6年度交通事業白書',
    '京都市交通局',
    'https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000073/73257/hakusyo06.pdf',
    'Karasuma Line 13.7 km and Tozai Line 17.5 km endpoint cross-check.',
  ),
  kyotoSubway: {
    id: 'sk:source:kyoto:kyoto-subway-operating-km',
    title: '京都市営地下鉄 駅間距離・運賃',
    publisher: '京都市交通局',
    url: 'https://data.city.kyoto.lg.jp/resource/?id=125',
    retrievedAt: RETRIEVED_AT,
    sourceDate: '2019-12-20',
    license: 'CC BY 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
    commercialUse: 'yes',
    redistribution: 'yes',
    shareAlike: false,
    attributionText: '京都市交通局「京都市営地下鉄 駅間距離・運賃」CC BY 4.0',
    notes: 'Official station-pair distance XLSX. Only distances are used.',
  },
} satisfies Record<string, SourceRecord>;

type OperatingKmLine = {
  lineId: SkId<'line'>;
  sourceIds: readonly string[];
  start: SkId<'station'>;
  /** Each row holds the next station and the operating distance from the previous station. */
  stops: readonly (readonly [stationId: SkId<'station'>, kmFromPrevious: number])[];
  note?: string;
};

// Station IDs and served line IDs refer to the existing TrackGraph. Values are maintained by
// station pair, including published distances on parallel Hankyu tracks.
const operatingKmLines: readonly OperatingKmLine[] = [
  {
    lineId: 'sk:line:kansai:jr-west-kyoto',
    sourceIds: [source.jrWestMydia.id, source.jrWestSections.id],
    start: 'sk:station:kansai:jr-west-kyoto', // 京都駅（JR西日本）
    stops: [
      ['sk:station:kansai:jr-west-ksj-006096', 2.5], // 西大路
      ['sk:station:kansai:jr-west-ksj-006152', 2.8], // 桂川
      ['sk:station:kansai:jr-west-ksj-006178', 1.1], // 向日町
      ['sk:station:kansai:jr-west-ksj-006258', 3.7], // 長岡京
      ['sk:station:kansai:jr-west-ksj-006329', 4], // 山崎
      ['sk:station:kansai:jr-west-ksj-006359', 2.2], // 島本
      ['sk:station:kansai:jr-west-ksj-006432', 5.3], // 高槻
      ['sk:station:kansai:jr-west-ksj-006467', 2.9], // 摂津富田
      ['sk:station:kansai:jr-west-ksj-006498', 1.7], // JR総持寺
      ['sk:station:kansai:jr-west-ksj-006567', 2], // 茨木
      ['sk:station:kansai:jr-west-ksj-006672', 2.9], // 千里丘
      ['sk:station:kansai:jr-west-ksj-006721', 1.7], // 岸辺
      ['sk:station:kansai:jr-west-ksj-006779', 2.4], // 吹田
      ['sk:station:kansai:jr-west-ksj-006878', 3.1], // 東淀川
      ['sk:station:kansai:jr-west-shinosaka', 0.7], // 新大阪（JR西日本）
      ['sk:station:kansai:jr-west-osaka', 3.8], // 大阪
    ],
  },
  {
    lineId: 'sk:line:kansai:jr-west-kobe',
    sourceIds: [source.jrWestMydia.id, source.jrWestKobe.id],
    start: 'sk:station:kansai:jr-west-osaka', // 大阪
    stops: [
      ['sk:station:kansai:jr-west-ksj-007009', 3.4], // 塚本
      ['sk:station:kansai:jr-west-ksj-006918', 4.3], // 尼崎
      ['sk:station:kansai:jr-west-ksj-006886', 3], // 立花
      ['sk:station:kansai:jr-west-ksj-006879', 2.2], // 甲子園口
      ['sk:station:kansai:jr-west-ksj-006881', 2.5], // 西宮
      ['sk:station:kansai:jr-west-ksj-006880', 1.5], // さくら夙川
      ['sk:station:kansai:jr-west-ksj-006908', 2.3], // 芦屋
      ['sk:station:kansai:jr-west-ksj-006926', 1.4], // 甲南山手
      ['sk:station:kansai:jr-west-ksj-006941', 1.5], // 摂津本山
      ['sk:station:kansai:jr-west-ksj-006974', 1.6], // 住吉
      ['sk:station:kansai:jr-west-ksj-007004', 2.2], // 六甲道
      ['sk:station:kansai:jr-west-ksj-007033', 1.4], // 摩耶
      ['sk:station:kansai:jr-west-ksj-007046', 0.9], // 灘
      ['sk:station:kansai:jr-west-sannomiya', 2.4], // 三ノ宮（JR）
    ],
  },
  {
    lineId: 'sk:line:kansai:jr-west-biwako',
    sourceIds: [source.jrWestMydia.id],
    start: 'sk:station:kansai:jr-west-yamashina', // 山科（JR）
    stops: [
      ['sk:station:kansai:jr-west-kyoto', 5.5], // 京都駅（JR西日本）
    ],
  },
  {
    lineId: 'sk:line:kansai:jr-west-loop',
    sourceIds: [source.jrWestMydia.id, source.jrWestLoop.id],
    start: 'sk:station:kansai:jr-west-osaka', // 大阪
    stops: [
      ['sk:station:kansai:jr-west-ksj-007051', 1.6], // 天満
      ['sk:station:kansai:jr-west-ksj-007050', 0.8], // 桜ノ宮
      ['sk:station:kansai:jr-west-kyobashi', 1.8], // 京橋（JR）
      ['sk:station:kansai:jr-west-ksj-007164', 0.8], // 大阪城公園
      ['sk:station:kansai:jr-west-ksj-007202', 0.9], // 森ノ宮
      ['sk:station:kansai:jr-west-ksj-007260', 0.9], // 玉造
      ['sk:station:kansai:jr-west-ksj-007330', 0.9], // 鶴橋
      ['sk:station:kansai:jr-west-ksj-007380', 0.8], // 桃谷
      ['sk:station:kansai:jr-west-ksj-007434', 1.2], // 寺田町
      ['sk:station:kansai:jr-west-tennoji', 1], // 天王寺（JR）
      ['sk:station:kansai:jr-west-ksj-007423', 1], // 新今宮
      ['sk:station:kansai:jr-west-ksj-007407', 1.2], // 今宮
      ['sk:station:kansai:jr-west-ksj-007379', 0.6], // 芦原橋
      ['sk:station:kansai:jr-west-ksj-007327', 1.2], // 大正
      ['sk:station:kansai:jr-west-ksj-007285', 1.8], // 弁天町
      ['sk:station:kansai:jr-west-ksj-007187', 1.6], // 西九条
      ['sk:station:kansai:jr-west-ksj-007159', 1.2], // 野田
      ['sk:station:kansai:jr-west-ksj-007091', 1.4], // 福島
      ['sk:station:kansai:jr-west-osaka', 1], // 大阪
    ],
  },
  {
    lineId: 'sk:line:kansai:jr-west-tozai',
    sourceIds: [source.jrWestMydia.id, source.jrWestSections.id],
    start: 'sk:station:kansai:jr-west-kyobashi', // 京橋（JR）
    stops: [
      ['sk:station:kansai:jr-west-ksj-007107', 0.9], // 大阪城北詰
      ['sk:station:kansai:jr-west-ksj-007090', 1.3], // 大阪天満宮
      ['sk:station:kansai:jr-west-kitashinchi', 1.4], // 北新地
      ['sk:station:kansai:jr-west-ksj-007104', 1.2], // 新福島
      ['sk:station:kansai:jr-west-ksj-007102', 1.2], // 海老江
      ['sk:station:kansai:jr-west-ksj-007011', 2.6], // 御幣島
      ['sk:station:kansai:jr-west-ksj-006935', 1.7], // 加島
      ['sk:station:kansai:jr-west-ksj-006918', 2.2], // 尼崎
    ],
  },
  {
    lineId: 'sk:line:kansai:jr-west-kansai-airport',
    sourceIds: [source.jrWestAirport.id],
    start: 'sk:station:kansai:jr-west-ksj-008072',
    stops: [
      ['sk:station:kansai:jr-west-ksj-007996', 4.2],
      ['sk:station:kansai:jr-west-ksj-007958', 6.9],
    ],
  },
  {
    lineId: 'sk:line:kansai:jr-central-tokaido-shinkansen',
    sourceIds: [source.jrWestKyotoShinOsaka.id, source.jrCentralRule.id],
    note: 'JR Central passenger rules Article 16 treats the two lines as the same line. JR West publishes 39.0 km for the conventional Kyoto–Shin-Osaka pair.',
    start: 'sk:station:kansai:jr-central-kyoto', // 京都駅（東海道新幹線）
    stops: [
      ['sk:station:kansai:jr-central-shinosaka', 39], // 新大阪（東海道新幹線）
    ],
  },
  {
    lineId: 'sk:line:kansai:hankyu-kyoto',
    sourceIds: [source.hankyu.id],
    start: 'sk:station:kansai:hankyu-osaka-umeda', // 大阪梅田（阪急）
    stops: [
      ['sk:station:kansai:hankyu-juso', 2.4], // 十三
      ['sk:station:kansai:hankyu-ksj-006948', 1.9], // 南方
      ['sk:station:kansai:hankyu-ksj-006924', 1.3], // 崇禅寺
      ['sk:station:kansai:hankyu-awaji', 1], // 淡路
      ['sk:station:kansai:hankyu-ksj-006833', 2.1], // 上新庄
      ['sk:station:kansai:hankyu-ksj-006807', 0.9], // 相川
      ['sk:station:kansai:hankyu-ksj-006726', 2.2], // 正雀
      ['sk:station:kansai:hankyu-ksj-006695', 1.5], // 摂津市
      ['sk:station:kansai:hankyu-ksj-006612', 2], // 南茨木
      ['sk:station:kansai:hankyu-ksj-006562', 1.9], // 茨木市
      ['sk:station:kansai:hankyu-ksj-006508', 1.4], // 総持寺
      ['sk:station:kansai:hankyu-ksj-006475', 1.1], // 富田
      ['sk:station:kansai:hankyu-ksj-006440', 3.3], // 高槻市
      ['sk:station:kansai:hankyu-ksj-006383', 4.3], // 上牧
      ['sk:station:kansai:hankyu-ksj-006369', 0.8], // 水無瀬
      ['sk:station:kansai:hankyu-ksj-006330', 2], // 大山崎
      ['sk:station:kansai:hankyu-ksj-006279', 2.5], // 西山天王山
      ['sk:station:kansai:hankyu-ksj-006253', 1.5], // 長岡天神
      ['sk:station:kansai:hankyu-ksj-006216', 1.9], // 西向日
      ['sk:station:kansai:hankyu-ksj-006180', 1.4], // 東向日
      ['sk:station:kansai:hankyu-ksj-006156', 1.3], // 洛西口
      ['sk:station:kansai:hankyu-ksj-006103', 1.7], // 桂
      ['sk:station:kansai:hankyu-ksj-006045', 2.1], // 西京極
      ['sk:station:kansai:hankyu-ksj-005996', 1.8], // 西院
      ['sk:station:kansai:hankyu-ksj-005995', 1.4], // 大宮
      ['sk:station:kansai:hankyu-karasuma', 1.1], // 烏丸（阪急）
      ['sk:station:kansai:hankyu-kyoto-kawaramachi', 0.9], // 京都河原町（阪急）
    ],
  },
  {
    lineId: 'sk:line:kansai:hankyu-senri',
    sourceIds: [source.hankyu.id],
    start: 'sk:station:kansai:hankyu-tenjimbashisuji-rokuchome', // 天神橋筋六丁目（阪急）
    stops: [
      ['sk:station:kansai:hankyu-ksj-006931', 2.2], // 柴島
      ['sk:station:kansai:hankyu-awaji', 1.3], // 淡路
      ['sk:station:kansai:hankyu-ksj-006849', 0.9], // 下新庄
      ['sk:station:kansai:hankyu-ksj-006798', 1.6], // 吹田
      ['sk:station:kansai:hankyu-ksj-006772', 0.9], // 豊津
      ['sk:station:kansai:hankyu-ksj-006740', 0.9], // 関大前
      ['sk:station:kansai:hankyu-ksj-006716', 0.8], // 千里山
      ['sk:station:kansai:hankyu-ksj-006668', 1.6], // 南千里
      ['sk:station:kansai:hankyu-ksj-006604', 1.4], // 山田
      ['sk:station:kansai:hankyu-ksj-006543', 2], // 北千里
    ],
  },
  {
    lineId: 'sk:line:kansai:hankyu-kobe',
    sourceIds: [source.hankyu.id],
    start: 'sk:station:kansai:hankyu-osaka-umeda', // 大阪梅田（阪急）
    stops: [
      ['sk:station:kansai:hankyu-ksj-007026', 0.9], // 中津
      ['sk:station:kansai:hankyu-juso', 1.5], // 十三
      ['sk:station:kansai:hankyu-ksj-006916', 1.7], // 神崎川
      ['sk:station:kansai:hankyu-ksj-006826', 3.1], // 園田
      ['sk:station:kansai:hankyu-ksj-006820', 3], // 塚口
      ['sk:station:kansai:hankyu-ksj-006828', 2.1], // 武庫之荘
      ['sk:station:kansai:hankyu-ksj-006852', 3.3], // 西宮北口
      ['sk:station:kansai:hankyu-ksj-006862', 2.7], // 夙川
      ['sk:station:kansai:hankyu-ksj-006895', 2.7], // 芦屋川
      ['sk:station:kansai:hankyu-ksj-006930', 2.4], // 岡本
      ['sk:station:kansai:hankyu-ksj-006951', 2.2], // 御影
      ['sk:station:kansai:hankyu-ksj-006976', 1.8], // 六甲
      ['sk:station:kansai:hankyu-ksj-007024', 1.8], // 王子公園
      ['sk:station:kansai:hankyu-ksj-007067', 1.5], // 春日野道
      ['sk:station:kansai:hankyu-kobe-sannomiya', 1.6], // 神戸三宮（阪急）
    ],
  },
  {
    lineId: 'sk:line:kansai:hankyu-takarazuka',
    sourceIds: [source.hankyu.id],
    start: 'sk:station:kansai:hankyu-osaka-umeda', // 大阪梅田（阪急）
    stops: [
      ['sk:station:kansai:hankyu-ksj-007026', 0.9], // 中津
      ['sk:station:kansai:hankyu-juso', 1.5], // 十三
    ],
  },
  {
    lineId: 'sk:line:kansai:keihan-main',
    sourceIds: [source.keihan.id],
    start: 'sk:station:kansai:keihan-yodoyabashi', // 淀屋橋（京阪）
    stops: [
      ['sk:station:kansai:keihan-ksj-007141', 0.5], // 北浜
      ['sk:station:kansai:keihan-ksj-007148', 0.8], // 天満橋
      ['sk:station:kansai:keihan-kyobashi', 1.7], // 京橋（京阪）
      ['sk:station:kansai:keihan-ksj-007036', 1.6], // 野江
      ['sk:station:kansai:keihan-ksj-007013', 0.7], // 関目
      ['sk:station:kansai:keihan-ksj-006977', 0.9], // 森小路
      ['sk:station:kansai:keihan-ksj-006953', 0.6], // 千林
      ['sk:station:kansai:keihan-ksj-006933', 0.4], // 滝井
      ['sk:station:kansai:keihan-ksj-006927', 0.4], // 土居
      ['sk:station:kansai:keihan-ksj-006900', 0.7], // 守口市
      ['sk:station:kansai:keihan-ksj-006892', 1.1], // 西三荘
      ['sk:station:kansai:keihan-ksj-006885', 0.7], // 門真市
      ['sk:station:kansai:keihan-ksj-006874', 0.7], // 古川橋
      ['sk:station:kansai:keihan-ksj-006861', 1.2], // 大和田
      ['sk:station:kansai:keihan-ksj-006845', 0.8], // 萱島
      ['sk:station:kansai:keihan-ksj-006776', 2.2], // 寝屋川市
      ['sk:station:kansai:keihan-ksj-006699', 2.6], // 香里園
      ['sk:station:kansai:keihan-ksj-006642', 1.5], // 光善寺
      ['sk:station:kansai:keihan-ksj-006580', 1.7], // 枚方公園
      ['sk:station:kansai:keihan-ksj-006563', 1], // 枚方市
      ['sk:station:kansai:keihan-ksj-006495', 1.7], // 御殿山
      ['sk:station:kansai:keihan-ksj-006455', 2], // 牧野
      ['sk:station:kansai:keihan-ksj-006407', 2.2], // 樟葉
      ['sk:station:kansai:keihan-ksj-006356', 2.4], // 橋本
      ['sk:station:kansai:keihan-ksj-006351', 1.7], // 石清水八幡宮
      ['sk:station:kansai:keihan-ksj-006293', 3.5], // 淀
      ['sk:station:kansai:keihan-ksj-006245', 4.4], // 中書島
      ['sk:station:kansai:keihan-ksj-006230', 0.9], // 伏見桃山
      ['sk:station:kansai:keihan-ksj-006217', 0.7], // 丹波橋
      ['sk:station:kansai:keihan-ksj-006198', 1], // 墨染
      ['sk:station:kansai:keihan-ksj-006169', 1], // 藤森
      ['sk:station:kansai:keihan-ksj-006154', 0.8], // 龍谷大前深草
      ['sk:station:kansai:keihan-ksj-006137', 0.5], // 伏見稲荷
      ['sk:station:kansai:keihan-ksj-006121', 0.6], // 鳥羽街道
      ['sk:station:kansai:keihan-tofukuji', 0.9], // 東福寺（京阪）
      ['sk:station:kansai:keihan-shichijo', 0.9], // 七条（京阪）
      ['sk:station:kansai:keihan-ksj-006021', 0.7], // 清水五条
      ['sk:station:kansai:keihan-gion-shijo', 0.9], // 祇園四条（京阪）
      ['sk:station:kansai:keihan-sanjo', 0.7], // 三条（京阪）
    ],
  },
  {
    lineId: 'sk:line:kansai:keihan-oto',
    sourceIds: [source.keihan.id],
    start: 'sk:station:kansai:keihan-sanjo', // 三条（京阪）
    stops: [
      ['sk:station:kansai:keihan-ksj-005918', 1], // 神宮丸太町
      ['sk:station:kansai:keihan-ksj-005876', 1.3], // 出町柳
    ],
  },
  {
    lineId: 'sk:line:kansai:keihan-nakanoshima',
    sourceIds: [source.keihan.id],
    start: 'sk:station:kansai:keihan-ksj-007140', // 中之島
    stops: [
      ['sk:station:kansai:keihan-ksj-007114', 0.9], // 渡辺橋
      ['sk:station:kansai:keihan-ksj-007110', 0.5], // 大江橋
      ['sk:station:kansai:keihan-ksj-007132', 0.6], // なにわ橋
      ['sk:station:kansai:keihan-ksj-007148', 1], // 天満橋
    ],
  },
  {
    lineId: 'sk:line:kansai:keihan-keishin',
    sourceIds: [source.keihan.id],
    start: 'sk:station:kansai:keihan-misasagi', // 御陵（京阪）
    stops: [
      ['sk:station:kansai:keihan-keihan-yamashina', 1.5], // 京阪山科
      ['sk:station:kansai:keihan-ksj-006047', 0.6], // 四宮
      ['sk:station:kansai:keihan-ksj-006048', 1.3], // 追分
      ['sk:station:kansai:keihan-ksj-006037', 1.6], // 大谷
      ['sk:station:kansai:keihan-ksj-005987', 1.7], // 上栄町
      ['sk:station:kansai:keihan-ksj-005954', 0.8], // びわ湖浜大津
    ],
  },
  {
    lineId: 'sk:line:kansai:kintetsu-kyoto',
    sourceIds: [source.kintetsu.id],
    start: 'sk:station:kansai:kintetsu-kyoto', // 京都駅（近鉄）
    stops: [
      ['sk:station:kansai:kintetsu-ksj-006099', 0.9], // 東寺
      ['sk:station:kansai:kintetsu-ksj-006120', 0.6], // 十条
      ['sk:station:kansai:kintetsu-ksj-006149', 1], // 上鳥羽口
      ['sk:station:kansai:kintetsu-takeda', 1.1], // 竹田（近鉄）
      ['sk:station:kansai:kintetsu-ksj-006203', 1.3], // 伏見
      ['sk:station:kansai:kintetsu-ksj-006219', 1.1], // 近鉄丹波橋
      ['sk:station:kansai:kintetsu-ksj-006225', 0.5], // 桃山御陵前
      ['sk:station:kansai:kintetsu-ksj-006275', 2.1], // 向島
      ['sk:station:kansai:kintetsu-ksj-006324', 2.8], // 小倉
      ['sk:station:kansai:kintetsu-ksj-006355', 1.3], // 伊勢田
      ['sk:station:kansai:kintetsu-ksj-006378', 0.9], // 大久保
      ['sk:station:kansai:kintetsu-ksj-006400', 1], // 久津川
      ['sk:station:kansai:kintetsu-ksj-006431', 1.3], // 寺田
      ['sk:station:kansai:kintetsu-ksj-006464', 1.5], // 富野荘
      ['sk:station:kansai:kintetsu-ksj-006538', 2.2], // 新田辺
      ['sk:station:kansai:kintetsu-ksj-006593', 1.5], // 興戸
      ['sk:station:kansai:kintetsu-ksj-006634', 1.3], // 三山木
      ['sk:station:kansai:kintetsu-ksj-006671', 0.7], // 近鉄宮津
      ['sk:station:kansai:kintetsu-ksj-006711', 1.3], // 狛田
      ['sk:station:kansai:kintetsu-ksj-006795', 2.3], // 新祝園
      ['sk:station:kansai:kintetsu-ksj-006848', 1.5], // 木津川台
      ['sk:station:kansai:kintetsu-ksj-006888', 1], // 山田川
      ['sk:station:kansai:kintetsu-ksj-006955', 1.6], // 高の原
      ['sk:station:kansai:kintetsu-ksj-007072', 2.7], // 平城
      ['sk:station:kansai:kintetsu-ksj-007117', 1.1], // 大和西大寺
    ],
  },
  {
    lineId: 'sk:line:kansai:kintetsu-nara',
    sourceIds: [source.kintetsu.id],
    start: 'sk:station:kansai:kintetsu-ksj-007347', // 布施
    stops: [
      ['sk:station:kansai:kintetsu-ksj-007345', 0.8], // 河内永和
      ['sk:station:kansai:kintetsu-ksj-007350', 0.8], // 河内小阪
      ['sk:station:kansai:kintetsu-ksj-007351', 0.8], // 八戸ノ里
      ['sk:station:kansai:kintetsu-ksj-007354', 1.7], // 若江岩田
      ['sk:station:kansai:kintetsu-ksj-007359', 0.9], // 河内花園
      ['sk:station:kansai:kintetsu-ksj-007363', 0.8], // 東花園
      ['sk:station:kansai:kintetsu-ksj-007365', 1.2], // 瓢箪山
      ['sk:station:kansai:kintetsu-ksj-007287', 1.3], // 枚岡
      ['sk:station:kansai:kintetsu-ksj-007256', 0.7], // 額田
      ['sk:station:kansai:kintetsu-ksj-007178', 1.1], // 石切
      ['sk:station:kansai:kintetsu-ksj-007122', 4.1], // 生駒
      ['sk:station:kansai:kintetsu-ksj-007138', 1.2], // 東生駒
      ['sk:station:kansai:kintetsu-ksj-007112', 2.3], // 富雄
      ['sk:station:kansai:kintetsu-ksj-007094', 1.4], // 学園前
      ['sk:station:kansai:kintetsu-ksj-007088', 1], // 菖蒲池
      ['sk:station:kansai:kintetsu-ksj-007117', 2.2], // 大和西大寺
      ['sk:station:kansai:kintetsu-ksj-007176', 2.7], // 新大宮
      ['sk:station:kansai:kintetsu-kintetsu-nara', 1.7], // 近鉄奈良
    ],
  },
  {
    lineId: 'sk:line:kansai:kintetsu-namba',
    sourceIds: [source.kintetsu.id],
    start: 'sk:station:kansai:kintetsu-osaka-namba', // 大阪難波（近鉄）
    stops: [
      ['sk:station:kansai:kintetsu-ksj-007317', 0.8], // 近鉄日本橋
      ['sk:station:kansai:kintetsu-ksj-007323', 1.2], // 大阪上本町
    ],
  },
  {
    lineId: 'sk:line:kansai:kintetsu-osaka',
    sourceIds: [source.kintetsu.id],
    start: 'sk:station:kansai:kintetsu-ksj-007323', // 大阪上本町
    stops: [
      ['sk:station:kansai:kintetsu-ksj-007330', 1.1], // 鶴橋
      ['sk:station:kansai:kintetsu-ksj-007342', 1.7], // 今里
      ['sk:station:kansai:kintetsu-ksj-007347', 1.3], // 布施
    ],
  },
  {
    lineId: 'sk:line:kansai:hanshin-main',
    sourceIds: [source.hanshin.id],
    start: 'sk:station:kansai:hanshin-osaka-umeda', // 大阪梅田（阪神）
    stops: [
      ['sk:station:kansai:hanshin-ksj-007091', 1.1], // 福島
      ['sk:station:kansai:hanshin-ksj-007109', 1.2], // 野田
      ['sk:station:kansai:hanshin-ksj-007097', 1], // 淀川
      ['sk:station:kansai:hanshin-ksj-007057', 1.1], // 姫島
      ['sk:station:kansai:hanshin-ksj-007014', 1.5], // 千船
      ['sk:station:kansai:hanshin-ksj-006986', 0.9], // 杭瀬
      ['sk:station:kansai:hanshin-ksj-006996', 1.2], // 大物
      ['sk:station:kansai:hanshin-ksj-006981', 0.9], // 尼崎
      ['sk:station:kansai:hanshin-ksj-006987', 1.2], // 出屋敷
      ['sk:station:kansai:hanshin-ksj-006988', 0.7], // 尼崎センタープール前
      ['sk:station:kansai:hanshin-ksj-006980', 1.2], // 武庫川
      ['sk:station:kansai:hanshin-ksj-006975', 1.2], // 鳴尾・武庫川女子大前
      ['sk:station:kansai:hanshin-ksj-006954', 0.9], // 甲子園
      ['sk:station:kansai:hanshin-ksj-006939', 0.7], // 久寿川
      ['sk:station:kansai:hanshin-ksj-006917', 0.6], // 今津
      ['sk:station:kansai:hanshin-ksj-006894', 1.3], // 西宮
      ['sk:station:kansai:hanshin-ksj-006907', 1.1], // 香櫨園
      ['sk:station:kansai:hanshin-ksj-006921', 1.2], // 打出
      ['sk:station:kansai:hanshin-ksj-006936', 1.2], // 芦屋
      ['sk:station:kansai:hanshin-ksj-006963', 1.3], // 深江
      ['sk:station:kansai:hanshin-ksj-006991', 1.1], // 青木
      ['sk:station:kansai:hanshin-ksj-007005', 1.2], // 魚崎
      ['sk:station:kansai:hanshin-ksj-007007', 0.8], // 住吉
      ['sk:station:kansai:hanshin-ksj-007003', 0.5], // 御影
      ['sk:station:kansai:hanshin-ksj-007006', 0.6], // 石屋川
      ['sk:station:kansai:hanshin-ksj-007020', 0.9], // 新在家
      ['sk:station:kansai:hanshin-ksj-007034', 1], // 大石
      ['sk:station:kansai:hanshin-ksj-007047', 0.6], // 西灘
      ['sk:station:kansai:hanshin-ksj-007058', 0.6], // 岩屋
      ['sk:station:kansai:hanshin-ksj-007078', 1.1], // 春日野道
      ['sk:station:kansai:hanshin-kobe-sannomiya', 1.3], // 神戸三宮（阪神）
    ],
  },
  {
    lineId: 'sk:line:kansai:hanshin-namba',
    sourceIds: [source.hanshin.id],
    start: 'sk:station:kansai:hanshin-ksj-006981', // 尼崎
    stops: [
      ['sk:station:kansai:hanshin-ksj-006996', 0.9], // 大物
      ['sk:station:kansai:hanshin-ksj-007037', 1.4], // 出来島
      ['sk:station:kansai:hanshin-ksj-007077', 1], // 福
      ['sk:station:kansai:hanshin-ksj-007156', 1.5], // 伝法
      ['sk:station:kansai:hanshin-ksj-007177', 0.7], // 千鳥橋
      ['sk:station:kansai:hanshin-ksj-007187', 0.8], // 西九条
      ['sk:station:kansai:hanshin-ksj-007253', 1.3], // 九条
      ['sk:station:kansai:hanshin-ksj-007283', 0.6], // ドーム前
      ['sk:station:kansai:hanshin-ksj-007294', 0.8], // 桜川
      ['sk:station:kansai:hanshin-osaka-namba', 1.1], // 大阪難波（阪神）
    ],
  },
  {
    lineId: 'sk:line:kansai:osaka-metro-midosuji',
    sourceIds: [source.osakaMetroFare.id, source.osakaMetroTotals.id],
    start: 'sk:station:kansai:osaka-metro-ksj-006800', // 江坂
    stops: [
      ['sk:station:kansai:osaka-metro-ksj-006869', 2], // 東三国
      ['sk:station:kansai:osaka-metro-shinosaka', 0.9], // 新大阪（地下鉄）
      ['sk:station:kansai:osaka-metro-ksj-006942', 0.7], // 西中島南方
      ['sk:station:kansai:osaka-metro-ksj-007016', 1.8], // 中津
      ['sk:station:kansai:osaka-metro-umeda', 1], // 梅田
      ['sk:station:kansai:osaka-metro-yodoyabashi', 1.3], // 淀屋橋（地下鉄）
      ['sk:station:kansai:osaka-metro-ksj-007195', 0.9], // 本町
      ['sk:station:kansai:osaka-metro-ksj-007252', 1], // 心斎橋
      ['sk:station:kansai:osaka-metro-namba', 0.9], // なんば（Osaka Metro）
      ['sk:station:kansai:osaka-metro-ksj-007395', 1.2], // 大国町
      ['sk:station:kansai:osaka-metro-ksj-007430', 1.2], // 動物園前
      ['sk:station:kansai:osaka-metro-tennoji', 1], // 天王寺（地下鉄）
      ['sk:station:kansai:osaka-metro-ksj-007499', 1.8], // 昭和町
      ['sk:station:kansai:osaka-metro-ksj-007540', 1.3], // 西田辺
      ['sk:station:kansai:osaka-metro-ksj-007576', 1.3], // 長居
      ['sk:station:kansai:osaka-metro-ksj-007611', 1.2], // 我孫子
      ['sk:station:kansai:osaka-metro-ksj-007647', 1.9], // 北花田
      ['sk:station:kansai:osaka-metro-ksj-007690', 1.6], // 新金岡
      ['sk:station:kansai:osaka-metro-ksj-007711', 1.5], // 中百舌鳥
    ],
  },
  {
    lineId: 'sk:line:kansai:osaka-metro-chuo',
    sourceIds: [source.osakaMetroFare.id, source.osakaMetroChuo.id],
    start: 'sk:station:kansai:osaka-metro-ksj-007464', // コスモスクエア
    stops: [
      ['sk:station:kansai:osaka-metro-ksj-007409', 2.4], // 大阪港
      ['sk:station:kansai:osaka-metro-ksj-007370', 1.5], // 朝潮橋
      ['sk:station:kansai:osaka-metro-ksj-007285', 1.6], // 弁天町
      ['sk:station:kansai:osaka-metro-ksj-007253', 1.3], // 九条
      ['sk:station:kansai:osaka-metro-ksj-007198', 1.5], // 阿波座
      ['sk:station:kansai:osaka-metro-ksj-007195', 1.1], // 本町
      ['sk:station:kansai:osaka-metro-ksj-007190', 0.7], // 堺筋本町
      ['sk:station:kansai:osaka-metro-ksj-007194', 1], // 谷町四丁目
      ['sk:station:kansai:osaka-metro-ksj-007202', 1.3], // 森ノ宮
      ['sk:station:kansai:osaka-metro-ksj-007201', 1.2], // 緑橋
      ['sk:station:kansai:osaka-metro-ksj-007226', 1.1], // 深江橋
      ['sk:station:kansai:osaka-metro-ksj-007235', 1.4], // 高井田
      ['sk:station:kansai:osaka-metro-ksj-007232', 1.8], // 長田
    ],
  },
  {
    lineId: 'sk:line:kansai:kyoto-subway-karasuma',
    sourceIds: [source.kyotoSubway.id, source.kyotoSubwayTotals.id],
    start: 'sk:station:kansai:kyoto-subway-ksj-005791', // 国際会館
    stops: [
      ['sk:station:kansai:kyoto-subway-ksj-005827', 1.6], // 松ヶ崎
      ['sk:station:kansai:kyoto-subway-ksj-005829', 1], // 北山
      ['sk:station:kansai:kyoto-subway-ksj-005845', 1.2], // 北大路
      ['sk:station:kansai:kyoto-subway-ksj-005863', 0.8], // 鞍馬口
      ['sk:station:kansai:kyoto-subway-ksj-005877', 0.8], // 今出川
      ['sk:station:kansai:kyoto-subway-ksj-005929', 1.5], // 丸太町
      ['sk:station:kansai:kyoto-subway-ksj-005962', 0.7], // 烏丸御池
      ['sk:station:kansai:kyoto-subway-shijo', 0.9], // 四条（地下鉄）
      ['sk:station:kansai:kyoto-subway-ksj-006029', 0.8], // 五条
      ['sk:station:kansai:kyoto-subway-kyoto', 1], // 京都駅（京都市営地下鉄）
      ['sk:station:kansai:kyoto-subway-ksj-006102', 0.8], // 九条
      ['sk:station:kansai:kyoto-subway-ksj-006126', 0.7], // 十条
      ['sk:station:kansai:kyoto-subway-ksj-006157', 1.2], // くいな橋
      ['sk:station:kansai:kyoto-subway-takeda', 0.7], // 竹田（地下鉄）
    ],
  },
  {
    lineId: 'sk:line:kansai:kyoto-subway-tozai',
    sourceIds: [source.kyotoSubway.id, source.kyotoSubwayTotals.id],
    start: 'sk:station:kansai:kyoto-subway-ksj-006224', // 六地蔵
    stops: [
      ['sk:station:kansai:kyoto-subway-ksj-006212', 1.1], // 石田
      ['sk:station:kansai:kyoto-subway-ksj-006192', 1.3], // 醍醐
      ['sk:station:kansai:kyoto-subway-ksj-006162', 1.2], // 小野
      ['sk:station:kansai:kyoto-subway-ksj-006125', 1.3], // 椥辻
      ['sk:station:kansai:kyoto-subway-ksj-006091', 1], // 東野
      ['sk:station:kansai:kyoto-subway-yamashina', 1.1], // 山科（地下鉄）
      ['sk:station:kansai:kyoto-subway-misasagi', 1.7], // 御陵（地下鉄）
      ['sk:station:kansai:kyoto-subway-ksj-005978', 1.8], // 蹴上
      ['sk:station:kansai:kyoto-subway-ksj-005969', 1], // 東山
      ['sk:station:kansai:kyoto-subway-sanjo-keihan', 0.6], // 三条京阪（地下鉄）
      ['sk:station:kansai:kyoto-subway-ksj-005960', 0.5], // 京都市役所前
      ['sk:station:kansai:kyoto-subway-ksj-005962', 0.9], // 烏丸御池
      ['sk:station:kansai:kyoto-subway-ksj-005950', 0.8], // 二条城前
      ['sk:station:kansai:kyoto-subway-ksj-005949', 0.8], // 二条
      ['sk:station:kansai:kyoto-subway-ksj-005957', 1.1], // 西大路御池
      ['sk:station:kansai:kyoto-subway-ksj-005959', 1.3], // 太秦天神川
    ],
  },
];

function pairKey(lineId: SkId<'line'>, from: SkId<'station'>, to: SkId<'station'>): string {
  return from < to ? `${lineId}/${from}/${to}` : `${lineId}/${to}/${from}`;
}

export function applyKansaiOperatingKm(graph: TrackGraph): TrackGraph {
  const kmByLineAndPair = new Map<string, { km: number; line: OperatingKmLine }>();
  for (const line of operatingKmLines) {
    let previous = line.start;
    for (const [next, km] of line.stops) {
      kmByLineAndPair.set(pairKey(line.lineId, previous, next), { km, line });
      previous = next;
    }
  }

  return {
    ...graph,
    sources: [...graph.sources, ...Object.values(source)],
    segments: graph.segments.map((segment) => {
      for (const lineId of segment.railLineIds) {
        const match = kmByLineAndPair.get(
          pairKey(lineId, segment.fromStationId, segment.toStationId),
        );
        if (!match) {
          continue;
        }

        const provenance = {
          ...segment.provenance,
          sourceIds: [...segment.provenance.sourceIds, ...match.line.sourceIds],
          lastVerifiedAt: RETRIEVED_AT,
        };
        if (match.line.note) {
          provenance.note = [provenance.note, match.line.note].filter(Boolean).join(' ');
        }
        return {
          ...segment,
          operatingKm: match.km,
          distanceNature: 'manual-verified',
          provenance,
        };
      }
      return segment;
    }),
  };
}
