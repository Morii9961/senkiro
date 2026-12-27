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
  SQUARE_END,
  text,
  wikipediaSource,
  windowPairs,
} from '../build.ts';
import type { CarLayout, CarSide, SeatLayoutBook, SeatRecord } from '../types.ts';

const RETRIEVED = '2026-12-26';
const LENGTH = 20100;
const WIDTH = 2978;
const SEAT = 460;
const DOOR = 1300;
const DEPTH = 550;
const WALL = 130;
const DOORS = [3300, 10050, 16800] as const;
const BAYS = [6675, 13425] as const;

const WIKI = 'src-315-wiki';
const SPEC = 'src-315-jrc';
const MLIT = 'src-315-pressnet-mlit';
const COOLING = 'src-315-mild-cooling';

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

const NOTE = text(
  '依据国土交通省形式图公开报道（鉄道プレスネット）与 JR 东海公开诸元：车长 20.10 m、门宽 1,300 mm、座宽 460 mm；扉间 11 人（5,060 mm）、车端 4 人（1,840 mm），一端车端 8 席为橙色优先席。每车设轮椅空间；先头车左右侧与门中心精确坐标按公开尺寸推定。',
  '国交省形式図の報道（鉄道プレスネット）とJR東海公表諸元に基づく。車長20.10 m・ドア幅1,300 mm・座幅460 mm。ドア間11人（5,060 mm）、車端4人（1,840 mm）、片側車端8席が優先席。各車に車いすスペースを備える。先頭車の左右配置とドア中心座標は推定。',
  'Based on MLIT form drawings (via Railway Pressnet) and JR Central specs: 20.10 m length, 1,300 mm doors, 460 mm seat pitch; 11-seat bays (5,060 mm), 4-seat ends (1,840 mm) and 8 orange priority seats at one end. Exact side placements and door centres are inferred.',
);

const WINDOWS = [...windowPairs([1325, 18775], 1100), ...windowPairs(BAYS, 3820)];

const middle: CarLayout = {
  id: '315-middle',
  names: text('中间车', '中間車', 'Intermediate car'),
  lengthMm: LENGTH,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(LENGTH),
  doors: doorPairs(DOORS, DOOR),
  windows: WINDOWS,
  seats: [
    ...longBench('end-left', 'top', 405, 4, true),
    ...longBench('end-left', 'bottom', 405, 4, true),
    ...bayBoth('bay-1', BAYS[0], 11),
    ...bayBoth('bay-2', BAYS[1], 11),
    ...longBench('end-right', 'top', 17855, 4, false),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 17855, y: 1948, length: 1840, width: 900 }),
  ],
  aisles: [aisle(150, LENGTH - 150, 950, 1078)],
  capacity: capacity(56, 154, [SPEC, MLIT, WIKI]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: NOTE,
  },
  sourceIds: [WIKI, SPEC, MLIT],
};

/** KuHa 314 (car 1): cab on left, accessible toilet on right end, 44 seats. */
const car1: CarLayout = {
  id: '315-kuha314',
  names: text(
    '1 号车（クハ314，带无障碍厕所）',
    '1号車（クハ314・車いす対応トイレつき）',
    'Car 1 (KuHa 314, accessible toilet)',
  ),
  lengthMm: LENGTH,
  widthMm: WIDTH,
  leftEnd: cabEnd(350, 2400),
  rightEnd: SQUARE_END,
  decks: mainDeck(LENGTH),
  doors: doorPairs(DOORS, DOOR),
  windows: [...windowPairs(BAYS, 3820)],
  seats: [...bayBoth('bay-1', BAYS[0], 11), ...bayBoth('bay-2', BAYS[1], 11)],
  areas: [
    area('cab', 'cab', { x: 80, y: 100, length: 2470, width: WIDTH - 200 }),
    area('wheelchair-space', 'wheelchair-space', { x: 17855, y: 130, length: 1840, width: 900 }),
    area('accessible-toilet', 'accessible-toilet', {
      x: 17650,
      y: 1648,
      length: 2250,
      width: 1200,
    }),
  ],
  aisles: [aisle(2600, 17500, 950, 1078)],
  capacity: capacity(44, 133, [SPEC, MLIT, WIKI]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: text(
      `${NOTE.zh} クハ314 公开座席数为 44 席、定员 133（含无障碍厕所与轮椅空间）；图上按两处扉间各 11+11=44 席绘制，具体优先席与减席分布未直读原图，标为未详。`,
      `${NOTE.ja} クハ314は座席44・定員133（バリアフリートイレ・車いすスペースつき）。ドア間11+11×2か所で44席として描画し、細かな減席・優先席配分は原図未精読のため推定。`,
      `${NOTE.en} KuHa 314 seats 44 (capacity 133) with accessible toilet and wheelchair space; drawn as two 11+11 bays (exact reduction/priority split inferred without reading the full sheet).`,
    ),
  },
  sourceIds: [WIKI, SPEC, MLIT],
};

/** KuHa 315 (car 8 / car 4): cab on right, 8-seat bench beside wheelchair space, 49 seats. */
const carLeadRight: CarLayout = {
  id: '315-kuha315',
  names: text(
    '先头车（クハ315，49 席）',
    '先頭車（クハ315・49席）',
    'Lead car (KuHa 315, 49 seats)',
  ),
  lengthMm: LENGTH,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(350, 2400),
  decks: mainDeck(LENGTH),
  doors: doorPairs(DOORS, DOOR),
  windows: [...windowPairs([1325], 1100), ...windowPairs(BAYS, 3820)],
  seats: [
    ...longBench('end-left', 'top', 405, 4, true),
    ...longBench('end-left', 'bottom', 405, 4, true),
    ...bayBoth('bay-1', BAYS[0], 11),
    ...longBench('bay-2', 'top', BAYS[1] - (11 * SEAT) / 2, 11, false),
    ...longBench('bay-2', 'bottom', BAYS[1] - (11 * SEAT) / 2, 8, false),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 14650, y: 1948, length: 1380, width: 900 }),
    area('cab', 'cab', { x: 17550, y: 100, length: 2470, width: WIDTH - 200 }),
  ],
  aisles: [aisle(150, 17450, 950, 1078)],
  capacity: capacity(49, 139, [SPEC, MLIT, WIKI]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: text(
      `${NOTE.zh} クハ315 轮椅空间一侧扉间缩为 8 人（3,680 mm），合计 4+4+11+11+11+8=49 席，与公布定员一致。`,
      `${NOTE.ja} クハ315は車いすスペース側のドア間が8人掛け（3,680 mm）となり、計49席で公表定員と一致。`,
      `${NOTE.en} KuHa 315 narrows one bay to 8 seats (3,680 mm) beside the wheelchair space, totaling 49 seats.`,
    ),
  },
  sourceIds: [WIKI, SPEC, MLIT],
};

const MILD_CONDITION = text(
  '8 辆编组 2 号车弱冷房车（JR 东海在来线首次设置）',
  '8両編成の2号車（JR東海在来線初の弱冷房車）',
  'Car 2 mild air-conditioning on 8-car sets (first on JR Central conventional lines)',
);

export const JR_CENTRAL_315_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-central-315',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'JR東海315系電車',
        '8-car (0-series) and 4-car (3000-series) formations, dimensions and per-car capacities.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: SPEC,
        title: '315系 車両概要',
        publisher: 'JR東海',
        url: 'https://railway.jr-central.co.jp/315s/',
        notes: 'Official capacity figures, 460 mm seat width, accessible toilet in KuHa 314.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: MLIT,
        title: 'JR東海315系 形式図データ',
        publisher: '鉄道プレスネット（出典：国土交通省）',
        url: 'https://news.railway-pressnet.com/archives/36798',
        notes:
          'MLIT drawings: 20,100 × 2,978 mm, 1,300 mm doors, 11-seat bays, 4-seat ends, 8 priority seats per car.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: COOLING,
        title: '315系2号車 弱冷房車',
        publisher: '鉄道ホビダス',
        url: 'https://rail.hobidas.com/',
        notes: 'Confirms car 2 is designated mild air-conditioning on 8-car 315 series sets.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [car1, middle, carLeadRight],
  formations: [
    {
      id: '315-0-8car',
      names: text(
        '0 番台 8 节编组（中央本线）',
        '0番台 8両編成（中央本線）',
        '0 series, 8 cars (Chuo Line)',
      ),
      ends: {
        left: text('名古屋', '名古屋', 'Nagoya'),
        right: text('中津川', '中津川', 'Nakatsugawa'),
      },
      cars: [
        car(1, '315-kuha314', 'クハ314-0'),
        car(2, '315-middle', 'モハ315-500', {
          designations: [{ kind: 'mild-cooling', condition: MILD_CONDITION, sourceIds: [COOLING] }],
        }),
        car(3, '315-middle', 'モハ315-0'),
        car(4, '315-middle', 'サハ315-500'),
        car(5, '315-middle', 'サハ315-0'),
        car(6, '315-middle', 'モハ315-500'),
        car(7, '315-middle', 'モハ315-0'),
        car(8, '315-kuha315', 'クハ315-0'),
      ],
      published: { seats: 429, total: 1196 },
      note: null,
      sourceIds: [WIKI, SPEC, MLIT],
    },
    {
      id: '315-3000-4car',
      names: text('3000 番台 4 节编组', '3000番台 4両編成', '3000 series, 4 cars'),
      ends: {
        left: text('名古屋·热海', '名古屋・熱海', 'Nagoya / Atami'),
        right: text('龟山·武丰·静冈', '亀山・武豊・静岡', 'Kameyama / Taketoyo / Shizuoka'),
      },
      cars: [
        car(1, '315-kuha314', 'クハ314-3000'),
        car(2, '315-middle', 'モハ315-3500'),
        car(3, '315-middle', 'モハ315-3000'),
        car(4, '315-kuha315', 'クハ315-3000'),
      ],
      published: { seats: 205, total: 580 },
      note: text(
        '3000 番台 4 辆编组是否设置弱冷房车未直读官方资料，暂不标注。',
        '3000番台4両編成における弱冷房車設定は未確認のため記載なし。',
        'Mild air-conditioning designation on 4-car 3000-series sets was not confirmed and is omitted.',
      ),
      sourceIds: [WIKI, SPEC],
    },
  ],
  gaps: [
    {
      subject: text(
        'クハ314 厕所侧精确席数分配与 3000 番台弱冷房车',
        'クハ314細部配置と3000番台弱冷房車設定',
        'Detailed KuHa 314 seating split and 3000-series mild-cooling rule',
      ),
      reason: text(
        '未直读形式图全部细部标注（如厕所对面是否有单座或全留轮椅空间）；未确认 4 辆编组 3000 番台弱冷房车设置。',
        '形式図の細部（トイレ向かいの座席有無）および3000番台4両編成の弱冷房車有無は未確認。',
        'Full form-drawing details around the toilet in KuHa 314 and mild-cooling designation on 3000-series sets remain unconfirmed.',
      ),
      checked: [
        'https://railway.jr-central.co.jp/315s/',
        'https://news.railway-pressnet.com/archives/36798',
        'https://ja.wikipedia.org/wiki/JR東海315系電車',
      ],
    },
  ],
};
