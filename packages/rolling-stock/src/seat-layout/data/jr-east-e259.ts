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
  tagSeats,
  text,
  wikipediaSource,
} from '../build.ts';
import type { CarLayout, SeatLayoutBook } from '../types.ts';

const RETRIEVED = '2026-12-27';
const WIDTH = 2946;
const MIDDLE = 20500;
const LEAD = 21430;
const DOOR = 935;

const COLUMNS: readonly SeatColumn[] = [
  { key: 'D', y: 130, width: 490 },
  { key: 'C', y: 620, width: 490 },
  { key: 'B', y: 1836, width: 490 },
  { key: 'A', y: 2326, width: 490 },
];

const WIKI = 'src-e259-wiki';
const PHOTO = 'src-e259-photo';

const BASE_NOTE = text(
  '成田特快（兼「しおさい」）6 节编组。普通车 2+2 回转座椅（排距 1,020 mm），绿色车 2+2（排距 1,160 mm），单开门 935 mm，车端设三层行李架。未直读 JR 东日本官方逐车席位图，席号留空；坐标按车长与排距推定。',
  '成田エクスプレス（「しおさい」兼用）6両編成。普通車2+2回転リクライニング（間隔1,020 mm）、グリーン車1,160 mm、935 mm片開きドア、車端に荷物棚。公式PDF未閲覧のため席番非表示。',
  'Narita Express / Shiosai 6-car formation. 2+2 rotating seats (1,020 mm ordinary, 1,160 mm Green), 935 mm single doors and 3-tier end luggage racks. Seat numbers omitted without reading the official map.',
);

const EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'not-found',
  geometry: 'inferred',
  windows: 'not-found',
  note: BASE_NOTE,
};

const car1: CarLayout = {
  id: 'e259-car1',
  names: text(
    '1 号车（クハE258，普通车·带厕所）',
    '1号車（クハE258・普通車・トイレ付）',
    'Car 1 (KuHa E258, ordinary, toilet)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(950, 2200),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs([4200, 19400], DOOR),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 10),
    idPrefix: 'r-',
    firstCentre: 7600,
    pitch: 1020,
    seatLength: 640,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
  }),
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2800, width: WIDTH - 260 }),
    area('toilet', 'toilet', { x: 5000, y: 130, length: 900, width: 980 }),
    area('urinal', 'urinal', { x: 5960, y: 130, length: 700, width: 900 }),
    area('washroom', 'washroom', { x: 5000, y: 1836, length: 850, width: 980 }),
    area('luggage-right', 'luggage', { x: 17450, y: 130, length: 1100, width: 980 }),
  ],
  aisles: [aisle(2950, 19950, 1140, 666)],
  capacity: capacity(40, 40, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

function ordinaryMiddle(id: string, names: CarLayout['names']): CarLayout {
  return {
    id,
    names,
    lengthMm: MIDDLE,
    widthMm: WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: mainDeck(MIDDLE),
    doors: doorPairs([1500, 19000], DOOR),
    windows: null,
    seats: seatRows({
      columns: COLUMNS,
      rows: sequence(1, 14),
      idPrefix: 'r-',
      firstCentre: 3620,
      pitch: 1020,
      seatLength: 640,
      numbered: false,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'ordinary',
      priority: null,
    }),
    areas: [
      area('luggage-left', 'luggage', { x: 2220, y: 130, length: 920, width: 900 }),
      area('luggage-right', 'luggage', { x: 17360, y: 1916, length: 920, width: 900 }),
    ],
    aisles: [aisle(150, MIDDLE - 150, 1140, 666)],
    capacity: capacity(56, 56, [WIKI]),
    evidence: EVIDENCE,
    sourceIds: [WIKI, PHOTO],
  };
}

const car5Seats = tagSeats(
  seatRows({
    columns: COLUMNS,
    rows: sequence(1, 14),
    idPrefix: 'r-',
    firstCentre: 3620,
    pitch: 1020,
    seatLength: 640,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
    skip: ['14D', '14C'],
  }),
  ['r-14B'],
  'wheelchair-priority',
  text(
    '5 号车出入台旁设轮椅对应单人回转席，具体正式席号未查到。',
    '5号車デッキ付近の車いす対応1人掛け回転座席。正式な席番は未確認。',
    'Wheelchair-accessible single rotating seat near the car 5 vestibule; seat number not verified.',
  ),
);

const car5: CarLayout = {
  id: 'e259-car5',
  names: text(
    '5 号车（モハE259-500，带轮椅席）',
    '5号車（モハE259-500・車いす席付）',
    'Car 5 (MoHa E259-500, wheelchair seat)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1500, 19000], DOOR),
  windows: null,
  seats: car5Seats,
  areas: [
    area('luggage-left', 'luggage', { x: 2220, y: 130, length: 920, width: 900 }),
    area('wheelchair-space', 'wheelchair-space', { x: 16560, y: 130, length: 1300, width: 980 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 1140, 666)],
  capacity: capacity(54, 54, [WIKI], {
    note: text(
      '通过台另有 2 席折叠补助席，不计入 54 席定员，图上未画。',
      'デッキの折り畳み補助席2席は定員外のため未描画。',
      'Two folding vestibule jump seats are excluded from the 54-seat count and not drawn.',
    ),
  }),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const car6Green: CarLayout = {
  id: 'e259-car6-green',
  names: text(
    '6 号车（クロE259，绿色车厢）',
    '6号車（クロE259・グリーン車）',
    'Car 6 (KuRo E259, Green car)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(950, 2200),
  decks: mainDeck(LEAD),
  doors: doorPairs([2000], DOOR),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 7),
    idPrefix: 'g-',
    firstCentre: 7400,
    pitch: 1160,
    seatLength: 680,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'green',
    priority: null,
  }),
  areas: [
    area('accessible-toilet', 'accessible-toilet', { x: 2800, y: 130, length: 1900, width: 980 }),
    area('multipurpose-room', 'multipurpose-room', { x: 4800, y: 130, length: 1300, width: 980 }),
    area('service-prep', 'service', { x: 2800, y: 1836, length: 1400, width: 980 }),
    area('luggage-right', 'luggage', { x: 15600, y: 130, length: 1100, width: 980 }),
    area('cab', 'cab', { x: 18530, y: 130, length: 2800, width: WIDTH - 260 }),
  ],
  aisles: [aisle(150, 18450, 1140, 666)],
  capacity: capacity(28, 28, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

export const JR_EAST_E259_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-east-e259',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'JR東日本E259系電車',
        '6-car formation (40/56/56/56/54/28 = 290), 21,430/20,500 × 2,946 mm, 935 mm single doors, 1,020/1,160 mm pitch, facilities.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'E259 interior / luggage / toilet photos (Commons)',
        publisher: 'Wikimedia Commons (MaedaAkihiko / Rsa / Hahifuheho)',
        url: 'https://commons.wikimedia.org/wiki/File:JRE_Kuha-E258-15_Inside.jpg',
        notes: 'Reference for seating, luggage racks, toilets and jump seats. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    car1,
    ordinaryMiddle(
      'e259-middle',
      text('中间普通车（2–4 号车）', '中間普通車（2〜4号車）', 'Intermediate car (cars 2–4)'),
    ),
    car5,
    car6Green,
  ],
  formations: [
    {
      id: 'e259-6car',
      names: text(
        '成田特快 / しおさい 6 节编组',
        '成田エクスプレス／しおさい 6両編成',
        'Narita Express / Shiosai, 6 cars',
      ),
      ends: {
        left: text('东京·新宿', '東京・新宿', 'Tokyo / Shinjuku'),
        right: text('成田机场·铫子', '成田空港・銚子', 'Narita Airport / Chōshi'),
      },
      cars: [
        car(1, 'e259-car1', 'クハE258'),
        car(2, 'e259-middle', 'モハE258-0'),
        car(3, 'e259-middle', 'モハE259-0'),
        car(4, 'e259-middle', 'モハE258-500'),
        car(5, 'e259-car5', 'モハE259-500'),
        car(6, 'e259-car6-green', 'クロE259', {
          designations: [{ kind: 'green', condition: null, sourceIds: [WIKI] }],
        }),
      ],
      published: { seats: 290, total: 290 },
      note: text(
        '12 节重联时由两组 6 节编成组成（7–12 号车配置同 1–6 号车）。',
        '12両連結運転時は6両編成2本で構成。',
        'Twelve-car workings couple two 6-car sets.',
      ),
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方逐车席位图、席号与车窗位置',
        '公式座席図・席番・窓割',
        'Official per-car seat map, seat numbers and window positions',
      ),
      reason: text(
        '未直读 JR 东日本官方座席 PDF；行李架精确长度与 5 号车轮椅席正式席号待查。',
        '公式座席PDF未閲覧。荷物棚寸法と5号車車いす席の正式席番は未確認。',
        'Official seat PDFs were not read; exact luggage-rack widths and the car 5 wheelchair seat number remain unverified.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/JR東日本E259系電車',
        'https://commons.wikimedia.org/wiki/File:JRE_Kuha-E258-15_Inside.jpg',
      ],
    },
  ],
};
