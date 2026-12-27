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

const RETRIEVED = '2026-12-26';
const WIDTH = 3350;
const LEAD = 26500;
const MIDDLE = 25000;
const DOOR = 700;

const ORDINARY: readonly SeatColumn[] = [
  { key: 'E', y: 130, width: 480 },
  { key: 'D', y: 610, width: 480 },
  { key: 'C', y: 1760, width: 480 },
  { key: 'B', y: 2240, width: 500 },
  { key: 'A', y: 2740, width: 480 },
];

const GREEN: readonly SeatColumn[] = [
  { key: 'D', y: 130, width: 560 },
  { key: 'C', y: 690, width: 560 },
  { key: 'B', y: 2100, width: 560 },
  { key: 'A', y: 2660, width: 560 },
];

const GRAN: readonly SeatColumn[] = [
  { key: 'C', y: 130, width: 620 },
  { key: 'B', y: 750, width: 620 },
  { key: 'A', y: 2600, width: 620 },
];

const WIKI = 'src-e5h5-wiki';
const JRE = 'src-e5h5-jreast';
const JRH = 'src-e5h5-jrhokkaido';

const BASE_NOTE = text(
  'E5 系（JR 东日本）与 H5 系（JR 北海道）车体尺寸、座席配置与定员一致（色带与内装纹样不同）。未取得官方逐车 CAD 图，毫米位置、车窗与门宽（暂按 700 mm）均按公开尺寸推定；优先席未见标示，标为未详。',
  'E5系（JR東日本）とH5系（JR北海道）は車体寸法・座席配置・定員が共通（帯色と内装模様のみ相違）。公式CAD図未取得のため、寸法・窓・ドア幅（700 mm推定）は公表値から推定した。優先席表示は確認できず未詳とした。',
  'E5 (JR East) and H5 (JR Hokkaido) share identical dimensions, seat counts and layouts (differing only in livery and decor). Without official CAD drawings, positions, windows and door width (700 mm) are inferred; priority seats are marked unknown.',
);

function ordinaryStandard(
  id: string,
  names: CarLayout['names'],
  rows: number,
  toilets: boolean,
): CarLayout {
  const firstCentre = toilets ? 2500 : 2620;
  const doors = toilets ? [1000, 20400] : [1000, 24000];
  const lastCentre = firstCentre + (rows - 1) * 1040;
  return {
    id,
    names,
    lengthMm: MIDDLE,
    widthMm: WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: mainDeck(MIDDLE),
    doors: doorPairs(doors, DOOR),
    windows: null,
    seats: seatRows({
      columns: ORDINARY,
      rows: sequence(1, rows),
      firstCentre,
      pitch: 1040,
      seatLength: 720,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      priority: null,
    }),
    areas: toilets
      ? [
          area('toilet-1', 'toilet', { x: 20950, y: 130, length: 1850, width: 1050 }),
          area('urinal', 'urinal', { x: 22950, y: 130, length: 1750, width: 1050 }),
          area('washroom', 'washroom', { x: 20950, y: 2150, length: 1750, width: 1070 }),
          area('toilet-2', 'women-toilet', { x: 22850, y: 2150, length: 1850, width: 1070 }),
        ]
      : [],
    aisles: [aisle(firstCentre - 500, lastCentre + 500, 1180, 500)],
    capacity: capacity(rows * 5, rows * 5, [WIKI, JRE]),
    evidence: {
      arrangement: 'inferred',
      numbering: 'official',
      geometry: 'inferred',
      windows: 'not-found',
      note: BASE_NOTE,
    },
    sourceIds: [WIKI, JRE, JRH],
  };
}

const car1: CarLayout = {
  id: 'e5h5-car1',
  names: text('1 号车（普通席，东京端）', '1号車（普通車・東京方）', 'Car 1 (Ordinary, Tokyo end)'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(14500, 1100),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs([24500], DOOR),
  windows: null,
  seats: seatRows({
    columns: ORDINARY,
    rows: sequence(1, 6),
    idPrefix: 'row-',
    firstCentre: 17200,
    pitch: 1040,
    seatLength: 720,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    priority: null,
    skip: ['6C'],
  }),
  areas: [
    area('cab', 'cab', { x: 80, y: 100, length: 14840, width: WIDTH - 200 }),
    area('wheelchair-space', 'wheelchair-space', {
      x: 22880,
      y: 1760,
      length: 1120,
      width: 980,
    }),
  ],
  aisles: [aisle(16700, 22900, 1180, 500)],
  capacity: capacity(29, 29, [WIKI, JRE]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'not-found',
    geometry: 'inferred',
    windows: 'not-found',
    note: text(
      `${BASE_NOTE.zh} 1 号车含约 15 m 长鼻，定员 29（公开资料记 6A/6B 为扶手可上掀之轮椅对应席，但空缺 1 席的官方席位表未直读，故本车不标席号）。`,
      `${BASE_NOTE.ja} 1号車は約15 mのロングノーズを持ち定員29（6A・6Bが車いす対応席とされるが、欠番1席の公式座席表を直接確認していないため席番は非表示）。`,
      `${BASE_NOTE.en} Car 1 houses the ~15 m nose and seats 29 (6A/6B are reported as wheelchair-transfer seats; seat numbers are omitted without reading the official map for the omitted seat).`,
    ),
  },
  sourceIds: [WIKI, JRE],
};

const car5: CarLayout = {
  id: 'e5h5-car5',
  names: text(
    '5 号车（普通席，无障碍·多目的室）',
    '5号車（普通車・バリアフリー・多目的室）',
    'Car 5 (Ordinary, accessible / multipurpose room)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([1000, 17600], DOOR),
  windows: null,
  seats: seatRows({
    columns: ORDINARY,
    rows: sequence(1, 12),
    idPrefix: 'row-',
    firstCentre: 2900,
    pitch: 1040,
    seatLength: 720,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    priority: null,
    skip: ['12C'],
  }).map((item) =>
    item.id === 'row-12A' || item.id === 'row-12B'
      ? { ...item, tags: ['wheelchair-priority'] as const }
      : item,
  ),
  areas: [
    area('wheelchair-space', 'wheelchair-space', {
      x: 15100,
      y: 1760,
      length: 1900,
      width: 1460,
    }),
    area('accessible-toilet', 'accessible-toilet', {
      x: 18250,
      y: 130,
      length: 2800,
      width: 1100,
    }),
    area('washroom', 'washroom', { x: 21250, y: 130, length: 1600, width: 1100 }),
    area('service', 'service', { x: 23050, y: 130, length: 1650, width: 1100 }),
    area('multipurpose-room', 'multipurpose-room', {
      x: 18250,
      y: 2150,
      length: 2600,
      width: 1070,
    }),
    area('toilet', 'toilet', { x: 21050, y: 2150, length: 1900, width: 1070 }),
    area('urinal', 'urinal', { x: 23150, y: 2150, length: 1550, width: 1070 }),
  ],
  aisles: [aisle(2400, 14800, 1180, 500)],
  capacity: capacity(59, 59, [WIKI, JRE]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'not-found',
    geometry: 'inferred',
    windows: 'not-found',
    note: text(
      `${BASE_NOTE.zh} 5 号车设大型无障碍厕所、多目的室与电动轮椅对应空间，定员 59（12 排 3+2 减 1 席；公开资料记 12A/12B 为轮椅对应席，因未直读官方平面图，本车不标席号）。`,
      `${BASE_NOTE.ja} 5号車は大型バリアフリートイレ・多目的室・電動車いすスペースを備え定員59（12A・12Bが対応席とされるが、公式平面図を直接確認していないため席番は非表示）。`,
      `${BASE_NOTE.en} Car 5 houses the accessible toilet, multipurpose room and electric wheelchair space, seating 59 (12A/12B are reported as wheelchair seats; numbers are omitted pending direct official map check).`,
    ),
  },
  sourceIds: [WIKI, JRE],
};

const car9: CarLayout = {
  id: 'e5h5-car9-green',
  names: text('9 号车（绿色车厢）', '9号車（グリーン車）', 'Car 9 (Green Car)'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([19800], DOOR),
  windows: null,
  seats: seatRows({
    columns: GREEN,
    rows: sequence(1, 14),
    idPrefix: 'row-',
    firstCentre: 2400,
    pitch: 1160,
    seatLength: 780,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: 'green',
    priority: null,
    skip: ['14C'],
  }).map((item) =>
    item.id === 'row-14D' ? { ...item, tags: ['wheelchair-priority'] as const } : item,
  ),
  areas: [
    area('wheelchair-space', 'wheelchair-space', {
      x: 18050,
      y: 130,
      length: 1200,
      width: 1120,
    }),
    area('accessible-toilet', 'accessible-toilet', {
      x: 20400,
      y: 130,
      length: 2500,
      width: 1100,
    }),
    area('washroom', 'washroom', { x: 23050, y: 130, length: 1650, width: 1100 }),
    area('toilet', 'toilet', { x: 20400, y: 2150, length: 2200, width: 1070 }),
    area('service', 'service', { x: 22750, y: 2150, length: 1950, width: 1070 }),
  ],
  aisles: [aisle(1900, 17950, 1340, 680)],
  capacity: capacity(55, 55, [WIKI, JRE]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'not-found',
    geometry: 'inferred',
    windows: 'not-found',
    note: text(
      `${BASE_NOTE.zh} 9 号车绿色车厢 2+2 排布，定员 55（14 排减 1 席；公开资料记 14D 为可旋转移乘之轮椅对应席，因未直读官方平面图，本车不标席号）。`,
      `${BASE_NOTE.ja} 9号車グリーン車は2+2配列で定員55（14Dが車いす対応席とされるが、公式平面図を直接確認していないため席番は非表示）。`,
      `${BASE_NOTE.en} Car 9 Green Car uses 2+2 seating for 55 passengers (14D is reported as the swivel wheelchair seat; numbers are omitted pending direct official map check).`,
    ),
  },
  sourceIds: [WIKI, JRE],
};

const car10: CarLayout = {
  id: 'e5h5-car10-gran',
  names: text(
    '10 号车（Gran Class，新函馆北斗端）',
    '10号車（グランクラス・新函館北斗方）',
    'Car 10 (Gran Class, Shin-Hakodate-Hokuto end)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(14500, 1100),
  decks: mainDeck(LEAD),
  doors: doorPairs([1000], DOOR),
  windows: null,
  seats: tagSeats(
    seatRows({
      columns: GRAN,
      rows: sequence(1, 6),
      firstCentre: 3400,
      pitch: 1300,
      seatLength: 860,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }),
    [],
    'wheelchair-priority',
  ),
  areas: [area('cab', 'cab', { x: 12080, y: 100, length: 14340, width: WIDTH - 200 })],
  aisles: [aisle(2900, 10500, 1470, 980)],
  capacity: capacity(18, 18, [WIKI, JRE]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'official',
    geometry: 'inferred',
    windows: 'not-found',
    note: text(
      `${BASE_NOTE.zh} 10 号车 Gran Class 为 2+1 排布（1A–6C 共 18 席，图中沿用既有 seatClass='premium' 样式）；席距与毫米位置按约 1,300 mm 推定。`,
      `${BASE_NOTE.ja} 10号車グランクラスは2+1配列（1A–6C計18席、表示は既存seatClass='premium'を使用）。間隔は1,300 mmで推定。`,
      `${BASE_NOTE.en} Car 10 Gran Class seats 18 in 2+1 layout (1A–6C, styled via existing seatClass='premium'); pitch inferred at 1,300 mm.`,
    ),
  },
  sourceIds: [WIKI, JRE],
};

const RESERVED = { kind: 'reserved', condition: null, sourceIds: [JRE] } as const;

export const SHINKANSEN_E5_H5_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:shinkansen-e5-h5',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '新幹線E5系・H5系電車',
        '10-car formation, dimensions (26,500/25,000 × 3,350 mm), 731 original total capacity (29/100/85/100/59/100/85/100/55/18) and E5/H5 interior differences.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: JRE,
        title: 'E5系（はやぶさ・やまびこ・なすの）車両・座席案内',
        publisher: 'JR東日本',
        url: 'https://www.jreast.co.jp/train/shinkan/e5.html',
        notes:
          '3+2 Ordinary, 2+2 Green Car (car 9), 2+1 Gran Class (car 10), car 5 accessible/multipurpose room.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: JRH,
        title: 'H5系（北海道新幹線）車両案内',
        publisher: 'JR北海道',
        url: 'https://www.jrhokkaido.co.jp/train/tr018_01.html',
        notes:
          'Same seat configuration as E5 series; notes baggage rack installations on selected sets.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    car1,
    ordinaryStandard(
      'e5h5-ordinary-100',
      text('普通车（100 席）', '普通車（100席）', 'Ordinary car (100 seats)'),
      20,
      false,
    ),
    ordinaryStandard(
      'e5h5-ordinary-85',
      text(
        '普通车（85 席，带洗手间）',
        '普通車（85席・トイレつき）',
        'Ordinary car (85 seats, toilets)',
      ),
      17,
      true,
    ),
    car5,
    car9,
    car10,
  ],
  formations: [
    {
      id: 'e5-h5-10car',
      names: text('E5 / H5 系 10 节编组', 'E5・H5系 10両編成', 'E5 / H5 series, 10 cars'),
      ends: {
        left: text('东京', '東京', 'Tokyo'),
        right: text('新函馆北斗', '新函館北斗', 'Shin-Hakodate-Hokuto'),
      },
      cars: [
        car(1, 'e5h5-car1', 'E523 / H523', { designations: [RESERVED] }),
        car(2, 'e5h5-ordinary-100', 'E526-100 / H526-100', { designations: [RESERVED] }),
        car(3, 'e5h5-ordinary-85', 'E525-0 / H525-0', { designations: [RESERVED] }),
        car(4, 'e5h5-ordinary-100', 'E526-200 / H526-200', { designations: [RESERVED] }),
        car(5, 'e5h5-car5', 'E525-400 / H525-400', { designations: [RESERVED] }),
        car(6, 'e5h5-ordinary-100', 'E526-300 / H526-300', { designations: [RESERVED] }),
        car(7, 'e5h5-ordinary-85', 'E525-100 / H525-100', { designations: [RESERVED] }),
        car(8, 'e5h5-ordinary-100', 'E526-400 / H526-400', { designations: [RESERVED] }),
        car(9, 'e5h5-car9-green', 'E515 / H515', {
          designations: [{ kind: 'green', condition: null, sourceIds: [JRE] }, RESERVED],
        }),
        car(10, 'e5h5-car10-gran', 'E514 / H514', {
          designations: [{ kind: 'premium', condition: null, sourceIds: [JRE] }, RESERVED],
        }),
      ],
      published: { seats: 731, total: 731 },
      note: text(
        '按基本定员 731 席绘制（普通 658 + 绿色 55 + Gran Class 18）。部分增设大型行李置场之编成总定员降至 723 席，另部分班次设自由席或 TRAIN DESK（7 号车），未另拆编组。',
        '基本定員731席（普通658＋グリーン55＋グランクラス18）で収録。大型荷物置場設置に伴う723席編成や、自由席・TRAIN DESK（7号車）設定列車は別編成として分割していない。',
        'Drawn for the standard 731-seat capacity (658 Ordinary + 55 Green + 18 Gran Class). Luggage-rack retrofits reducing capacity to 723, non-reserved workings and TRAIN DESK (car 7) are not split out.',
      ),
      sourceIds: [WIKI, JRE, JRH],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方逐车 PDF 座席图、723 席行李架改造版及 1/5/9 号车欠番',
        '公式座席PDF・723席荷物置場改修版・1/5/9号車の欠番',
        'Official per-car PDF seat maps, 723-seat retrofit and omitted seat codes in cars 1/5/9',
      ),
      reason: text(
        '未直读 JR 东日本/JR 北海道官方 PDF 平面图；1、5、9 号车轮椅空位对应之准确席号欠番与部分编成大型行李置场撤座细节未核实。',
        '公式PDF平面図を直接取得しておらず、1・5・9号車の車いす付近の欠番や大型荷物置場改修時の減席箇所は未確認。',
        'Official PDF seat maps were not directly read; exact omitted seat codes in cars 1/5/9 and luggage-rack removals in 723-seat sets remain unverified.',
      ),
      checked: [
        'https://www.jreast.co.jp/train/shinkan/e5.html',
        'https://www.jrhokkaido.co.jp/train/tr018_01.html',
        'https://ja.wikipedia.org/wiki/新幹線E5系・H5系電車',
      ],
    },
  ],
};
