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
import { buildJrEastGreenCar } from './jr-east-green.ts';

const RETRIEVED = '2026-12-27';
const WIDTH = 2950;
const MIDDLE = 19500;
const LEAD = 19570;
const SEAT = 460;
const DOOR = 1300;
const DEPTH = 550;
const WALL = 130;

const MIDDLE_DOORS = [2340, 7280, 12220, 17160] as const;
const LEAD_DOORS = [3790, 7350, 12290, 17230] as const;

const WIKI = 'src-e235-1000-wiki';
const MYNAVI = 'src-e235-1000-mynavi';
const ODEKAKE = 'src-e235-1000-odekake';
const COOCAN = 'src-e235-1000-coocan';
const PHOTO = 'src-e235-1000-photo';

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
  '普通车全长条席（门间 7 人，先头驾驶室后 D1–D2 间 4 人，车端 3 人优先席）。每车设轮椅/婴儿车空间；日文维基未列普通车逐车座席数，按车长、门距与 460 mm 座宽推定（基本 11 节公开定员 1,410，付属 4 节 597）。',
  '普通車はオールロングシート（ドア間7人、先頭運転台後ろD1–D2間4人、車端部3人優先席）。各車にフリースペース設置。号車別の座席数は未公表のため車体長・ドア間隔・席幅460 mmから推定（基本定員1,410、付属597）。',
  'Ordinary cars use full longitudinal seating (7 between doors, 4 behind the cab between D1 and D2, 3-seat priority ends) with a free space in every car. Per-car seat counts are unpublished and inferred from body length, door spacing and 460 mm pitch (formation totals: 1,410 basic, 597 attached).',
);

const ORDINARY_EVIDENCE: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'none',
  geometry: 'inferred',
  windows: 'photo',
  note: ORDINARY_NOTE,
};

const middle: CarLayout = {
  id: 'e235-1000-middle',
  names: text('中间普通车', '中間普通車', 'Intermediate ordinary car'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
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
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, ODEKAKE, COOCAN, PHOTO],
};

const middleToilet: CarLayout = {
  id: 'e235-1000-car6-toilet',
  names: text(
    '6 号车（モハE234-1200，带无障碍厕所）',
    '6号車（モハE234-1200・車いす対応トイレ）',
    'Car 6 (MoHa E234-1200, accessible toilet)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: [...windowPairs([18660], 800), ...windowPairs([4810, 9750, 14690], 1950)],
  seats: [
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14690, 7),
    ...longBench('end-right', 'bottom', 18660, 3, true),
  ],
  areas: [
    area('accessible-toilet', 'accessible-toilet', { x: 130, y: 130, length: 1460, width: 1200 }),
    area('free-space', 'free-space', { x: 17970, y: 130, length: 1380, width: 800 }),
  ],
  aisles: [aisle(1650, MIDDLE - 150, 1000, 950)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, ODEKAKE, COOCAN, PHOTO],
};

const leadCar11: CarLayout = {
  id: 'e235-1000-lead-car11',
  names: text('先头普通车（无厕所）', '先頭普通車（トイレなし）', 'Lead ordinary car (no toilet)'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(300, 2500),
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS.map((d) => LEAD - d).reverse(), DOOR),
  windows: [...windowPairs([840, 14000], 800), ...windowPairs([4810, 9750], 1950)],
  seats: [
    ...longBench('end-left', 'bottom', 840, 3, true),
    ...bothSides('bay-1', 4810, 7),
    ...bothSides('bay-2', 9750, 7),
    ...bothSides('bay-3', 14000, 4),
  ],
  areas: [
    area('free-space', 'free-space', { x: 150, y: 130, length: 1380, width: 800 }),
    area('cab', 'cab', { x: 16770, y: 130, length: 2700, width: WIDTH - 260 }),
  ],
  aisles: [aisle(150, 16700, 1000, 950)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, ODEKAKE, COOCAN, PHOTO],
};

const leadCar1Toilet: CarLayout = {
  id: 'e235-1000-lead-toilet',
  names: text(
    '先头普通车（带无障碍厕所）',
    '先頭普通車（車いす対応トイレ）',
    'Lead ordinary car (accessible toilet)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(300, 2500),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: [...windowPairs([5570], 800), ...windowPairs([9820, 14760], 1950)],
  seats: [
    ...bothSides('bay-1', 5570, 4),
    ...bothSides('bay-2', 9820, 7),
    ...bothSides('bay-3', 14760, 7),
  ],
  areas: [
    area('cab', 'cab', { x: 100, y: 130, length: 2700, width: WIDTH - 260 }),
    area('accessible-toilet', 'accessible-toilet', {
      x: 17980,
      y: 130,
      length: 1460,
      width: 1200,
    }),
    area('free-space', 'free-space', { x: 17980, y: 2020, length: 1380, width: 800 }),
  ],
  aisles: [aisle(2850, 17850, 1000, 950)],
  capacity: capacity(null, null, []),
  evidence: ORDINARY_EVIDENCE,
  sourceIds: [WIKI, ODEKAKE, COOCAN, PHOTO],
};

const greenNote = text(
  '双层绿色车厢（车宽 2,900 mm、车体长 20,000 mm、每侧 2 扇 810 mm 单开门）。公开定员 90 席（上下层各 9 排 × 4 = 36 席，平屋部 5 个排号合 18 席，故有 2 席空缺；具体缺席位置与官方完整席号未直读，图上仅作推定且不标席号）。',
  '2階建てグリーン車（車体幅2,900 mm・長20,000 mm・片側2か所810 mm片開きドア）。定員90席（1・2階各9列×4＝36席、平屋部5列計18席のため2席欠番）。正確な欠番位置と席番表は未閲覧のため推定配置とし席番非表示。',
  'Double-deck Green car (2,900 mm wide, 20,000 mm body, two 810 mm single doors per side). Published capacity is 90 seats (9×4=36 on each deck plus 18 across 5 flat-end rows, leaving 2 unconfirmed blank positions). Seat numbers are omitted without reading the official map.',
);

const greenEvidence: CarLayout['evidence'] = {
  arrangement: 'inferred',
  numbering: 'not-found',
  geometry: 'inferred',
  windows: 'not-found',
  note: greenNote,
};

const greenCar4 = buildJrEastGreenCar({
  id: 'e235-1000-green-car4',
  names: text(
    '4 号车（サロE234-1000，双层绿色车）',
    '4号車（サロE234-1000・2階建てグリーン車）',
    'Car 4 (SaRo E234-1000, double-deck Green)',
  ),
  doorWidthMm: 810,
  endLayout: 'right-service',
  publishedSeats: 90,
  publishedSourceIds: [MYNAVI],
  sourceIds: [WIKI, MYNAVI, ODEKAKE, COOCAN],
  evidence: greenEvidence,
});

const greenCar5 = buildJrEastGreenCar({
  id: 'e235-1000-green-car5',
  names: text(
    '5 号车（サロE235-1000，双层绿色车，带厕所）',
    '5号車（サロE235-1000・2階建てグリーン車・トイレ付）',
    'Car 5 (SaRo E235-1000, double-deck Green, toilet)',
  ),
  doorWidthMm: 810,
  endLayout: 'left-toilet',
  publishedSeats: 90,
  publishedSourceIds: [MYNAVI],
  sourceIds: [WIKI, MYNAVI, ODEKAKE, COOCAN],
  evidence: greenEvidence,
});

export const JR_EAST_E235_1000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-east-e235-1000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'JR東日本E235系電車',
        '1000-series 11+4 formations, 19,570/19,500/20,000 mm lengths, 2,950 mm width, toilets and free spaces.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: MYNAVI,
        title: 'JR東日本E235系1000番台 公開報道',
        publisher: 'マイナビニュース',
        url: 'https://news.mynavi.jp/article/20201212-e2351000photo/',
        sourceDate: '2020-12-12',
        notes: 'Double-deck Green car capacity of 90 seats per car.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: ODEKAKE,
        title: 'E235系1000番台 座席・グリーン車案内',
        publisher: 'odekake.life',
        url: 'https://odekake.life/jreast_e235-1000/',
        notes:
          '7-seat bays, 4-seat behind cab, Green car row ranges (car 4: 1–3/4–12/13–21/22–23; car 5: 1–2/3–11/12–20/21–23).',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: COOCAN,
        title: 'E235系1000番台 主要諸元',
        publisher: 'jrrollingstock.travel.coocan.jp',
        url: 'https://jrrollingstock.travel.coocan.jp/Urban/235-1000~jp.html',
        notes: 'Green car width 2,900 mm, door widths 1,300/810 mm, Green pitch 970 mm.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'E235-1000 exterior / interior photos (Commons)',
        publisher: 'Wikimedia Commons (RuinDig / MaedaAkihiko)',
        url: 'https://commons.wikimedia.org/wiki/File:Photo-with-Xiaomi17Ultra_0506.jpg',
        notes: 'Reference for narrow window behind cab and bench sizes. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadCar1Toilet,
    middle,
    greenCar4,
    greenCar5,
    middleToilet,
    leadCar11,
    mirrorCar(
      leadCar11,
      'e235-1000-attached-car4',
      text('增 4 号车（クハE235-1100）', '増4号車（クハE235-1100）', 'Car +4 (KuHa E235-1100)'),
    ),
  ],
  formations: [
    {
      id: 'e235-1000-11car',
      names: text(
        '横须贺·总武快速线 基本 11 节编组（F 编成）',
        '横須賀・総武快速線 基本11両編成（F編成）',
        'Yokosuka / Sōbu Rapid, 11-car basic (F set)',
      ),
      ends: {
        left: text('久里滨·逗子', '久里浜・逗子', 'Kurihama / Zushi'),
        right: text('千叶·成田机场', '千葉・成田空港', 'Chiba / Narita Airport'),
      },
      cars: [
        car(1, 'e235-1000-lead-toilet', 'クハE234-1000'),
        car(2, 'e235-1000-middle', 'モハE234-1300'),
        car(3, 'e235-1000-middle', 'モハE235-1300'),
        car(4, 'e235-1000-green-car4', 'サロE234-1000', {
          designations: [{ kind: 'green', condition: null, sourceIds: [WIKI] }],
        }),
        car(5, 'e235-1000-green-car5', 'サロE235-1000', {
          designations: [{ kind: 'green', condition: null, sourceIds: [WIKI] }],
        }),
        car(6, 'e235-1000-car6-toilet', 'モハE234-1200'),
        car(7, 'e235-1000-middle', 'モハE235-1200'),
        car(8, 'e235-1000-middle', 'サハE235-1000'),
        car(9, 'e235-1000-middle', 'モハE234-1000'),
        car(10, 'e235-1000-middle', 'モハE235-1000'),
        car(11, 'e235-1000-lead-car11', 'クハE235-1000'),
      ],
      published: { seats: null, total: 1410 },
      note: text(
        '基本 11 节编成公开总定员 1,410，日文维基未列普通车逐车席数。',
        '基本11両編成の定員合計は1,410、普通車の号車別座席数は未掲載。',
        'Basic 11-car published total is 1,410; per-car ordinary seat counts are unpublished.',
      ),
      sourceIds: [WIKI, MYNAVI],
    },
    {
      id: 'e235-1000-4car',
      names: text(
        '横须贺·总武快速线 付属 4 节编组（J 编成）',
        '横須賀・総武快速線 付属4両編成（J編成）',
        'Yokosuka / Sōbu Rapid, 4-car attached (J set)',
      ),
      ends: {
        left: text('久里滨', '久里浜', 'Kurihama'),
        right: text('千叶', '千葉', 'Chiba'),
      },
      cars: [
        car(1, 'e235-1000-lead-toilet', 'クハE234-1100'),
        car(2, 'e235-1000-middle', 'モハE234-1100'),
        car(3, 'e235-1000-middle', 'モハE235-1100'),
        car(4, 'e235-1000-attached-car4', 'クハE235-1100'),
      ],
      published: { seats: null, total: 597 },
      note: text(
        '付属 4 节（增 1–增 4 号车）公开总定员 597。',
        '付属4両（増1〜増4号車）の定員合計は597。',
        'Attached 4-car set (cars +1 to +4) has a published total capacity of 597.',
      ),
      sourceIds: [WIKI],
    },
  ],
  gaps: [
    {
      subject: text(
        '普通车逐车席数、门心距与绿色车平屋 2 席缺口',
        '普通車号車別座席数・ドア間隔・グリーン車平屋2席欠番',
        'Per-car ordinary seat counts, door spacing and 2 blank Green car flat-end seats',
      ),
      reason: text(
        '未直读 JR 东日本正式平面图；绿色车平屋部 5 个排号共 18 席，具体空缺之 2 席与正式席号未核实。',
        'JR東日本の正式形式図は未閲覧。グリーン車平屋部の2席欠番位置および正確な席番は未確認。',
        'Official JR East floor plans were not read; exact positions of the 2 blank flat-end seats and seat numbers in the Green cars remain unverified.',
      ),
      checked: [
        'https://ja.wikipedia.org/wiki/JR東日本E235系電車',
        'https://news.mynavi.jp/article/20201212-e2351000photo/',
        'https://odekake.life/jreast_e235-1000/',
      ],
    },
  ],
};
