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
  windowPairs,
} from '../build.ts';
import type { CarLayout, CarSide, SeatLayoutBook, SeatRecord } from '../types.ts';

const WIDTH = 2950;
const MIDDLE = 19500;
const LEAD = 19570;
const SEAT = 460;
const DOOR = 1300;
/** Door centres of the standard car: 4,940 mm apart, symmetrical about the middle. */
const DOOR_CENTRES = [2340, 7280, 12220, 17160] as const;

const WIKI = 'src-e235-wikipedia';
const COUNTS = 'src-e235-itreni';
const INTERIOR = 'src-e235-tetsudoulab';
const PHOTO = 'src-e235-photo';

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
    depth: 550,
    wall: 130,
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

const SIDE_NOTE = text(
  '车门间距、座席数和车端座席数有公开资料；自由空间在哪一侧没有查到，图上统一画在上侧。毫米位置按车体长度、门距和每席 460 mm 排出。',
  'ドア間隔・座席数・車端部の人数は公開資料による。フリースペースがどちら側かは確認できず、図では上側に統一した。寸法は車体長、ドア間隔、1人あたり460 mmから割り付けた。',
  'Door spacing, seat counts and end-bench sizes are published. Which side the free space is on was not found, so it is always drawn on the top side. Positions follow from body length, door spacing and 460 mm per seat.',
);

const evidence: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'photo',
  note: SIDE_NOTE,
};

const middle: CarLayout = {
  id: 'e235-middle',
  names: text('中间车', '中間車', 'Intermediate car'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(DOOR_CENTRES, DOOR),
  windows: [...windowPairs([840, 18660], 800), ...windowPairs([4810, 9750, 14690], 1950)],
  seats: [
    ...bothSides('end-left', 840, 3, true),
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14690, 7),
    ...longBench('end-right', 'bottom', 18660, 3, true),
  ],
  areas: [area('free-space', 'free-space', { x: 17970, y: 130, length: 1380, width: 800 })],
  aisles: [aisle(150, MIDDLE - 150, 1000, 950)],
  capacity: capacity(51, 160, [COUNTS]),
  evidence,
  sourceIds: [WIKI, COUNTS, INTERIOR, PHOTO],
};

/** Offset of the cab-side door: 3,560 mm from its neighbour, room for a four-seat bench. */
const LEAD_CENTRES = [3790, 7350, 12290, 17230] as const;

const lead: CarLayout = {
  id: 'e235-lead-car1',
  names: text('1 号车（带驾驶室）', '1号車（運転台つき）', 'Car 1 (with cab)'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(300, 2500),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_CENTRES, DOOR),
  windows: [...windowPairs([5570, 18730], 800), ...windowPairs([9820, 14760], 1950)],
  seats: [
    ...bothSides('bay-1', 5570, 4),
    ...bothSides('bay-2', 9820, 7),
    ...bothSides('bay-3', 14760, 7),
    ...longBench('end-right', 'bottom', 18730, 3, true),
  ],
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2700, width: WIDTH - 260 }),
    area('free-space', 'free-space', { x: 18040, y: 130, length: 1380, width: 800 }),
  ],
  aisles: [aisle(2850, LEAD - 150, 1000, 950)],
  capacity: capacity(39, 142, [COUNTS]),
  evidence,
  sourceIds: [WIKI, COUNTS, INTERIOR, PHOTO],
};

const car10: CarLayout = {
  id: 'e235-saha-4600',
  names: text(
    '10 号车（サハE235形 4600 番台）',
    '10号車（サハE235形4600番台）',
    'Car 10 (SaHa E235-4600)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs([2340, 7280, 12220, 16240], DOOR),
  windows: null,
  seats: [
    ...bothSides('end-left', 840, 3, null),
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14230, 5),
    ...longBench('end-right', 'bottom', 18195, 4, null),
  ],
  areas: [area('free-space', 'free-space', { x: 17275, y: 130, length: 1840, width: 800 })],
  aisles: [aisle(150, MIDDLE - 150, 1000, 950)],
  capacity: capacity(48, 160, [COUNTS]),
  evidence: {
    ...evidence,
    windows: 'not-found',
    note: text(
      '11 号车一侧的车门向内移，门间为 5 人座，车端为 4 人座，座席数与公开的 48 席相符。优先席数量和车窗位置没有查到。',
      '11号車寄りのドアが車体内側に寄り、ドア間は5人掛け、車端部は4人掛け。座席数は公表の48席と一致する。優先席の数と窓の位置は確認できなかった。',
      'The door nearest car 11 is set inward, with a five-seat bench beside it and a four-seat bench at the end. The count matches the published 48. Priority seats and window positions were not found.',
    ),
  },
  sourceIds: [WIKI, COUNTS, INTERIOR],
};

const MODEL_CODES = [
  'クハE234-0',
  'モハE234-0',
  'モハE235-0',
  'サハE235-0',
  'モハE234-0',
  'モハE235-0',
  'サハE234-0',
  'モハE234-0',
  'モハE235-0',
] as const;

export const E235_0_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-east-e235-0',
  sources: [
    wikipediaSource(
      WIKI,
      'JR東日本E235系電車',
      'Formation table, dimensions, 460 mm seats, free space in every car (car 1 side in car 11, car 11 side elsewhere), nine priority seats per intermediate car, mild cooling in car 4.',
    ),
    factSource({
      id: COUNTS,
      title: 'E235系一般形直流電車｜0番代',
      publisher: 'itreni.net',
      url: 'https://itreni.net/jnrkeishikipage/ec/ece235/jrece235_0.html',
      notes:
        'Capacity and seat count by car type: lead 142 (39), intermediate 160 (51), 4600 160 (48).',
    }),
    factSource({
      id: INTERIOR,
      title: 'E235系0番台の車内(山手線の車内)',
      publisher: 'tetsudoulab.com',
      url: 'https://tetsudoulab.com/e235-shanai/',
      notes: 'Interior photos: bench sizes at the car ends, by the cab and in car 10.',
    }),
    factSource({
      id: PHOTO,
      title: 'モハE235-139 側面写真',
      publisher: 'itreni.net',
      url: 'https://itreni.net/jnrkeishikifoto/ec/ece235/ece235_0/jrmohae235139.jpg',
      sourceDate: '2022',
      notes: 'Looked at for window positions only. The photo is not redistributed.',
    }),
  ],
  layouts: [
    lead,
    middle,
    car10,
    mirrorCar(
      lead,
      'e235-lead-car11',
      text('11 号车（带驾驶室）', '11号車（運転台つき）', 'Car 11 (with cab)'),
    ),
  ],
  formations: [
    {
      id: 'e235-0-11car',
      names: text('山手线 11 节编组', '山手線 11両編成', 'Yamanote Line, 11 cars'),
      ends: {
        left: text('外环', '外回り', 'outer loop'),
        right: text('内环', '内回り', 'inner loop'),
      },
      cars: [
        car(1, 'e235-lead-car1', MODEL_CODES[0]),
        ...MODEL_CODES.slice(1).map((code, index) =>
          car(
            index + 2,
            'e235-middle',
            code,
            index + 2 === 4
              ? { designations: [{ kind: 'mild-cooling', condition: null, sourceIds: [WIKI] }] }
              : {},
          ),
        ),
        car(10, 'e235-saha-4600', 'サハE235-4600'),
        car(11, 'e235-lead-car11', 'クハE235-0'),
      ],
      published: { seats: null, total: 1724 },
      note: text(
        '10 号车画的是 4600 番台。第 04、05 编组的 10 号车是 500 番台，内部布局没有查到。',
        '10号車は4600番台を描いた。第04・05編成の10号車は500番台で、車内配置は確認できなかった。',
        'Car 10 is drawn as the 4600 subtype. Sets 04 and 05 carry the 500 subtype there, whose layout was not found.',
      ),
      sourceIds: [WIKI, COUNTS],
    },
  ],
  gaps: [
    {
      subject: text(
        '10 号车 サハE235形 500 番台（第 04、05 编组）',
        '10号車 サハE235形500番台（第04・05編成）',
        'Car 10, SaHa E235-500 (sets 04 and 05)',
      ),
      reason: text(
        '只查到番台和编组号，没有查到座席布局。',
        '番台と編成番号のみ判明し、座席配置は見つからなかった。',
        'Only the subtype and set numbers were found, not the seat layout.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/JR東日本E235系電車',
        'https://itreni.net/jnrkeishikipage/ec/ece235/jrece235_0.html',
        'https://tetsudoulab.com/e235-shanai/',
        'https://www.jreast.co.jp/ (HTTP 403)',
      ],
    },
  ],
};
