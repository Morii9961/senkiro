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

const RETRIEVED = '2026-12-26';
const WIDTH = 2950;
const MIDDLE = 19500;
const LEAD = 19570;
const SEAT = 470;
const DOOR = 1300;
const DEPTH = 550;
const WALL = 130;

const MIDDLE_DOORS = [3150, 9750, 16350] as const;
const LEAD_DOORS = [2900, 9500, 16100] as const;

const WIKI = 'src-323-wikipedia';
const TECH = 'src-323-westjr-tech';
const WOMEN = 'src-323-women-only';
const PHOTO = 'src-323-commons-side';
const SPEC = 'src-323-spec';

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

const NOTE_BASE = text(
  'JR 西日本未公开发布 323 系逐车席位平面图。扉间 10 人（3+4+3 分隔；8 号车为 8 人 4+4）、车端 3 人、座宽 470 mm 及定员数来自官方技术志与维基百科；车门中心与设备左右位置按车体长度和照片推定。轮椅与婴儿车空间对侧的 3 人座标为优先席，另一端车端 3 人座是否同为优先席未获逐车平面图证实，标为未详。',
  'JR西日本は323系の号車別座席平面図を公表していない。ドア間10人（3+4+3、8号車は8人4+4）・車端3人・座幅470 mm・定員は技術誌とウィキペディアによる。ドア中心と設備の左右は車体長と写真から推定。車いす・ベビーカースペース向かいの3人掛けは優先席、反対端の3人掛けは未確認のため未詳とした。',
  'JR West does not publish car-by-car floor plans for the 323 series. Bay counts (10 seats as 3+4+3, or 8 seats as 4+4 in car 8), 3-seat end benches, 470 mm seat width and capacities come from the technical bulletin and Wikipedia; door centres and side placements are inferred from body length and photos. The 3-seat bench opposite the wheelchair/stroller space is marked priority; the other end benches are marked unknown without an official map.',
);

const evidence: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'photo',
  note: NOTE_BASE,
};

const middle: CarLayout = {
  id: '323-middle',
  names: text('中间车', '中間車', 'Intermediate car'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: [...windowPairs([1250, 18250], 1100), ...windowPairs([6450, 13050], 4000)],
  seats: [
    ...bothSides('end-left', 1250, 3, null),
    ...bothSides('bay-1', 6450, 10),
    ...bothSides('bay-2', 13050, 10),
    ...longBench('end-right', 'bottom', 18250, 3, true),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 17545, y: 130, length: 1410, width: 900 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 950, 1050)],
  capacity: capacity(49, 153, [SPEC, WIKI]),
  evidence,
  sourceIds: [WIKI, TECH, PHOTO, SPEC],
};

/** Built cab-on-right (car 8), then mirrored for car 1. */
const leadCar1Base: CarLayout = {
  id: '323-car1-base',
  names: text('1 号车（带驾驶室）', '1号車（運転台つき）', 'Car 1 (with cab)'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(300, 2500),
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: [...windowPairs([1125], 1100), ...windowPairs([6200, 12800], 4000)],
  seats: [
    ...longBench('end-left', 'bottom', 1125, 3, true),
    ...bothSides('bay-1', 6200, 10),
    ...bothSides('bay-2', 12800, 10),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 420, y: 130, length: 1410, width: 900 }),
    area('cab', 'cab', { x: 16900, y: 100, length: 2590, width: WIDTH - 200 }),
  ],
  aisles: [aisle(150, 16800, 950, 1050)],
  capacity: capacity(43, 139, [SPEC, WIKI]),
  evidence,
  sourceIds: [WIKI, TECH, PHOTO, SPEC],
};

const car8: CarLayout = {
  id: '323-car8',
  names: text(
    '8 号车（扉间减座，门旁站立区扩大）',
    '8号車（ドア間減席・立席拡大）',
    'Car 8 (reduced bay seating, wider standing space)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(300, 2500),
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: [...windowPairs([1125], 1100), ...windowPairs([6200, 12800], 4000)],
  seats: [
    ...longBench('end-left', 'bottom', 1125, 3, true),
    ...bothSides('bay-1', 6200, 8),
    ...bothSides('bay-2', 12800, 8),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 420, y: 130, length: 1410, width: 900 }),
    area('cab', 'cab', { x: 16900, y: 100, length: 2590, width: WIDTH - 200 }),
  ],
  aisles: [aisle(150, 16800, 950, 1050)],
  capacity: capacity(35, 140, [SPEC, WIKI]),
  evidence: {
    ...evidence,
    note: text(
      `${NOTE_BASE.zh} 8 号车因最拥挤，扉间由 10 人减为 8 人（4+4），门旁设有腰靠板与较宽站立空间。`,
      `${NOTE_BASE.ja} 8号車は最混雑車両のためドア間を8人（4+4）に減席し、ドア横に腰当てと広い立席スペースを備える。`,
      `${NOTE_BASE.en} Car 8 reduces door-bay seating from 10 to 8 (4+4) for extra standing space beside the doors.`,
    ),
  },
  sourceIds: [WIKI, TECH, PHOTO, SPEC],
};

const MILD_NOTE = text(
  '依 JR 西日本 8 辆编组弱冷房车常规（两端各第 2 节，即 2、7 号车）；实际开行可能按季节调整。',
  'JR西日本8両編成の弱冷房車規定（前後から2両目の2・7号車）による。季節や運用で変わる場合がある。',
  'Follows JR West 8-car mild-cooling rule (cars 2 and 7); operation may vary seasonally.',
);

export const JR_WEST_323_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-west-323',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'JR西日本323系電車',
        'Formation table (8-car all-M), body dimensions, 1,197 total capacity, wheelchair/stroller space per car, car 4 women-only.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: TECH,
        title: 'JR西日本技術誌《技術の泉》2017 No.36（323系通勤形直流電車）',
        publisher: 'JR西日本',
        url: 'https://www.westjr.co.jp/company/action/technology/technical/pdf/36_3.pdf',
        sourceDate: '2017',
        notes:
          '3 doors per side matching 221/223/225 series; seat width 470 mm; inclined armrests on priority seats.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: WOMEN,
        title: '女性専用車両のご案内（大阪環状線・JRゆめ咲線）',
        publisher: 'JR西日本',
        url: 'https://www.jr-odekake.net/railroad/service/women.html',
        notes: 'Car 4 is women-only all day every day on the Osaka Loop Line and Yumesaki Line.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: SPEC,
        title: 'JR西日本 323系 諸元・定員データ',
        publisher: 'dkkawachi（参考引用）',
        url: 'https://dkkawachi.web.fc2.com/rail_photograph/jrwest/ec_323_0-04.html',
        notes:
          'Per-car seat and standing capacities: KuMoHa 323 = 140 (35), KuMoHa 322 = 139 (43), intermediate MoHa 322/323 = 153 (49); door width 1,300 mm.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Moha322-5 / Moha323-4 / Inside_JR_West_M322-2 (Commons)',
        publisher: 'Wikimedia Commons (TRJN / Hahifuheho)',
        url: 'https://commons.wikimedia.org/wiki/File:Moha322-5-2017-1-4.jpg',
        sourceDate: '2017-01-04',
        notes:
          'Reference for 3-pane bay window, end fixed window, 3+4+3 bench divisions and wheelchair end. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    mirrorCar(
      leadCar1Base,
      '323-car1',
      text('1 号车（带驾驶室）', '1号車（運転台つき）', 'Car 1 (with cab)'),
    ),
    middle,
    car8,
  ],
  formations: [
    {
      id: '323-8car',
      names: text(
        '大阪环状线·梦咲线 8 节编组',
        '大阪環状線・ゆめ咲線 8両編成',
        'Osaka Loop / Yumesaki Line, 8 cars',
      ),
      ends: {
        left: text('西九条·樱岛', '西九条・桜島', 'Nishikujo / Sakurajima'),
        right: text('京桥·鹤桥', '京橋・鶴橋', 'Kyobashi / Tsuruhashi'),
      },
      cars: [
        car(1, '323-car1', 'クモハ322-0'),
        car(2, '323-middle', 'モハ323-0', {
          designations: [{ kind: 'mild-cooling', condition: MILD_NOTE, sourceIds: [WIKI] }],
        }),
        car(3, '323-middle', 'モハ322-0'),
        car(4, '323-middle', 'モハ322-0', {
          designations: [{ kind: 'women-only', condition: null, sourceIds: [WOMEN, WIKI] }],
        }),
        car(5, '323-middle', 'モハ323-500'),
        car(6, '323-middle', 'モハ322-0'),
        car(7, '323-middle', 'モハ322-0', {
          designations: [{ kind: 'mild-cooling', condition: MILD_NOTE, sourceIds: [WIKI] }],
        }),
        car(8, '323-car8', 'クモハ323-0'),
      ],
      published: { seats: 372, total: 1197 },
      note: text(
        '全编组无卫生间、无绿色车厢；4 号车全天为女性专用车（门旁玫红标识、车内暖色照明）。',
        '全車両トイレ・グリーン車なし。4号車は終日女性専用車（ドア横はピンク帯、車内は電球色照明）。',
        'No toilets or Green Cars in the train. Car 4 is women-only all day with pink door panels and warm lighting.',
      ),
      sourceIds: [WIKI, TECH, WOMEN, SPEC],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方逐车座席平面图与准确门心距',
        '公式の号車別座席図と正確なドア中心位置',
        'Official per-car seat plans and exact door centres',
      ),
      reason: text(
        'JR 西日本不公开发行通勤车 323 系的官方座席平面图，也未在技术志全文列出门中心坐标；优先席是否仅限轮椅端一侧亦待进一步核实。',
        'JR西日本は323系の公式座席平面図を公表しておらず、技術誌でもドア中心寸法の記載はない。反対側車端の優先席有無も未確認。',
        'JR West does not publish official floor plans or door-centre coordinates for the 323 series; priority status at the opposite car end also remains unconfirmed.',
      ),
      checked: [
        'https://www.westjr.co.jp/company/action/technology/technical/pdf/36_3.pdf',
        'https://ja.wikipedia.org/wiki/JR西日本323系電車',
        'https://dkkawachi.web.fc2.com/rail_photograph/jrwest/ec_323_0-04.html',
      ],
    },
  ],
};
