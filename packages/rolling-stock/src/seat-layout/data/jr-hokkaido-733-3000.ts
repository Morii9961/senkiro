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
  type SeatColumn,
  SQUARE_END,
  seatRows,
  sequence,
  text,
  wikipediaSource,
  windowPairs,
} from '../build.ts';
import type { CarLayout, CarSide, SeatLayoutBook, SeatRecord } from '../types.ts';

const RETRIEVED = '2026-12-26';
const WIDTH = 2892;
const MIDDLE = 20800;
const LEAD = 21200;
const SEAT = 460;
const DOOR = 1150;
const DEPTH = 540;
const WALL = 130;

const MIDDLE_DOORS = [3100, 10400, 17700] as const;
const MIDDLE_BAYS = [6750, 14050] as const;

const USEAT_COLS: readonly SeatColumn[] = [
  { key: 'D', y: 130, width: 490 },
  { key: 'C', y: 620, width: 490 },
  { key: 'B', y: 1782, width: 490 },
  { key: 'A', y: 2272, width: 490 },
];

const WIKI = 'src-733-wiki';
const JRH = 'src-733-airport';
const ITRENI = 'src-733-itreni';
const COOCAN = 'src-733-coocan';

function longBench(
  id: string,
  side: CarSide,
  x: number,
  count: number,
  priority: boolean | null = false,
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

function bayBoth(id: string, centre: number, count: number): SeatRecord[] {
  const x = centre - (count * SEAT) / 2;
  return [...longBench(id, 'top', x, count), ...longBench(id, 'bottom', x, count)];
}

const ORDINARY_NOTE = text(
  'JR 北海道未公开发布 733 系 3000 番台普通车逐车平面图。每侧 3 扇单开门，门宽依维基百科取 1,150 mm（另有资料记 1,200 mm）；扉间按 10 人、车端按 3 人排布以匹配公布定员（46/52/48/52/47）。各普通车车端设橙色优先席，具体哪几席未见官方平面图，标为未详。',
  'JR北海道は733系3000番台普通車の公式平面図を公表していない。片側3箇所の片開きドア幅はウィキペディアの1,150 mm（別資料に1,200 mm説あり）。公表座席数（46/52/48/52/47）に合わせドア間10人・車端3人で推定。優先席の正確な位置は未確認のため未詳とした。',
  'JR Hokkaido does not publish ordinary-car floor plans for the 733-3000 series. Uses 1,150 mm single-door width per Wikipedia (1,200 mm reported elsewhere); 10-seat bays and 3-seat ends match published counts (46/52/48/52/47). Exact priority seat positions are marked unknown.',
);

const middle: CarLayout = {
  id: '733-3000-middle',
  names: text('中间车（普通席）', '中間車（普通車・自由席）', 'Intermediate car (ordinary)'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: [...windowPairs([1260, 19540], 1100), ...windowPairs(MIDDLE_BAYS, 4200)],
  seats: [
    ...longBench('end-left', 'top', 570, 3, null),
    ...longBench('end-left', 'bottom', 570, 3, null),
    ...bayBoth('bay-1', MIDDLE_BAYS[0], 10),
    ...bayBoth('bay-2', MIDDLE_BAYS[1], 10),
    ...longBench('end-right', 'top', 18850, 3, null),
    ...longBench('end-right', 'bottom', 18850, 3, null),
  ],
  areas: [],
  aisles: [aisle(150, MIDDLE - 150, 960, 970)],
  capacity: capacity(52, 156, [ITRENI, WIKI]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: ORDINARY_NOTE,
  },
  sourceIds: [WIKI, ITRENI, COOCAN],
};

const car1: CarLayout = {
  id: '733-3000-car1',
  names: text(
    '1 号车（クハ733-3100，带厕所）',
    '1号車（クハ733-3100・トイレつき）',
    'Car 1 (KuHa 733-3100, toilet)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(400, 2300),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs([3000, 9900, 16800], DOOR),
  windows: [...windowPairs([6450, 13350], 4200)],
  seats: [
    ...bayBoth('bay-1', 6450, 10),
    ...bayBoth('bay-2', 13350, 10),
    ...longBench('end-right', 'top', 17550, 3, null),
    ...longBench('end-right', 'bottom', 17550, 3, null),
  ],
  areas: [
    area('cab', 'cab', { x: 80, y: 100, length: 2070, width: WIDTH - 200 }),
    area('toilet', 'toilet', { x: 19100, y: 130, length: 1950, width: 1000 }),
  ],
  aisles: [aisle(2250, 19000, 960, 970)],
  capacity: capacity(46, 142, [ITRENI, WIKI]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: ORDINARY_NOTE,
  },
  sourceIds: [WIKI, ITRENI, COOCAN],
};

const car3: CarLayout = {
  id: '733-3000-car3',
  names: text(
    '3 号车（サハ733-3100，带无障碍厕所）',
    '3号車（サハ733-3100・車いす対応大型トイレ）',
    'Car 3 (SaHa 733-3100, accessible toilet)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: [...windowPairs([1260], 1100), ...windowPairs(MIDDLE_BAYS, 4200)],
  seats: [
    ...longBench('end-left', 'top', 570, 3, null),
    ...longBench('end-left', 'bottom', 570, 3, null),
    ...bayBoth('bay-1', MIDDLE_BAYS[0], 10),
    ...bayBoth('bay-2', MIDDLE_BAYS[1], 10),
    ...longBench('end-right', 'top', 18500, 2, null),
  ],
  areas: [
    area('accessible-toilet', 'accessible-toilet', {
      x: 18450,
      y: 1562,
      length: 2200,
      width: 1200,
    }),
  ],
  aisles: [aisle(150, 18350, 960, 560)],
  capacity: capacity(48, 149, [ITRENI, WIKI]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: ORDINARY_NOTE,
  },
  sourceIds: [WIKI, ITRENI, COOCAN],
};

const car4Useat: CarLayout = {
  id: '733-3000-car4-useat',
  names: text(
    '4 号车（u-seat 指定席，43 席）',
    '4号車（uシート・指定席、43席）',
    'Car 4 (u-seat reserved, 43 seats)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1600, 19200], DOOR),
  windows: [...windowPairs([7000, 12800], 3200)],
  seats: seatRows({
    columns: USEAT_COLS,
    rows: sequence(1, 11),
    idPrefix: 'row-',
    firstCentre: 4800,
    pitch: 1030,
    seatLength: 740,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'ordinary',
    priority: null,
    skip: ['11D'],
  }),
  areas: [
    area('luggage-left', 'luggage', { x: 2400, y: 130, length: 1650, width: 950 }),
    area('luggage-right', 'luggage', { x: 16300, y: 1812, length: 1950, width: 950 }),
    area('wheelchair-space', 'wheelchair-space', { x: 14730, y: 130, length: 1150, width: 980 }),
  ],
  aisles: [aisle(2350, 18450, 1140, 612)],
  capacity: capacity(43, 72, [JRH, ITRENI, WIKI]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'not-found',
    geometry: 'inferred',
    windows: 'photo',
    note: text(
      '4 号车 u-seat 为 2+2 回转靠背椅（排距 1,030 mm），定员 72（座席 43），两端设大型行李置场。按 11 排减 1 席配轮椅空间推断；未直读官方座席表 PDF，不标具体席号。',
      '4号車uシートは2+2回転リクライニング（間隔1,030 mm）、定員72（座席43）、両端に大型荷物置場。11列から1席減＋車いすスペースと推定し、公式PDF未閲覧のため席番非表示。',
      'Car 4 u-seat has 2+2 rotating recliners (1,030 mm pitch) for 43 seats (72 total) with large luggage racks at both ends. Inferred as 11 rows minus 1 seat beside the wheelchair space; numbers omitted without reading the official PDF.',
    ),
  },
  sourceIds: [WIKI, JRH, ITRENI, COOCAN],
};

const car6: CarLayout = {
  id: '733-3000-car6',
  names: text(
    '6 号车（クハ733-3200，带轮椅空间）',
    '6号車（クハ733-3200・車いすスペース）',
    'Car 6 (KuHa 733-3200, wheelchair space)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(400, 2300),
  decks: mainDeck(LEAD),
  doors: doorPairs([3400, 10600, 17800], DOOR),
  windows: [...windowPairs([1410], 1100), ...windowPairs([7000, 14200], 4200)],
  seats: [
    ...longBench('end-left', 'top', 490, 4, null),
    ...longBench('end-left', 'bottom', 200, 3, null),
    ...bayBoth('bay-1', 7000, 10),
    ...bayBoth('bay-2', 14200, 10),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 1660, y: 1920, length: 1020, width: 840 }),
    area('cab', 'cab', { x: 19050, y: 100, length: 2070, width: WIDTH - 200 }),
  ],
  aisles: [aisle(150, 18950, 960, 970)],
  capacity: capacity(47, 146, [ITRENI, WIKI]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: ORDINARY_NOTE,
  },
  sourceIds: [WIKI, ITRENI, COOCAN],
};

export const JR_HOKKAIDO_733_3000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-hokkaido-733-3000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'JR北海道733系電車',
        '3000-series 6-car formation, body dimensions (21,200/20,800 × 2,892 mm), 1,150 mm doors, toilets and wheelchair space.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: JRH,
        title: '快速エアポート・uシートのご案内',
        publisher: 'JR北海道',
        url: 'https://www.jrhokkaido.co.jp/airport/',
        notes: 'Official Rapid Airport car 4 u-seat reserved service overview.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: ITRENI,
        title: 'JR北海道 733系3000番代 編成・定員',
        publisher: 'itreni.net',
        url: 'https://itreni.net/',
        notes:
          'Per-car seat and total capacity: 142(46), 156(52), 149(48), 72(43), 156(52), 146(47).',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: COOCAN,
        title: '733系3000番台 主要諸元',
        publisher: 'jrrollingstock.travel.coocan.jp',
        url: 'https://jrrollingstock.travel.coocan.jp/Urban/733-3000~jp.html',
        notes:
          'Notes 1,030 mm u-seat pitch and window widths; 1000-series page cites 1,200 mm door width.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [car1, middle, car3, car4Useat, car6],
  formations: [
    {
      id: '733-3000-6car',
      names: text(
        '快速机场号 6 节编组（含 u-seat）',
        '快速エアポート 6両編成（uシート連結）',
        'Rapid Airport, 6 cars (with u-seat)',
      ),
      ends: {
        left: text('新千岁机场', '新千歳空港', 'New Chitose Airport'),
        right: text('札幌·小樽', '札幌・小樽', 'Sapporo / Otaru'),
      },
      cars: [
        car(1, '733-3000-car1', 'クハ733-3100'),
        car(2, '733-3000-middle', 'モハ733-3100'),
        car(3, '733-3000-car3', 'サハ733-3100'),
        car(4, '733-3000-car4-useat', 'サハ733-3200', {
          designations: [
            {
              kind: 'reserved',
              condition: text(
                '快速·特别·区间机场号指定席（普通列车时作为自由席开放）',
                '快速・特別・区間エアポートは指定席（普通列車運用時は自由席）',
                'Reserved on Airport Rapid services (non-reserved on local trains)',
              ),
              sourceIds: [JRH, WIKI],
            },
          ],
        }),
        car(5, '733-3000-middle', 'モハ733-3200'),
        car(6, '733-3000-car6', 'クハ733-3200'),
      ],
      published: { seats: 288, total: 821 },
      note: text(
        '4 号车 u-seat 为指定席，普通列车等运用于非机场号班次时作为自由席开放；未确认快速机场号有固定弱冷房车。',
        '4号車uシートはエアポートで指定席（普通列車時は自由席）。固定の弱冷房車設定は未確認。',
        'Car 4 u-seat is reserved on Airport services and non-reserved on local workings. Fixed mild air-conditioning designation is unconfirmed.',
      ),
      sourceIds: [WIKI, JRH, ITRENI],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方席位图、门宽差异（1,150 vs 1,200 mm）及优先席确切位置',
        '公式座席図・ドア幅差異（1,150/1,200 mm）・優先席位置',
        'Official seat maps, door-width discrepancy (1,150 vs 1,200 mm) and exact priority seats',
      ),
      reason: text(
        '维基百科记单开门宽 1,150 mm，jrrollingstock（1000 番台）记 1,200 mm；未取得 u-seat 官方座席表 PDF 与普通车优先席精确分布图。',
        'ウィキペディアはドア幅1,150 mm、別資料は1,200 mmと記載。uシート公式PDF座席表と普通車優先席位置図は未取得。',
        'Wikipedia lists 1,150 mm doors while a fan site lists 1,200 mm; official u-seat PDF and exact ordinary-car priority seat maps were not obtained.',
      ),
      checked: [
        'https://www.jrhokkaido.co.jp/airport/',
        'https://jrrollingstock.travel.coocan.jp/Urban/733-3000~jp.html',
        'https://ja.wikipedia.org/wiki/JR北海道733系電車',
      ],
    },
  ],
};
