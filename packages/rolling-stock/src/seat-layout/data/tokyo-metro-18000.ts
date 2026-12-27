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
const MIDDLE = 19500;
const LEAD = 20005;
const SEAT = 460;
/** Exact door width is unpublished (`null`); 1,300 mm is inferred from standard 4-door stock. */
const DOOR = 1300;
const DEPTH = 530;
const WALL = 130;
const MIDDLE_DOORS = [2340, 7280, 12220, 17160] as const;
const LEAD_DOORS = [3200, 7400, 12340, 17280] as const;

const WIKI = 'src-metro-18000-wiki';
const PHOTO = 'src-metro-18000-photo';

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
  '半藏门线 18000 系 10 节编组（定员 1,508；先头 142 / 座席 45，中间 153 / 座席 51）。门间 7 人、车端 3 人、座宽 460 mm；先头车图上排 44 席，与公布 45 席差 1 席（无官方平面图，不臆造单席）。门宽暂按 1,300 mm 推定，优先席标 null。',
  '半蔵門線18000系10両編成（定員1,508・先頭142/座席45・中間153/座席51）。ドア間7人・車端3人・幅460 mm。先頭車は図上44席（公表45席と1席差・公式図未閲覧のため捏造せず）。ドア幅1,300 mm推定、優先席未詳。',
  'Hanzōmon Line 18000 series, 10 cars (total 1,508; lead 142/45 seats, middle 153/51). 7-seat bays, 3-seat ends, 460 mm pitch; lead car draws 44 vs published 45 (difference noted without guessing). Door width inferred as 1,300 mm.',
);

const EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'not-found',
  note: NOTE,
};

const middle: CarLayout = {
  id: 'metro-18000-middle',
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
  aisles: [aisle(150, MIDDLE - 150, 920, 940)],
  capacity: capacity(51, 153, [WIKI]),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const leadLeft: CarLayout = {
  id: 'metro-18000-lead-left',
  names: text('1 号车（先头车）', '1号車（先頭車）', 'Car 1 (lead car)'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(300, 2400),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('bay-1', 5300, 5),
    ...bothSides('bay-2', 9870, 7),
    ...bothSides('bay-3', 14810, 7),
    ...bothSides('end-right', 18960, 3),
  ],
  areas: [area('cab', 'cab', { x: 100, y: 130, length: 2300, width: WIDTH - 260 })],
  aisles: [aisle(2450, LEAD - 150, 920, 940)],
  capacity: capacity(45, 142, [WIKI], {
    difference: {
      published: 45,
      drawn: 44,
      reason: text(
        '无官方逐段平面图；对称排布 5+7+7+3 两侧共 44 席，较公布 45 席差 1 席，未臆造单席。',
        '公式平面図未閲覧のため、5+7+7+3×2の44席で描画（公表45席との差1席は推測せず）。',
        'Without an official floor plan, symmetric 5+7+7+3 benches yield 44 seats vs 45 published (1-seat gap left honest).',
      ),
    },
  }),
  evidence: EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

export const TOKYO_METRO_18000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:tokyo-metro-18000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '東京メトロ18000系電車',
        '10-car formation (1,508 total; lead 142/45 seats, middle 153/51), body 20,005/19,500 × 2,780 mm, 7/3 bench seating at 460 mm.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Tokyo Metro 18000 interior photo (Commons)',
        publisher: 'Wikimedia Commons (MaedaAkihiko)',
        url: 'https://commons.wikimedia.org/wiki/File:Tokyo-Metro-Series18000_Inside.jpg',
        notes: 'Reference for bench arrangement and end layout. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadLeft,
    middle,
    mirrorCar(
      leadLeft,
      'metro-18000-lead-right',
      text('10 号车（先头车）', '10号車（先頭車）', 'Car 10 (lead car)'),
    ),
  ],
  formations: [
    {
      id: 'metro-18000-10car',
      names: text('半藏门线 10 节编组', '半蔵門線 10両編成', 'Hanzōmon Line, 10 cars'),
      ends: {
        left: text('涩谷·中央林间', '渋谷・中央林間', 'Shibuya / Chūō-Rinkan'),
        right: text('押上·久喜', '押上・久喜', 'Oshiage / Kuki'),
      },
      cars: [
        car(1, 'metro-18000-lead-left', '18100'),
        ...Array.from({ length: 8 }, (_, idx) =>
          car(idx + 2, 'metro-18000-middle', `${18200 + idx * 100}`),
        ),
        car(10, 'metro-18000-lead-right', '18000'),
      ],
      published: { seats: 498, total: 1508 },
      note: text(
        '合计定员 1,508（公布座席合计 498 = 45×2 + 51×8）；东京 Metro 官网返回 403，弱冷房车与优先席未核实。',
        '合計定員1,508（公表座席498＝45×2＋51×8）。公式サイト403のため弱冷房車・優先席は未確認。',
        'Published totals: 1,508 capacity / 498 seats (45×2 + 51×8); official site returned 403.',
      ),
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '先头车 1 席差值、门宽、优先席与弱冷房车',
        '先頭車1席差・ドア幅・優先席・弱冷房車',
        '1-seat lead gap, door widths, priority seats and mild-cooling car',
      ),
      reason: text(
        '东京 Metro 官网返回 HTTP 403；无官方平面图核对先头车 45 席逐段分配及门宽。',
        '公式サイト403のため先頭車45席内訳・ドア幅・優先席が未確認。',
        'Official site returned HTTP 403; lead car 45-seat split, door width and priority seats remain unverified.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/東京メトロ18000系電車',
        'https://www.tokyometro.jp/corporate/enterprise/passenger_rail/cars/working/hanzomon_18000/index.html',
      ],
    },
  ],
};
