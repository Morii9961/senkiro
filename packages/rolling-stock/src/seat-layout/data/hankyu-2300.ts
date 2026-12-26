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
  type SeatColumn,
  SQUARE_END,
  seatRows,
  text,
  wikipediaSource,
  windowPairs,
} from '../build.ts';
import type { CarLayout, CarSide, Formation, SeatLayoutBook, SeatRecord } from '../types.ts';
import { createHankyuPrivaceLayout, HANKYU_PRIVACE_LENGTH } from './hankyu-privace.ts';

const RETRIEVED = '2026-12-26';
const WIDTH = 2780;
const LENGTH = HANKYU_PRIVACE_LENGTH; // 18380 mm body length
const DOOR = 1300;
const DOOR_CENTRES = [3040, 9190, 15340] as const;
const BAYS = [6115, 12265] as const;
const PITCH = 910;
const SEAT_W = 450;

const CROSS_COLS: readonly SeatColumn[] = [
  { key: 'a', y: 130, width: 440 },
  { key: 'b', y: 570, width: 440 },
  { key: 'c', y: 1770, width: 440 },
  { key: 'd', y: 2210, width: 440 },
];

const WIKI = 'src-hankyu-2300-wiki';
const SPEC = 'src-hankyu-2300-official';
const PRIVACE_URL = 'src-hankyu-privace-official';
const WOMEN = 'src-hankyu-women-only';
const COOLING = 'src-hankyu-mild-cooling';
const PHOTO = 'src-hankyu-2300-photo';

function crossBay(id: string, centre: number): SeatRecord[] {
  const first = centre - (3 * PITCH) / 2;
  return [
    ...seatRows({
      columns: CROSS_COLS,
      rows: [1],
      idPrefix: `${id}-`,
      firstCentre: first,
      pitch: PITCH,
      seatLength: 580,
      numbered: false,
      form: 'transverse-fixed',
      facing: 'right',
      priority: null,
    }),
    ...seatRows({
      columns: CROSS_COLS,
      rows: [2, 3],
      idPrefix: `${id}-`,
      firstCentre: first + PITCH,
      pitch: PITCH,
      seatLength: 580,
      numbered: false,
      form: 'transverse-flip',
      facing: 'variable',
      priority: null,
    }),
    ...seatRows({
      columns: CROSS_COLS,
      rows: [4],
      idPrefix: `${id}-`,
      firstCentre: first + 3 * PITCH,
      pitch: PITCH,
      seatLength: 580,
      numbered: false,
      form: 'transverse-fixed',
      facing: 'left',
      priority: null,
    }),
  ];
}

function endBench(
  id: string,
  side: CarSide,
  x: number,
  count: number,
  priority: boolean | null,
): SeatRecord[] {
  return bench({
    id: `${id}-${side}`,
    side,
    x,
    count,
    seatWidth: SEAT_W,
    depth: 530,
    wall: 130,
    carWidth: WIDTH,
    priority,
  });
}

const GENERAL_NOTE = text(
  '阪急未公开发布 2300 系一般车逐车座席平面图。扉间 4 排 2+2 转换横排共 32 席；中间车两端全改为长座席（4×4=16 席，合计 48 席），先头车因驾驶室扩大 450 mm 且扩宽轮椅空间，驾驶室后不设座席、另一端为长座席 5 席（合计 37 席），与公布定员一致。2300 系新设洋红色横排优先席，具体哪几排未获官方图直证，图中优先席标为未详。',
  '阪急は2300系一般車の公式座席平面図を公表していない。ドア間4列2+2の転換クロス（32席）を基本に、中間車は車端をすべてロングシート（4×4=16席、計48席）、先頭車は運転室拡大のため直後の座席を廃止し連結面端にロングシート5席＋拡大車いすスペース（計37席）とし公表定員と一致させた。2300系ではクロスシートの優先席も導入されたが正確な列位置が未確認のため未詳とした。',
  'Hankyu does not publish floor plans for ordinary 2300 series cars. Based on 32 bay cross-seats (4 rows of 2+2), intermediate cars add four 4-seat end benches (48 total), while lead cars omit seats behind the enlarged cab and hold 5 longitudinal seats plus an enlarged wheelchair space at the gangway end (37 total), matching published counts. Exact priority seat locations (including the new magenta cross-seat priority rows) were not verified on a plan and are marked unknown.',
);

const middle: CarLayout = {
  id: 'hankyu-2300-middle',
  names: text('中间车（一般车）', '中間車（一般車）', 'Intermediate car (ordinary)'),
  lengthMm: LENGTH,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(LENGTH),
  doors: doorPairs(DOOR_CENTRES, DOOR),
  windows: [...windowPairs([1195, 17185], 1200), ...windowPairs(BAYS, 3800)],
  seats: [
    ...endBench('end-left', 'top', 295, 4, null),
    ...endBench('end-left', 'bottom', 295, 4, null),
    ...crossBay('bay-1', BAYS[0]),
    ...crossBay('bay-2', BAYS[1]),
    ...endBench('end-right', 'top', 16285, 4, null),
    ...endBench('end-right', 'bottom', 16285, 4, null),
  ],
  areas: [],
  aisles: [aisle(150, LENGTH - 150, 1080, 620)],
  capacity: capacity(48, 124, [WIKI, SPEC]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: GENERAL_NOTE,
  },
  sourceIds: [WIKI, SPEC, PHOTO],
};

const leadCar8: CarLayout = {
  id: 'hankyu-2300-lead-car8',
  names: text('先头车（8 号车，京都端）', '先頭車（8号車・京都方）', 'Lead car (Car 8, Kyoto end)'),
  lengthMm: LENGTH,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(400, 2200),
  decks: mainDeck(LENGTH),
  doors: doorPairs(DOOR_CENTRES, DOOR),
  windows: [...windowPairs([1195], 1200), ...windowPairs(BAYS, 3800)],
  seats: [
    ...endBench('end-left', 'top', 295, 3, null),
    ...endBench('end-left', 'bottom', 295, 2, null),
    ...crossBay('bay-1', BAYS[0]),
    ...crossBay('bay-2', BAYS[1]),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 1250, y: 1920, length: 950, width: 730 }),
    area('cab', 'cab', { x: 16250, y: 100, length: 2070, width: WIDTH - 200 }),
  ],
  aisles: [aisle(150, 16150, 1080, 620)],
  capacity: capacity(37, 112, [WIKI, SPEC]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: GENERAL_NOTE,
  },
  sourceIds: [WIKI, SPEC, PHOTO],
};

const privaceCar4 = createHankyuPrivaceLayout(
  'hankyu-2300-car4-privace',
  text('4 号车 PRiVACE（2350 形）', '4号車 PRiVACE（2350形）', 'Car 4 PRiVACE (2350 form)'),
  [PRIVACE_URL, WIKI],
);

const ENDS: Formation['ends'] = {
  left: text('大阪梅田', '大阪梅田', 'Osaka-Umeda'),
  right: text('京都河原町', '京都河原町', 'Kyoto-Kawaramachi'),
};

const WOMEN_CONDITION = text(
  '平日早晨通勤特急（土休日无）',
  '平日朝の通勤特急（土休日なし）',
  'Weekday morning Commuter Limited Express (not weekends/holidays)',
);

const MILD_CONDITION = text(
  '使用空调时，大阪梅田方起第 2 节',
  '冷房使用時（大阪梅田方から2両目）',
  'When air-conditioning is in use (2nd car from Osaka-Umeda)',
);

export const HANKYU_2300_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:hankyu-2300',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '阪急2300系電車_(2代)',
        'Formation table, dimensions, 37/48/40 seat counts and 112/124/41 total capacities.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: SPEC,
        title: '車両図鑑・2300系',
        publisher: '阪急電鉄',
        url: 'https://www.hankyu.co.jp/railfan/maroon/2300.html',
        notes: 'Body length 18,380 mm, body width 2,780 mm, semi-cross ordinary cars and PRiVACE.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PRIVACE_URL,
        title: 'PRiVACE（プライベース）車両案内・座席表',
        publisher: '阪急電鉄',
        url: 'https://www.hankyu.co.jp/privace/train/',
        notes: 'Official 2+1 40-seat PRiVACE map, 9A wheelchair-priority seat and amenity notices.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: WOMEN,
        title: '女性専用車両のご案内（京都本線）',
        publisher: '阪急電鉄',
        url: 'https://www.hankyu.co.jp/station/service/ladies_car.html',
        notes: 'Car 5 from Osaka-Umeda on weekday morning Commuter Limited Express trains.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: COOLING,
        title: '弱冷房車のご案内',
        publisher: '阪急電鉄',
        url: 'https://www.hankyu.co.jp/station/service/weak_ac.html',
        notes: 'Car 2 from Osaka-Umeda when air-conditioning is used.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'C#2800 側面写真 / 2351 外観 (RailFile / Commons)',
        publisher: 'RailFile.jp / Wikimedia Commons',
        url: 'https://railfile.jp/hankyu/car/2024/07/2800.html',
        sourceDate: '2024-07',
        notes:
          'Reference for 3-pane bay windows, 2-pane end windows and PRiVACE per-row windows. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    mirrorCar(
      leadCar8,
      'hankyu-2300-lead-car1',
      text('先头车（1 号车，大阪端）', '先頭車（1号車・大阪方）', 'Lead car (Car 1, Osaka end)'),
    ),
    middle,
    privaceCar4,
    leadCar8,
  ],
  formations: [
    {
      id: 'hankyu-2300-8car',
      names: text(
        '京都线特急 8 节编组（含 PRiVACE）',
        '京都線特急 8両編成（PRiVACE連結）',
        'Kyoto Line Limited Express, 8 cars (with PRiVACE)',
      ),
      ends: ENDS,
      cars: [
        car(1, 'hankyu-2300-lead-car1', '2300形'),
        car(2, 'hankyu-2300-middle', '2800形', {
          designations: [{ kind: 'mild-cooling', condition: MILD_CONDITION, sourceIds: [COOLING] }],
        }),
        car(3, 'hankyu-2300-middle', '2900形'),
        car(4, 'hankyu-2300-car4-privace', '2350形', {
          designations: [
            { kind: 'premium', condition: null, sourceIds: [PRIVACE_URL] },
            { kind: 'reserved', condition: null, sourceIds: [PRIVACE_URL] },
          ],
        }),
        car(5, 'hankyu-2300-middle', '2450形', {
          designations: [{ kind: 'women-only', condition: WOMEN_CONDITION, sourceIds: [WOMEN] }],
        }),
        car(6, 'hankyu-2300-middle', '2850形'),
        car(7, 'hankyu-2300-middle', '2950形'),
        car(8, 'hankyu-2300-lead-car8', '2400形'),
      ],
      published: { seats: 354, total: 885 },
      note: text(
        '本车系（2 代）全编组无卫生间；4 号车为收费座席指定车 PRiVACE。',
        '全編成トイレなし。4号車は有料座席指定車PRiVACE。',
        'No toilets in the train; car 4 is the paid reserved PRiVACE car.',
      ),
      sourceIds: [WIKI, SPEC, PRIVACE_URL],
    },
  ],
  gaps: [
    {
      subject: text(
        '一般车官方座席平面图与中间车轮椅空间位置',
        '一般車の公式座席図・中間車車いすスペース位置',
        'Official floor plans for ordinary cars and intermediate wheelchair-space positions',
      ),
      reason: text(
        '仅 4 号车 PRiVACE 有官方座席表；一般车未查得官方平面图，且不确定中间车轮椅空间是否为折起式长座或缩减固定座。',
        '公式座席表は4号車PRiVACEのみ。一般車の公式図はなく、中間車車いすスペースが跳ね上げ式か固定減席かも未確認。',
        'Only car 4 PRiVACE has an official seat map; ordinary car plans and whether intermediate wheelchair spaces fold or remove seats are unconfirmed.',
      ),
      checked: [
        'https://www.hankyu.co.jp/railfan/maroon/2300.html',
        'https://www.hankyu.co.jp/privace/train/',
        'https://ja.wikipedia.org/wiki/阪急2300系電車_(2代)',
      ],
    },
  ],
};
