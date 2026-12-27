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

const WIKI = 'src-e233-0-wiki';
const PHOTO = 'src-e233-0-photo';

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

const ORDINARY_NOTE = text(
  '中央线快速 12 节编成（含 4/5 号车双层绿色车，2024 年起投入）。普通车按通勤车标准门间 7 人、车端 3 人优先席推定；连结面间全长 20,000 mm，车体长按 E233/E235 同族 19,500/19,570 mm 推定，门宽与门心距按公开参考 1,300 mm 推定。',
  '中央線快速12両編成（2024年以降グリーン車2両連結）。普通車はドア間7人・車端部3人優先席と推定。連結面間20,000 mm、車体長・ドア間隔はE233/E235同族寸法から推定。',
  'Chūō Rapid 12-car formation with two double-deck Green cars (from 2024). Ordinary cars follow the inferred 7-seat bay / 3-seat priority end layout; 20,000 mm coupled length, body lengths and door spacing inferred from the E233/E235 family.',
);

const ORDINARY_EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'not-found',
  note: ORDINARY_NOTE,
};

const middle: CarLayout = {
  id: 'e233-0-middle',
  names: text('中间普通车', '中間普通車', 'Intermediate ordinary car'),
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
  id: 'e233-0-car6-toilet',
  names: text(
    '6 号车（サハE233-500，加装无障碍厕所）',
    '6号車（サハE233-500・車いす対応トイレ）',
    'Car 6 (SaHa E233-500, accessible toilet)',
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
    ...longBench('end-right', 'bottom', 18660, 3, true),
  ],
  areas: [
    area('accessible-toilet', 'accessible-toilet', { x: 130, y: 130, length: 1460, width: 1200 }),
    area('wheelchair-space', 'wheelchair-space', { x: 17970, y: 130, length: 1380, width: 800 }),
  ],
  aisles: [aisle(1650, MIDDLE - 150, 1000, 950)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const leadCar1: CarLayout = {
  id: 'e233-0-lead-car1',
  names: text(
    '1 号车（クハE233-0，带轮椅空间）',
    '1号車（クハE233-0・車いすスペース）',
    'Car 1 (KuHa E233-0, wheelchair space)',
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
    ...bothSides('bay-2', 9820, 7),
    ...bothSides('bay-3', 14760, 7),
    ...longBench('end-right', 'bottom', 18730, 3, true),
  ],
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2700, width: WIDTH - 260 }),
    area('wheelchair-space', 'wheelchair-space', { x: 18040, y: 130, length: 1380, width: 800 }),
  ],
  aisles: [aisle(2850, LEAD - 150, 1000, 950)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, PHOTO],
};

const greenNote = text(
  '中央线快速双层绿色车特色为每端 1,300 mm 双开门（区别于横须贺线与东海道线的 810 mm 单开门）。4 号车 サロE233 通过台设厕所；逐车精确定员与席号未直读官方表，按 90 席双层结构推定。',
  '中央線快速の2階建てグリーン車は両端1,300 mm両開きドアが特徴（横須賀線・東海道線の810 mm片開きと異なる）。4号車サロE233にトイレ設置。号車別定員と席番は未確認のため90席構成で推定。',
  'Chūō Rapid double-deck Green cars uniquely feature 1,300 mm double doors at each end (vs 810 mm single doors on E235-1000 / E233-3000). Car 4 SaRo E233 includes a vestibule toilet; capacity and seat numbers are unverified and drawn to the 90-seat layout.',
);

const greenEvidence: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'not-found',
  geometry: 'inferred',
  windows: 'not-found',
  note: greenNote,
};

const greenCar4 = buildJrEastGreenCar({
  id: 'e233-0-green-car4',
  names: text(
    '4 号车（サロE233，双层绿色车，双开门·带厕所）',
    '4号車（サロE233・両開きグリーン車・トイレ付）',
    'Car 4 (SaRo E233, double-door Green, toilet)',
  ),
  doorWidthMm: 1300,
  endLayout: 'left-toilet',
  publishedSeats: null,
  publishedSourceIds: [],
  sourceIds: [WIKI, PHOTO],
  evidence: greenEvidence,
});

const greenCar5 = buildJrEastGreenCar({
  id: 'e233-0-green-car5',
  names: text(
    '5 号车（サロE232，双层绿色车，双开门）',
    '5号車（サロE232・両開きグリーン車）',
    'Car 5 (SaRo E232, double-door Green)',
  ),
  doorWidthMm: 1300,
  endLayout: 'plain',
  publishedSeats: null,
  publishedSourceIds: [],
  sourceIds: [WIKI, PHOTO],
  evidence: greenEvidence,
});

export const JR_EAST_E233_0_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-east-e233-0',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'JR東日本E233系電車',
        '0-series 12-car Chūō Rapid formation, 20,000 mm coupled length, 2,950 mm width, double-door Green cars (4/5), car 6 toilet.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'E233-0 Green cars / interior photos (Commons)',
        publisher: 'Wikimedia Commons (MaedaAkihiko / Vivace115)',
        url: 'https://commons.wikimedia.org/wiki/File:JRE_Series-E233-0_4-Green-cars.jpg',
        notes: 'Reference for double-door Green cars and interior. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadCar1,
    middle,
    greenCar4,
    greenCar5,
    car6Toilet,
    mirrorCar(
      leadCar1,
      'e233-0-lead-car12',
      text('12 号车（クハE232-0）', '12号車（クハE232-0）', 'Car 12 (KuHa E232-0)'),
    ),
  ],
  formations: [
    {
      id: 'e233-0-12car',
      names: text(
        '中央线快速 12 节贯通编组（含双层绿色车）',
        '中央線快速 12両編成（グリーン車連結）',
        'Chūō Rapid, 12 cars (with double-deck Green)',
      ),
      ends: {
        left: text('东京', '東京', 'Tokyo'),
        right: text('高尾·大月', '高尾・大月', 'Takao / Ōtsuki'),
      },
      cars: [
        car(1, 'e233-0-lead-car1', 'クハE233-0'),
        car(2, 'e233-0-middle', 'モハE233-0'),
        car(3, 'e233-0-middle', 'モハE232-0'),
        car(4, 'e233-0-green-car4', 'サロE233', {
          designations: [{ kind: 'green', condition: null, sourceIds: [WIKI] }],
        }),
        car(5, 'e233-0-green-car5', 'サロE232', {
          designations: [{ kind: 'green', condition: null, sourceIds: [WIKI] }],
        }),
        car(6, 'e233-0-car6-toilet', 'サハE233-500'),
        car(7, 'e233-0-middle', 'モハE233-200'),
        car(8, 'e233-0-middle', 'モハE232-200'),
        car(9, 'e233-0-middle', 'サハE233-0'),
        car(10, 'e233-0-middle', 'モハE233-400'),
        car(11, 'e233-0-middle', 'モハE232-400'),
        car(12, 'e233-0-lead-car12', 'クハE232-0'),
      ],
      published: { seats: null, total: null },
      note: text(
        '含 2024 年起编入之 4/5 号车双开门双层绿色车与 6 号车无障碍厕所改造车；未改造之 10 节 T71 及 8+4 分割 H 编成未另拆。',
        '2024年以降のグリーン車2両（両開きドア）および6号車トイレ改造車を含む12両編成。未改造T71・分割H編成は未収録。',
        'Includes the two double-door Green cars (added from 2024) and the car 6 accessible-toilet retrofit. Unretrofitted 10-car T71 and split 8+4 H sets are not split out.',
      ),
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '逐车公开定员、官方席位图与未改造 T71 / 8+4 分割编成',
        '号車別定員・公式座席図・未改造T71/分割H編成',
        'Per-car capacities, official seat maps, T71 and split H sets',
      ),
      reason: text(
        '未直读 JR 东日本官方平面图与改造后逐车定员表；绿色车正式席号与普通车门宽一手文献未确认，车窗位置未绘制。',
        'JR東日本の形式図および改造後の号車別定員表は未閲覧。グリーン車席番と窓位置は未確認。',
        'Official JR East drawings and post-retrofit per-car capacities were not read; Green car seat numbers and window positions are omitted.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/JR東日本E233系電車',
        'https://commons.wikimedia.org/wiki/File:JRE_Series-E233-0_4-Green-cars.jpg',
      ],
    },
  ],
};
