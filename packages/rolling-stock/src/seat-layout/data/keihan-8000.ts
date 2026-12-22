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
  tagSeats,
  text,
  wikipediaSource,
} from '../build.ts';
import type {
  AreaRecord,
  CapacityRecord,
  CarDesignation,
  CarLayout,
  DeckId,
  LayoutEvidence,
  SeatLayoutBook,
  SeatRecord,
} from '../types.ts';

const WIDTH = 2780;
const MIDDLE = 18700;
const LEAD = 18900;

const SEAT_MAP = 'src-keihan-seat-map';
const PREMIUM = 'src-keihan-premium';
const SPEC = 'src-keihan-spec';
const WIKI = 'src-keihan-wikipedia';
const WOMEN = 'src-keihan-women-only';
const PRIORITY = 'src-keihan-priority-seats';
const COOLING = 'src-keihan-mild-cooling';
const LINER_RULES = 'src-keihan-liner';
const BLOG = 'src-keihan-interior';

const COLUMNS = {
  D: { key: 'D', y: 130, width: 490 },
  C: { key: 'C', y: 620, width: 490 },
  B: { key: 'B', y: 1670, width: 490 },
  A: { key: 'A', y: 2160, width: 490 },
} as const satisfies Record<string, SeatColumn>;
const FOUR = [COLUMNS.D, COLUMNS.C, COLUMNS.B, COLUMNS.A];

const PREMIUM_COLUMNS: readonly SeatColumn[] = [
  { key: 'C', y: 130, width: 540 },
  { key: 'B', y: 1570, width: 540 },
  { key: 'A', y: 2110, width: 540 },
];

/** Millimetres per unit of the seat map, whose intermediate cars run from 62 to 863. */
const SCALE = MIDDLE / 801;

interface Frame {
  /** Seat map position to millimetres from the left body end. */
  at: (position: number) => number;
}
const middleFrame: Frame = { at: (position) => (position - 62) * SCALE };
const car1Frame: Frame = { at: (position) => (position - 58) * (LEAD / 809) };
const car8Frame: Frame = { at: (position) => (position - 57) * (LEAD / 810) };

interface CrossInput {
  frame: Frame;
  rows: readonly number[];
  /** Seat map positions of the first and last row. */
  from: number;
  to: number;
  columns?: readonly SeatColumn[];
  deck?: DeckId;
  priority: boolean | null;
}

function cross(input: CrossInput): SeatRecord[] {
  const first = input.frame.at(input.from);
  const count = Math.max(input.rows.length - 1, 1);
  return seatRows({
    columns: input.columns ?? FOUR,
    rows: input.rows,
    firstCentre: first,
    pitch: (input.frame.at(input.to) - first) / count,
    seatLength: 620,
    numbered: true,
    deck: input.deck ?? 'main',
    form: 'transverse-flip',
    facing: 'variable',
    priority: input.priority,
  });
}

/** Side bench numbered `1X`, `2X`… (bottom) or `1Y`, `2Y`… (top). */
function side(
  frame: Frame,
  row: 'X' | 'Y',
  numbers: readonly number[],
  firstCentre: number,
  priority: boolean | null,
): SeatRecord[] {
  return bench({
    id: `side-${row}-${numbers[0]}`,
    side: row === 'Y' ? 'top' : 'bottom',
    x: frame.at(firstCentre) - 240,
    count: numbers.length,
    seatWidth: 482,
    depth: 550,
    wall: 130,
    carWidth: WIDTH,
    priority,
    seatNos: numbers.map((number) => `${number}${row}`),
  });
}

const BASE_NOTE = {
  zh: '座席和席号取自京阪官方座席表，毫米数按图换算。席号只在对号的「Liner」上使用。',
  ja: '座席と席番は京阪の公式座席表による。寸法は図から換算した。席番は座席指定の「ライナー」で使う。',
  en: 'Seats and numbers follow the official Keihan seat map; millimetres are scaled from it. The numbers are used on reserved Liner trains.',
};

function evidence(zh = '', ja = '', en = ''): LayoutEvidence {
  return {
    arrangement: 'official-diagram',
    numbering: 'official',
    geometry: 'scaled-from-diagram',
    windows: 'not-found',
    note: text(`${BASE_NOTE.zh}${zh}`, `${BASE_NOTE.ja}${ja}`, `${BASE_NOTE.en}${en && ` ${en}`}`),
  };
}

const END_PRIORITY = [
  '京阪说明各车的优先席在大阪一端，车内照片显示就是右端的长座席。',
  '京阪は各車両の大阪方を優先座席と案内しており、車内写真では右端のロングシートにあたる。',
  'Keihan says priority seats are at the Osaka end of each car; interior photos show they are the right-hand benches.',
] as const;

const UNKNOWN_PRIORITY = [
  '这节车哪些是优先席没有查到。',
  'この車両の優先席の位置は確認できなかった。',
  'Which seats in this car are priority seats was not found.',
] as const;

const FOLDING = text(
  '车门附近另有收起式补助席，不计入座席数，图上没有画。',
  'ドア付近に収納式の補助席があるが、座席数に含まれず、図にも描いていない。',
  'Folding seats near the doors are not counted and not drawn.',
);

/** Keihan publishes a range (52 to 78) for the ordinary cars, not a figure for each car. */
const RANGE_ONLY: CapacityRecord = capacity(null, null, [], {
  note: text(
    `官方只公布普通车厢座席为 52 至 78，没有逐车数字；图上席数在这个范围内。${FOLDING.zh}`,
    `公式の公表は一般車両の座席52〜78という範囲のみで、号車別の数字はない。図の席数はこの範囲に入る。${FOLDING.ja}`,
    `Keihan publishes only a range of 52 to 78 seats for ordinary cars, not a figure for each. The number drawn is within it. ${FOLDING.en}`,
  ),
});

const wheelchairNote = text(
  '官方座席表写明这几席在轮椅空间附近，前一天为止优先留给轮椅乘客。',
  '公式座席表で車いすスペース付近の席とされ、前日まで車いす利用者のために確保される。',
  'The official map marks these as next to the wheelchair space and holds them for wheelchair users until the day before.',
);

const spaceNote = text(
  '车内照片确认有这处空间，位置按官方表中「轮椅空间附近的座席」和座席空缺处推定。',
  '車内写真でスペースを確認。位置は公式表の「車いすスペース付近の席」と座席の空きから推定。',
  'Seen in interior photos. Placed by the seats the official map describes as next to it and the gap they leave.',
);

const frontAisle = (from: number, to: number) => aisle(from, to, 1150, 480);

const car1: CarLayout = {
  id: 'keihan-8000-car1',
  names: text('1 号车', '1号車', 'Car 1'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(500, 2200),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs([car1Frame.at(248), car1Frame.at(695)], 1100),
  windows: null,
  seats: [
    ...cross({ frame: car1Frame, rows: [1, 2], from: 146, to: 186, priority: false }),
    ...cross({ frame: car1Frame, rows: sequence(11, 19), from: 308, to: 632, priority: false }),
    ...side(car1Frame, 'Y', sequence(23, 26), 788, true),
    ...side(car1Frame, 'X', sequence(21, 26), 747, true),
  ],
  areas: [area('cab', 'cab', { x: 60, y: 100, length: car1Frame.at(116) - 60, width: 2580 })],
  aisles: [frontAisle(1500, LEAD - 150)],
  capacity: RANGE_ONLY,
  evidence: evidence(...END_PRIORITY),
  sourceIds: [SEAT_MAP, SPEC, WIKI, PRIORITY, BLOG],
};

function middleCar(id: string, names: CarLayout['names'], wheelchair: boolean): CarLayout {
  const { at } = middleFrame;
  const seats = [
    ...side(middleFrame, 'Y', sequence(1, 6), 83, false),
    ...side(middleFrame, 'X', sequence(1, 6), 83, false),
    ...cross({
      frame: middleFrame,
      rows: sequence(11, 19),
      from: 304,
      to: 628,
      priority: false,
    }),
    ...side(middleFrame, 'Y', sequence(23, 26), 784, true),
    ...side(middleFrame, 'X', sequence(21, 26), 743, true),
  ];
  return {
    id,
    names,
    lengthMm: MIDDLE,
    widthMm: WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: mainDeck(MIDDLE),
    doors: doorPairs([at(237), at(688)], 1100),
    windows: null,
    seats: wheelchair
      ? tagSeats(seats, ['23Y', '24Y'], 'wheelchair-priority', wheelchairNote)
      : seats,
    areas: wheelchair
      ? [
          area(
            'wheelchair',
            'wheelchair-space',
            { x: at(730), y: 130, length: at(770) - at(730), width: 800 },
            { note: spaceNote },
          ),
        ]
      : [],
    aisles: [frontAisle(150, MIDDLE - 150)],
    capacity: RANGE_ONLY,
    evidence: evidence(...END_PRIORITY),
    sourceIds: [SEAT_MAP, SPEC, WIKI, PRIORITY, BLOG],
  };
}

function doubleDecker(): CarLayout {
  const { at } = middleFrame;
  const leftSplit = 4320;
  const rightSplit = 14390;
  const upper = tagSeats(
    tagSeats(
      cross({
        frame: middleFrame,
        rows: sequence(31, 38),
        from: 322,
        to: 602,
        deck: 'upper',
        priority: false,
      }),
      ['31C', '31D'],
      'restricted-sale',
      text(
        '开往出町柳的 Liner 不发售。',
        '出町柳駅行のライナーでは発売なし。',
        'Not sold on Liner trains to Demachiyanagi.',
      ),
    ),
    ['38A', '38B'],
    'restricted-sale',
    text(
      '开往淀屋桥的 Liner 不发售。',
      '淀屋橋駅行のライナーでは発売なし。',
      'Not sold on Liner trains to Yodoyabashi.',
    ),
  );
  // The four seats above the stairs down do not flip; they face into the upper deck.
  const upperSeats = upper.map((seat): SeatRecord => {
    const { seatNo } = seat;
    if (seatNo === '31C' || seatNo === '31D') {
      return { ...seat, form: 'transverse-fixed', facing: 'right', reversible: false };
    }
    if (seatNo === '38A' || seatNo === '38B') {
      return { ...seat, form: 'transverse-fixed', facing: 'left', reversible: false };
    }
    return seat;
  });
  const stairs = (id: string, deck: DeckId, from: number, to: number, y: number, width: number) =>
    area(id, 'stairs', { x: at(from), y, length: at(to) - at(from), width }, { deck });
  const kyotoEnd = [
    ...side(middleFrame, 'Y', sequence(1, 5), 78, false),
    ...side(middleFrame, 'X', sequence(1, 5), 78, false),
  ];
  const osakaEnd = [
    ...side(middleFrame, 'Y', sequence(23, 25), 805, true),
    ...side(middleFrame, 'X', sequence(21, 25), 764, true),
  ];
  return {
    id: 'keihan-8000-car4',
    names: text('4 号车（双层）', '4号車（ダブルデッカー）', 'Car 4 (double-decker)'),
    lengthMm: MIDDLE,
    widthMm: WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: [
      { id: 'main', xStart: 0, xEnd: leftSplit },
      { id: 'main', xStart: rightSplit, xEnd: MIDDLE },
      { id: 'upper', xStart: leftSplit, xEnd: rightSplit },
      { id: 'lower', xStart: leftSplit, xEnd: rightSplit },
    ],
    doors: doorPairs([at(211), at(715)], 1100),
    windows: null,
    seats: [
      ...kyotoEnd,
      ...upperSeats,
      ...tagSeats(osakaEnd, ['23Y', '24Y'], 'wheelchair-priority', wheelchairNote),
      ...cross({
        frame: middleFrame,
        rows: sequence(12, 18),
        from: 362,
        to: 602,
        columns: [COLUMNS.D, COLUMNS.C],
        deck: 'lower',
        priority: false,
      }),
      ...cross({
        frame: middleFrame,
        rows: sequence(11, 17),
        from: 321,
        to: 562,
        columns: [COLUMNS.B, COLUMNS.A],
        deck: 'lower',
        priority: false,
      }),
    ],
    areas: [
      stairs('stairs-upper-left', 'upper', 248, 295, 990, 730),
      stairs('stairs-upper-right', 'upper', 631, 675, 990, 730),
      stairs('stairs-lower-left', 'lower', 257, 303, 130, 900),
      stairs('stairs-lower-right', 'lower', 621, 668, 1750, 900),
      area(
        'wheelchair',
        'wheelchair-space',
        { x: at(752), y: 130, length: at(791) - at(752), width: 800 },
        { note: spaceNote },
      ),
    ],
    aisles: [
      frontAisle(150, leftSplit),
      frontAisle(rightSplit, MIDDLE - 150),
      { ...frontAisle(at(300), at(625)), deck: 'upper' },
      { ...frontAisle(at(305), at(620)), deck: 'lower' },
    ],
    capacity: RANGE_ONLY,
    evidence: evidence(
      `上层通往下层的楼梯上方是固定席；按官方表中逆向不发售的四席，推定为 31C、31D、38A、38B。${END_PRIORITY[0]}`,
      `2階の、1階への階段の上は固定席。公式表で逆向きになる便に発売しない4席から、31C・31D・38A・38Bと推定した。${END_PRIORITY[1]}`,
      `Upper-deck seats above the stairs down are fixed. They are taken to be 31C, 31D, 38A and 38B, the four the official map does not sell when they would face backwards. ${END_PRIORITY[2]}`,
    ),
    sourceIds: [SEAT_MAP, SPEC, WIKI, PRIORITY, BLOG],
  };
}

const unnamed = text(
  '官方座席表画出了隔间，没有写用途。',
  '公式座席表に区画が描かれているが、用途の記載はない。',
  'The official map draws this compartment without naming it.',
);

function premiumCar(): CarLayout {
  const { at } = middleFrame;
  const rows = (numbers: readonly number[], from: number, to: number, skip: readonly string[]) =>
    seatRows({
      columns: PREMIUM_COLUMNS,
      rows: numbers,
      firstCentre: at(from),
      pitch: (at(to) - at(from)) / (numbers.length - 1),
      seatLength: 680,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
      skip,
    });
  const areas: readonly AreaRecord[] = [
    area(
      'room-1',
      'unidentified',
      { x: 130, y: 130, length: at(125) - 130, width: 700 },
      {
        note: unnamed,
      },
    ),
    area(
      'room-2',
      'unidentified',
      { x: 130, y: 1850, length: at(91) - 130, width: 800 },
      {
        note: unnamed,
      },
    ),
  ];
  return {
    id: 'keihan-8000-car6',
    names: text('6 号车（Premium Car）', '6号車（プレミアムカー）', 'Car 6 (Premium Car)'),
    lengthMm: MIDDLE,
    widthMm: WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: mainDeck(MIDDLE),
    doors: doorPairs([at(245)], 1100),
    windows: null,
    seats: tagSeats(
      [...rows([1, 2], 130, 175, ['1C', '2C']), ...rows(sequence(3, 14), 320, 814, [])],
      ['2A', '2B'],
      'wheelchair-priority',
      wheelchairNote,
    ),
    areas,
    aisles: [aisle(150, MIDDLE - 150, 900, 600)],
    capacity: capacity(40, 40, [SPEC]),
    evidence: evidence(...UNKNOWN_PRIORITY),
    sourceIds: [SEAT_MAP, PREMIUM, SPEC],
  };
}

const car8: CarLayout = {
  id: 'keihan-8000-car8',
  names: text('8 号车', '8号車', 'Car 8'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(500, 2200),
  decks: mainDeck(LEAD),
  doors: doorPairs([car8Frame.at(229), car8Frame.at(683)], 1100),
  windows: null,
  seats: tagSeats(
    [
      ...side(car8Frame, 'Y', sequence(1, 6), 73, false),
      ...side(car8Frame, 'X', sequence(1, 6), 73, false),
      ...cross({
        frame: car8Frame,
        rows: sequence(11, 19),
        from: 292,
        to: 616,
        columns: [COLUMNS.D, COLUMNS.C],
        priority: null,
      }),
      ...cross({
        frame: car8Frame,
        rows: sequence(11, 17),
        from: 292,
        to: 535,
        columns: [COLUMNS.B, COLUMNS.A],
        priority: null,
      }),
      ...cross({ frame: car8Frame, rows: [21, 22], from: 738, to: 779, priority: false }),
    ],
    ['18C', '18D'],
    'wheelchair-priority',
    wheelchairNote,
  ),
  areas: [
    area(
      'wheelchair',
      'wheelchair-space',
      { x: car8Frame.at(568), y: 1670, length: car8Frame.at(638) - car8Frame.at(568), width: 980 },
      { note: spaceNote },
    ),
    area('cab', 'cab', {
      x: car8Frame.at(808),
      y: 100,
      length: LEAD - car8Frame.at(808) - 60,
      width: 2580,
    }),
  ],
  aisles: [frontAisle(150, LEAD - 1500)],
  capacity: RANGE_ONLY,
  evidence: evidence(
    '只有这节车的优先席在两门之间，是轮椅空间对面的横向座席；具体是哪几排没有查到，所以两门之间标为未详。',
    'この車両だけは優先席がドア間にあり、車いすスペース向かいのクロスシートにあたる。どの列かは確認できず、ドア間は未詳とした。',
    'Only in this car are the priority seats between the doors, in the rows across from the wheelchair space. Which rows was not found, so the seats between the doors are marked unknown.',
  ),
  sourceIds: [SEAT_MAP, SPEC, WIKI, PRIORITY, BLOG],
};

const LINER = text(
  '「Liner」列车（全车对号）',
  '「ライナー」（全車座席指定）',
  'On Liner trains (all seats reserved)',
);
const OTHER = text(
  '特急等其他列车',
  '特急など、ライナー以外の列車',
  'On limited express and other trains',
);

function designations(carNo: number): CarDesignation[] {
  if (carNo === 6) {
    return [
      { kind: 'premium', condition: null, sourceIds: [PREMIUM] },
      { kind: 'reserved', condition: null, sourceIds: [PREMIUM] },
    ];
  }
  return [
    ...(carNo === 1
      ? [
          {
            kind: 'women-only',
            condition: text(
              '工作日早晨的特急；淀屋桥 6:08 至 8:47、出町柳 6:07 至 8:40 发车；「Liner」除外',
              '平日朝の特急。淀屋橋発6:08〜8:47、出町柳発6:07〜8:40。「ライナー」は対象外',
              'Weekday morning limited expresses leaving Yodoyabashi 6:08 to 8:47 or Demachiyanagi 6:07 to 8:40, not Liner trains',
            ),
            sourceIds: [WOMEN],
          } as const,
        ]
      : []),
    ...(carNo === 2
      ? [{ kind: 'mild-cooling', condition: null, sourceIds: [COOLING, SEAT_MAP] } as const]
      : []),
    { kind: 'reserved', condition: LINER, sourceIds: [LINER_RULES] },
    { kind: 'non-reserved', condition: OTHER, sourceIds: [LINER_RULES] },
  ];
}

const STANDARD = 'keihan-8000-middle';
const CAR_LAYOUTS = [
  ['keihan-8000-car1', '8000形'],
  ['keihan-8000-car2', '8100形'],
  [STANDARD, '8500形'],
  ['keihan-8000-car4', '8800形'],
  [STANDARD, '8750形'],
  ['keihan-8000-car6', '8550形'],
  [STANDARD, '8150形'],
  ['keihan-8000-car8', '8050形'],
] as const;

export const KEIHAN_8000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:keihan-8000',
  sources: [
    factSource({
      id: SEAT_MAP,
      title: 'ライナー 8000系 座席表',
      publisher: '京阪電気鉄道',
      url: 'https://www.keihan.co.jp/traffic/liner/pdf/seatlist-aug2023.pdf',
      sourceDate: '2023-08',
      notes: 'Seat map of all eight cars with seat numbers. Measured, not reproduced.',
    }),
    factSource({
      id: PREMIUM,
      title: 'プレミアムカーについて',
      publisher: '京阪電気鉄道',
      url: 'https://www.keihan.co.jp/traffic/premiumcar/train/',
      notes: 'Premium Car: 2+1 seating, reserved.',
    }),
    factSource({
      id: SPEC,
      title: '8000系',
      publisher: '京阪電気鉄道',
      url: 'https://www.keihan.co.jp/traffic/railfan/vehicle/8000.html',
      notes: 'Dimensions; seats 40 (Premium Car) and 52 to 78 (other cars).',
    }),
    wikipediaSource(WIKI, '京阪8000系電車', 'Formation, 1,100 mm doors, flip-over seats.'),
    factSource({
      id: WOMEN,
      title: '女性専用車両',
      publisher: '京阪電気鉄道',
      url: 'https://www.keihan.co.jp/traffic/safety/womenonly.html',
      notes:
        'First car at the Kyoto end, weekday morning limited expresses, with times by station.',
    }),
    factSource({
      id: PRIORITY,
      title: '優先座席',
      publisher: '京阪電気鉄道',
      url: 'https://www.keihan.co.jp/traffic/safety/priorityseat.html',
      notes: 'Priority seats are at the Osaka end of each car on the Keihan Main Line.',
    }),
    factSource({
      id: COOLING,
      title: '弱冷房車',
      publisher: '京阪電気鉄道',
      url: 'https://www.keihan.co.jp/traffic/safety/softcooling.html',
      notes: 'Second car from the Kyoto end.',
    }),
    factSource({
      id: LINER_RULES,
      title: '全車両座席指定「ライナー」列車',
      publisher: '京阪電気鉄道',
      url: 'https://www.keihan.co.jp/traffic/liner/',
      notes: 'All cars are reserved on Liner trains.',
    }),
    factSource({
      id: BLOG,
      title: '京阪電鉄 8000系「ELEGANT SALOON」一般席車',
      publisher: '鉄道車内空間のブログ',
      url: 'https://ameblo.jp/tinpen289xyz/entry-12840204283.html',
      notes:
        'Interior photos and text: priority seats, wheelchair spaces, folding seats, fixed seats on the upper deck.',
    }),
  ],
  layouts: [
    car1,
    middleCar('keihan-8000-car2', text('2 号车', '2号車', 'Car 2'), true),
    middleCar(STANDARD, text('3、5、7 号车', '3・5・7号車', 'Cars 3, 5 and 7'), false),
    doubleDecker(),
    premiumCar(),
    car8,
  ],
  formations: [
    {
      id: 'keihan-8000-8car',
      names: text('京阪特急 8 节编组', '京阪特急 8両編成', 'Keihan Limited Express, 8 cars'),
      ends: {
        left: text('出町柳', '出町柳', 'Demachiyanagi'),
        right: text('淀屋桥', '淀屋橋', 'Yodoyabashi'),
      },
      cars: CAR_LAYOUTS.map(([layoutId, modelCode], index) =>
        car(index + 1, layoutId, modelCode, { designations: designations(index + 1) }),
      ),
      published: { seats: null, total: null },
      note: null,
      sourceIds: [SEAT_MAP, WIKI],
    },
  ],
  gaps: [],
};
