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
import { buildJrEastGreenCar } from './jr-east-green.ts';

const RETRIEVED = '2026-12-27';
const WIDTH = 2950;
const MIDDLE = 19500;
const LEAD = 19570;
const SEAT = 460;
const DOOR = 1300;
const DEPTH = 550;
const WALL = 130;
const DOORS = [2340, 7280, 12220, 17160] as const;

const WIKI = 'src-e233-3000-wiki';
const PHOTO = 'src-e233-3000-photo';
const U630 = 'src-e233-3000-u630';
const U224 = 'src-e233-3000-u224';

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

/** One 4-seat facing box bay (two seats facing right, two facing left) on a side wall. */
function boxBay(id: string, side: CarSide, centre: number): SeatRecord[] {
  const y0 = side === 'top' ? WALL : WIDTH - WALL - 920;
  const rows = [
    { key: 'a', x: centre - 760, facing: 'right' as const },
    { key: 'b', x: centre + 180, facing: 'left' as const },
  ];
  return rows.flatMap((row) =>
    [0, 1].map(
      (col): SeatRecord => ({
        id: `${id}-${side}-${row.key}-${col + 1}`,
        x: row.x,
        y: y0 + col * 460,
        length: 580,
        width: 460,
        deck: 'main',
        form: 'transverse-fixed',
        facing: row.facing,
        reversible: false,
        seatNo: null,
        seatClass: 'ordinary',
        priority: false,
        tags: [],
        note: null,
      }),
    ),
  );
}

const ORDINARY_NOTE = text(
  '东海道线·湘南新宿线 10+5 编组。普通车 1/2/9/10/14/15 号车设半横排 4 人对坐包厢（逐车包厢数公开页未详载，图上按门间 3 组中 2 组示意），其余普通车全长条席。1/10/11 号车设无障碍厕所，6 号车（原田町车）设一般厕所。',
  '東海道線・湘南新宿ライン10＋5両編成。1・2・9・10・14・15号車はセミクロスシート（ボックス席数は未確認のため推定配置）、他普通車はロングシート。1・10・11号車に車いす対応トイレ、6号車に一般トイレ。',
  'Tōkaidō / Shōnan-Shinjuku 10+5 formation. Ordinary cars 1, 2, 9, 10, 14 and 15 have semi-cross 4-seat box bays (exact bay count unverified and inferred); other ordinary cars are longitudinal. Accessible toilets in cars 1, 10, 11; standard toilet in car 6.',
);

const ORDINARY_EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'not-found',
  note: ORDINARY_NOTE,
};

const middleLong: CarLayout = {
  id: 'e233-3000-middle-long',
  names: text(
    '中间普通车（全长条席）',
    '中間普通車（ロングシート）',
    'Intermediate car (longitudinal)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('end-left', 840, 3, true),
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14690, 7),
    ...bothSides('end-right', 18660, 3, true),
  ],
  areas: [],
  aisles: [aisle(150, MIDDLE - 150, 1000, 950)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const car6Toilet: CarLayout = {
  id: 'e233-3000-car6-toilet',
  names: text(
    '6 号车（モハE232-3800，带一般厕所）',
    '6号車（モハE232-3800・一般トイレ）',
    'Car 6 (MoHa E232-3800, standard toilet)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14690, 7),
    ...bothSides('end-right', 18660, 3, true),
  ],
  areas: [area('toilet', 'toilet', { x: 130, y: 130, length: 1200, width: 1000 })],
  aisles: [aisle(1400, MIDDLE - 150, 1000, 950)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const middleSemiCross: CarLayout = {
  id: 'e233-3000-middle-cross',
  names: text('中间普通车（半横排）', '中間普通車（セミクロス）', 'Intermediate car (semi-cross)'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(DOORS, DOOR),
  windows: null,
  seats: [
    ...bothSides('end-left', 840, 3, true),
    ...boxBay('box-1', 'top', 4810),
    ...boxBay('box-1', 'bottom', 4810),
    ...boxBay('box-2', 'top', 9750),
    ...boxBay('box-2', 'bottom', 9750),
    ...bothSides('bay-3', 14690, 7),
    ...bothSides('end-right', 18660, 3, true),
  ],
  areas: [],
  aisles: [aisle(150, MIDDLE - 150, 1140, 670)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const leadToiletCross: CarLayout = {
  id: 'e233-3000-lead-toilet-cross',
  names: text(
    '先头半横排车（带无障碍厕所）',
    '先頭セミクロス車（車いす対応トイレ）',
    'Lead semi-cross car (accessible toilet)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(300, 2500),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs([3790, 7350, 12290, 17230], DOOR),
  windows: null,
  seats: [
    ...bothSides('bay-1', 5570, 4),
    ...boxBay('box-2', 'top', 9820),
    ...boxBay('box-2', 'bottom', 9820),
    ...boxBay('box-3', 'top', 14760),
    ...boxBay('box-3', 'bottom', 14760),
  ],
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2700, width: WIDTH - 260 }),
    area('accessible-toilet', 'accessible-toilet', {
      x: 17980,
      y: 130,
      length: 1460,
      width: 1200,
    }),
    area('wheelchair-space', 'wheelchair-space', { x: 17980, y: 2020, length: 1380, width: 800 }),
  ],
  aisles: [aisle(2850, 17850, 1140, 670)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const leadCar15: CarLayout = {
  id: 'e233-3000-lead-cross',
  names: text('先头半横排车（无厕所）', '先頭セミクロス車（トイレなし）', 'Lead semi-cross car'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(300, 2500),
  decks: mainDeck(LEAD),
  doors: doorPairs([2340, 7280, 12220, 15780], DOOR),
  windows: null,
  seats: [
    ...longBench('end-left', 'bottom', 840, 3, true),
    ...boxBay('box-1', 'top', 4810),
    ...boxBay('box-1', 'bottom', 4810),
    ...boxBay('box-2', 'top', 9750),
    ...boxBay('box-2', 'bottom', 9750),
    ...bothSides('bay-3', 14000, 4),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 150, y: 130, length: 1380, width: 800 }),
    area('cab', 'cab', { x: 16770, y: 130, length: 2700, width: WIDTH - 260 }),
  ],
  aisles: [aisle(150, 16700, 1140, 670)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const greenNote = text(
  '3000 番台双层绿色车厢（4/5 号车）采用每端 810 mm 单开门（与 E235-1000 同系）。逐车精确席号与公开定员未直读官方表，按 90 席双层结构推定。',
  '3000番台の2階建てグリーン車（4・5号車）は両端810 mm片開きドア。号車別定員・席番は未閲覧のため90席構成で推定。',
  '3000-series double-deck Green cars (cars 4 and 5) use 810 mm single doors. Per-car capacity and seat numbers are unverified and drawn to the 90-seat layout.',
);

const greenEvidence: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'not-found',
  geometry: 'inferred',
  windows: 'not-found',
  note: greenNote,
};

const greenCar4 = buildJrEastGreenCar({
  id: 'e233-3000-green-car4',
  names: text(
    '4 号车（サロE232-3000，双层绿色车）',
    '4号車（サロE232-3000・2階建てグリーン車）',
    'Car 4 (SaRo E232-3000, double-deck Green)',
  ),
  doorWidthMm: 810,
  endLayout: 'plain',
  publishedSeats: null,
  publishedSourceIds: [],
  sourceIds: [WIKI, PHOTO],
  evidence: greenEvidence,
});

const greenCar5 = buildJrEastGreenCar({
  id: 'e233-3000-green-car5',
  names: text(
    '5 号车（サロE233-3000，双层绿色车，带厕所）',
    '5号車（サロE233-3000・2階建てグリーン車・トイレ付）',
    'Car 5 (SaRo E233-3000, double-deck Green, toilet)',
  ),
  doorWidthMm: 810,
  endLayout: 'left-toilet',
  publishedSeats: null,
  publishedSourceIds: [],
  sourceIds: [WIKI, PHOTO],
  evidence: greenEvidence,
});

export const JR_EAST_E233_3000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-east-e233-3000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'JR東日本E233系電車',
        '3000-series 10+5 formations, semi-cross cars (1/2/9/10/14/15), toilets (1/6/10/11), double-deck Green cars (4/5).',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'E233-3000 semi-cross / Green car photos (Commons)',
        publisher: 'Wikimedia Commons (Shokawasharyo-commons / Toshinori baba)',
        url: 'https://commons.wikimedia.org/wiki/File:JRE_E233-3000_Semi-Cross-Seat.jpg',
        notes: 'Reference for semi-cross 4-seat bays and single-door Green car. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: U630,
        title: 'E233系U630編成 側面',
        publisher: 'RailFile',
        url: 'https://railfile.jp/east/formation/2020/12/e233_u630b.html',
        notes:
          'Car numbers read on the side view: cars 3, 7 and 8 are MoHa E233-3030, E233-3430 and E232-3030. The number of car 6 is blurred; its type follows Wikipedia. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: U224,
        title: 'E233系U224編成＋E231系U503編成（山側）',
        publisher: 'RailFile',
        url: 'https://railfile.jp/east/formation/2021/01/e233_u224a_e231_u503a.html',
        notes:
          'Car numbers read on the side view: car 14 is SaHa E233-3024, a trailer. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadToiletCross,
    middleSemiCross,
    middleLong,
    greenCar4,
    greenCar5,
    car6Toilet,
    mirrorCar(
      leadToiletCross,
      'e233-3000-lead-toilet-cross-r',
      text(
        '10 号车（クハE233-3000，半横排·带无障碍厕所）',
        '10号車（クハE233-3000・セミクロス・車いす対応トイレ）',
        'Car 10 (KuHa E233-3000, semi-cross, accessible toilet)',
      ),
    ),
    leadCar15,
  ],
  formations: [
    {
      id: 'e233-3000-10car',
      names: text(
        '东海道线·湘南新宿线 基本 10 节编组',
        '東海道線・湘南新宿ライン 基本10両編成',
        'Tōkaidō / Shōnan-Shinjuku, 10-car basic',
      ),
      ends: {
        left: text('沼津·小田原', '沼津・小田原', 'Numazu / Odawara'),
        right: text('东京·宇都宫·高崎', '東京・宇都宮・高崎', 'Tokyo / Utsunomiya / Takasaki'),
      },
      cars: [
        car(1, 'e233-3000-lead-toilet-cross', 'クハE232-3000'),
        car(2, 'e233-3000-middle-cross', 'モハE232-3400'),
        car(3, 'e233-3000-middle-long', 'モハE233-3000'),
        car(4, 'e233-3000-green-car4', 'サロE232-3000', {
          designations: [{ kind: 'green', condition: null, sourceIds: [WIKI] }],
        }),
        car(5, 'e233-3000-green-car5', 'サロE233-3000', {
          designations: [{ kind: 'green', condition: null, sourceIds: [WIKI] }],
        }),
        car(6, 'e233-3000-car6-toilet', 'モハE232-3800'),
        car(7, 'e233-3000-middle-long', 'モハE233-3400'),
        car(8, 'e233-3000-middle-long', 'モハE232-3000'),
        car(9, 'e233-3000-middle-cross', 'モハE233-3200'),
        car(10, 'e233-3000-lead-toilet-cross-r', 'クハE233-3000'),
      ],
      published: { seats: null, total: null },
      note: text(
        '按 2011 年度以后制造、6 号车带一般厕所的编组。国府津初期编组的 3、6、7、8 号车车种不同（モハE233-3400、モハE232-3000、モハE233-3000、モハE232-3200），且 6 号车无厕所。',
        '2011年度以降製造の6号車一般トイレ付編成を基準に作成。国府津車初期編成は3・6・7・8号車の形式が異なり（モハE233-3400・モハE232-3000・モハE233-3000・モハE232-3200）、6号車にトイレはない。',
        'Represents sets built from fiscal 2011, with a toilet in car 6. The first Kōzu sets have other types as cars 3, 6, 7 and 8 (MoHa E233-3400, E232-3000, E233-3000, E232-3200) and no toilet in car 6.',
      ),
      sourceIds: [WIKI, U630],
    },
    {
      id: 'e233-3000-5car',
      names: text(
        '东海道线·湘南新宿线 付属 5 节编组',
        '東海道線・湘南新宿ライン 付属5両編成',
        'Tōkaidō / Shōnan-Shinjuku, 5-car attached',
      ),
      ends: {
        left: text('东京·小田原', '東京・小田原', 'Tokyo / Odawara'),
        right: text('前桥·小金井', '前橋・小金井', 'Maebashi / Koganei'),
      },
      cars: [
        car(11, 'e233-3000-lead-toilet-cross', 'クハE232-3500'),
        car(12, 'e233-3000-middle-long', 'モハE232-3600'),
        car(13, 'e233-3000-middle-long', 'モハE233-3600'),
        car(14, 'e233-3000-middle-cross', 'サハE233-3000'),
        car(15, 'e233-3000-lead-cross', 'クハE233-3500'),
      ],
      published: { seats: null, total: null },
      note: text(
        '14/15 号车为半横排配置，11 号车设无障碍厕所。',
        '14・15号車はセミクロスシート、11号車に車いす対応トイレ。',
        'Cars 14 and 15 have semi-cross bays; car 11 has an accessible toilet.',
      ),
      sourceIds: [WIKI, U224],
    },
  ],
  gaps: [
    {
      subject: text(
        '半横排包厢数、普通车门宽一手文献与绿色车席号',
        'セミクロスボックス数・普通車ドア幅一次資料・グリーン車席番',
        'Exact box-bay counts, primary door-width source and Green car seat numbers',
      ),
      reason: text(
        '未直读 JR 东日本官方平面图与各车定员表；半横排包厢数量与绿色车席号均按资料推定，不标席号。',
        '公式形式図・号車別定員表は未閲覧。ボックス席数とグリーン車配置は推定。',
        'Official floor plans and per-car capacities were not read; box-bay counts and Green car layouts are inferred.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/JR東日本E233系電車',
        'https://commons.wikimedia.org/wiki/File:JRE_E233-3000_Semi-Cross-Seat.jpg',
      ],
    },
  ],
};
