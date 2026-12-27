import {
  aisle,
  area,
  bench,
  cabEnd,
  capacity,
  car,
  factSource,
  mainDeck,
  SQUARE_END,
  text,
  wikipediaSource,
  windowPairs,
} from '../build.ts';
import type { CarLayout, CarSide, DoorRecord, SeatLayoutBook, SeatRecord } from '../types.ts';

const RETRIEVED = '2026-12-26';
const SECTION_LEN = 6150;
const WIDTH = 2340;
const SEAT = 420;
const DEPTH = 480;
const WALL = 130;

const CITY = 'src-hakodate-9600-official';
const WIKI = 'src-hakodate-9600-wiki';
const PHOTO = 'src-hakodate-9600-commons';

function tramBench(
  id: string,
  side: CarSide,
  x: number,
  count: number,
  priority: boolean | null = null,
): SeatRecord[] {
  return bench({
    id: `${id}-${side}`,
    side,
    x,
    count,
    seatWidth: SEAT,
    depth: DEPTH,
    wall: WALL,
    carWidth: WIDTH,
    priority,
  });
}

function forwardPair(
  id: string,
  x: number,
  yStart: number,
  facing: 'left' | 'right',
): SeatRecord[] {
  return [0, 1].map((idx) => ({
    id: `${id}-${idx + 1}`,
    x,
    y: yStart + idx * SEAT,
    length: 520,
    width: SEAT,
    deck: 'main',
    form: 'transverse-fixed',
    facing,
    reversible: false,
    seatNo: null,
    seatClass: 'ordinary',
    priority: null,
    tags: [],
    note: text(
      '驾驶席右后方的前向 2 人横排展望席。',
      '運転席右後方の前向き2人掛けクロスシート。',
      'Forward-facing two-seat bench directly behind the right side of the cab.',
    ),
  }));
}

const NOTE = text(
  '函馆市官网公布 9600 形「らっくる号」为 2 节连接超低地板电车（全长 13,250 mm、宽 2,340 mm、单节车体长 6,150 mm），定员 62（座席 31），可固定轮椅 2 台。各节前门为折门（单侧）、中门为拉门（双侧），门宽与连接部精密平面未公布，按公开尺寸与车内照片推定为 A 车 16 席 + B 车 15 席 = 31 席；轮椅空间通过跳起式折叠长座切换，图上不重复削减座席数。',
  '函館市公式諸元より9600形「らっくる号」は2車体連接超低床車（全長13,250 mm・幅2,340 mm・車体長6,150 mm）、定員62（座席31）、車いす2台対応。前扉は片側折戸・中扉は両側引戸だがドア幅と精密平面図は未公開のため、写真からA車16席＋B車15席＝31席と推定。車いすスペースは跳ね上げ座席併用。',
  'Per Hakodate City official specs, type 9600 is a 2-section articulated low-floor tram (13,250 mm overall, 2,340 mm wide, 6,150 mm body per section), capacity 62 (31 seats), accommodating 2 wheelchairs. Front folding door (one side) and center sliding doors (both sides) have inferred widths; drawn as section A (16 seats) + section B (15 seats) = 31. Wheelchair spaces use folding seats and are not subtracted from the seat count.',
);

const DOORS_A: readonly DoorRecord[] = [
  { id: 'front-bottom', side: 'bottom', x: 1040, width: 750, kind: 'passenger' },
  { id: 'center-top', side: 'top', x: 3680, width: 900, kind: 'passenger' },
  { id: 'center-bottom', side: 'bottom', x: 3680, width: 900, kind: 'passenger' },
];

const DOORS_B: readonly DoorRecord[] = [
  { id: 'center-top', side: 'top', x: 1570, width: 900, kind: 'passenger' },
  { id: 'center-bottom', side: 'bottom', x: 1570, width: 900, kind: 'passenger' },
  { id: 'front-top', side: 'top', x: 4360, width: 750, kind: 'passenger' },
];

const carA: CarLayout = {
  id: 'hakodate-9600-a',
  names: text(
    'A 车（函馆船坞·谷地头端）',
    'A車（函館どつく前・谷地頭方）',
    'Section A (Hakodate-Dock / Yachigashira end)',
  ),
  lengthMm: SECTION_LEN,
  widthMm: WIDTH,
  leftEnd: cabEnd(650, 1400),
  rightEnd: SQUARE_END,
  decks: mainDeck(SECTION_LEN),
  doors: DOORS_A,
  windows: [...windowPairs([2720], 1700), ...windowPairs([5350], 1300)],
  seats: [
    ...forwardPair('cab-pair', 1120, 130, 'left'),
    ...tramBench('bay', 'top', 1840, 4, null),
    ...tramBench('bay', 'bottom', 1880, 4, null),
    ...tramBench('rear', 'top', 4720, 3, null),
    ...tramBench('rear', 'bottom', 4720, 3, null),
  ],
  areas: [area('cab', 'cab', { x: 60, y: 100, length: 890, width: WIDTH - 200 })],
  aisles: [aisle(1720, 6000, 1020, 560)],
  capacity: capacity(null, null, []),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: NOTE,
  },
  sourceIds: [CITY, WIKI, PHOTO],
};

const carB: CarLayout = {
  id: 'hakodate-9600-b',
  names: text('B 车（汤之川端）', 'B車（湯の川方）', 'Section B (Yunokawa end)'),
  lengthMm: SECTION_LEN,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(650, 1400),
  decks: mainDeck(SECTION_LEN),
  doors: DOORS_B,
  windows: [...windowPairs([800], 1300), ...windowPairs([3430], 1700)],
  seats: [
    ...tramBench('rear', 'top', 180, 3, null),
    ...tramBench('rear', 'bottom', 180, 2, null),
    ...tramBench('bay', 'top', 2590, 4, null),
    ...tramBench('bay', 'bottom', 2590, 4, null),
    ...forwardPair('cab-pair', 4460, 1370, 'right'),
  ],
  areas: [area('cab', 'cab', { x: 5200, y: 100, length: 890, width: WIDTH - 200 })],
  aisles: [aisle(150, 4380, 1020, 560)],
  capacity: capacity(null, null, []),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: NOTE,
  },
  sourceIds: [CITY, WIKI, PHOTO],
};

export const HAKODATE_9600_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:hakodate-9600',
  sources: [
    {
      ...factSource({
        id: CITY,
        title: '超低床電車9600形（らっくる号）車両紹介',
        publisher: '函館市企業局交通部',
        url: 'https://www.city.hakodate.hokkaido.jp/docs/2015070300040/',
        notes:
          'Official tram dimensions (13,250 × 2,340 mm), capacity 62 (31 seats) and 2 wheelchair spaces.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...wikipediaSource(
        WIKI,
        '函館市交通局9600形電車',
        '6,150 mm + 6,150 mm articulated sections, front folding door and center sliding door configuration, 1,372 mm gauge.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Hakodate Tram 9600 interior / 9601B / cab-back pair (Commons)',
        publisher: 'Wikimedia Commons (Rsa / BATACHAN)',
        url: 'https://commons.wikimedia.org/wiki/File:Hakodate_Tram_9600_inside.jpg',
        notes:
          'Reference for bench seating, cab-back forward pair and articulated turntable. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [carA, carB],
  formations: [
    {
      id: 'hakodate-9600-2car',
      names: text(
        '「らっくる号」2 节连接低地板编成',
        '「らっくる号」2車体連接低床編成',
        'Rakkuru-go, 2-section articulated tram',
      ),
      ends: {
        left: text('函馆船坞前·谷地头', '函館どつく前・谷地頭', 'Hakodate-Dock-mae / Yachigashira'),
        right: text('汤之川', '湯の川', 'Yunokawa'),
      },
      cars: [car(1, 'hakodate-9600-a', '9600形 A車'), car(2, 'hakodate-9600-b', '9600形 B車')],
      published: { seats: 31, total: 62 },
      note: text(
        '两节车体通过中央关节转盘连结，无独立分节定员发布（合计 31 席 / 定员 62）；图上按 A 车 16 + B 车 15 = 31 席示意。',
        'A・B車は連接部で結ばれており車体別の定員は非公表（合計31席・定員62）。図上はA車16＋B車15＝31席で表現。',
        'Sections A and B share an articulated gangway with no per-section published counts (total 31 seats / 62 capacity); shown as 16 + 15.',
      ),
      sourceIds: [CITY, WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方精密平面图、车门宽度与 A/B 分节座席数',
        '公式平面図・ドア幅・A/B車別座席数',
        'Official floor plan, door widths and per-section seat counts',
      ),
      reason: text(
        '函馆市官网仅公布整列 31 席 / 定员 62 与主要外形尺寸，未提供分节座席数、门宽、优先席与折叠轮椅座椅之精确坐标。',
        '函館市公式は編成合計31席・定員62と外形寸法のみ公表し、A/B車別席数・ドア幅・優先席・跳ね上げ座席の寸法は未公開。',
        'Official specs publish only the combined 31 seats / 62 capacity and outer dimensions, omitting per-section counts, door widths and folding-seat coordinates.',
      ),
      checked: [
        'https://www.city.hakodate.hokkaido.jp/docs/2015070300040/',
        'https://ja.wikipedia.org/wiki/函館市交通局9600形電車',
        'https://commons.wikimedia.org/wiki/File:Hakodate_Tram_9600_inside.jpg',
      ],
    },
  ],
};
