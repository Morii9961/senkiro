import { capacity, car, factSource, text, wikipediaSource } from '../build.ts';
import type { CarDesignation, CarLayout, Formation, SeatLayoutBook } from '../types.ts';
import {
  PLAIN_ENDS,
  POSITION_NOTE,
  recliningCar,
  suburbanCar,
  TOILET_END,
  withFoldingSeats,
} from './jr-west-suburban.ts';

const WIKI = 'src-223-wikipedia';
const SEATS_2000 = 'src-223-2000-seats';
const COUNTS_2000 = 'src-223-2000-counts';
const A_SEAT = 'src-223-aseat-mynavi';
const A_SEAT_COUNT = 'src-223-aseat-passcase';

const LEAD = 19670;
const BASE = { leadLengthMm: LEAD, windows: 'not-found' } as const;
const REAR_BOX = { left: 'cab', right: { top: 'box', bottom: 'box' } } as const;

const UNPUBLISHED = (names: readonly [string, string, string]) =>
  text(
    `${names[0]}的每车座席数没有查到，图上席数由公开的排法推得。${POSITION_NOTE.zh}`,
    `${names[1]}の1両ごとの座席数は確認できず、図の席数は公表の並びから求めた。${POSITION_NOTE.ja}`,
    `No per-car seat count was found for ${names[2]}; the number drawn follows from the published pattern. ${POSITION_NOTE.en}`,
  );

const NOTE_1000 = UNPUBLISHED(['1000 番台', '1000番台', 'the 1000 subtype']);
const NOTE_2500 = UNPUBLISHED(['2500 番台中间车', '2500番台中間車', 'intermediate 2500 cars']);

const SINGLE_SIDE = text(
  `单人席在哪一侧没有查到，图上统一画在上侧。${POSITION_NOTE.zh}`,
  `1人掛けがどちら側かは確認できず、図では上側に統一した。${POSITION_NOTE.ja}`,
  `Which side has the single seats was not found; they are always drawn on the top side. ${POSITION_NOTE.en}`,
);

const layouts: readonly CarLayout[] = [
  suburbanCar({
    ...BASE,
    ...REAR_BOX,
    id: '223-2000-kumoha',
    names: text('2000 番台 クモハ223', '2000番台 クモハ223', '2000 subtype, KuMoHa 223'),
    abreast: 4,
    rows: 5,
    capacity: { ...withFoldingSeats(48, 0, COUNTS_2000), total: null },
    note: POSITION_NOTE,
    sourceIds: [WIKI, SEATS_2000, COUNTS_2000],
  }),
  suburbanCar({
    ...BASE,
    ...PLAIN_ENDS,
    id: '223-2000-middle',
    names: text('2000 番台 中间车', '2000番台 中間車', '2000 subtype, intermediate car'),
    abreast: 4,
    rows: 5,
    capacity: { ...withFoldingSeats(56, 0, COUNTS_2000), total: null },
    note: POSITION_NOTE,
    sourceIds: [WIKI, SEATS_2000, COUNTS_2000],
  }),
  suburbanCar({
    ...BASE,
    ...TOILET_END,
    id: '223-2000-kuha',
    names: text('2000 番台 クハ222', '2000番台 クハ222', '2000 subtype, KuHa 222'),
    abreast: 4,
    rows: 5,
    capacity: { ...withFoldingSeats(40, 0, COUNTS_2000), total: null },
    note: POSITION_NOTE,
    sourceIds: [WIKI, SEATS_2000, COUNTS_2000],
  }),
  suburbanCar({
    ...BASE,
    ...REAR_BOX,
    id: '223-1000-kumoha',
    names: text('1000 番台 クモハ223', '1000番台 クモハ223', '1000 subtype, KuMoHa 223'),
    abreast: 4,
    rows: 5,
    capacity: capacity(null, null, []),
    note: NOTE_1000,
    sourceIds: [WIKI],
  }),
  suburbanCar({
    ...BASE,
    ...PLAIN_ENDS,
    id: '223-1000-middle',
    names: text('1000 番台 中间车', '1000番台 中間車', '1000 subtype, intermediate car'),
    abreast: 4,
    rows: 5,
    capacity: capacity(null, null, []),
    note: NOTE_1000,
    sourceIds: [WIKI],
  }),
  recliningCar({
    id: '223-1000-aseat',
    names: text(
      '1000 番台 クハ222-1007、1008（A 座车厢）',
      '1000番台 クハ222-1007・1008（Aシート車）',
      '1000 subtype, KuHa 222-1007 and 1008 (A-SEAT)',
    ),
    lengthMm: LEAD,
    pitch: 970,
    fullRows: 11,
    hasHalfRow: true,
    hasSideSeat: false,
    doorWidth: 1300,
    capacity: capacity(46, null, [A_SEAT]),
    note: text(
      '座席 46、排距 970 mm、第 12 排只有一对座席且旁边是行李处，都有资料。车上有席号，但字母在哪一侧、第 1 排在哪一端没有可靠来源，所以不写席号。毫米位置为推定。',
      '座席46、間隔970 mm、12番は片側2席のみで隣が荷物置場という点は資料による。席番はあるが、アルファベットの側と1番の位置を確認できないため記していない。寸法は推定。',
      'The 46 seats, the 970 mm pitch and the single pair in row 12 beside a luggage rack are documented. The car has seat numbers, but no reliable source shows which side the letters start on or which end is row 1, so none are given. Positions are inferred.',
    ),
    sourceIds: [WIKI, A_SEAT, A_SEAT_COUNT],
  }),
  suburbanCar({
    ...BASE,
    ...REAR_BOX,
    id: '223-0-kumoha',
    names: text('0 番台 クモハ223', '0番台 クモハ223', '0 subtype, KuMoHa 223'),
    abreast: 3,
    rows: 6,
    capacity: capacity(44, 132, [WIKI]),
    note: SINGLE_SIDE,
    sourceIds: [WIKI],
  }),
  suburbanCar({
    ...BASE,
    ...PLAIN_ENDS,
    id: '223-0-middle',
    names: text('0 番台 中间车', '0番台 中間車', '0 subtype, intermediate car'),
    abreast: 3,
    rows: 6,
    capacity: capacity(52, 143, [WIKI]),
    note: SINGLE_SIDE,
    sourceIds: [WIKI],
  }),
  suburbanCar({
    ...BASE,
    ...REAR_BOX,
    id: '223-2500-kumoha',
    names: text('2500 番台 クモハ223', '2500番台 クモハ223', '2500 subtype, KuMoHa 223'),
    abreast: 3,
    rows: 5,
    capacity: capacity(38, 134, [WIKI]),
    note: SINGLE_SIDE,
    sourceIds: [WIKI],
  }),
  suburbanCar({
    ...BASE,
    ...PLAIN_ENDS,
    id: '223-2500-middle',
    names: text('2500 番台 中间车', '2500番台 中間車', '2500 subtype, intermediate car'),
    abreast: 3,
    rows: 5,
    capacity: capacity(null, null, []),
    note: NOTE_2500,
    sourceIds: [WIKI],
  }),
  suburbanCar({
    ...BASE,
    ...TOILET_END,
    id: '223-2500-kuha',
    names: text('2500 番台 クハ222', '2500番台 クハ222', '2500 subtype, KuHa 222'),
    abreast: 3,
    rows: 5,
    capacity: capacity(30, 130, [WIKI]),
    note: SINGLE_SIDE,
    sourceIds: [WIKI],
  }),
];

const KOBE_ENDS = {
  left: text('敦贺·柘植', '敦賀・柘植', 'Tsuruga / Tsuge'),
  right: text('上郡·播州赤穗', '上郡・播州赤穂', 'Kamigori / Banshu-Ako'),
};
const HANWA_ENDS = {
  left: text('天王寺', '天王寺', 'Tennoji'),
  right: text('关西机场·纪伊田边', '関西空港・紀伊田辺', 'Kansai Airport / Kii-Tanabe'),
};

const NUMBER_NOTE = text(
  '号车从右端数起，是按「A 座车厢为 9 号车」推定的。与其他编组连挂时号码会变，4 节编组接在后面时为 9 至 12 号车。',
  '号車は「Aシート車が9号車」であることから右端を1号車と推定した。他編成と併結すると番号が変わり、4両編成は9〜12号車になる。',
  'Car numbers count from the right end, inferred from the A-SEAT car being car 9. They change when sets are coupled: a four-car set then runs as cars 9 to 12.',
);
const HANWA_NUMBER_NOTE = text(
  '右端为 1 号车是推定。两组连挂时，另一组的号码会接着往下数。',
  '右端を1号車としたのは推定。2編成を併結すると、もう一方の号車番号は続き番号になる。',
  'Car 1 at the right end is inferred. When two sets are coupled, the numbers of the other set continue from this one.',
);

const RESERVED: CarDesignation = {
  kind: 'reserved',
  condition: text(
    '新快速的「A 座」列车',
    '新快速「Aシート」連結列車',
    'On Special Rapid trains with A-SEAT',
  ),
  sourceIds: [A_SEAT],
};

/** Codes are listed from the left end, which carries the highest car number. */
function formation(
  input: Omit<Formation, 'cars' | 'published' | 'sourceIds'> & {
    cars: readonly (readonly [layoutId: string, modelCode: string])[];
  },
): Formation {
  return {
    ...input,
    cars: input.cars.map(([layoutId, modelCode], index) =>
      car(input.cars.length - index, layoutId, modelCode, {
        designations: layoutId.endsWith('aseat') ? [RESERVED] : [],
      }),
    ),
    published: { seats: null, total: null },
    sourceIds: [WIKI],
  };
}

const hanwaZero = formation({
  id: '223-0-4car',
  names: text('0 番台 4 节（阪和线）', '0番台 4両（阪和線）', '0 subtype, 4 cars (Hanwa Line)'),
  ends: HANWA_ENDS,
  note: HANWA_NUMBER_NOTE,
  cars: [
    ['223-0-kumoha', 'クモハ223-0'],
    ['223-0-middle', 'サハ223-100'],
    ['223-0-middle', 'モハ223-0'],
  ],
});

const MIDDLE_2000 = '223-2000-middle';

export const JR_WEST_223_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-west-223',
  sources: [
    wikipediaSource(
      WIKI,
      'JR西日本223系電車',
      'Formations, dimensions, seat pattern by subtype, capacity of the 0 and 2500 subtypes.',
    ),
    factSource({
      id: SEATS_2000,
      title: '223系2000番台',
      publisher: '鉄道車両の部屋',
      url: 'https://jrrollingstock.travel.coocan.jp/Urban/223-2000~jp.html',
      notes: 'Seat pattern of the 2000 subtype.',
    }),
    factSource({
      id: COUNTS_2000,
      title: 'JR西日本223系2000番台W編成',
      publisher: 'メインターミナル｜硬式鉄道部',
      url: 'https://express22.xsrv.jp/maintarminal/jw2232000/',
      notes:
        'Seats without folding seats: 48 (cab car without toilet), 56 (intermediate), 40 (toilet car).',
    }),
    factSource({
      id: A_SEAT,
      title: 'JR西日本223系、新快速「Aシート」特急車並みの車内に',
      publisher: 'マイナビニュース',
      url: 'https://news.mynavi.jp/article/20190227-aseat/',
      sourceDate: '2019-02-27',
      notes: 'KuHa 222-1007 and 1008: 46 reclining seats, 970 mm pitch, facilities.',
    }),
    factSource({
      id: A_SEAT_COUNT,
      title: '225系Aシートは何が変わった？謎めいた優先座席の理由',
      publisher: 'Pass-case.com',
      url: 'https://pass-case.com/area/kinki/osaka/p-10896',
      sourceDate: '2023-04-04',
      notes: 'Rows 1 to 12, with seats A and B only in row 12 beside a luggage rack.',
    }),
  ],
  layouts,
  formations: [
    formation({
      id: '223-2000-8car',
      names: text('2000 番台 8 节', '2000番台 8両', '2000 subtype, 8 cars'),
      ends: KOBE_ENDS,
      note: NUMBER_NOTE,
      cars: [
        ['223-2000-kumoha', 'クモハ223-2000'],
        [MIDDLE_2000, 'サハ223-2000'],
        [MIDDLE_2000, 'サハ223-2000'],
        [MIDDLE_2000, 'モハ223-2100'],
        [MIDDLE_2000, 'サハ223-2000'],
        [MIDDLE_2000, 'サハ223-2000'],
        [MIDDLE_2000, 'モハ223-2000'],
        ['223-2000-kuha', 'クハ222-2000'],
      ],
    }),
    formation({
      id: '223-2000-4car',
      names: text('2000 番台 4 节', '2000番台 4両', '2000 subtype, 4 cars'),
      ends: KOBE_ENDS,
      note: NUMBER_NOTE,
      cars: [
        ['223-2000-kumoha', 'クモハ223-2000'],
        [MIDDLE_2000, 'サハ223-2000'],
        [MIDDLE_2000, 'モハ223-2100'],
        ['223-2000-kuha', 'クハ222-2000'],
      ],
    }),
    formation({
      id: '223-1000-aseat-4car',
      names: text(
        '1000 番台 4 节（A 座，V3、V4 编组）',
        '1000番台 4両（Aシート、V3・V4編成）',
        '1000 subtype, 4 cars (A-SEAT, sets V3 and V4)',
      ),
      ends: KOBE_ENDS,
      note: NUMBER_NOTE,
      cars: [
        ['223-1000-kumoha', 'クモハ223-1000'],
        ['223-1000-middle', 'サハ223-1000'],
        ['223-1000-middle', 'モハ223-1000'],
        ['223-1000-aseat', 'クハ222-1000'],
      ],
    }),
    {
      ...hanwaZero,
      cars: [
        ...hanwaZero.cars.map((entry) => ({ ...entry, carNo: entry.carNo + 1 })),
        {
          carNo: 1,
          layoutId: null,
          modelCode: 'クハ222-0',
          designations: [],
          alternates: [],
          missing: {
            reason: text(
              '出厂时为 40 席（定员 130）。后来拆掉厕所对面的座席改成轮椅空间，厕所也换成大型，改后的席数和布局没有查到，所以不画旧布局代替。',
              '新製時は座席40（定員130）。のちにトイレ前の座席を撤去して車いすスペースとし、トイレも大型化した。改造後の座席数と配置は確認できず、旧配置での代用はしていない。',
              'Built with 40 seats (capacity 130). The seats across from the toilet were later replaced by a wheelchair space and the toilet enlarged. The seat count and layout after that were not found, and the old layout is not used in their place.',
            ),
            checked: [
              'https://ja.wikipedia.org/wiki/JR西日本223系電車',
              'https://express22.xsrv.jp/maintarminal/jw2232000/',
            ],
          },
        },
      ],
    },
    formation({
      id: '223-2500-4car',
      names: text(
        '2500 番台 4 节（阪和线）',
        '2500番台 4両（阪和線）',
        '2500 subtype, 4 cars (Hanwa Line)',
      ),
      ends: HANWA_ENDS,
      note: HANWA_NUMBER_NOTE,
      cars: [
        ['223-2500-kumoha', 'クモハ223-2500'],
        ['223-2500-middle', 'サハ223-2500'],
        ['223-2500-middle', 'モハ223-2500'],
        ['223-2500-kuha', 'クハ222-2500'],
      ],
    }),
  ],
  gaps: [
    {
      subject: text(
        '1000 番台 クハ222（普通车）',
        '1000番台 クハ222（一般車）',
        '1000 subtype KuHa 222 (ordinary car)',
      ),
      reason: text(
        '厕所对面原为四人座，体质改善工事后的布局没有查到。',
        'トイレ前は当初4人掛けだったが、体質改善工事後の配置を確認できなかった。',
        'It was built with a four-seat box across from the toilet; the layout after refurbishment was not found.',
      ),
      checked: ['https://ja.wikipedia.org/wiki/JR西日本223系電車'],
    },
    {
      subject: text(
        '5000 番台（濑户大桥线）和 5500 番台（福知山）',
        '5000番台（瀬戸大橋線）・5500番台（福知山）',
        '5000 subtype (Seto-Ohashi Line) and 5500 subtype (Fukuchiyama)',
      ),
      reason: text(
        '5000 番台的每车座席数没有查到；5500 番台车端是四人长座席，只查到含立席的定员。',
        '5000番台は1両ごとの座席数が不明。5500番台は車端部が4人掛けロングシートで、立席を含む定員しか確認できなかった。',
        'No per-car seat count was found for the 5000 subtype. The 5500 has four-seat benches at the car ends, and only its capacity including standing room was found.',
      ),
      checked: ['https://ja.wikipedia.org/wiki/JR西日本223系電車'],
    },
    {
      subject: text('6000 番台', '6000番台', '6000 subtype'),
      reason: text(
        '由 2000 番台改来，资料没有单独给出座席数，这里没有另画。',
        '2000番台からの改番車。座席数の記載がなく、個別には描いていない。',
        'Converted from the 2000 subtype. No separate seat count is given, so it is not drawn on its own.',
      ),
      checked: ['https://ja.wikipedia.org/wiki/JR西日本223系電車'],
    },
  ],
};
