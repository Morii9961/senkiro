import {
  aisle,
  area,
  cabEnd,
  capacity,
  car,
  doorPairs,
  factSource,
  mainDeck,
  type SeatColumn,
  SQUARE_END,
  seatRows,
  sequence,
  text,
  wikipediaSource,
  windowPairs,
} from '../build.ts';
import type { CarLayout, SeatLayoutBook } from '../types.ts';

const RETRIEVED = '2026-12-26';
const WIDTH = 2700;
const LEAD = 18900;
const MIDDLE = 19000;
const DOOR = 1000;
const PITCH = 1000;
const SEAT_LEN = 740;

const FOUR: readonly SeatColumn[] = [
  { key: 'D', y: 130, width: 490 },
  { key: 'C', y: 620, width: 490 },
  { key: 'B', y: 1590, width: 490 },
  { key: 'A', y: 2080, width: 490 },
];

const WIKI = 'src-meitetsu-2000-wiki';
const SPEC = 'src-meitetsu-2000-nsharyo';
const YAMATYUU = 'src-meitetsu-2000-yamatyuu';

const NOTE = text(
  '名铁未公开发布 2000 系 μ-SKY 官方逐车 PDF 座席图。依据维基百科（总定员 181，全车特别车，座距 1,000 mm）与资料站记录：1/2/4 号车 11 排 2+2，3 号车 12 排 2+2，2 号车另有 1 席轮椅优先单座（资料站记为 12D，因未在官方订票画面直证，不标席号）。',
  '名鉄は2000系ミュースカイの公式PDF座席図を公表していない。ウィキペディア（総定員181・全車特別車・座席間隔1,000 mm）と資料サイトより、1・2・4号車11列2+2、3号車12列2+2、2号車に車いす対応1人席（資料では12Dとされるが公式予約画面で未確認のため席番非表示）。',
  'Meitetsu does not publish official PDF floor plans for the 2000 series. Per Wikipedia (181 seats total, all reserved special car, 1,000 mm pitch) and reference site notes: 11 rows of 2+2 in cars 1/2/4, 12 rows in car 3, plus 1 single wheelchair-priority seat in car 2 (reported as 12D, omitted pending official booking verification).',
);

function leadCar(cab: 'left' | 'right'): CarLayout {
  const isLeft = cab === 'left';
  const nose = cabEnd(900, 1900);
  const doors = isLeft ? [LEAD - 1100] : [1100];
  const firstCentre = isLeft ? 4800 : 3900;
  return {
    id: isLeft ? 'meitetsu-2000-car1' : 'meitetsu-2000-car4',
    names: isLeft
      ? text('1 号车（中部国际机场端）', '1号車（中部国際空港方）', 'Car 1 (Centrair end)')
      : text('4 号车（岐阜·新鹈沼端）', '4号車（岐阜・新鵜沼方）', 'Car 4 (Gifu / Shin-Unuma end)'),
    lengthMm: LEAD,
    widthMm: WIDTH,
    leftEnd: isLeft ? nose : SQUARE_END,
    rightEnd: isLeft ? SQUARE_END : nose,
    decks: mainDeck(LEAD),
    doors: doorPairs(doors, DOOR),
    windows: windowPairs(
      sequence(0, 4).map((i) => firstCentre + 1000 + i * 2000),
      1800,
    ),
    seats: seatRows({
      columns: FOUR,
      rows: sequence(1, 11),
      idPrefix: 'row-',
      firstCentre,
      pitch: PITCH,
      seatLength: SEAT_LEN,
      numbered: false,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }),
    areas: [
      area('cab', 'cab', {
        x: isLeft ? 80 : LEAD - 2180,
        y: 100,
        length: 2100,
        width: WIDTH - 200,
      }),
      area('luggage-1', 'luggage', {
        x: isLeft ? 2350 : 1800,
        y: 130,
        length: 1450,
        width: 820,
      }),
      area('luggage-2', 'luggage', {
        x: isLeft ? LEAD - 3400 : LEAD - 3850,
        y: 1750,
        length: 1450,
        width: 820,
      }),
    ],
    aisles: [aisle(firstCentre - 500, firstCentre + 10 * PITCH + 500, 1120, 460)],
    capacity: capacity(44, 44, [WIKI, YAMATYUU]),
    evidence: {
      arrangement: 'inferred',
      numbering: 'not-found',
      geometry: 'inferred',
      windows: 'photo',
      note: NOTE,
    },
    sourceIds: [WIKI, SPEC, YAMATYUU],
  };
}

const car2: CarLayout = {
  id: 'meitetsu-2000-car2',
  names: text(
    '2 号车（带洗手间·轮椅席）',
    '2号車（トイレ・車いす席つき）',
    'Car 2 (toilet and wheelchair seat)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1100, MIDDLE - 1100], DOOR),
  windows: windowPairs([4800, 6800, 8800, 10800, 12800], 1800),
  seats: [
    ...seatRows({
      columns: FOUR,
      rows: sequence(1, 11),
      idPrefix: 'row-',
      firstCentre: 3750,
      pitch: PITCH,
      seatLength: SEAT_LEN,
      numbered: false,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }),
    ...seatRows({
      columns: FOUR.slice(0, 1),
      rows: [12],
      idPrefix: 'row-',
      firstCentre: 14750,
      pitch: PITCH,
      seatLength: SEAT_LEN,
      numbered: false,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }).map((item) => ({
      ...item,
      tags: ['wheelchair-priority'] as const,
      note: text(
        '轮椅及婴儿车乘客优先单人席（第三方资料记为 12D，未直读官方订票画面故不标席号）。',
        '車いす・ベビーカー利用者の優先1人席（資料上は12D、公式予約画面未確認のため席番非表示）。',
        'Single priority seat for wheelchair/stroller users (reported as 12D; unnumbered pending official verification).',
      ),
    })),
  ],
  areas: [
    area('luggage-left', 'luggage', { x: 1850, y: 130, length: 1300, width: 820 }),
    area('wheelchair-space', 'wheelchair-space', { x: 14250, y: 1590, length: 1150, width: 980 }),
    area('toilet', 'toilet', { x: 15600, y: 130, length: 1650, width: 920 }),
    area('washroom', 'washroom', { x: 15600, y: 1650, length: 1650, width: 920 }),
  ],
  aisles: [aisle(3250, 15250, 1120, 460)],
  capacity: capacity(45, 45, [WIKI, YAMATYUU]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'not-found',
    geometry: 'inferred',
    windows: 'photo',
    note: NOTE,
  },
  sourceIds: [WIKI, SPEC, YAMATYUU],
};

const car3: CarLayout = {
  id: 'meitetsu-2000-car3',
  names: text('3 号车（12 排，48 席）', '3号車（12列・48席）', 'Car 3 (12 rows, 48 seats)'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1100, MIDDLE - 1100], DOOR),
  windows: windowPairs([4800, 6800, 8800, 10800, 12800, 14800], 1800),
  seats: seatRows({
    columns: FOUR,
    rows: sequence(1, 12),
    idPrefix: 'row-',
    firstCentre: 3900,
    pitch: PITCH,
    seatLength: SEAT_LEN,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'premium',
    priority: null,
  }),
  areas: [
    area('luggage-left', 'luggage', { x: 1850, y: 130, length: 1450, width: 820 }),
    area('luggage-right', 'luggage', { x: MIDDLE - 3300, y: 1750, length: 1450, width: 820 }),
  ],
  aisles: [aisle(3400, 15400, 1120, 460)],
  capacity: capacity(48, 48, [WIKI, YAMATYUU]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'not-found',
    geometry: 'inferred',
    windows: 'photo',
    note: NOTE,
  },
  sourceIds: [WIKI, SPEC, YAMATYUU],
};

const SPECIAL_USE = [
  { kind: 'premium', condition: null, sourceIds: [WIKI] },
  { kind: 'reserved', condition: null, sourceIds: [WIKI] },
] as const;

export const MEITETSU_2000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:meitetsu-2000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '名鉄2000系電車',
        '4-car formation, 181 total capacity, 1,000 mm door width and 1,000 mm seat pitch.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: SPEC,
        title: '名古屋鉄道 2000系（ミュースカイ）',
        publisher: '日本車両製造',
        url: 'https://www.n-sharyo.co.jp/business/tetsudo/pages/meit2000.htm',
        notes: 'Overview of μ-SKY luggage racks and interior design.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: YAMATYUU,
        title: '名鉄2000系 車両解説',
        publisher: 'yamatyuu.net',
        url: 'http://www.yamatyuu.net/other/train/meitetsu2000/index.html',
        notes:
          'Body length 18,900/19,000 mm, 11/11/12/11 rows, toilet/washroom and single wheelchair seat 12D in car 2.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [leadCar('left'), car2, car3, leadCar('right')],
  formations: [
    {
      id: 'meitetsu-2000-4car',
      names: text(
        '「μ-SKY」4 节编组（全车特别车）',
        '「ミュースカイ」4両編成（全車特別車）',
        'μ-SKY, 4 cars (all reserved)',
      ),
      ends: {
        left: text('中部国际机场', '中部国際空港', 'Chubu Centrair Int’l Airport'),
        right: text('名铁岐阜·新鹈沼', '名鉄岐阜・新鵜沼', 'Meitetsu-Gifu / Shin-Unuma'),
      },
      cars: [
        car(1, 'meitetsu-2000-car1', 'ク2000形', { designations: SPECIAL_USE }),
        car(2, 'meitetsu-2000-car2', 'モ2050形', { designations: SPECIAL_USE }),
        car(3, 'meitetsu-2000-car3', 'モ2150形', { designations: SPECIAL_USE }),
        car(4, 'meitetsu-2000-car4', 'モ2100形', { designations: SPECIAL_USE }),
      ],
      published: { seats: 181, total: 181 },
      note: text(
        '重联 8 节运行时由两组 4 节编成组成，5–8 号车布局与 1–4 号车相同。',
        '8両運転時は4両編成を2本連結し、5〜8号車は1〜4号車と同配置。',
        'Eight-car workings couple two 4-car sets with identical layouts in cars 5–8.',
      ),
      sourceIds: [WIKI, YAMATYUU],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方席位图与行李架增设位置',
        '公式座席図・荷物置場増設位置',
        'Official seat map and luggage-rack placements',
      ),
      reason: text(
        '未取得名铁官方 PDF 平面图；正式席号（如 1A–12D）与后期行李架加装导致部分车窗常闭之对应排位尚未直证。',
        '公式PDF座席図未取得のため、席番（1A〜12D）と荷物置場増設の正確な位置関係は未確認。',
        'No official PDF seat map was found; official seat codes (1A–12D) and exact retrofitted luggage-rack positions remain unverified.',
      ),
      checked: [
        'https://www.meitetsu.co.jp/train/centrair/station_1201/index.html',
        'https://www.n-sharyo.co.jp/business/tetsudo/pages/meit2000.htm',
        'http://www.yamatyuu.net/other/train/meitetsu2000/index.html',
        'https://ja.wikipedia.org/wiki/名鉄2000系電車',
      ],
    },
  ],
};
