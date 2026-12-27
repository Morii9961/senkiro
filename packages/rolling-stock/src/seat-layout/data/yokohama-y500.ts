import {
  aisle,
  area,
  bench,
  cabEnd,
  capacity,
  car,
  doorPairs,
  factSource,
  mainDeck,
  mirrorCar,
  SQUARE_END,
  text,
  wikipediaSource,
} from '../build.ts';
import type { CarLayout, CarSide, SeatLayoutBook, SeatRecord } from '../types.ts';

const RETRIEVED = '2026-12-27';
const WIDTH = 2778;
/** Published lengths (coupled vs body not split in the Wikipedia summary). */
const MIDDLE = 20000;
const LEAD = 20200;
const SEAT = 450;
const DOOR = 1300;
const DEPTH = 530;
const WALL = 130;
const MIDDLE_DOORS = [2340, 7480, 12520, 17660] as const;
const LEAD_DOORS = [3450, 7950, 12850, 17750] as const;

const WIKI = 'src-y500-wiki';
const DOKKA = 'src-y500-dkkawachi';
const PHOTO = 'src-y500-photo';

function longBench(
  id: string,
  side: CarSide,
  centre: number,
  count: number,
  priority: boolean | null = false,
): SeatRecord[] {
  return bench({
    id: `${id}-${side}`,
    side,
    x: centre - (count * SEAT) / 2,
    count,
    seatWidth: SEAT,
    depth: DEPTH,
    wall: WALL,
    carWidth: WIDTH,
    priority,
  });
}

function bothSides(
  id: string,
  centre: number,
  count: number,
  priority: boolean | null = false,
): SeatRecord[] {
  return [
    ...longBench(id, 'top', centre, count, priority),
    ...longBench(id, 'bottom', centre, count, priority),
  ];
}

const NOTE = text(
  '港未来线 Y500 系 8 节编组（先头 141 / 48 席；中间 152 / 54 席；2/7 号车带轮椅空间 51 席）。门宽 1,300 mm；优先席仅设于车端；每席宽按 450 mm 排出以吻合 48/54/51 席定员。未取得官方平面图与车窗位置。',
  'みなとみらい線Y500系8両編成（先頭141/48席・中間152/54席・2/7号車車いすスペース付51席）。ドア幅1,300 mm、優先席は車端部のみ。公式平面図・窓割は未閲覧のため推定。',
  'Minatomirai Line Y500 series, 8 cars (lead 141/48 seats; middle 152/54 seats; wheelchair cars 2/7 51 seats). 1,300 mm doors, priority seats at car ends only. Drawn at 450 mm pitch to match published counts; no official floor plan or window layout.',
);

const EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'not-found',
  note: NOTE,
};

const middle: CarLayout = {
  id: 'y500-middle',
  names: text('中间车（54 席）', '中間車（54席）', 'Intermediate car (54 seats)'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('end-left', 840, 3, true),
    ...bothSides('bay-1', 4910, 7),
    ...bothSides('bay-2', 10000, 7),
    ...bothSides('bay-3', 15090, 7),
    ...bothSides('end-right', 19160, 3, true),
  ],
  areas: [],
  aisles: [aisle(150, MIDDLE - 150, 920, 940)],
  capacity: capacity(54, 152, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, DOKKA, PHOTO],
};

const middleWheelchair: CarLayout = {
  id: 'y500-middle-wheelchair',
  names: text(
    '中间车（带轮椅空间，51 席）',
    '中間車（車いすスペース付、51席）',
    'Intermediate car (wheelchair space, 51 seats)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('end-left', 840, 3, true),
    ...bothSides('bay-1', 4910, 7),
    ...bothSides('bay-2', 10000, 7),
    ...bothSides('bay-3', 15090, 7),
    ...longBench('end-right', 'bottom', 19160, 3, true),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 18480, y: 130, length: 1380, width: 780 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 920, 940)],
  capacity: capacity(51, 152, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, DOKKA, PHOTO],
};

const leadLeft: CarLayout = {
  id: 'y500-lead-left',
  names: text(
    '1 号车（クハY510，48 席）',
    '1号車（クハY510、48席）',
    'Car 1 (KuHa Y510, 48 seats)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(300, 2400),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('bay-1', 5700, 7),
    ...bothSides('bay-2', 10400, 7),
    ...bothSides('bay-3', 15300, 7),
    ...longBench('end-right', 'bottom', 19270, 3, true),
    ...longBench('end-right', 'top', 19270, 3, true),
  ],
  areas: [area('cab', 'cab', { x: 100, y: 130, length: 2250, width: WIDTH - 260 })],
  aisles: [aisle(2400, LEAD - 150, 920, 940)],
  capacity: capacity(48, 141, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, DOKKA, PHOTO],
};

export const YOKOHAMA_Y500_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:yokohama-y500',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '横浜高速鉄道Y500系電車',
        '8-car formation (4M4T), 20,200/20,000 × 2,778 mm, lead 141(48), middle 152(54, wheelchair cars 2/7 = 51).',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: DOKKA,
        title: '東急5000系（同族諸元）',
        publisher: 'dkkawachi.web.fc2.com',
        url: 'https://dkkawachi.web.fc2.com/rail_photograph/tokyu/tokyu_5000_g2.html',
        notes: '1,300 mm double doors, 13,800 mm bogie spacing.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Yokohama Minatomirai Y500 interior photos (Commons)',
        publisher: 'Wikimedia Commons (JobanLineE531 / Yaguchi)',
        url: 'https://commons.wikimedia.org/wiki/File:Yokohama_Minatomirai_Railway_Y500_syanai.JPG',
        notes: 'Reference for bench seating and priority ends. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadLeft,
    middleWheelchair,
    middle,
    mirrorCar(
      leadLeft,
      'y500-lead-right',
      text('8 号车（クハY500，48 席）', '8号車（クハY500、48席）', 'Car 8 (KuHa Y500, 48 seats)'),
    ),
  ],
  formations: [
    {
      id: 'y500-8car',
      names: text('港未来线 8 节编组', 'みなとみらい線 8両編成', 'Minatomirai Line, 8 cars'),
      ends: {
        left: text('涩谷', '渋谷', 'Shibuya'),
        right: text('元町·中华街', '元町・中華街', 'Motomachi-Chūkagai'),
      },
      cars: [
        car(1, 'y500-lead-left', 'クハY510'),
        car(2, 'y500-middle-wheelchair', 'デハY540'),
        car(3, 'y500-middle', 'デハY550'),
        car(4, 'y500-middle', 'サハY560'),
        car(5, 'y500-middle', 'サハY570'),
        car(6, 'y500-middle', 'デハY580'),
        car(7, 'y500-middle-wheelchair', 'デハY590'),
        car(8, 'y500-lead-right', 'クハY500'),
      ],
      published: { seats: null, total: null },
      note: text(
        '无厕所、无绿色车；按逐车公布值分别核对（先头 48 / 中间 54 / 轮椅车 51）。',
        'トイレ・グリーン車なし。号車別の公表座席数（先頭48・中間54・車いす車51）に一致。',
        'No toilets or Green cars; matched to per-car published seat counts (48 lead, 54 middle, 51 wheelchair).',
      ),
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方平面图、车窗位置与轮椅位所在侧',
        '公式平面図・窓割・車いすスペース位置',
        'Official floor plan, window positions and wheelchair-space side',
      ),
      reason: text(
        '未取得官方逐车平面图；连结面与车体长度未分开记载，车门宽按同族东急 5000 系参考 1,300 mm。',
        '公式平面図未閲覧。連結面長と車体長の区別、車いすスペースの海山向きは未確認。',
        'Official floor plans were not read; coupled vs body length distinction and side of wheelchair spaces remain unverified.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/横浜高速鉄道Y500系電車',
        'https://dkkawachi.web.fc2.com/rail_photograph/tokyu/tokyu_5000_g2.html',
      ],
    },
  ],
};
