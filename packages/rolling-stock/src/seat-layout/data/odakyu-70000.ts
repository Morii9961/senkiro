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
const WIDTH = 2878;
const MIDDLE = 20000;
const LEAD = 21300;
const DOOR_M = 900;
const DOOR_T = 910;

const COLUMNS: readonly SeatColumn[] = [
  { key: 'D', y: 130, width: 475 },
  { key: 'C', y: 605, width: 475 },
  { key: 'B', y: 1798, width: 475 },
  { key: 'A', y: 2273, width: 475 },
];

const WIKI = 'src-odakyu-70000-wiki';
const PDF = 'src-odakyu-70000-pdf';
const RESPONSE = 'src-odakyu-70000-spec';
const PHOTO = 'src-odakyu-70000-photo';

const BASE_NOTE = text(
  '小田急 70000 形 GSE 7 节编组（定员 400：56/60/64/40/64/60/56）。2+2 回转座椅，座距 983 mm、座宽 475 mm；出入口宽 900 mm（T 车 4 号车 910 mm）。1/7 号车前端设 16 席展望席（驾驶室位于展望席上方二层，故一层平面图不画驾驶室区遮挡展望席）。未直读官方 PDF 具体席号图，不标席号。',
  '小田急70000形GSE 7両編成（定員400：56/60/64/40/64/60/56）。2+2回転座席（間隔983 mm・幅475 mm）、出入口幅900 mm（4号車910 mm）。1・7号車先頭部は展望席16席（運転室は上階のため1階平面図では非描画）。公式PDF未閲覧のため席番非表示。',
  'Odakyu 70000 GSE, 7 cars (400 seats: 56/60/64/40/64/60/56). 2+2 rotating seats (983 mm pitch, 475 mm width), 900 mm doors (910 mm on car 4). Cars 1 and 7 carry 16 observation seats beneath the upper-deck cab (cab omitted on the main-floor plan). Seat numbers omitted without reading the PDF directly.',
);

const EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'not-found',
  geometry: 'inferred',
  windows: 'not-found',
  note: BASE_NOTE,
};

const obsNote = text(
  '展望席（前 4 排共 16 席，无行李架，上方二层为驾驶室）。',
  '展望席（4列計16席・荷物棚なし・上部2階が運転室）。',
  'Observation deck seat (4 rows = 16 seats, no overhead rack; cab is on the upper deck above).',
);

const leadCar1: CarLayout = {
  id: 'odakyu-70000-car1',
  names: text(
    '1 号车（クハ70050，含前方展望席 16 席）',
    '1号車（クハ70050・展望席16席）',
    'Car 1 (KuHa 70050, 16 observation seats)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(600, 2300),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs([18800], DOOR_M),
  windows: null,
  seats: [
    ...seatRows({
      columns: COLUMNS,
      rows: sequence(1, 4),
      idPrefix: 'obs-',
      firstCentre: 1000,
      pitch: 983,
      seatLength: 600,
      numbered: false,
      form: 'transverse-rotating',
      facing: 'left',
      seatClass: 'ordinary',
      priority: null,
    }).map((seat) => ({ ...seat, note: obsNote })),
    ...seatRows({
      columns: COLUMNS,
      rows: sequence(5, 14),
      idPrefix: 'r-',
      firstCentre: 5800,
      pitch: 983,
      seatLength: 600,
      numbered: false,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'ordinary',
      priority: null,
    }),
  ],
  areas: [],
  aisles: [aisle(650, 19800, 1110, 658)],
  capacity: capacity(56, 56, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PDF, RESPONSE, PHOTO],
};

function toiletCar(id: string, names: CarLayout['names']): CarLayout {
  return {
    id,
    names,
    lengthMm: MIDDLE,
    widthMm: WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: mainDeck(MIDDLE),
    doors: doorPairs([1500], DOOR_M),
    windows: null,
    seats: seatRows({
      columns: COLUMNS,
      rows: sequence(1, 15),
      idPrefix: 'r-',
      firstCentre: 3900,
      pitch: 983,
      seatLength: 600,
      numbered: false,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'ordinary',
      priority: null,
    }),
    areas: [
      area('women-toilet', 'women-toilet', { x: 2200, y: 130, length: 1100, width: 950 }),
      area('urinal', 'urinal', { x: 2200, y: 1798, length: 800, width: 950 }),
    ],
    aisles: [aisle(150, MIDDLE - 150, 1110, 658)],
    capacity: capacity(60, 60, [WIKI]),
    evidence: EVIDENCE,
    sourceIds: [WIKI, PDF, RESPONSE, PHOTO],
  };
}

const car35: CarLayout = {
  id: 'odakyu-70000-car3-5',
  names: text(
    '中间车（3/5 号车，64 席）',
    '中間車（3・5号車、64席）',
    'Intermediate car (cars 3/5, 64 seats)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1500], DOOR_M),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 16),
    idPrefix: 'r-',
    firstCentre: 2850,
    pitch: 983,
    seatLength: 600,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
  }),
  areas: [],
  aisles: [aisle(150, MIDDLE - 150, 1110, 658)],
  capacity: capacity(64, 64, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PDF, RESPONSE, PHOTO],
};

const car4Accessible: CarLayout = {
  id: 'odakyu-70000-car4',
  names: text(
    '4 号车（サハ70250，无障碍厕所·多目的室·40 席）',
    '4号車（サハ70250・多目的室・大型トイレ・40席）',
    'Car 4 (SaHa 70250, accessible facilities, 40 seats)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1500], DOOR_T),
  windows: null,
  seats: seatRows({
    columns: COLUMNS,
    rows: sequence(1, 10),
    idPrefix: 'r-',
    firstCentre: 7800,
    pitch: 983,
    seatLength: 600,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
  }),
  areas: [
    area('accessible-toilet', 'accessible-toilet', { x: 2200, y: 130, length: 2100, width: 950 }),
    area('urinal', 'urinal', { x: 4450, y: 130, length: 900, width: 950 }),
    area('wheelchair-space', 'wheelchair-space', { x: 5800, y: 130, length: 1300, width: 950 }),
    area('multipurpose-room', 'multipurpose-room', { x: 2200, y: 1798, length: 1700, width: 950 }),
    area('service-prep', 'service', { x: 4050, y: 1798, length: 1600, width: 950 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 1110, 658)],
  capacity: capacity(40, 40, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PDF, RESPONSE, PHOTO],
};

export const ODAKYU_70000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:odakyu-70000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '小田急70000形電車',
        '7-car GSE (56/60/64/40/64/60/56 = 400 seats), 21,300/20,000 × 2,878 mm, 16 observation seats per end, facilities.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PDF,
        title: 'ロマンスカー GSE（70000形）座席表',
        publisher: '小田急電鉄',
        url: 'https://www.odakyu.jp/romancecar/features/line_up/70000/seat/pdf/GSE_70000.pdf',
        notes: 'Official 7-car 400-seat brochure reference (seat numbers not extracted directly).',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: RESPONSE,
        title: '小田急70000形 主要諸元表',
        publisher: 'レスポンス（公式資料引用）',
        url: 'https://response.jp/article/2017/12/06/303406.html',
        sourceDate: '2017-12-06',
        notes: 'Door width 900 mm (T car 910 mm), seat width 475 mm, 13,800 mm bogie spacing.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Odakyu 70000 GSE interior / observation photos (Commons)',
        publisher: 'Wikimedia Commons (MaedaAkihiko)',
        url: 'https://commons.wikimedia.org/wiki/File:Odakyu_Series70000-70051_Observation-seat.jpg',
        notes: 'Reference for observation seats and saloon. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadCar1,
    toiletCar(
      'odakyu-70000-car2-6',
      text(
        '中间车（2/6 号车，女性专用厕·小便间·60 席）',
        '中間車（2・6号車、女性トイレ・小便器・60席）',
        'Intermediate car (cars 2/6, toilets, 60 seats)',
      ),
    ),
    car35,
    car4Accessible,
    mirrorCar(
      leadCar1,
      'odakyu-70000-car7',
      text(
        '7 号车（クハ70350，含后方展望席 16 席）',
        '7号車（クハ70350・展望席16席）',
        'Car 7 (KuHa 70350, 16 observation seats)',
      ),
    ),
  ],
  formations: [
    {
      id: 'odakyu-70000-7car',
      names: text('浪漫特快 GSE 7 节编组', 'ロマンスカーGSE 7両編成', 'Romancecar GSE, 7 cars'),
      ends: {
        left: text('小田原·箱根汤本', '小田原・箱根湯本', 'Odawara / Hakone-Yumoto'),
        right: text('新宿', '新宿', 'Shinjuku'),
      },
      cars: [
        car(1, 'odakyu-70000-car1', 'クハ70050'),
        car(2, 'odakyu-70000-car2-6', 'デハ70000'),
        car(3, 'odakyu-70000-car3-5', 'デハ70100'),
        car(4, 'odakyu-70000-car4', 'サハ70250'),
        car(5, 'odakyu-70000-car3-5', 'デハ70200'),
        car(6, 'odakyu-70000-car2-6', 'デハ70300'),
        car(7, 'odakyu-70000-car7', 'クハ70350'),
      ],
      published: { seats: 400, total: 400 },
      note: text(
        '全车指定席，合计 400 席（无绿色车、无双层车）；1/7 号车展望席上方二层为驾驶室。',
        '全車指定席、合計400席（グリーン車・2階建てなし）。1・7号車の展望席上部は運転室。',
        'All-reserved 400 seats (no Green or double-deck cars); driver cabs sit above the observation decks of cars 1 and 7.',
      ),
      sourceIds: [WIKI, PDF],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方席号、准确门位坐标与展望席前缘细部',
        '公式席番・正確なドア位置・展望席前縁寸法',
        'Official seat numbers, exact door locations and observation-nose dimensions',
      ),
      reason: text(
        '未逐格转录 `GSE_70000.pdf` 席号与门位坐标；各车门位按单开门特点推定。',
        '`GSE_70000.pdf` の席番・座標は未転記。ドア位置は片開き1か所/両として推定。',
        'Seat numbers and coordinates from `GSE_70000.pdf` were not transcribed directly; door positions are inferred.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/小田急70000形電車',
        'https://www.odakyu.jp/romancecar/features/line_up/70000/seat/pdf/GSE_70000.pdf',
        'https://response.jp/article/2017/12/06/303406.html',
      ],
    },
  ],
};
