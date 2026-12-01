import type { FareQuoteStatus, SkId, SurchargeType, TicketType } from '@senkiro/contracts';

export interface GoldenFareCase {
  id: string;
  from: SkId<'station'>;
  to: SkId<'station'>;
  travelDate: string;
  ticketType: TicketType;
  surcharges: SurchargeType[];
  expectedStatus: FareQuoteStatus;
  expectedYen: number | null;
  source: { url: string; retrievedAt: string; note: string };
  through?: SkId<'through'>;
  service?: string;
  via?: SkId<'station'>[];
  amountRuleId?: string;
  requiredGroups?: SurchargeType[][];
  unsupportedRequired?: string[];
}

const jrSpecific =
  'https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_04_tokuteikukan.pdf';
const jrIc = 'https://www.jr-odekake.net/icoca/guide/point/point.html';
const jrElectric =
  'https://www.jr-odekake.net/railroad/keihanshin-area/assets/pdf/240814_00_futsu.pdf';
const jrCentral = 'https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045002.pdf';
const jrCalendar = 'https://railway.jr-central.co.jp/ticket-rule/cjr-regulation/_pdf/000045169.pdf';
const jrWestCharges =
  'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index54.html';
const jrGreen = 'https://www.jr-odekake.net/ticket/guide/ebook/pages/pageindices/index56.html';
const aSeat = 'https://www.jr-odekake.net/railroad/service/suwaloca/';
const hankyu = 'https://www.hankyu.co.jp/traveler/01_ryoryaku.pdf';
const privace = 'https://www.hankyu.co.jp/privace/index.html';
const keihan =
  'https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-01_20251001.pdf';
const premium =
  'https://www.keihan.co.jp/traffic/ticket/information/terms/assets/pdf/terms-003-03.pdf';
const hanshin = 'https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-passenger.pdf';
const kintetsu = 'https://www.kintetsu.co.jp/gyoumu/kippu/pdf/kirotei_20260314.pdf';
const metro = 'https://subway.osakametro.co.jp/guide/fare/fare/price.php';
const kyoto = 'https://www2.city.kyoto.lg.jp/kotsu/webguide/ja/fare/fare_tika.html';
const takeda =
  'https://www.city.kyoto.lg.jp/kotsu/cmsfiles/contents/0000240/240757/R050401tikatetukinntetu.pdf';
const misasagi = 'https://www.city.kyoto.lg.jp/kotsu/page/0000204850.html';

const station = (slug: string): SkId<'station'> => `sk:station:kansai:${slug}`;
type Options = Partial<Omit<GoldenFareCase, 'id' | 'from' | 'to' | 'expectedYen' | 'source'>>;
type PricedPair = readonly [from: string, to: string, yen: number, options?: Options];

function pricedCases(
  group: string,
  url: string,
  note: string,
  pairs: readonly PricedPair[],
): GoldenFareCase[] {
  return pairs.map(([from, to, expectedYen, options], i) => ({
    id: `${group}-${String(i + 1).padStart(2, '0')}`,
    from: station(from),
    to: station(to),
    travelDate: '2026-12-05',
    ticketType: 'ordinary_paper',
    surcharges: [],
    expectedStatus: 'OK',
    expectedYen,
    source: { url, retrievedAt: '2026-12-01', note },
    ...options,
  }));
}

const jrWest = pricedCases('jr-specific', jrSpecific, '大阪地区の特定区間の成人普通運賃。', [
  ['jr-west-osaka', 'jr-west-kyoto', 580],
  ['jr-west-osaka', 'jr-west-ksj-006096', 580],
  ['jr-west-osaka', 'jr-west-ksj-006152', 580],
  ['jr-west-osaka', 'jr-west-ksj-006178', 580],
  ['jr-west-osaka', 'jr-west-ksj-006432', 290],
  ['jr-west-osaka', 'jr-west-ksj-006467', 290],
  ['jr-west-osaka', 'jr-west-ksj-006498', 280],
  ['jr-west-osaka', 'jr-west-sannomiya', 420],
  ['jr-west-osaka', 'jr-west-ksj-007046', 420],
  ['jr-west-osaka', 'jr-west-ksj-007033', 420],
  ['jr-west-osaka', 'jr-west-ksj-007004', 420],
  ['jr-west-osaka', 'jr-west-ksj-006974', 410],
  ['jr-west-osaka', 'jr-west-ksj-006941', 410],
  ['jr-west-osaka', 'jr-west-ksj-006926', 410],
  ['jr-west-osaka', 'jr-west-ksj-006908', 320],
  ['jr-west-osaka', 'jr-west-ksj-006880', 320],
  ['jr-west-osaka', 'jr-west-ksj-006881', 320],
  ['jr-west-shinosaka', 'jr-west-kyoto', 580],
  ['jr-west-shinosaka', 'jr-west-ksj-006096', 580],
  ['jr-west-shinosaka', 'jr-west-ksj-006258', 490],
  ['jr-west-shinosaka', 'jr-west-ksj-006329', 410],
  ['jr-west-shinosaka', 'jr-west-ksj-006359', 410],
  ['jr-west-shinosaka', 'jr-west-ksj-006432', 280],
  ['jr-west-ksj-006878', 'jr-west-kyoto', 580],
  ['jr-west-ksj-006779', 'jr-west-ksj-006258', 490],
  ['jr-west-ksj-006721', 'jr-west-ksj-006152', 490],
  ['jr-west-ksj-006672', 'jr-west-kyoto', 580],
  ['jr-west-ksj-006567', 'jr-west-kyoto', 490],
  ['jr-west-ksj-006498', 'jr-west-ksj-006096', 410],
  ['jr-west-ksj-006432', 'jr-west-kyoto', 410],
  ['jr-west-kyoto', 'jr-west-sannomiya', 1110],
]);

const ic = { ticketType: 'ic_card' } as const;
const jrIcCases = pricedCases('jr-ic', jrIc, '运营商 ICOCA 成人示例。第 1 例明确走环状线长路径。', [
  [
    'jr-west-osaka',
    'jr-west-kyobashi',
    180,
    {
      ...ic,
      via: [
        station('jr-west-ksj-007091'),
        station('jr-west-tennoji'),
        station('jr-west-ksj-007434'),
      ],
    },
  ],
  ['jr-west-osaka', 'jr-west-ksj-007187', 180, ic],
  ['jr-west-shinosaka', 'jr-west-tennoji', 240, ic],
  ['jr-west-kyobashi', 'jr-west-ksj-006918', 240, ic],
]);

const jrBoundary = pricedCases(
  'jr-boundary',
  jrSpecific,
  '京都－大阪普通運賃。旅客営業規則第80条适用于经新大阪的东海道新干线与并行在来线。',
  [['jr-central-kyoto', 'jr-west-osaka', 580]],
);
const ordinaryCases = [
  ...pricedCases('hankyu', hankyu, '阪急別表第２号成人普通運賃。', [
    ['hankyu-osaka-umeda', 'hankyu-juso', 170],
    ['hankyu-awaji', 'hankyu-ksj-006924', 170, ic],
    ['hankyu-karasuma', 'hankyu-ksj-005995', 170],
    ['hankyu-ksj-005995', 'hankyu-ksj-005996', 170, ic],
    ['hankyu-ksj-006045', 'hankyu-ksj-006103', 170],
    ['hankyu-ksj-006103', 'hankyu-ksj-006156', 170],
    ['hankyu-osaka-umeda', 'hankyu-kyoto-kawaramachi', 410, ic],
    ['hankyu-ksj-006156', 'hankyu-ksj-006216', 170],
  ]),
  ...pricedCases('keihan', keihan, '京阪別表第１号成人普通運賃。', [
    ['keihan-gion-shijo', 'keihan-ksj-006021', 180],
    ['keihan-ksj-006021', 'keihan-shichijo', 180, ic],
    ['keihan-ksj-006121', 'keihan-ksj-006137', 180],
    ['keihan-ksj-006137', 'keihan-ksj-006154', 180, ic],
    ['keihan-ksj-006154', 'keihan-ksj-006169', 180],
    ['keihan-ksj-006169', 'keihan-ksj-006198', 180],
    ['keihan-ksj-006245', 'keihan-ksj-006293', 240, ic],
    ['keihan-yodoyabashi', 'keihan-sanjo', 490],
  ]),
  ...pricedCases('hanshin', hanshin, '阪神別表２号成人普通運賃。', [
    ['hanshin-ksj-006894', 'hanshin-ksj-006907', 160],
    ['hanshin-ksj-006894', 'hanshin-ksj-006917', 160, ic],
    ['hanshin-ksj-006907', 'hanshin-ksj-006921', 160],
    ['hanshin-ksj-006917', 'hanshin-ksj-006939', 160, ic],
    ['hanshin-ksj-006921', 'hanshin-ksj-006936', 160],
    ['hanshin-ksj-006936', 'hanshin-ksj-006963', 160],
    ['hanshin-ksj-006939', 'hanshin-ksj-006954', 160, ic],
    ['hanshin-osaka-umeda', 'hanshin-kobe-sannomiya', 330],
  ]),
  ...pricedCases('kintetsu', kintetsu, '近鉄別表第４号成人普通運賃。', [
    ['kintetsu-ksj-006099', 'kintetsu-ksj-006120', 180],
    ['kintetsu-ksj-006120', 'kintetsu-ksj-006149', 180, ic],
    ['kintetsu-ksj-006149', 'kintetsu-takeda', 180],
    ['kintetsu-ksj-006203', 'kintetsu-ksj-006219', 180, ic],
    ['kintetsu-ksj-006219', 'kintetsu-ksj-006225', 180],
    ['kintetsu-ksj-006225', 'kintetsu-ksj-006275', 180],
    ['kintetsu-osaka-namba', 'kintetsu-ksj-007330', 240, ic],
    ['kintetsu-osaka-namba', 'kintetsu-kintetsu-nara', 680],
  ]),
  ...pricedCases(
    'osaka-metro',
    metro,
    'Osaka Metro 成人普通区数价表。区数按官方地下鉄運賃区数表。',
    [
      ['osaka-metro-ksj-006835', 'osaka-metro-ksj-006883', 190],
      ['osaka-metro-nishiumeda', 'osaka-metro-ksj-007143', 190, ic],
      ['osaka-metro-tenjimbashisuji-rokuchome', 'osaka-metro-ksj-007061', 190],
      ['osaka-metro-ksj-006800', 'osaka-metro-umeda', 240, ic],
      ['osaka-metro-ksj-006800', 'osaka-metro-namba', 290],
      ['osaka-metro-ksj-006800', 'osaka-metro-tennoji', 340],
      ['osaka-metro-ksj-006800', 'osaka-metro-ksj-007711', 390, ic],
      ['osaka-metro-ksj-007464', 'osaka-metro-ksj-007232', 340],
    ],
  ),
  ...pricedCases('kyoto-subway', kyoto, '京都市営地下鉄成人普通区数价表。', [
    ['kyoto-subway-ksj-005791', 'kyoto-subway-ksj-005827', 220],
    ['kyoto-subway-ksj-005827', 'kyoto-subway-ksj-005829', 220, ic],
    ['kyoto-subway-ksj-005829', 'kyoto-subway-ksj-005845', 220],
    ['kyoto-subway-ksj-005845', 'kyoto-subway-ksj-005863', 220, ic],
    ['kyoto-subway-ksj-005863', 'kyoto-subway-ksj-005877', 220],
    ['kyoto-subway-ksj-005960', 'kyoto-subway-sanjo-keihan', 220],
    ['kyoto-subway-kyoto', 'kyoto-subway-takeda', 260, ic],
    ['kyoto-subway-ksj-005959', 'kyoto-subway-ksj-006224', 360],
  ]),
];

const keihanSpecificCases = pricedCases(
  'keihan-specific',
  'https://www.keihan.co.jp/traffic/ticket/information/identify.html',
  '京阪 大江橋—京橋の大人片道特定運賃。',
  [['keihan-ksj-007110', 'keihan-kyobashi', 180]],
);

const viaTakeda = { through: 'sk:through:kansai:kintetsu-kyoto-kyoto-subway-karasuma' } as const;
const viaMisasagi = { through: 'sk:through:kansai:keihan-keishin-kyoto-subway-tozai' } as const;
const connections = [
  ...pricedCases('through-takeda', takeda, '竹田駅経由・地下鉄近鉄連絡成人普通運賃表。', [
    ['kyoto-subway-ksj-006102', 'kintetsu-ksj-006203', 380, viaTakeda],
    ['kyoto-subway-ksj-006126', 'kintetsu-ksj-006203', 380, viaTakeda],
    ['kyoto-subway-ksj-006157', 'kintetsu-ksj-006203', 380, viaTakeda],
    ['kyoto-subway-ksj-006102', 'kintetsu-ksj-006219', 380, viaTakeda],
    ['kyoto-subway-ksj-006126', 'kintetsu-ksj-006225', 380, viaTakeda],
    ['kyoto-subway-ksj-006157', 'kintetsu-ksj-006225', 380, viaTakeda],
    ['kyoto-subway-kyoto', 'kintetsu-ksj-006203', 430, viaTakeda],
    ['kyoto-subway-kyoto', 'kintetsu-ksj-006219', 430, viaTakeda],
  ]),
  ...pricedCases(
    'through-misasagi',
    misasagi,
    '京都市交通局 FAQ Q6 公布的京阪山科与三条京阪成人连络运价。',
    [['keihan-keihan-yamashina', 'kyoto-subway-sanjo-keihan', 390, viaMisasagi]],
  ),
];

function seat(service: string, selected: SurchargeType, amountRuleId: string): Options {
  return { service, surcharges: [selected], amountRuleId };
}
const jrCentralStations = ['jr-central-kyoto', 'jr-central-shinosaka'] as const;
const harukaStations = ['jr-west-kyoto', 'jr-west-shinosaka'] as const;
const seats = [
  ...pricedCases('seat-shinkansen', jrCentral, '东海道新干线官方普通席料金。核对单项金额。', [
    [
      ...jrCentralStations,
      870,
      seat('ひかり', 'limited_express_non_reserved', 'jr-central-unreserved'),
    ],
    [
      'jr-central-shinosaka',
      'jr-central-kyoto',
      870,
      seat('こだま', 'limited_express_non_reserved', 'jr-central-unreserved'),
    ],
    [...jrCentralStations, 2290, seat('ひかり', 'limited_express_reserved', 'jr-central-reserved')],
    [...jrCentralStations, 2500, seat('のぞみ', 'limited_express_reserved', 'jr-central-reserved')],
  ]),
  ...pricedCases(
    'seat-haruka',
    jrWestCharges,
    'JR 西日本在来线 B 特急料金，50 公里以内。核对单项金额。',
    [
      [
        ...harukaStations,
        760,
        seat('特急はるか', 'limited_express_non_reserved', 'jr-west-haruka-express'),
      ],
      [
        ...harukaStations,
        1290,
        seat('特急はるか', 'limited_express_reserved', 'jr-west-haruka-express'),
      ],
    ],
  ),
  ...pricedCases('seat-green', jrGreen, '100 公里以内绿色车厢费。以绿色车厢费明细为对账金额。', [
    [...jrCentralStations, 1300, seat('ひかり', 'green_car', 'jr-central-green')],
    [...harukaStations, 1300, seat('特急はるか', 'green_car', 'jr-west-green')],
  ]),
  ...pricedCases('seat-a', aSeat, '新快速 Aシート普通座席指定券。', [
    ['jr-west-kyoto', 'jr-west-osaka', 840, seat('新快速', 'a_seat', 'jr-west-a-seat')],
  ]),
  ...pricedCases('seat-privace', privace, '阪急 PRiVACE 一律料金。', [
    [
      'hankyu-osaka-umeda',
      'hankyu-kyoto-kawaramachi',
      500,
      seat('特急', 'privace', 'hankyu-privace'),
    ],
    ['hankyu-osaka-umeda', 'hankyu-juso', 500, seat('特急', 'privace', 'hankyu-privace')],
  ]),
  ...pricedCases('seat-premium', premium, '京阪 Premium Car 的两个成人距离档。', [
    ['keihan-yodoyabashi', 'keihan-sanjo', 500, seat('特急', 'premium_car', 'keihan-premium-car')],
    [
      'keihan-yodoyabashi',
      'keihan-shichijo',
      500,
      seat('特急', 'premium_car', 'keihan-premium-car'),
    ],
  ]),
  ...pricedCases(
    'seat-kintetsu',
    kintetsu,
    '近鉄 §3 的特急与ひのとり特别车辆料金。核对单项金额。',
    [
      [
        'kintetsu-osaka-namba',
        'kintetsu-kintetsu-nara',
        520,
        seat('特急', 'kintetsu_limited_express', 'kintetsu-express'),
      ],
      [
        'kintetsu-osaka-namba',
        'kintetsu-ksj-007330',
        100,
        {
          ...seat('ひのとり', 'hinotori_regular', 'kintetsu-hinotori-regular'),
          surcharges: ['kintetsu_limited_express', 'hinotori_regular'],
        },
      ],
      [
        'kintetsu-osaka-namba',
        'kintetsu-ksj-007330',
        300,
        {
          ...seat('ひのとり', 'hinotori_premium', 'kintetsu-hinotori-premium'),
          surcharges: ['kintetsu_limited_express', 'hinotori_premium'],
        },
      ],
    ],
  ),
];

const rejectRows: readonly (readonly [
  string,
  string,
  FareQuoteStatus,
  string,
  string,
  Options?,
])[] = [
  [
    'jr-west-osaka',
    'jr-west-kyoto',
    'STALE_RULE',
    jrSpecific,
    '早于已登记的改定版。',
    { travelDate: '2025-03-31' },
  ],
  [
    'jr-west-shinosaka',
    'jr-west-kyoto',
    'STALE_RULE',
    jrSpecific,
    '早于已登记的改定版。',
    { travelDate: '2023-12-01' },
  ],
  [
    'keihan-yodoyabashi',
    'keihan-sanjo',
    'STALE_RULE',
    keihan,
    '早于京阪现行价表。',
    { travelDate: '2025-09-30' },
  ],
  [
    'hanshin-osaka-namba',
    'hanshin-ksj-007187',
    'STALE_RULE',
    hanshin,
    '早于已核实阪神版。',
    { travelDate: '2026-03-13' },
  ],
  [
    'kyoto-subway-kyoto',
    'kyoto-subway-takeda',
    'STALE_RULE',
    kyoto,
    '早于已登记地铁指南。',
    { travelDate: '2025-09-30' },
  ],
  [
    'osaka-metro-umeda',
    'osaka-metro-tennoji',
    'STALE_RULE',
    metro,
    '早于所用别表 2 版。',
    { travelDate: '2025-01-18' },
  ],
  [...jrCentralStations, 'UNSUPPORTED', jrCentral, '普通储值 IC 不等同新干线票。', ic],
  ['jr-central-shinosaka', 'jr-central-kyoto', 'UNSUPPORTED', jrCentral, '反向普通储值 IC。', ic],
  [
    ...jrCentralStations,
    'MISSING_DATA',
    jrCalendar,
    '指定席早于已核实日历。',
    {
      ...seat('ひかり', 'limited_express_reserved', 'jr-central-reserved'),
      travelDate: '2026-03-15',
    },
  ],
  [
    ...jrCentralStations,
    'MISSING_DATA',
    jrCalendar,
    '指定席晚于已核实日历。',
    {
      ...seat('のぞみ', 'limited_express_reserved', 'jr-central-reserved'),
      travelDate: '2028-04-01',
    },
  ],
  [
    ...jrCentralStations,
    'MISSING_DATA',
    jrCalendar,
    '绿色车厢晚于已核实日历。',
    { ...seat('ひかり', 'green_car', 'jr-central-green'), travelDate: '2028-04-02' },
  ],
  [
    ...harukaStations,
    'MISSING_DATA',
    jrWestCharges,
    'はるか指定席晚于已核实日历。',
    {
      ...seat('はるか', 'limited_express_reserved', 'jr-west-haruka-express'),
      travelDate: '2027-04-01',
    },
  ],
  [
    ...jrCentralStations,
    'UNSUPPORTED',
    'https://railway.jr-central.co.jp/nozomi/',
    '全席指定日无自由座席。',
    {
      ...seat('のぞみ', 'limited_express_non_reserved', 'jr-central-unreserved'),
      travelDate: '2026-12-31',
    },
  ],
  [
    'kintetsu-osaka-namba',
    'kintetsu-ksj-007330',
    'UNSUPPORTED',
    kintetsu,
    '旧 hinotori 无档位。',
    seat('ひのとり', 'hinotori', 'kintetsu-hinotori-regular'),
  ],
  [
    'kintetsu-osaka-namba',
    'kintetsu-ksj-007330',
    'UNSUPPORTED',
    kintetsu,
    'ひのとり档位缺选。',
    {
      service: 'ひのとり',
      surcharges: ['kintetsu_limited_express'],
      requiredGroups: [['kintetsu_limited_express'], ['hinotori_regular', 'hinotori_premium']],
    },
  ],
  [
    'kintetsu-osaka-namba',
    'kintetsu-ksj-007330',
    'UNSUPPORTED',
    kintetsu,
    'ひのとり同组多选。',
    {
      service: 'ひのとり',
      surcharges: ['kintetsu_limited_express', 'hinotori_regular', 'hinotori_premium'],
      requiredGroups: [['kintetsu_limited_express'], ['hinotori_regular', 'hinotori_premium']],
    },
  ],
  [
    'keihan-yodoyabashi',
    'keihan-sanjo',
    'UNSUPPORTED',
    'https://www.keihan.co.jp/traffic/liner/',
    'ライナー券尚无类型。',
    { service: 'ライナー', unsupportedRequired: ['ライナー券'] },
  ],
  [
    'hanshin-ksj-007187',
    'kintetsu-ksj-007317',
    'UNSUPPORTED',
    'https://www.hanshin.co.jp/ticket/yakkan/pdf/hanshin-contacttransportation.pdf',
    '该图可走直通，普通储值 IC 连络条件未核实。',
    { ...ic, through: 'sk:through:kansai:hanshin-namba-kintetsu-nara' },
  ],
  [
    'kyoto-subway-kyoto',
    'kintetsu-ksj-006099',
    'UNSUPPORTED',
    takeda,
    '近铁东寺在竹田北侧，超出公布的竹田直通范围。',
    { ...ic, ...viaTakeda },
  ],
  ['jr-west-osaka', 'jr-west-osaka', 'NOT_APPLICABLE', jrElectric, '同站无单程运价。'],
  [
    'kintetsu-kyoto',
    'kyoto-subway-kyoto',
    'UNSUPPORTED',
    takeda,
    '京都站两家运营商的单次报价不适用竹田连络票。',
  ],
  ['jr-west-osaka', 'jr-west-himeji', 'MISSING_DATA', jrElectric, '跨出 P2-D1 营业キロ覆盖。'],
];

export const goldenFareCases: readonly GoldenFareCase[] = [
  ...jrWest,
  ...jrIcCases,
  ...jrBoundary,
  ...ordinaryCases,
  ...keihanSpecificCases,
  ...connections,
  ...seats,
  ...rejectRows.map(([from, to, expectedStatus, url, note, options], i) => ({
    id: `reject-${String(i + 1).padStart(2, '0')}`,
    from: station(from),
    to: station(to),
    travelDate: '2026-12-05',
    ticketType: 'ordinary_paper' as const,
    surcharges: [],
    expectedStatus,
    expectedYen: null,
    source: { url, retrievedAt: '2026-12-01', note },
    ...options,
  })),
];
