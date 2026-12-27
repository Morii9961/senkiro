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
import type { CarLayout, CarSide, SeatLayoutBook, SeatRecord } from '../types.ts';

const RETRIEVED = '2026-12-26';
const WIDTH = 2800;
const MIDDLE = 18000;
const LEAD = 18200;
const SEAT = 470;
const DOOR = 1300;
const DEPTH = 540;
const WALL = 130;

const MIDDLE_DOORS = [2250, 6750, 11250, 15750] as const;
const MIDDLE_BAY_STARTS = [2900, 7400, 11900] as const;
const LEAD_DOORS = [2450, 6950, 11450, 15950] as const;

const WIKI = 'src-om400-wiki';
const PDF = 'src-om400-aluminum-pdf';
const NANIWA = 'src-om400-naniwa';
const COOLING = 'src-om400-mild-cooling';
const PHOTO = 'src-om400-commons';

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

function bayLong(id: string, bayStart: number): SeatRecord[] {
  // Offset slightly leaving standing buffer ("ゆとりスペース") next to the door.
  const x = bayStart + 200;
  return [...longBench(id, 'top', x, 5, false), ...longBench(id, 'bottom', x, 5, false)];
}

const CROSS_TOP: readonly SeatColumn[] = [{ key: 'a', y: 130, width: 540 }];
const CROSS_BOTTOM: readonly SeatColumn[] = [{ key: 'b', y: 2130, width: 540 }];

const CROSS_NOTE = text(
  '依据大阪市高速电气轨道《新型車両400系の概要》PDF（2023-09-27）：4 号车（408 形）3 处扉间两侧各设 3 席固定 1 人横座（共 18 席，左右两排朝向相反）；长田端两侧为 3 人蓝色优先席（6 席），梦洲端一侧为 3 人绿色长座、对侧为轮椅空间。合计 27 席与公布定员一致。',
  '大阪市高速電気軌道「新型車両400系の概要」PDF（2023-09-27）による。4号車（408形）は3つのドア間に左右各3席の固定1人掛けクロスシート（計18席、左右で向きが反対）、長田方に青色の3人優先席×2（6席）、夢洲方に緑色の3人ロングシート（3席）と車いすスペースを備え、計27席で公表値と一致。',
  'Per Osaka Metro overview PDF (2023-09-27): car 4 (408 form) has 3 bays × 2 sides × 3 fixed single cross-seats (18 seats, opposite sides facing opposite directions), two 3-seat blue priority benches at the Nagata end (6) and one 3-seat green bench opposite the wheelchair space at the Yumeshima end (3), totaling 27 seats.',
);

const LONG_NOTE = text(
  '扉间 5 人长座（座宽 470 mm，门旁留约 500 mm 站立缓冲）、车端 3 人（优先席侧蓝色）、每车设轮椅/婴儿车空间。中间车（401/402/403 形）共 39 席与公布定员一致；车门宽度未见公开值，暂按 1,300 mm 推定，车体宽暂取维基百科 2,800 mm（爱好者站记 2,878–2,880 mm）。',
  'ドア間5人掛け（座幅470 mm、ドア横にゆとりスペース）、車端3人掛け（優先席は青系）、全車フリースペース配置。中間車（401・402・403形）は計39席で公表値と一致。ドア幅は未確認のため1,300 mm推定、車幅はウィキペディアの2,800 mm（別資料に2,878〜2,880 mm説あり）を採用。',
  '5-seat bay benches (470 mm pitch with door-side standing buffer), 3-seat ends (priority benches in blue) and a wheelchair/stroller space per car. Intermediate cars total 39 seats, matching published counts. Door width is inferred at 1,300 mm; body width uses 2,800 mm (fan sites list 2,878–2,880 mm).',
);

const middleLong: CarLayout = {
  id: 'om400-middle-long',
  names: text('中间车（长座席）', '中間車（ロングシート）', 'Intermediate car (longitudinal)'),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: [...windowPairs([800, 17200], 950), ...windowPairs([4500, 9000, 13500], 2400)],
  seats: [
    ...longBench('end-left', 'top', 100, 3, true),
    ...longBench('end-left', 'bottom', 100, 3, true),
    ...bayLong('bay-1', MIDDLE_BAY_STARTS[0]),
    ...bayLong('bay-2', MIDDLE_BAY_STARTS[1]),
    ...bayLong('bay-3', MIDDLE_BAY_STARTS[2]),
    ...longBench('end-right', 'top', 16490, 3, false),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 16500, y: 1870, length: 1400, width: 800 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 1020, 760)],
  capacity: capacity(39, 139, [NANIWA]),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: LONG_NOTE,
  },
  sourceIds: [WIKI, PDF, NANIWA, PHOTO],
};

const crossCar4: CarLayout = {
  id: 'om400-car4-cross',
  names: text(
    '4 号车（408 形，1+1 固定横排席）',
    '4号車（408形・1+1固定クロスシート）',
    'Car 4 (408 form, 1+1 fixed cross-seats)',
  ),
  lengthMm: MIDDLE,
  widthMm: WIDTH,
  leftEnd: SQUARE_END,
  rightEnd: SQUARE_END,
  decks: mainDeck(MIDDLE),
  doors: doorPairs(MIDDLE_DOORS, DOOR),
  windows: [...windowPairs([800, 17200], 950), ...windowPairs([4500, 9000, 13500], 2400)],
  seats: [
    ...longBench('end-left', 'top', 100, 3, true),
    ...longBench('end-left', 'bottom', 100, 3, true),
    ...[4500, 9000, 13500].flatMap((centre, idx) => [
      ...seatRows({
        columns: CROSS_TOP,
        rows: [1, 2, 3],
        idPrefix: `bay-${idx + 1}-top-`,
        firstCentre: centre - 980,
        pitch: 980,
        seatLength: 620,
        numbered: false,
        form: 'transverse-fixed',
        facing: 'left',
        priority: false,
      }),
      ...seatRows({
        columns: CROSS_BOTTOM,
        rows: [1, 2, 3],
        idPrefix: `bay-${idx + 1}-bottom-`,
        firstCentre: centre - 980,
        pitch: 980,
        seatLength: 620,
        numbered: false,
        form: 'transverse-fixed',
        facing: 'right',
        priority: false,
      }),
    ]),
    ...longBench('end-right', 'top', 16490, 3, false),
  ],
  areas: [
    area('wheelchair-space', 'wheelchair-space', { x: 16500, y: 1870, length: 1400, width: 800 }),
  ],
  aisles: [aisle(150, MIDDLE - 150, 1020, 760)],
  capacity: capacity(27, 140, [PDF, NANIWA]),
  evidence: {
    arrangement: 'official-diagram',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: CROSS_NOTE,
  },
  sourceIds: [PDF, WIKI, NANIWA, PHOTO],
};

/** Lead car (409/406): published 27 seats; drawn 26 with transparent difference explanation. */
const leadCar1: CarLayout = {
  id: 'om400-lead-car1',
  names: text(
    '先头车（长田端 409 形）',
    '先頭車（長田方 409形）',
    'Lead car (Nagata end, 409 form)',
  ),
  lengthMm: LEAD,
  widthMm: WIDTH,
  leftEnd: cabEnd(500, 1800),
  rightEnd: SQUARE_END,
  decks: mainDeck(LEAD),
  doors: doorPairs(LEAD_DOORS, DOOR),
  windows: [...windowPairs([17400], 950), ...windowPairs([4700, 9200, 13700], 2400)],
  seats: [
    ...bayLong('bay-2', 7600),
    ...bayLong('bay-3', 12100),
    ...longBench('end-right', 'top', 16700, 3, null),
    ...longBench('end-right', 'bottom', 16700, 3, null),
  ],
  areas: [
    area('cab', 'cab', { x: 80, y: 100, length: 1640, width: WIDTH - 200 }),
    area(
      'utility-space',
      'service',
      { x: 3250, y: 130, length: 1450, width: 760 },
      {
        note: text(
          '设备柜与带 USB 供电端口的吧台式自由空间。',
          '機器室およびUSBポート付きカウンターを備えたユーティリティスペース。',
          'Equipment cabinet and utility space with USB-equipped counter.',
        ),
      },
    ),
    area('wheelchair-space', 'wheelchair-space', { x: 3250, y: 1870, length: 1600, width: 800 }),
  ],
  aisles: [aisle(1800, LEAD - 150, 1020, 760)],
  capacity: capacity(27, 125, [NANIWA], {
    difference: {
      published: 27,
      drawn: 26,
      reason: text(
        '公开铭牌与资料记先头车（406/409 形）定员 125（座席 27），但未逐段列出驾驶室后各扉间的精确座数（已知设有机器室/USB 吧台与扉间轮椅空间）。按标准 5 人扉间×2 段（20 席）与连结端 3+3（6 席）排布为 26 席，与公布值差 1 席，不臆造单席补数。',
        '銘板・資料では先頭車（406・409形）は定員125（座席27）だが、運転台後ろの扉間配置（機器室・USBカウンター・車いすスペース）の正確な席数内訳は未公開。5人掛け×2か所（20席）＋連結端3+3（6席）で26席となり、公表値と1席差がある。',
        'Published car-end plates list 125 capacity (27 seats) for lead cars (406/409), but the exact per-bay breakdown around the equipment room, USB counter and bay wheelchair space is unpublished. Standard 5-seat bays (20) plus 3+3 end benches (6) give 26 seats (1 short of published 27); no single filler seat is invented.',
      ),
    },
  }),
  evidence: {
    arrangement: 'inferred',
    numbering: 'none',
    geometry: 'inferred',
    windows: 'photo',
    note: LONG_NOTE,
  },
  sourceIds: [WIKI, PDF, NANIWA, PHOTO],
};

const MILD_CONDITION = text(
  '中央线 2 号车弱冷房车',
  '中央線 2号車 弱冷房車',
  'Car 2 mild air-conditioning on the Chuo Line',
);

export const OSAKA_METRO_400_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:osaka-metro-400',
  sources: [
    {
      ...wikipediaSource(
        WIKI,
        'Osaka Metro400系電車',
        '6-car formation (409-402-403-408-401-406), dimensions (18,200/18,000 × 2,800 mm) and 470 mm seat width.',
      ),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PDF,
        title: '新型車両400系の概要（2023-09-27）',
        publisher: '大阪市高速電気軌道（日本アルミニウム協会資料）',
        url: 'https://www.aluminum.or.jp/railway_vehicle/meeting/20/files/20_02.pdf',
        sourceDate: '2023-09-27',
        notes:
          'Confirms car ordering and car 4 (408) fixed 1+1 cross-seat layout (18 cross + 9 long = 27 seats).',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: NANIWA,
        title: 'Osaka Metro 400系 車両解説・編成表',
        publisher: 'なにわの地下鉄',
        url: 'https://naniwa-subway.net/car/400/series400.html',
        notes:
          'Per-car capacity matching car-end plate photos: 406/409 = 125(27), 401/402/403 = 139(39), 408 = 140(27); 500 mm standing buffer.',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: COOLING,
        title: '中央線 弱冷房車（2号車）参考',
        publisher: 'railfromokayama2.com',
        url: 'https://railfromokayama2.com/',
        notes:
          'Secondary reference noting car 2 is mild air-conditioning on Osaka Metro Chuo Line (official Osaka Metro site returned HTTP 403).',
      }),
      retrievedAt: RETRIEVED,
    },
    {
      ...factSource({
        id: PHOTO,
        title: 'Osaka Metro 400 interior / cross-seat / priority-seat photos (Commons)',
        publisher: 'Wikimedia Commons (MaedaAkihiko)',
        url: 'https://commons.wikimedia.org/wiki/File:Osaka-Metro_Series400-408-07_Cross-seat.jpg',
        notes:
          'Reference for single fixed cross-seats, blue priority benches, green 5-seat benches and window spacing. Not redistributed.',
      }),
      retrievedAt: RETRIEVED,
    },
  ],
  layouts: [
    leadCar1,
    middleLong,
    crossCar4,
    mirrorCar(
      leadCar1,
      'om400-lead-car6',
      text(
        '先头车（梦洲端 406 形）',
        '先頭車（夢洲方 406形）',
        'Lead car (Yumeshima end, 406 form)',
      ),
    ),
  ],
  formations: [
    {
      id: 'om400-6car',
      names: text('中央线 6 节编组', '中央線 6両編成', 'Chuo Line, 6 cars'),
      ends: {
        left: text(
          '长田·学研奈良登美丘',
          '長田・学研奈良登美ヶ丘',
          'Nagata / Gakken-Nara-Tomigaoka',
        ),
        right: text('宇宙广场·梦洲', 'コスモスクエア・夢洲', 'Cosmosquare / Yumeshima'),
      },
      cars: [
        car(1, 'om400-lead-car1', '409形'),
        car(2, 'om400-middle-long', '402形', {
          designations: [{ kind: 'mild-cooling', condition: MILD_CONDITION, sourceIds: [COOLING] }],
        }),
        car(3, 'om400-middle-long', '403形'),
        car(4, 'om400-car4-cross', '408形'),
        car(5, 'om400-middle-long', '401形'),
        car(6, 'om400-lead-car6', '406形'),
      ],
      published: { seats: 198, total: 807 },
      note: text(
        '第三轨 750 V 供电，全编组无卫生间。车门配色区分用途：一般门绿色、优先席/轮椅附近蓝色、4 号车（横排席）灰色。',
        '第三軌条方式、全車両トイレなし。ドア色で用途を区別（一般：緑、優先席・車いす付近：青、4号車クロス：灰）。',
        'Third-rail EMU with no toilets. Door colours denote use: green (ordinary), blue (priority/wheelchair), grey (car 4 cross-seats).',
      ),
      sourceIds: [WIKI, PDF, NANIWA],
    },
  ],
  gaps: [
    {
      subject: text(
        '先头车精确座席内訳、门宽及官方弱冷房车页',
        '先頭車の正確な席数内訳・ドア幅・弱冷房車公式ページ',
        'Lead-car seat breakdown, door width and official mild-cooling page',
      ),
      reason: text(
        'Osaka Metro 官网在当前环境返回 HTTP 403；先头车 27 席之精确逐段分布与车门宽度暂未查得官方尺寸图。',
        'Osaka Metro公式サイトはHTTP 403のため未閲覧。先頭車27席の正確な内訳とドア幅の公式図面は未確認。',
        'The official Osaka Metro site returned HTTP 403; exact 27-seat breakdown for lead cars and official door width drawings remain unconfirmed.',
      ),
      checked: [
        'https://www.aluminum.or.jp/railway_vehicle/meeting/20/files/20_02.pdf',
        'https://naniwa-subway.net/car/400/series400.html',
        'https://ja.wikipedia.org/wiki/Osaka_Metro400系電車',
        'https://subway.osakametro.co.jp/ (HTTP 403)',
      ],
    },
  ],
};
