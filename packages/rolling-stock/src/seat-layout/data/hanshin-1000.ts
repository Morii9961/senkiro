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
const WIDTH = 2750;
const MIDDLE = 18180;
const LEAD = 18380;
const SEAT = 450;
const DOOR = 1300;
const DEPTH = 530;
const WALL = 130;

const MIDDLE_DOORS = [3290, 9090, 14890] as const;
const LEAD_DOORS = [3600, 9400, 15200] as const;

const WIKI = 'src-hanshin-1000-wiki';
const BARRIER = 'src-hanshin-barrier-free';
const PRIORITY = 'src-hanshin-priority-seats';
const COOLING = 'src-hanshin-mild-cooling';
const PHOTO = 'src-hanshin-1000-photo';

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

function bothSides(
  id: string,
  centre: number,
  count: number,
  priority: boolean | null = false,
): SeatRecord[] {
  const x = centre - (count * SEAT) / 2;
  return [
    ...longBench(id, 'top', x, count, priority),
    ...longBench(id, 'bottom', x, count, priority),
  ];
}

const NOTE = text(
  '阪神未公开发布 1000 系逐车席位平面图。扉间 8 人长座、车端 5 人（轮椅空间侧 3 人）、全车设轮椅空间及神户端为优先席依据公开资料；先头车驾驶室后一侧确认有 2 人座，本图按前后合计 44 席推定为驾驶室后两侧各 2 人、连结端 5+3 配轮椅空间。门中心与左右侧位置按车体长度和照片推定。',
  '阪神は1000系の号車別座席図を公表していない。ドア間8人掛け・車端5人掛け（車いすスペース側3人掛け）・全車車いすスペース・神戸方が優先席との公表情報に基づく。先頭車は運転台後部に2人掛けがあることを踏まえ、運転台後2+2、連結面端5+3＋車いすスペースで計44席と推定した。ドア中心と左右配置は車体長と写真から推定。',
  'Hanshin does not publish per-car floor plans for the 1000 series. Bay seating (8 per bench), 5-seat ends (3 beside wheelchair space), wheelchair space in every car and priority seats at the Kobe end follow public data. Lead cars are inferred as 2+2 behind the cab and 5+3 plus wheelchair space at the gangway end (44 total). Door centres and sides are inferred from body length and photos.',
);

const middle: CarLayout = {
  id: 'hanshin-1000-middle',
  names: text('中间车', '中間車', 'Intermediate car'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: [...windowPairs([1320, 16860], 1200), ...windowPairs([6190, 11990], 3800)],
  seats: [
    ...bothSides('end-left', 1320, 5, false),
    ...bothSides('bay-1', 6190, 8, false),
    ...bothSides('bay-2', 11990, 8, false),
    ...longBench('end-right', 'top', 15735, 5, true),
    ...longBench('end-right', 'bottom', 15735, 3, true),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 17150, y: 1900, length: 900, width: 720 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 1020, 710)],
  capacity: capacity(50, 133, [WIKI, BARRIER]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: NOTE,
  },
  sourceIds: [WIKI, BARRIER, PRIORITY, PHOTO],
};

/** Lead car with cab on the left (Osaka/Nara end) and priority/wheelchair end on the right (Kobe end). */
const leadOsaka: CarLayout = {
  id: 'hanshin-1000-lead-osaka',
  names: text('先头车（大阪·奈良端）', '先頭車（大阪・奈良方）', 'Lead car (Osaka / Nara end)'),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(300, 2200),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: [...windowPairs([17115], 1200), ...windowPairs([6500, 12300], 3800)],
  seats: [
    ...longBench('cab-back', 'top', 1990, 2, false),
    ...longBench('cab-back', 'bottom', 1990, 2, false),
    ...bothSides('bay-1', 6500, 8, false),
    ...bothSides('bay-2', 12300, 8, false),
    ...longBench('end-right', 'top', 15990, 5, true),
    ...longBench('end-right', 'bottom', 15990, 3, true),
  ],
  areas: [
    area('cab', 'cab', { x: 80, y: 100, length: 1840, width: WIDTH - 200 }),
    area('wheelchair-space', 'wheelchair-space', { x: 17400, y: 1900, length: 860, width: 720 }),
  ],
  aisles: [aisle(1990, LEAD - 150, 1020, 710)],
  capacity: capacity(44, 123, [WIKI, BARRIER]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: NOTE,
  },
  sourceIds: [WIKI, BARRIER, PRIORITY, PHOTO],
};

const MILD_CONDITION = text(
  '使用空调时（6 辆编成自神户方起第 2 节，即 5 号车）',
  '冷房使用時（6両編成の神戸方から2両目・5号車）',
  'When air-conditioning is in use (2nd car from Kobe on 6-car sets)',
);

export const HANSHIN_1000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:hanshin-1000',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '阪神1000系電車',
        '6-car basic and 2-car annex formations, dimensions (18,380/18,180 × 2,750 mm), 1,300 mm doors and 123(44)/133(50) capacities.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: BARRIER,
        title: 'バリアフリーの取組み（1000系車いすスペース・定員）',
        publisher: '阪神電気鉄道',
        url: 'https://www.hanshin.co.jp/company/safety/barrierfree/',
        notes: 'Confirms wheelchair spaces in every car of the 1000 series.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PRIORITY,
        title: '優先座席のご案内',
        publisher: '阪神電気鉄道',
        url: 'https://www.hanshin.co.jp/service/priority/',
        notes: 'Priority seats located at the Kobe end of each car.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: COOLING,
        title: '弱冷車のご案内',
        publisher: '阪神電気鉄道',
        url: 'https://www.hanshin.co.jp/service/cooling/',
        notes: '2nd car from Kobe end on 6-car limited-express formations.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: '阪神1111 側面写真 (RailFile.jp)',
        publisher: 'RailFile.jp',
        url: 'https://railfile.jp/hanshin/car/2010/02/1111.html',
        sourceDate: '2010-02',
        notes: 'Reference for 3-pane bay windows and door spacing. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadOsaka,
    middle,
    mirrorCar(
      leadOsaka,
      'hanshin-1000-lead-kobe',
      text('先头车（神户端）', '先頭車（神戸方）', 'Lead car (Kobe end)'),
    ),
  ],
  formations: [
    {
      id: 'hanshin-1000-6car',
      names: text('基本 6 节编组', '基本 6両編成', 'Basic 6 cars'),
      ends: {
        left: text('大阪梅田·近铁奈良', '大阪梅田・近鉄奈良', 'Osaka-Umeda / Kintetsu-Nara'),
        right: text('神户三宫', '神戸三宮', 'Kobe-Sannomiya'),
      },
      cars: [
        car(1, 'hanshin-1000-lead-osaka', '1201形'),
        car(2, 'hanshin-1000-middle', '1001形'),
        car(3, 'hanshin-1000-middle', '1101形'),
        car(4, 'hanshin-1000-middle', '1301形'),
        car(5, 'hanshin-1000-middle', '1001形', {
          designations: [{ kind: 'mild-cooling', condition: MILD_CONDITION, sourceIds: [COOLING] }],
        }),
        car(6, 'hanshin-1000-lead-kobe', '1201形'),
      ],
      published: { seats: 288, total: 778 },
      note: text(
        '全编组无卫生间。与 2 辆增结编成联挂时号车与弱冷车位置以当次运行为准。',
        '全車両トイレなし。2両増結編成連結時は号車・弱冷車の扱いが変わる場合がある。',
        'No toilets in the train. Coupled 8/10-car workings may adjust car numbering.',
      ),
      sourceIds: [WIKI, BARRIER],
    },
    {
      id: 'hanshin-1000-2car',
      names: text('增结 2 节编组', '増結 2両編成', 'Annex 2 cars'),
      ends: {
        left: text('大阪梅田·近铁奈良', '大阪梅田・近鉄奈良', 'Osaka-Umeda / Kintetsu-Nara'),
        right: text('神户三宫', '神戸三宮', 'Kobe-Sannomiya'),
      },
      cars: [
        car(1, 'hanshin-1000-lead-osaka', '1601形'),
        car(2, 'hanshin-1000-lead-kobe', '1501形'),
      ],
      published: { seats: 88, total: 246 },
      note: null,
      sourceIds: [WIKI, BARRIER],
    },
  ],
  gaps: [
    {
      subject: text(
        '官方逐车座席平面图与准确门心距',
        '公式の号車別座席図と正確なドア中心位置',
        'Official per-car floor plans and exact door centres',
      ),
      reason: text(
        '阪神未公开发布 1000 系逐车平面图；6 号车（神户端先头车）优先席与驾驶室后轮椅空间之具体组合亦为推定。',
        '阪神は1000系の公式平面図を公表していない。先頭車における運転台後ろ2人掛けと車いすスペースの正確な左右・位置も未確認。',
        'Hanshin does not publish 1000 series floor plans; exact placement of the cab-side benches and wheelchair space in lead cars is unconfirmed.',
      ),
      checked: [
        'https://www.hanshin.co.jp/company/safety/barrierfree/',
        'https://www.hanshin.co.jp/service/priority/',
        'https://ja.wikipedia.org/wiki/阪神1000系電車',
      ],
    },
  ],
};
