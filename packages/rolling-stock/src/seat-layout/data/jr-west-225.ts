import type { LocalizedNames } from '@senkiro/contracts';
import { capacity, car, factSource, text, wikipediaSource } from '../build.ts';
import type {
  AlternateLayout,
  CarDesignation,
  CarLayout,
  Formation,
  SeatLayoutBook,
} from '../types.ts';
import {
  PLAIN_ENDS,
  POSITION_NOTE,
  recliningCar,
  suburbanCar,
  TOILET_END,
  withFoldingSeats,
} from './jr-west-suburban.ts';

const WIKI = 'src-225-wikipedia';
const PHOTO = 'src-225-photo';
const SEATS_5100 = 'src-225-5100-seats';
const WOMEN = 'src-jrw-women-only';
const A_SEAT = 'src-225-aseat-mynavi';
const A_SEAT_BLOG = 'src-225-aseat-blog';

const LEAD = 19570;
const BASE = { leadLengthMm: LEAD, windows: 'not-found', sourceIds: [WIKI] } as const;
/** The window photo shows an intermediate car, so cab cars do not use it. */
const MIDDLE_CAR = { leadLengthMm: LEAD, windows: 'photo', sourceIds: [WIKI, PHOTO] } as const;

const FREE_SPACE_NOTE = text(
  `自由空间在哪一端、哪一侧没有查到，图上画在右端上侧。${POSITION_NOTE.zh}`,
  `フリースペースの位置は確認できず、図では右端の上側に描いた。${POSITION_NOTE.ja}`,
  `Where the free space is was not found; it is drawn at the right end, top side. ${POSITION_NOTE.en}`,
);
const SINGLE_SIDE = text(
  `单人席在哪一侧没有查到，图上统一画在上侧。${POSITION_NOTE.zh}`,
  `1人掛けがどちら側かは確認できず、図では上側に統一した。${POSITION_NOTE.ja}`,
  `Which side has the single seats was not found; they are always drawn on the top side. ${POSITION_NOTE.en}`,
);
const withWindows = (note: LocalizedNames) =>
  text(
    `${note.zh}车窗按 5100 番台中间车的照片目测。`,
    `${note.ja}窓は5100番台中間車の写真から目測した。`,
    `${note.en} Windows are judged by eye from a photo of a 5100 subtype intermediate car.`,
  );
/** Wheelchair space on side 3, behind the last door. */
const KUMOHA_ENDS = {
  left: 'cab',
  right: { top: 'wheelchair-space', bottom: 'box' },
} as const;

const layouts: readonly CarLayout[] = [
  suburbanCar({
    ...BASE,
    ...KUMOHA_ENDS,
    id: '225-0-kumoha',
    names: text('クモハ225（2+2 座席）', 'クモハ225（2+2列）', 'KuMoHa 225 (2+2 seating)'),
    abreast: 4,
    rows: 5,
    capacity: withFoldingSeats(44, 133, WIKI),
    note: POSITION_NOTE,
  }),
  suburbanCar({
    ...MIDDLE_CAR,
    ...PLAIN_ENDS,
    id: '225-0-middle',
    names: text('中间车（2+2 座席）', '中間車（2+2列）', 'Intermediate car (2+2 seating)'),
    abreast: 4,
    rows: 5,
    capacity: withFoldingSeats(56, 144, WIKI),
    note: withWindows(POSITION_NOTE),
  }),
  suburbanCar({
    ...MIDDLE_CAR,
    id: '225-100-middle-free',
    left: { top: 'box', bottom: 'box' },
    right: { top: 'free-space', bottom: 'box' },
    names: text(
      '100 番台 中间车（带自由空间）',
      '100番台 中間車（フリースペースつき）',
      '100 subtype, intermediate car with free space',
    ),
    abreast: 4,
    rows: 5,
    capacity: withFoldingSeats(52, 146, WIKI),
    note: withWindows(FREE_SPACE_NOTE),
  }),
  suburbanCar({
    ...BASE,
    ...TOILET_END,
    id: '225-0-kumoha224',
    names: text('クモハ224（2+2 座席）', 'クモハ224（2+2列）', 'KuMoHa 224 (2+2 seating)'),
    abreast: 4,
    rows: 5,
    capacity: withFoldingSeats(40, 126, WIKI),
    note: POSITION_NOTE,
  }),
  recliningCar({
    id: '225-700-aseat',
    names: text(
      '700 番台 クモハ224（A 座车厢）',
      '700番台 クモハ224（Aシート車）',
      '700 subtype, KuMoHa 224 (A-SEAT)',
    ),
    lengthMm: LEAD,
    pitch: 944,
    fullRows: 11,
    hasHalfRow: false,
    hasSideSeat: true,
    doorWidth: 1000,
    capacity: capacity(45, 85, [WIKI]),
    note: text(
      '45 席为 44 个回转座席加 1 个纵向优先席，排距 944 mm，都有资料；第 1 排靠驾驶室，由两份资料对车窗的描述推得。车上有席号，但字母在哪一侧没有可靠来源，所以不写。毫米位置为推定。',
      '座席45は回転シート44と優先席（ロングシート）1。間隔944 mmは資料による。1番が運転室側という点は、窓に関する2つの資料の記述から求めた。席番はあるが、アルファベットの側を確認できないため記していない。寸法は推定。',
      'The 45 seats are 44 rotating seats and one priority seat along the side. The 944 mm pitch is documented; row 1 next to the cab follows from how two sources describe the windows. The car has seat numbers, but no reliable source shows which side the letters start on, so none are given. Positions are inferred.',
    ),
    sourceIds: [WIKI, A_SEAT, A_SEAT_BLOG],
  }),
  suburbanCar({
    ...BASE,
    ...KUMOHA_ENDS,
    id: '225-5000-kumoha',
    sourceIds: [WIKI, SEATS_5100],
    names: text(
      '5000、5100 番台 クモハ225',
      '5000・5100番台 クモハ225',
      '5000 and 5100 subtypes, KuMoHa 225',
    ),
    abreast: 3,
    rows: 5,
    capacity: capacity(34, 134, [WIKI, SEATS_5100]),
    note: SINGLE_SIDE,
  }),
  suburbanCar({
    ...MIDDLE_CAR,
    ...PLAIN_ENDS,
    id: '225-5000-middle',
    sourceIds: [WIKI, PHOTO, SEATS_5100],
    names: text(
      '5000、5100 番台 中间车',
      '5000・5100番台 中間車',
      '5000 and 5100 subtypes, intermediate car',
    ),
    abreast: 3,
    rows: 5,
    capacity: capacity(46, 145, [WIKI, SEATS_5100]),
    note: withWindows(SINGLE_SIDE),
  }),
  suburbanCar({
    ...BASE,
    ...TOILET_END,
    id: '225-5000-kumoha224',
    sourceIds: [WIKI, SEATS_5100],
    names: text(
      '5000、5100 番台 クモハ224',
      '5000・5100番台 クモハ224',
      '5000 and 5100 subtypes, KuMoHa 224',
    ),
    abreast: 3,
    rows: 5,
    capacity: capacity(30, 130, [WIKI, SEATS_5100]),
    note: SINGLE_SIDE,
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
const OTHER_NUMBER_NOTE = text(
  '右端为 1 号车是推定。与其他编组连挂时号码会变。',
  '右端を1号車としたのは推定。他編成と併結すると番号が変わる。',
  'Car 1 at the right end is inferred. Numbers change when sets are coupled.',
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

const WOMEN_ONLY: CarDesignation = {
  kind: 'women-only',
  condition: text(
    '阪和线（天王寺至和歌山）的普通、区间快速、快速；每天全天',
    '阪和線（天王寺〜和歌山）の普通・区間快速・快速。毎日、終日',
    'Hanwa Line (Tennoji to Wakayama) local, regional rapid and rapid trains, all day every day',
  ),
  sourceIds: [WOMEN, WIKI],
};

const SECOND_BATCH: AlternateLayout = {
  layoutId: '225-0-middle',
  condition: text('2 次车（56 席）', '2次車（座席56）', 'Second batch (56 seats)'),
};

/** Codes are listed from the left end, which carries the highest car number. */
function formation(
  input: Omit<Formation, 'cars' | 'published' | 'sourceIds'> & {
    total: number | null;
    cars: readonly (readonly [layoutId: string, modelCode: string])[];
    hasSecondBatch?: boolean;
  },
): Formation {
  const { total, cars, hasSecondBatch, ...rest } = input;
  return {
    ...rest,
    cars: cars.map(([layoutId, modelCode], index) =>
      car(cars.length - index, layoutId, modelCode, {
        designations: [
          ...(layoutId.endsWith('aseat') ? [RESERVED] : []),
          ...(modelCode === 'モハ225-5100' && cars.length === 6 ? [WOMEN_ONLY] : []),
        ],
        alternates: hasSecondBatch && layoutId === '225-100-middle-free' ? [SECOND_BATCH] : [],
      }),
    ),
    published: { seats: null, total },
    sourceIds: [WIKI],
  };
}

const KUMOHA = '225-0-kumoha';
const MIDDLE = '225-0-middle';
const FREE = '225-100-middle-free';
const TOILET = '225-0-kumoha224';

export const JR_WEST_225_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-west-225',
  sources: [
    wikipediaSource(
      WIKI,
      'JR西日本225系電車',
      'Formations, capacity and seats by car, 910 mm pitch, five rows between doors, facing seats at the car ends, wheelchair space and toilet positions.',
    ),
    {
      id: PHOTO,
      title: 'M225-5100.jpg',
      publisher: 'Wikimedia Commons',
      url: 'https://commons.wikimedia.org/wiki/File:M225-5100.jpg',
      retrievedAt: '2026-12-22',
      sourceDate: '2016-12-22',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      commercialUse: 'conditional',
      redistribution: 'conditional',
      shareAlike: true,
      attributionText: '日根野 (Hineno), CC BY-SA 4.0',
      notes: 'Looked at for window positions only. The photo is not redistributed.',
    },
    factSource({
      id: SEATS_5100,
      title: '225系5100番台',
      publisher: 'メインターミナル｜硬式鉄道部',
      url: 'https://express22.xsrv.jp/maintarminal/225系5100番台/',
      notes:
        'Capacity and seats: 134 (34), 145 (46), 130 (30), seated 1+2, as in the 5000 subtype.',
    }),
    factSource({
      id: WOMEN,
      title: '女性専用車両・女性専用席',
      publisher: 'JR西日本',
      url: 'https://www.jr-odekake.net/railroad/service/train-woman.html',
      notes:
        'Hanwa Line 225 series: third car from the front towards Wakayama, every day, all day.',
    }),
    factSource({
      id: A_SEAT,
      title: 'JR西日本、新快速「Aシート」新製車両(225系4次車)公開',
      publisher: 'マイナビニュース',
      url: 'https://news.mynavi.jp/article/20230118-shinkaisokuaseat/',
      sourceDate: '2023-01-18',
      notes:
        '44 paid reclining seats at 944 mm, single-leaf 1,000 mm doors, one odd window at the cab end.',
    }),
    factSource({
      id: A_SEAT_BLOG,
      title: 'JR西日本225系700番台',
      publisher: '車内観察日記',
      url: 'https://ameblo.jp/seventhheaven1992/entry-12797607012.html',
      notes:
        'Interior photos: no row 12, a single window at row 1, one priority seat along the side across from the toilet.',
    }),
  ],
  layouts,
  formations: [
    formation({
      id: '225-0-8car',
      names: text('0 番台 8 节', '0番台 8両', '0 subtype, 8 cars'),
      ends: KOBE_ENDS,
      note: NUMBER_NOTE,
      total: 1123,
      cars: [
        [KUMOHA, 'クモハ225-0'],
        [MIDDLE, 'モハ224-0'],
        [MIDDLE, 'モハ224-0'],
        [MIDDLE, 'モハ225-500'],
        [MIDDLE, 'モハ224-0'],
        [MIDDLE, 'モハ224-0'],
        [MIDDLE, 'モハ225-300'],
        [TOILET, 'クモハ224-0'],
      ],
    }),
    formation({
      id: '225-100-8car',
      names: text('100 番台 8 节', '100番台 8両', '100 subtype, 8 cars'),
      ends: KOBE_ENDS,
      note: NUMBER_NOTE,
      total: 1135,
      hasSecondBatch: true,
      cars: [
        [KUMOHA, 'クモハ225-100'],
        [FREE, 'モハ224-100'],
        [FREE, 'モハ224-100'],
        [FREE, 'モハ225-600'],
        [FREE, 'モハ224-100'],
        [FREE, 'モハ224-100'],
        [FREE, 'モハ225-400'],
        [TOILET, 'クモハ224-100'],
      ],
    }),
    formation({
      id: '225-700-4car',
      names: text(
        '100、700 番台 4 节（A 座，K1、K2 编组）',
        '100・700番台 4両（Aシート、K1・K2編成）',
        '100 and 700 subtypes, 4 cars (A-SEAT, sets K1 and K2)',
      ),
      ends: KOBE_ENDS,
      note: NUMBER_NOTE,
      total: 510,
      cars: [
        [KUMOHA, 'クモハ225-100'],
        [FREE, 'モハ224-100'],
        [FREE, 'モハ225-100'],
        ['225-700-aseat', 'クモハ224-700'],
      ],
    }),
    formation({
      id: '225-6000-6car',
      names: text(
        '6000 番台 6 节（JR 宝冢线）',
        '6000番台 6両（JR宝塚線）',
        '6000 subtype, 6 cars (JR Takarazuka Line)',
      ),
      ends: {
        left: text('大阪', '大阪', 'Osaka'),
        right: text('福知山', '福知山', 'Fukuchiyama'),
      },
      note: OTHER_NUMBER_NOTE,
      total: 835,
      cars: [
        [KUMOHA, 'クモハ225-6000'],
        [MIDDLE, 'モハ224-6000'],
        [MIDDLE, 'モハ224-6000'],
        [MIDDLE, 'モハ225-6000'],
        [MIDDLE, 'モハ224-6000'],
        [TOILET, 'クモハ224-6000'],
      ],
    }),
    formation({
      id: '225-5000-4car',
      names: text(
        '5000、5100 番台 4 节（阪和线）',
        '5000・5100番台 4両（阪和線）',
        '5000 and 5100 subtypes, 4 cars (Hanwa Line)',
      ),
      ends: HANWA_ENDS,
      note: OTHER_NUMBER_NOTE,
      total: null,
      cars: [
        ['225-5000-kumoha', 'クモハ225'],
        ['225-5000-middle', 'モハ224'],
        ['225-5000-middle', 'モハ225'],
        ['225-5000-kumoha224', 'クモハ224'],
      ],
    }),
    formation({
      id: '225-5100-6car',
      names: text(
        '5100 番台 6 节（阪和线）',
        '5100番台 6両（阪和線）',
        '5100 subtype, 6 cars (Hanwa Line)',
      ),
      ends: HANWA_ENDS,
      note: OTHER_NUMBER_NOTE,
      total: null,
      cars: [
        ['225-5000-kumoha', 'クモハ225-5100'],
        ['225-5000-middle', 'モハ224-5100'],
        ['225-5000-middle', 'モハ224-5100'],
        ['225-5000-middle', 'モハ225-5100'],
        ['225-5000-middle', 'モハ224-5100'],
        ['225-5000-kumoha224', 'クモハ224-5100'],
      ],
    }),
  ],
  gaps: [],
};
