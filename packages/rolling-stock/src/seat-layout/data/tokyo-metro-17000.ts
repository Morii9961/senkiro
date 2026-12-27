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
const WIDTH = 2800;
const MIDDLE = 19500;
const LEAD = 20005;
const SEAT = 460;
/** Exact door width is unpublished (`null`); 1,300 mm is inferred from standard 4-door stock. */
const DOOR = 1300;
const DEPTH = 530;
const WALL = 130;
const MIDDLE_DOORS = [2340, 7280, 12220, 17160] as const;
const LEAD_DOORS = [3890, 7800, 12740, 17680] as const;

const WIKI = 'src-metro-17000-wiki';
const PHOTO = 'src-metro-17000-photo';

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
  '有乐町线·副都心线 17000 系（10 节定员 1,518；8 节定员 1,210；先头车 143、中间车 154）。长条席宽 460 mm；公开资料未列逐车座席数、门宽（暂按 1,300 mm 推定）及优先席确切排位，故优先席标 null。',
  '有楽町線・副都心線17000系（10両定員1,518・8両1,210・先頭143・中間154）。ロングシート幅460 mm。号車別座席数・ドア幅（1,300 mm推定）・優先席位置は未確認のため優先席は未詳。',
  'Yūrakuchō / Fukutoshin Line 17000 series (10-car 1,518; 8-car 1,210; lead 143, intermediate 154). 460 mm longitudinal pitch; seat counts, door width (1,300 mm inferred) and exact priority seats are unpublished.',
);

const EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'not-found',
  note: NOTE,
};

const middle: CarLayout = {
  id: 'metro-17000-middle',
  names: text('中间车', '中間車', 'Intermediate car'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('end-left', 840, 3),
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14690, 7),
    ...longBench('end-right', 'bottom', 18660, 3),
  ],
  areas: [area('free-space', 'free-space', { x: 17970, y: 130, length: 1380, width: 780 })],
  aisles: [aisle(150, MIDDLE - 150, 920, 960)],
  capacity: capacity(null, 154, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const leadLeft: CarLayout = {
  id: 'metro-17000-lead-left',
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
    ...longBench('end-right', 'bottom', 19160, 3),
  ],
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2700, width: WIDTH - 260 }),
    area('free-space', 'free-space', { x: 18480, y: 130, length: 1380, width: 780 }),
  ],
  aisles: [aisle(2850, LEAD - 150, 920, 960)],
  capacity: capacity(null, 143, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

export const TOKYO_METRO_17000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:tokyo-metro-17000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '東京メトロ17000系電車',
        '10-car (1,518) and 8-car (1,210) formations; body 20,005/19,500 × 2,800 mm; 460 mm seat width; lead 143, intermediate 154.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Tokyo Metro 17000 interior photo (Commons)',
        publisher: 'Wikimedia Commons (MaedaAkihiko)',
        url: 'https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series17000_Inside.jpg',
        notes: 'Reference for longitudinal bench arrangement. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadLeft,
    middle,
    mirrorCar(
      leadLeft,
      'metro-17000-lead-right',
      text('末尾先头车', '末尾先頭車', 'Trailing lead car'),
    ),
  ],
  formations: [
    {
      id: 'metro-17000-10car',
      names: text(
        '有乐町线·副都心线 10 节编组',
        '有楽町線・副都心線 10両編成',
        'Yūrakuchō / Fukutoshin, 10 cars',
      ),
      ends: {
        left: text('新木场·元町中华街', '新木場・元町・中華街', 'Shin-Kiba / Motomachi'),
        right: text('和光市·小手指', '和光市・小手指', 'Wakōshi / Kotesashi'),
      },
      cars: [
        car(1, 'metro-17000-lead-left', '17100'),
        ...Array.from({ length: 8 }, (_, idx) =>
          car(idx + 2, 'metro-17000-middle', `${17200 + idx * 100}`),
        ),
        car(10, 'metro-17000-lead-right', '17000'),
      ],
      published: { seats: null, total: 1518 },
      note: text(
        '10 节编成公开总定员 1,518；东京 Metro 官网访问返回 403，未能直读官方逐车座席数与弱冷房车页。',
        '10両編成定員1,518。東京メトロ公式サイト403のため逐車座席数・弱冷房車は未確認。',
        '10-car published total is 1,518; official Tokyo Metro site returned 403 so per-car seat counts and mild-cooling designation are unverified.',
      ),
      sourceIds: [WIKI],
    },
    {
      id: 'metro-17000-8car',
      names: text('副都心线 8 节编组', '副都心線 8両編成', 'Fukutoshin Line, 8 cars'),
      ends: {
        left: text('元町·中华街', '元町・中華街', 'Motomachi-Chūkagai'),
        right: text('和光市', '和光市', 'Wakōshi'),
      },
      cars: [
        car(1, 'metro-17000-lead-left', '17180'),
        ...Array.from({ length: 6 }, (_, idx) =>
          car(idx + 2, 'metro-17000-middle', `${17280 + idx * 100}`),
        ),
        car(8, 'metro-17000-lead-right', '17080'),
      ],
      published: { seats: null, total: 1210 },
      note: null,
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '逐车座席数、门宽、优先席与弱冷房车',
        '号車別座席数・ドア幅・優先席・弱冷房車',
        'Per-car seat counts, door widths, priority seats and mild-cooling car',
      ),
      reason: text(
        '东京 Metro 官网返回 HTTP 403；维基百科未列门宽、逐车座席数、车窗尺寸与各车自由空间所在侧。',
        '公式サイト403のため、ドア幅・逐車座席数・窓割・フリースペース位置が未確認。',
        'Official site returned HTTP 403; door width, per-car seat counts, windows and free-space sides remain unverified.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/東京メトロ17000系電車',
        'https://www.tokyometro.jp/corporate/enterprise/passenger_rail/cars/working/yurakucho_17000/index.html',
      ],
    },
  ],
};
