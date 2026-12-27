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
const WIDTH = 2780;
const LEN = 18000;
const SEAT = 450;
/** Exact door width is unpublished (`null`); 1,300 mm is inferred from 3-door metro stock. */
const DOOR = 1300;
const DEPTH = 530;
const WALL = 130;
const MIDDLE_DOORS = [2350, 9000, 15650] as const;
const LEAD_DOORS = [3100, 9500, 15900] as const;

const WIKI = 'src-metro-2000-wiki';
const PHOTO = 'src-metro-2000-photo';

function longBench(
  id: string,
  side: CarSide,
  centre: number,
  count: number,
  priority: boolean | null = null,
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
  priority: boolean | null = null,
): SeatRecord[] {
  return [
    ...longBench(id, 'top', centre, count, priority),
    ...longBench(id, 'bottom', centre, count, priority),
  ];
}

const NOTE = text(
  '丸之内线 2000 系（18 m 级 3 门、1,435 mm 标准轨第三轨供电、车顶无受电弓）。6 节公开总定员 752（先头 122 / 座席 36，中间 137 / 座席 44）；每车池袋端设轮椅/自由空间（2000 形在荻洼端）。部分车厢设标志性大圆窗，但逐车圆窗位置、门宽（按 1,300 mm 推定）及优先席确切排位未直证。',
  '丸ノ内線2000系（18 m級3扉・1,435 mm軌間第三軌条・パンタグラフなし）。6両定員752（先頭122/座席36・中間137/座席44）。各車池袋方にフリースペース（2000形は荻窪方）。丸窓の逐車位置・ドア幅（1,300 mm推定）・優先席位置は未確認。',
  'Marunouchi Line 2000 series (18 m, 3 doors, 1,435 mm third rail, no pantographs). 6-car total 752 (lead 122/36, middle 137/44); free space at the Ikebukuro end (Ogikubo end in 2000). Per-car round window positions, door width (1,300 mm inferred) and exact priority seats remain unverified.',
);

const EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'not-found',
  note: NOTE,
};

const middle: CarLayout = {
  id: 'metro-2000-middle',
  names: text('中间车', '中間車', 'Intermediate car'),
  lengthMm: LEN,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(LEN),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('end-left', 925, 3),
    ...bothSides('bay-1', 5675, 9),
    ...bothSides('bay-2', 12325, 9),
    ...longBench('end-right', 'bottom', 17100, 2),
  ],
  areas: [area('free-space', 'free-space', { x: 16500, y: 130, length: 1300, width: 780 })],
  aisles: [aisle(150, LEN - 150, 920, 940)],
  capacity: capacity(44, 137, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const leadLeft: CarLayout = {
  id: 'metro-2000-lead-left',
  names: text('1 号车（先头车，2000 形）', '1号車（先頭車・2000形）', 'Car 1 (lead car, 2000)'),
  lengthMm: LEN,
  widthMm: WIDTH,
  leftEnd: cabEnd(350, 2300),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEN),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('bay-1', 6300, 8),
    ...bothSides('bay-2', 12700, 9),
    ...longBench('end-right', 'bottom', 17200, 2),
  ],
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2200, width: WIDTH - 260 }),
    area('free-space', 'free-space', { x: 16620, y: 130, length: 1200, width: 780 }),
  ],
  aisles: [aisle(2350, LEN - 150, 920, 940)],
  capacity: capacity(36, 122, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

export const TOKYO_METRO_2000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:tokyo-metro-2000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '東京メトロ2000系電車',
        '6-car formation (752 total; lead 122/36 seats, middle 137/44), 18,000 × 2,780 mm, 1,435 mm third rail, free-space end rules.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Tokyo Metro 2000 interior / round window photos (Commons)',
        publisher: 'Wikimedia Commons (MaedaAkihiko / Nori Norisa)',
        url: 'https://commons.wikimedia.org/wiki/File:Tokyo-Metro_Series2000-2118_Inside.jpg',
        notes: 'Reference for bench seating and circular end windows. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadLeft,
    middle,
    mirrorCar(
      leadLeft,
      'metro-2000-lead-right',
      text('6 号车（先头车，2100 形）', '6号車（先頭車・2100形）', 'Car 6 (lead car, 2100)'),
    ),
  ],
  formations: [
    {
      id: 'metro-2000-6car',
      names: text('丸之内线 6 节编组', '丸ノ内線 6両編成', 'Marunouchi Line, 6 cars'),
      ends: {
        left: text('荻洼·方南町', '荻窪・方南町', 'Ogikubo / Hōnanchō'),
        right: text('池袋', '池袋', 'Ikebukuro'),
      },
      cars: [
        car(1, 'metro-2000-lead-left', '2000'),
        car(2, 'metro-2000-middle', '2200'),
        car(3, 'metro-2000-middle', '2300'),
        car(4, 'metro-2000-middle', '2400'),
        car(5, 'metro-2000-middle', '2500'),
        car(6, 'metro-2000-lead-right', '2100'),
      ],
      published: { seats: 248, total: null },
      note: text(
        '合计座席 248（36×2 + 44×4）；资料摘录整列定员写 752，但单车定员 122×2 + 137×4 = 792（差 40 人），因东京 Metro 官网 HTTP 403 未能核实，整列总定员留 null。全车无受电弓。',
        '合計座席248（36×2＋44×4）。資料の編成定員記載752と単車定員合計122×2＋137×4＝792に40人差があり、公式サイト403のため編成定員合計はnullとした。パンタグラフなし。',
        'Published seat total 248 (36×2 + 44×4). The summary cites 752 total capacity while per-car sums yield 122×2 + 137×4 = 792 (a 40-passenger discrepancy); total left null because the official site returned HTTP 403.',
      ),
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '逐车圆窗分布、门宽、优先席排位与 752/792 定员差异',
        '丸窓の逐車配置・ドア幅・優先席位置・定員752/792差',
        'Per-car round windows, door width, priority seats and 752 vs 792 capacity gap',
      ),
      reason: text(
        '东京 Metro 官网返回 HTTP 403；未能核实单车定员之和（792）与资料摘录整列定员（752）相差 40 人之原因，亦未确认圆窗与橘色优先席准确位置。',
        '公式サイト403のため、定員752/792差（40人）・丸窓位置・ドア幅・優先席位置は未確認。',
        'Official site returned HTTP 403; the 752 vs 792 total-capacity discrepancy (40 passengers), round windows, door width and orange priority-seat placements remain unverified.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/東京メトロ2000系電車',
        'https://www.tokyometro.jp/corporate/enterprise/passenger_rail/cars/working/marunouchi_2000/index.html',
      ],
    },
  ],
};
