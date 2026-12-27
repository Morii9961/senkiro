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
/** Coupled lengths are 20,470 (lead) / 20,000 (middle); body lengths inferred minus ~470 mm couplers. */
const MIDDLE = 19500;
const LEAD = 20000;
const SEAT = 460;
const DOOR = 1300;
const DEPTH = 530;
const WALL = 130;
const MIDDLE_DOORS = [2340, 7280, 12220, 17160] as const;
const LEAD_DOORS = [3890, 7800, 12740, 17680] as const;

const WIKI = 'src-tokyu-2020-wiki';
const DOKKA = 'src-tokyu-2020-dkkawachi';
const PHOTO = 'src-tokyu-2020-photo';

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
  '田园都市线 2020 系 10 节编组（门宽 1,300 mm；连结面间 20,470/20,000 mm，车体长按 20,000/19,500 mm 推定）。门间 7 人（部分门间 6 人）、车端 3 人全部为优先席；每车设 1 处轮椅空间（2 号车 2 处）。未直读东急官方逐车定员表，席数标 null。',
  '田園都市線2020系10両編成（ドア幅1,300 mm、連結面間20,470/20,000 mm）。ドア間7人（一部6人）・車端3人はすべて優先席。各車1か所・2号車2か所の車いすスペース設置。号車別定員は未確認のため未記載。',
  'Den-en-toshi Line 2020 series, 10 cars (1,300 mm doors; 20,470/20,000 mm coupled length). 7-seat bays (6 in places) and all 3-seat car ends are priority seats; 1 wheelchair space per car (2 in car 2). Per-car capacities are unverified and left null.',
);

const EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'not-found',
  note: NOTE,
};

const middle: CarLayout = {
  id: 'tokyu-2020-middle',
  names: text(
    '中间车（含 1 处轮椅空间）',
    '中間車（車いすスペース1）',
    'Intermediate car (1 wheelchair space)',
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
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14690, 7),
    ...longBench('end-right', 'bottom', 18660, 3, true),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 17970, y: 130, length: 1380, width: 780 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 920, 940)],
  capacity: capacity(null, null, []),
  evidence: EVIDENCE,
  sourceIds: [WIKI, DOKKA, PHOTO],
};

const car2TwoWheelchairs: CarLayout = {
  id: 'tokyu-2020-car2',
  names: text(
    '2 号车（含 2 处轮椅空间）',
    '2号車（車いすスペース2）',
    'Car 2 (2 wheelchair spaces)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: null,
  seats: [
    ...longBench('end-left', 'bottom', 840, 3, true),
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14690, 7),
    ...longBench('end-right', 'bottom', 18660, 3, true),
  ],
  areas: [
    area('wheelchair-left', 'wheelchair-space', { x: 150, y: 130, length: 1380, width: 780 }),
    area('wheelchair-right', 'wheelchair-space', { x: 17970, y: 130, length: 1380, width: 780 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 920, 940)],
  capacity: capacity(null, null, []),
  evidence: EVIDENCE,
  sourceIds: [WIKI, DOKKA, PHOTO],
};

const leadLeft: CarLayout = {
  id: 'tokyu-2020-lead-left',
  names: text('1 号车（先头车）', '1号車（先頭車）', 'Car 1 (lead car)'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(300, 2400),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('bay-1', 5845, 4),
    ...bothSides('bay-2', 10270, 7),
    ...bothSides('bay-3', 15210, 7),
    ...longBench('end-right', 'bottom', 19160, 3, true),
  ],
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2700, width: WIDTH - 260 }),
    area('wheelchair-space', 'wheelchair-space', { x: 18480, y: 130, length: 1380, width: 780 }),
  ],
  aisles: [aisle(2850, LEAD - 150, 920, 940)],
  capacity: capacity(null, null, []),
  evidence: EVIDENCE,
  sourceIds: [WIKI, DOKKA, PHOTO],
};

export const TOKYU_2020_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:tokyu-2020',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '東急2020系電車',
        '10-car formation, 20,470/20,000 × 2,778 mm, 7/3 bench seating (all 3-seat ends priority), wheelchair space in every car (2 in car 2).',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: DOKKA,
        title: '東急2020系・6020系 主要諸元',
        publisher: 'dkkawachi.web.fc2.com',
        url: 'https://dkkawachi.web.fc2.com/rail_photograph/tokyu/tokyu_6020-04.html',
        notes: '1,300 mm double doors, 13,800 mm bogie spacing.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Tokyu 2020 interior photos (Commons)',
        publisher: 'Wikimedia Commons (Toshinori baba / Odakyu1254)',
        url: 'https://commons.wikimedia.org/wiki/File:Tokyu_2020_kei_interior.jpg',
        notes: 'Reference for high-back bench arrangement. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadLeft,
    car2TwoWheelchairs,
    middle,
    mirrorCar(
      leadLeft,
      'tokyu-2020-lead-right',
      text('10 号车（先头车）', '10号車（先頭車）', 'Car 10 (lead car)'),
    ),
  ],
  formations: [
    {
      id: 'tokyu-2020-10car',
      names: text('田园都市线 10 节编组', '田園都市線 10両編成', 'Den-en-toshi Line, 10 cars'),
      ends: {
        left: text('中央林间', '中央林間', 'Chūō-Rinkan'),
        right: text('涩谷·押上', '渋谷・押上', 'Shibuya / Oshiage'),
      },
      cars: [
        car(1, 'tokyu-2020-lead-left', '2120'),
        car(2, 'tokyu-2020-car2', '2220'),
        car(3, 'tokyu-2020-middle', '2320'),
        car(4, 'tokyu-2020-middle', '2420'),
        car(5, 'tokyu-2020-middle', '2520'),
        car(6, 'tokyu-2020-middle', '2620'),
        car(7, 'tokyu-2020-middle', '2720'),
        car(8, 'tokyu-2020-middle', '2820'),
        car(9, 'tokyu-2020-middle', '2920'),
        car(10, 'tokyu-2020-lead-right', '2020'),
      ],
      published: { seats: null, total: null },
      note: text(
        '无厕所、无绿色车；派生之 6020 系（大井町线）与 3020 系（目黑线）未混入。',
        'トイレ・グリーン車なし。6020系・3020系は別形式のため対象外。',
        'No toilets or Green cars; derivative 6020 and 3020 series are excluded.',
      ),
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '逐车公开定员、6 人门间区段与弱冷房车',
        '号車別定員・6人掛け箇所・弱冷房車',
        'Per-car capacities, 6-seat bay locations and mild-cooling car',
      ),
      reason: text(
        '东急官方站页返回 HTTP 403；未取得正式平面图确认逐车座席数、6 人门间具体位置及车窗尺寸。',
        '東急公式サイト403のため逐車座席数・6人掛け位置・窓割が未確認。',
        'Official Tokyu site returned HTTP 403; per-car seat counts, 6-seat bay locations and window layouts remain unverified.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/東急2020系電車',
        'https://www.tokyu.co.jp/railway/guide/vehicle/2020.html',
        'https://dkkawachi.web.fc2.com/rail_photograph/tokyu/tokyu_6020-04.html',
      ],
    },
  ],
};
