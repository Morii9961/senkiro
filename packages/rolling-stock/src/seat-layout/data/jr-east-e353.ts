import {
  aisle,
  area,
  cabEnd,
  capacity,
  car,
  doorPairs,
  factSource,
  mainDeck,
  mirrorCar,
  type SeatColumn,
  SQUARE_END,
  seatRows,
  sequence,
  text,
  wikipediaSource,
} from '../build.ts';
import type { CarLayout, SeatLayoutBook } from '../types.ts';

const RETRIEVED = '2026-12-27';
const WIDTH = 2920;
const MIDDLE = 20500;
const LEAD = 21430;
/** Exact door width is unpublished (`null`); 900 mm is inferred from single-door express photos. */
const DOOR = 900;

const COLUMNS: readonly SeatColumn[] = [
  { key: 'D', y: 130, width: 490 },
  { key: 'C', y: 620, width: 490 },
  { key: 'B', y: 1810, width: 490 },
  { key: 'A', y: 2300, width: 490 },
];

const WIKI = 'src-e353-wiki';
const PHOTO = 'src-e353-photo';

const BASE_NOTE = text(
  '特急「あずさ・かいじ」E353 系（基本 9 节 4–12 号车，公开合计 524 席含 9 号车绿色车 30 席；付属 3 节 1–3 号车，合计 150 席）。普通车 2+2（排距 960 mm），绿色车 2+2（排距 1,160 mm）。未公开逐车定员与门宽，单开门宽按 900 mm 推定；不标具体席号。',
  '特急「あずさ・かいじ」E353系（基本9両4〜12号車計524席・うち9号車グリーン30席、付属3両1〜3号車計150席）。普通車間隔960 mm、グリーン1,160 mm。号車別定員とドア幅は非公表のため900 mmと推定し席番非表示。',
  'Limited Express Azusa / Kaiji E353 (9-car basic cars 4–12: 524 seats incl. 30 in car 9 Green; 3-car attached cars 1–3: 150 seats). Pitch 960 mm ordinary / 1,160 mm Green. Per-car counts and door width are unpublished (900 mm inferred); seat numbers omitted.',
);

const EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'not-found',
  geometry: 'inferred',
  windows: 'not-found',
  note: BASE_NOTE,
};

const middleOrdinary: CarLayout = {
  id: 'e353-middle-ordinary',
  names: text('中间普通车', '中間普通車', 'Intermediate ordinary car'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1500, 19000], DOOR),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 16),
    idPrefix: 'r-',
    firstCentre: 2860,
    pitch: 960,
    seatLength: 620,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
  }),
  areas: [],
  aisles: [aisle(150, MIDDLE - 150, 1140, 640)],
  capacity: capacity(null, null, []),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const middleLuggage: CarLayout = {
  id: 'e353-middle-luggage',
  names: text(
    '中间普通车（含大件行李架）',
    '中間普通車（大型荷物置場付）',
    'Intermediate ordinary car (luggage rack)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1500, 19000], DOOR),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 15),
    idPrefix: 'r-',
    firstCentre: 2860,
    pitch: 960,
    seatLength: 620,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
  }),
  areas: [area('luggage', 'luggage', { x: 17000, y: 130, length: 1100, width: 980 })],
  aisles: [aisle(150, MIDDLE - 150, 1140, 640)],
  capacity: capacity(null, null, []),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const car10Wheelchair: CarLayout = {
  id: 'e353-car10',
  names: text(
    '10 号车（普通车，轮椅位×2 + 行李架）',
    '10号車（普通車・車いす2台分・荷物置場）',
    'Car 10 (ordinary, 2 wheelchair spaces + luggage)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1500, 19000], DOOR),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 12),
    idPrefix: 'r-',
    firstCentre: 5500,
    pitch: 960,
    seatLength: 620,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
  }),
  areas: [
    area('wheelchair-1', 'wheelchair-space', { x: 2200, y: 130, length: 1300, width: 980 }),
    area('wheelchair-2', 'wheelchair-space', { x: 3650, y: 130, length: 1300, width: 980 }),
    area('luggage', 'luggage', { x: 17000, y: 1810, length: 1100, width: 980 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 1140, 640)],
  capacity: capacity(null, null, []),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const car9Green: CarLayout = {
  id: 'e353-car9-green',
  names: text(
    '9 号车（サロE353，绿色车厢 30 席）',
    '9号車（サロE353・グリーン車 30席）',
    'Car 9 (SaRo E353, Green car, 30 seats)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1500, 19000], DOOR),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 8),
    idPrefix: 'g-',
    firstCentre: 5400,
    pitch: 1160,
    seatLength: 660,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'green',
    priority: null,
    skip: ['8D', '8C'],
  }),
  areas: [
    area('accessible-toilet', 'accessible-toilet', { x: 2200, y: 130, length: 1900, width: 980 }),
    area('washroom', 'washroom', { x: 2200, y: 1810, length: 900, width: 980 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 1140, 640)],
  capacity: capacity(30, 30, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const leadLeft: CarLayout = {
  id: 'e353-lead-left',
  names: text(
    '先头普通车（含大件行李架）',
    '先頭普通車（大型荷物置場付）',
    'Lead ordinary car (luggage rack)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(900, 2200),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs([3900, 19900], DOOR),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 13),
    idPrefix: 'r-',
    firstCentre: 5250,
    pitch: 960,
    seatLength: 620,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
  }),
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2800, width: WIDTH - 260 }),
    area('luggage', 'luggage', { x: 17900, y: 130, length: 1100, width: 980 }),
  ],
  aisles: [aisle(2950, 20400, 1140, 640)],
  capacity: capacity(null, null, []),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const car2Toilet: CarLayout = {
  id: 'e353-car2-toilet',
  names: text(
    '2 号车（普通车，无障碍厕所 + 轮椅位）',
    '2号車（普通車・車いす対応トイレ・車いすスペース）',
    'Car 2 (ordinary, accessible toilet + wheelchair space)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1500, 19000], DOOR),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 13),
    idPrefix: 'r-',
    firstCentre: 5400,
    pitch: 960,
    seatLength: 620,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
  }),
  areas: [
    area('accessible-toilet', 'accessible-toilet', { x: 2200, y: 130, length: 1900, width: 980 }),
    area('wheelchair-space', 'wheelchair-space', { x: 2200, y: 1810, length: 1300, width: 980 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 1140, 640)],
  capacity: capacity(null, null, []),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

export const JR_EAST_E353_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-east-e353',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'JR東日本E353系電車',
        '9-car basic (524 seats incl. car 9 Green 30) + 3-car attached (150), 21,430/20,500 × 2,920 mm, 960/1,160 mm pitch, toilets and luggage racks.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'E353 ordinary / Green interior photos (Commons)',
        publisher: 'Wikimedia Commons (MaedaAkihiko)',
        url: 'https://commons.wikimedia.org/wiki/File:JRE_Saro-E353-9_Inside.jpg',
        notes: 'Reference for ordinary and Green car seating layouts. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadLeft,
    car2Toilet,
    middleOrdinary,
    middleLuggage,
    car9Green,
    car10Wheelchair,
    mirrorCar(
      leadLeft,
      'e353-lead-right',
      text(
        '12 号车（クハE352，含大件行李架）',
        '12号車（クハE352・大型荷物置場付）',
        'Car 12 (KuHa E352, luggage rack)',
      ),
    ),
  ],
  formations: [
    {
      id: 'e353-9car',
      names: text(
        'あずさ / かいじ 基本 9 节编组（4–12 号车）',
        'あずさ／かいじ 基本9両編成（4〜12号車）',
        'Azusa / Kaiji, 9-car basic (cars 4–12)',
      ),
      ends: {
        left: text('东京·新宿', '東京・新宿', 'Tokyo / Shinjuku'),
        right: text('松本·南小谷', '松本・南小谷', 'Matsumoto / Minami-Otari'),
      },
      cars: [
        car(4, 'e353-lead-left', 'クハE353'),
        car(5, 'e353-middle-luggage', 'モハE353-500'),
        car(6, 'e353-middle-ordinary', 'モハE352-500'),
        car(7, 'e353-middle-luggage', 'モハE353-2000'),
        car(8, 'e353-middle-ordinary', 'サハE353'),
        car(9, 'e353-car9-green', 'サロE353', {
          designations: [{ kind: 'green', condition: null, sourceIds: [WIKI] }],
        }),
        car(10, 'e353-car10', 'モハE353-0'),
        car(11, 'e353-middle-ordinary', 'モハE352-0'),
        car(12, 'e353-lead-right', 'クハE352'),
      ],
      published: { seats: 524, total: 524 },
      note: text(
        '基本 9 节公开合计 524 席（含 9 号车绿色 30 席）；各普通车单独席数未公开，部分车端普通厕所与洗面所位置未细拆。',
        '基本9両の合計定員524席（グリーン30席含む）。普通車の号車別席数と一部トイレ位置は非公表のため未細分。',
        'Basic 9-car total is 524 (incl. 30 Green); individual ordinary car counts and minor end-vestibule toilets are unpublished.',
      ),
      sourceIds: [WIKI],
    },
    {
      id: 'e353-3car',
      names: text(
        '富士回游等 付属 3 节编组（1–3 号车）',
        '富士回遊等 付属3両編成（1〜3号車）',
        'Fuji Excursion / attached, 3 cars (cars 1–3)',
      ),
      ends: {
        left: text('东京·新宿', '東京・新宿', 'Tokyo / Shinjuku'),
        right: text('河口湖·松本', '河口湖・松本', 'Kawaguchiko / Matsumoto'),
      },
      cars: [
        car(1, 'e353-lead-left', 'クモハE353'),
        car(2, 'e353-car2-toilet', 'モハE352'),
        car(3, 'e353-lead-right', 'クモハE352'),
      ],
      published: { seats: 150, total: 150 },
      note: text(
        '付属 3 节编成公开总定员 150 席，2 号车设无障碍厕所与轮椅位。',
        '付属3両編成の定員合計は150席。2号車に車いす対応トイレと車いすスペース。',
        'Attached 3-car set has 150 seats total, with accessible toilet and wheelchair space in car 2.',
      ),
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方逐车席位图、门宽、各普通车厕所位置与席号',
        '公式座席図・ドア幅・各普通車トイレ位置・席番',
        'Official per-car seat maps, door widths, ordinary toilets and seat numbers',
      ),
      reason: text(
        '未直读 JR 东日本官方座席 PDF；门宽、普通车逐车座席数、车窗位置及部分车端厕所/洗面所准确坐标均未核实。',
        '公式PDF未閲覧。ドア幅・号車別定員・窓割・一部トイレ位置は未確認。',
        'Official JR East PDFs were not read; door width, per-car ordinary counts, window positions and minor toilets remain unverified.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/JR東日本E353系電車',
        'https://commons.wikimedia.org/wiki/File:JRE_Saro-E353-9_Inside.jpg',
      ],
    },
  ],
};
