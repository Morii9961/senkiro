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
} from '../build.ts';
import type { CarLayout, CarSide, Formation, SeatLayoutBook, SeatRecord } from '../types.ts';
import { createHankyuPrivaceLayout } from './hankyu-privace.ts';

const RETRIEVED = '2026-12-26';
const WIDTH = 2780;
const LENGTH = 18900;
const DOOR = 1300;
const DOOR_CENTRES = [3350, 9450, 15550] as const;
const BAYS = [6400, 12500] as const;
const PITCH = 910;
const SEAT_W = 450;

const CROSS_COLS: readonly SeatColumn[] = [
  { key: 'a', y: 130, width: 440 },
  { key: 'b', y: 570, width: 440 },
  { key: 'c', y: 1770, width: 440 },
  { key: 'd', y: 2210, width: 440 },
];

const WIKI = 'src-hankyu-9300-wiki';
const SPEC = 'src-hankyu-9300-official';
const PRIVACE_URL = 'src-hankyu-privace-official';
const WOMEN = 'src-hankyu-women-only';
const COOLING = 'src-hankyu-mild-cooling';
const PRIVACE_9304 = 'src-hankyu-9304f-railfile';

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

function endBoxSeats(id: string, left: number): SeatRecord[] {
  return [
    ...seatRows({
      columns: CROSS_COLS,
      rows: [1],
      idPrefix: `${id}-`,
      firstCentre: left + 550,
      pitch: PITCH,
      seatLength: 580,
      numbered: false,
      form: 'transverse-fixed',
      facing: 'right',
      priority: false,
    }),
    ...seatRows({
      columns: CROSS_COLS,
      rows: [2],
      idPrefix: `${id}-`,
      firstCentre: left + 1850,
      pitch: PITCH,
      seatLength: 580,
      numbered: false,
      form: 'transverse-fixed',
      facing: 'left',
      priority: false,
    }),
  ];
}

const FOLDING_NOTE = text(
  '部分车门旁设有收起式补助席，公开定员未计入，图上不画。',
  '一部ドア横に収納式の補助いすがあるが、公表定員には含まれず図には描かない。',
  'Folding auxiliary seats near doors are excluded from published counts and not drawn.',
);

const MIDDLE_NOTE = text(
  '阪急未公开发布 9300 系逐车座席图。扉间 4 排 2+2 横排（两端固定、中间 2 排可翻背）共 32 席；大阪端为面对面固定横排（8 席），京都端为长座席（7 席，含轮椅空间旁可收起长座），合计 47 席与公布定员一致。',
  '阪急は9300系の公式座席図を公表していない。ドア間4列2+2（両端固定・中2列転換）の32席に、大阪方の固定クロス8席、京都方のロングシート7席（車いすスペース含む）で計47席、公表定員と一致。',
  'Hankyu does not publish floor plans for the 9300 series. 32 cross-seats between doors (4 rows of 2+2, ends fixed and middle 2 rows flip-over), 8 fixed box seats at the Osaka end and 7 longitudinal seats at the Kyoto end (beside the wheelchair space) total 47, matching the published count.',
);

const LEAD_NOTE = text(
  '扉间 4 排 2+2（32 席），非驾驶室端长座席 8 席（4+4），驾驶室后一侧 3 席，合计 43 席与公布定员一致；车长暂取连结面全长 18.90 m，门中心与设备左右为推定，优先席具体排位未核实标为未详。',
  'ドア間4列2+2（32席）、連結面端ロングシート8席（4+4）、運転台後ろ3席で計43席、公表定員と一致。車長は連結面間18.90 m、ドア中心と設備左右は推定。優先席の正確な位置は未確認のため未詳とした。',
  '32 cross-seats between doors (4 rows of 2+2), 8 end longitudinal seats (4+4) and 3 behind the cab total 43, matching the published count. Uses 18.90 m coupled length; door centres and side placements are inferred and exact priority seat locations are marked unknown.',
);

const middle: CarLayout = {
  id: 'hankyu-9300-middle',
  names: text(
    '中间车（原半横排座）',
    '中間車（原セミクロス）',
    'Intermediate car (original semi-cross)',
  ),
  lengthMm: LENGTH,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(LENGTH),
  doors: doorPairs(DOOR_CENTRES, DOOR),
  windows: null,
  seats: [
    ...endBoxSeats('end-left', 150),
    ...crossBay('bay-1', BAYS[0]),
    ...crossBay('bay-2', BAYS[1]),
    ...endBench('end-right', 'top', 16450, 4, true),
    ...endBench('end-right', 'bottom', 16450, 3, true),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 17900, y: 2120, length: 850, width: 530 }),
  ],
  aisles: [aisle(150, LENGTH - 150, 1080, 620)],
  capacity: capacity(47, 130, [WIKI, SPEC], { note: FOLDING_NOTE }),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'not-found',
    note: MIDDLE_NOTE,
  },
  sourceIds: [WIKI, SPEC],
};

const leadCar8: CarLayout = {
  id: 'hankyu-9300-lead-car8',
  names: text('先头车（8 号车，京都端）', '先頭車（8号車・京都方）', 'Lead car (Car 8, Kyoto end)'),
  lengthMm: LENGTH,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: cabEnd(400, 2200),
  decks: mainDeck(LENGTH),
  doors: doorPairs(DOOR_CENTRES, DOOR),
  windows: null,
  seats: [
    ...endBench('end-left', 'top', 350, 4, null),
    ...endBench('end-left', 'bottom', 350, 4, null),
    ...crossBay('bay-1', BAYS[0]),
    ...crossBay('bay-2', BAYS[1]),
    ...endBench('cab-side', 'top', 16300, 3, null),
  ],
  areas: [area('cab', 'cab', { x: 17750, y: 100, length: 1090, width: WIDTH - 200 })],
  aisles: [aisle(150, 17650, 1080, 620)],
  capacity: capacity(43, 120, [WIKI, SPEC], { note: FOLDING_NOTE }),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'not-found',
    note: LEAD_NOTE,
  },
  sourceIds: [WIKI, SPEC],
};

const privace2359 = createHankyuPrivaceLayout(
  'hankyu-9300-privace-2359',
  text('4 号车 PRiVACE（C#2359）', '4号車 PRiVACE（C#2359）', 'Car 4 PRiVACE (C#2359)'),
  [PRIVACE_URL, PRIVACE_9304],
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

const commonCars = (fourthCar: ReturnType<typeof car>, codes: readonly string[]) => [
  car(1, 'hankyu-9300-lead-car1', codes[0] ?? null),
  car(2, 'hankyu-9300-middle', codes[1] ?? null, {
    designations: [{ kind: 'mild-cooling', condition: MILD_CONDITION, sourceIds: [COOLING] }],
  }),
  car(3, 'hankyu-9300-middle', codes[2] ?? null),
  fourthCar,
  car(5, 'hankyu-9300-middle', codes[4] ?? null, {
    designations: [{ kind: 'women-only', condition: WOMEN_CONDITION, sourceIds: [WOMEN] }],
  }),
  car(6, 'hankyu-9300-middle', codes[5] ?? null),
  car(7, 'hankyu-9300-middle', codes[6] ?? null),
  car(8, 'hankyu-9300-lead-car8', codes[7] ?? null),
];

export const HANKYU_9300_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:hankyu-9300',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        '阪急9300系電車',
        'Formation table, 43/47 seat counts (368 total, 1,020 total capacity), 4-row bay cross-seats, end box/longitudinal seats and auxiliary seats.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: SPEC,
        title: '車両図鑑・9300系',
        publisher: '阪急電鉄',
        url: 'https://www.hankyu.co.jp/railfan/maroon/9300.html',
        notes: 'Official description of semi-cross 9300 series seating.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PRIVACE_URL,
        title: 'PRiVACE（プライベース）車両案内・座席表',
        publisher: '阪急電鉄',
        url: 'https://www.hankyu.co.jp/privace/train/',
        notes:
          'Official PRiVACE 2+1 40-seat plan, 9A wheelchair priority seat and amenity notices.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PRIVACE_9304,
        title: '阪急 9304F 編成表（C#2359 組込）',
        publisher: 'RailFile.jp',
        url: 'https://railfile.jp/hankyu/formation/2024/07/9304f.html',
        sourceDate: '2024-07',
        notes: 'Confirms C#2359 PRiVACE inserted as car 4 in 9304F (replacing C#9884).',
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
  ],
  layouts: [
    mirrorCar(
      leadCar8,
      'hankyu-9300-lead-car1',
      text('先头车（1 号车，大阪端）', '先頭車（1号車・大阪方）', 'Lead car (Car 1, Osaka end)'),
    ),
    middle,
    privace2359,
    leadCar8,
  ],
  formations: [
    {
      id: 'hankyu-9300-original-8car',
      names: text('原半横排座 8 节编组', '原セミクロス 8両編成', 'Original semi-cross, 8 cars'),
      ends: ENDS,
      cars: commonCars(car(4, 'hankyu-9300-middle', '9880形'), [
        '9300形',
        '9850形',
        '9870形',
        '9880形',
        '9890形',
        '9860形',
        '9800形',
        '9400形',
      ]),
      published: { seats: 368, total: 1020 },
      note: null,
      sourceIds: [WIKI, SPEC],
    },
    {
      id: 'hankyu-9300-privace-8car',
      names: text(
        'PRiVACE 连结 8 节编组（如 9304F）',
        'PRiVACE連結 8両編成（9304F等）',
        'With PRiVACE car (e.g. 9304F), 8 cars',
      ),
      ends: ENDS,
      cars: commonCars(
        car(4, 'hankyu-9300-privace-2359', 'C#2359', {
          designations: [
            { kind: 'premium', condition: null, sourceIds: [PRIVACE_URL] },
            { kind: 'reserved', condition: null, sourceIds: [PRIVACE_URL] },
          ],
        }),
        ['9304', '9854', '9874', '2359', '9894', '9864', '9804', '9404'],
      ),
      published: { seats: 361, total: 931 },
      note: text(
        '以 9304F 为例，4 号车由原 9884 替换为 2350 形 PRiVACE 车（C#2359，40 席）。',
        '9304Fを例に、4号車を元の9884から2350形PRiVACE車両（C#2359・40席）へ差し替えた編成。',
        'Shown as set 9304F, where car 4 replaces original C#9884 with PRiVACE car C#2359 (40 seats).',
      ),
      sourceIds: [WIKI, SPEC, PRIVACE_URL, PRIVACE_9304],
    },
  ],
  gaps: [
    {
      subject: text(
        '9300 系长座席改造编成与官方车门/车窗图',
        'ロングシート化改造編成・公式ドア/窓寸法',
        'Long-seat-converted sets and official door/window drawings',
      ),
      reason: text(
        '9300 系近年部分编成实施全长座席化改造，改造后逐车席位图未查得官方资料，本图仅覆盖原半横排座编成与 PRiVACE 编入形态；车窗与精确门心坐标未查到官方图。',
        '近年一部編成でロングシート化改造が進んでいるが公式座席図は未確認のため、原セミクロス編成とPRiVACE連結編成のみ収録。窓・ドア中心寸法も公式図未確認。',
        'Recent conversions of some sets to full longitudinal seating lack official floor plans and are omitted; window and exact door-centre drawings were not found.',
      ),
      checked: [
        'https://www.hankyu.co.jp/railfan/maroon/9300.html',
        'https://www.hankyu.co.jp/privace/train/',
        'https://ja.wikipedia.org/wiki/阪急9300系電車',
      ],
    },
  ],
};
