import {
  aisle,
  area,
  cabEnd,
  capacity,
  car,
  doorPairs,
  factSource,
  mainDeck,
  mirrorAreas,
  type SeatColumn,
  SQUARE_END,
  seatRows,
  sequence,
  text,
  wikipediaSource,
} from '../build.ts';
import type {
  AreaKind,
  AreaRecord,
  CarDesignation,
  CarLayout,
  Formation,
  SeatLayoutBook,
} from '../types.ts';

const WIDTH = 2790;
const LEAD = 21350;
const MIDDLE = 20000;

const FAQ = 'src-kintetsu-faq';
const WIKI = 'src-kintetsu-wikipedia';
const NUMBERS = 'src-kintetsu-premium-numbers';
const WHEELCHAIR = 'src-kintetsu-wheelchair';
const LEAF = 'src-kintetsu-hinotori-leaf';
const WHEELCHAIR_QA = 'src-kintetsu-31d-ref';
const WHEELCHAIR_PHOTOS = 'src-kintetsu-commons-80300';

const PREMIUM: readonly SeatColumn[] = [
  { key: 'A', y: 130, width: 600 },
  { key: 'B', y: 1460, width: 600 },
  { key: 'C', y: 2060, width: 600 },
];
const REGULAR: readonly SeatColumn[] = [
  { key: 'a', y: 130, width: 500 },
  { key: 'b', y: 630, width: 500 },
  { key: 'c', y: 1660, width: 500 },
  { key: 'd', y: 2160, width: 500 },
];

const PLACE_NOTE = {
  zh: '设备只确认在这一端，具体前后左右为示意。',
  ja: '設備はこの端にあることのみ確認でき、細かな位置は目安。',
  en: 'Facilities are known to be at this end; their exact places are indicative.',
};

/** Facilities at the left end, on both sides of the door. */
function endAreas(kinds: readonly AreaKind[], from: number, to: number): AreaRecord[] {
  const half = Math.ceil(kinds.length / 2);
  return [kinds.slice(0, half), kinds.slice(half)].flatMap((row, rowIndex) => {
    const length = (to - from) / Math.max(row.length, 1);
    return row.map((kind, index) =>
      area(`${kind}-${rowIndex}-${index}`, kind, {
        x: from + index * length,
        y: rowIndex === 0 ? 130 : 1760,
        length: length - 40,
        width: 900,
      }),
    );
  });
}

function premiumCar(cab: 'left' | 'right'): CarLayout {
  const isLeft = cab === 'left';
  // Row 7 is always towards Nagoya, row 1 towards Osaka.
  const firstCentre = isLeft ? 4600 : LEAD - 4600 - 6 * 1300;
  const facilities = endAreas(['toilet', 'washroom', 'cafe', 'luggage'], 3300, 7200);
  const nose = cabEnd(1800, 1700);
  return {
    id: isLeft ? 'kintetsu-80000-premium-nagoya' : 'kintetsu-80000-premium-osaka',
    names: isLeft
      ? text('高级车厢（名古屋端）', 'プレミアム車両（名古屋方）', 'Premium car, Nagoya end')
      : text('高级车厢（大阪端）', 'プレミアム車両（大阪方）', 'Premium car, Osaka end'),
    lengthMm: LEAD,
    widthMm: WIDTH,
    leftEnd: isLeft ? nose : SQUARE_END,
    rightEnd: isLeft ? SQUARE_END : nose,
    decks: mainDeck(LEAD),
    doors: doorPairs([isLeft ? LEAD - 2400 : 2400], 900),
    windows: null,
    seats: seatRows({
      columns: PREMIUM,
      rows: sequence(7, 1),
      firstCentre,
      pitch: 1300,
      seatLength: 900,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: 'premium',
      priority: null,
    }),
    areas: [
      ...(isLeft ? mirrorAreas(facilities, LEAD) : facilities),
      area('cab', 'cab', {
        x: isLeft ? 60 : LEAD - 3360,
        y: 100,
        length: 3300,
        width: WIDTH - 200,
      }),
    ],
    aisles: [aisle(firstCentre - 500, firstCentre + 6 * 1300 + 500, 780, 640)],
    capacity: capacity(21, 21, [WIKI]),
    evidence: {
      arrangement: 'official-diagram',
      numbering: 'official',
      geometry: 'inferred',
      windows: 'not-found',
      note: text(
        `排数、2+1 排法和席号取自近铁官方订票画面（经博客截图查看）。${PLACE_NOTE.zh}毫米位置按排距 1,300 mm 推定。`,
        `列数・2+1配置・席番は近鉄の公式予約画面による（ブログ掲載の画面で確認）。${PLACE_NOTE.ja}寸法は座席間隔1,300 mmから推定。`,
        `Rows, 2+1 seating and numbers come from Kintetsu's own booking screen, seen as a screenshot on a blog. ${PLACE_NOTE.en} Positions are inferred from the 1,300 mm pitch.`,
      ),
    },
    sourceIds: [WIKI, NUMBERS, FAQ],
  };
}

interface RegularInput {
  id: string;
  names: CarLayout['names'];
  rows: number;
  /** Facilities at the Nagoya end, between the door and the seats. */
  facilities: readonly AreaKind[];
}

function regularCar(input: RegularInput): CarLayout {
  const last = 19000;
  const firstCentre = last - (input.rows - 1) * 1160;
  return {
    id: input.id,
    names: input.names,
    lengthMm: MIDDLE,
    widthMm: WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: mainDeck(MIDDLE),
    doors: doorPairs([1000], 900),
    windows: null,
    seats: seatRows({
      columns: REGULAR,
      rows: sequence(1, input.rows),
      idPrefix: 'row-',
      firstCentre,
      pitch: 1160,
      seatLength: 850,
      numbered: false,
      form: 'transverse-rotating',
      facing: 'variable',
      priority: null,
    }),
    areas: endAreas(input.facilities, 1650, firstCentre - 600),
    aisles: [aisle(firstCentre - 500, last + 500, 1130, 530)],
    capacity: capacity(input.rows * 4, input.rows * 4, [WIKI]),
    evidence: {
      arrangement: 'inferred',
      numbering: 'not-found',
      geometry: 'inferred',
      windows: 'not-found',
      note: text(
        `2+2 排法出自近铁官方问答，排数由公布的定员除以 4 得出。车上有席号，但没有查到官方席位图，所以不写。${PLACE_NOTE.zh}`,
        `2+2配置は近鉄の公式FAQ、列数は公表定員を4で割って求めた。席番はあるが公式の座席図を確認できず、記していない。${PLACE_NOTE.ja}`,
        `The 2+2 seating is from Kintetsu's FAQ and the number of rows is the published capacity divided by four. The car has seat numbers, but no official seat map was found, so none are given. ${PLACE_NOTE.en}`,
      ),
    },
    sourceIds: [WIKI, FAQ],
  };
}

const STANDARD = 'kintetsu-80000-regular-52';
const VENDING = 'kintetsu-80000-regular-52-vending';
const WHEELCHAIR_41 = 'kintetsu-80000-wheelchair-41';

/**
 * Sa80300 (car 4 in 6-car sets, car 6 in 8-car sets): 41 seats from the 2026 official leaflet.
 * Nagoya end (`left`): C/D side has urinal/toilet + accessible toilet, A/B side washroom + luggage.
 * Cabin: 10 rows of 2+2 toward Osaka (40 seats) plus one wheelchair-priority single seat on the D
 * side (row 11) across from the open wheelchair space on the A/B side.
 */
function wheelchairRegularCar(): CarLayout {
  const last = 19000;
  const firstCentre = last - 10 * 1160; // 7400 (row 11 toward Nagoya)
  const tenRowsStart = last - 9 * 1160; // 8560 (rows 1..10 toward Osaka)
  const singleRow = seatRows({
    columns: REGULAR.slice(3),
    rows: [11],
    idPrefix: 'row-',
    firstCentre,
    pitch: 1160,
    seatLength: 850,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    priority: null,
  }).map((item) => ({
    ...item,
    tags: ['wheelchair-priority'] as const,
    note: text(
      '轮椅无障碍区域旁的 1 人席，供轮椅乘客及同行者优先使用。第三方无障碍记录和问答称售票号常编为 31D，但未在「火鸟」官方订票画面直证，故不写席号。',
      '車いすスペース付近の1人席（車いす利用者と介助者優先）。第三者のバリアフリー記録やQ&Aでは31Dと案内される例があるが、「ひのとり」公式予約画面で直接確認していないため席番は記さない。',
      'Single seat beside the wheelchair space, offered first to wheelchair users and companions. Third-party accessibility reports and Q&A mention ticket number 31D, but this was not directly verified on the official Hinotori booking screen, so no seat number is shown.',
    ),
  }));
  const standardRows = seatRows({
    columns: REGULAR,
    rows: sequence(1, 10),
    idPrefix: 'row-',
    firstCentre: tenRowsStart,
    pitch: 1160,
    seatLength: 850,
    numbered: false,
    form: 'transverse-rotating',
    facing: 'variable',
    priority: null,
  });
  return {
    id: WHEELCHAIR_41,
    names: text(
      '普通车厢（41 席，无障碍车厢）',
      'レギュラー車両（座席41、車いす対応）',
      'Regular car (41 seats, accessible)',
    ),
    lengthMm: MIDDLE,
    widthMm: WIDTH,
    leftEnd: SQUARE_END,
    rightEnd: SQUARE_END,
    decks: mainDeck(MIDDLE),
    doors: doorPairs([1000], 900),
    windows: null,
    seats: [...singleRow, ...standardRows],
    areas: [
      // Nagoya end deck (`left`): A/B side washroom + luggage, C/D side toilet + accessible toilet.
      area('washroom-top', 'washroom', { x: 1650, y: 130, length: 1450, width: 900 }),
      area('luggage-top', 'luggage', { x: 3200, y: 130, length: 1700, width: 900 }),
      area('toilet-bottom', 'toilet', { x: 1650, y: 1760, length: 1200, width: 900 }),
      area('accessible-toilet-bottom', 'accessible-toilet', {
        x: 2950,
        y: 1760,
        length: 2300,
        width: 900,
      }),
      area(
        'wheelchair-space',
        'wheelchair-space',
        { x: firstCentre - 520, y: 130, length: 1040, width: 980 },
        {
          note: text(
            '官方宣传册记定员 41（含轮椅席 2 名）：A/B 侧留出轮椅停放空间，对面 D 侧为 1 人席；轮椅空间与单人席相对位置依官方平面图与车内实拍，毫米数按排距 1,160 mm 推定。',
            '公式リーフレットで定員41（車いす対応含む）。A・B側が車いすスペース、向かいのD側が1人席。配置関係は公式平面図と車内写真により、寸法は座席間隔1,160 mmから推定。',
            'The official leaflet lists capacity 41 (including wheelchair accommodation). An open wheelchair space sits on the A/B side opposite the single seat on the D side; arrangement follows the official leaflet and interior photos, and millimetre positions are inferred from the 1,160 mm pitch.',
          ),
        },
      ),
    ],
    aisles: [aisle(firstCentre - 500, last + 500, 1130, 530)],
    capacity: capacity(41, 41, [WIKI, LEAF]),
    evidence: {
      arrangement: 'official-diagram',
      numbering: 'not-found',
      geometry: 'inferred',
      windows: 'not-found',
      note: text(
        '依据近铁 2026 年「火鸟」官方宣传册 PDF 平面配置图与 Commons 车内实拍补齐：名古屋端设洗手台、行李处、普通厕所与多功能无障碍厕所；客室靠大阪端为 10 排 2+2（40 席），靠名古屋端第 11 排 D 侧为 1 人席、对面 A/B 侧为轮椅空间，合计 41 席。第三方资料提及轮椅单人席号常编为 31D，因未在官方订票画面直证，本图不标席号；毫米坐标按排距 1,160 mm 推定。',
        '近鉄「ひのとり」公式リーフレットPDF（2026年版）の車内配置図とCommons車内写真に基づき補完。名古屋方に洗面所・荷物置場・トイレ・多目的トイレを配置し、大阪方の10列2+2（40席）と名古屋方11列目D側の1人席（向かいA・B側は車いすスペース）で計41席。第三者資料で31Dとの言及があるが、公式予約画面で未確認のため席番は非表示。寸法は1,160 mm間隔から推定。',
        "Completed from Kintetsu's 2026 official Hinotori leaflet PDF floor plan and Commons interior photos: washroom, luggage rack, toilet and accessible toilet at the Nagoya end; 10 rows of 2+2 toward Osaka (40 seats) plus 1 single seat on the D side across from the wheelchair space on the A/B side (41 seats total). Third-party notes mention ticket number 31D, omitted here because it was not directly verified on the official booking screen. Positions are inferred from the 1,160 mm pitch.",
      ),
    },
    sourceIds: [WIKI, LEAF, WHEELCHAIR, WHEELCHAIR_PHOTOS, WHEELCHAIR_QA],
  };
}

const layouts: readonly CarLayout[] = [
  premiumCar('left'),
  regularCar({
    id: STANDARD,
    names: text(
      '普通车厢（52 席，带休息凳）',
      'レギュラー車両（座席52、ベンチつき）',
      'Regular car (52 seats, bench)',
    ),
    rows: 13,
    facilities: ['bench', 'luggage'],
  }),
  regularCar({
    id: VENDING,
    names: text(
      '普通车厢（52 席，带自动售货机）',
      'レギュラー車両（座席52、自動販売機つき）',
      'Regular car (52 seats, vending machine)',
    ),
    rows: 13,
    facilities: ['service', 'luggage'],
  }),
  wheelchairRegularCar(),
  regularCar({
    id: 'kintetsu-80000-regular-48',
    names: text('普通车厢（48 席）', 'レギュラー車両（座席48）', 'Regular car (48 seats)'),
    rows: 12,
    facilities: ['bench', 'luggage'],
  }),
  regularCar({
    id: 'kintetsu-80000-regular-40',
    names: text('普通车厢（40 席）', 'レギュラー車両（座席40）', 'Regular car (40 seats)'),
    rows: 10,
    facilities: ['toilet', 'washroom', 'luggage'],
  }),
  premiumCar('right'),
];

const RESERVED: CarDesignation = { kind: 'reserved', condition: null, sourceIds: [FAQ] };
const PREMIUM_USE: readonly CarDesignation[] = [
  { kind: 'premium', condition: null, sourceIds: [FAQ, WIKI] },
  RESERVED,
];

const ENDS: Formation['ends'] = {
  left: text('近铁名古屋·近铁奈良', '近鉄名古屋・近鉄奈良', 'Kintetsu-Nagoya / Kintetsu-Nara'),
  right: text('大阪难波', '大阪難波', 'Osaka-Namba'),
};

const regular = (carNo: number, layoutId: string, modelCode: string) =>
  car(carNo, layoutId, modelCode, { designations: [RESERVED] });

export const KINTETSU_80000_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:kintetsu-80000',
  sources: [
    factSource({
      id: FAQ,
      title: '「ひのとり」の座席配置や、プレミアムシート・レギュラーシート（よくあるご質問）',
      publisher: '近畿日本鉄道',
      url: 'https://kintetsu-faq.dga.jp/faq_detail.html?id=1043',
      notes: 'Premium cars seat 2+1, regular cars 2+2. All seats reserved.',
    }),
    wikipediaSource(
      WIKI,
      '近鉄80000系電車',
      'Formation, capacity by car, facilities, dimensions, 1,300 and 1,160 mm pitch.',
    ),
    factSource({
      id: NUMBERS,
      title:
        '近鉄特急ひのとりプレミアムシートの料金や座席表・乗ってみた感想・レギュラーとの違いを解説',
      publisher: '電車のしおり',
      url: 'https://train-shiori.com/hinotori-premium-seat/',
      sourceDate: '2024-07-28',
      notes:
        'Shows the official booking screen: rows 1 to 7, row 1 at the Osaka-Namba end, A single, B and C a pair.',
    }),
    factSource({
      id: WHEELCHAIR,
      title: '近鉄特急ひのとり',
      publisher: 'Barrier Free Investigator Mai',
      url: 'https://mai0623.cocolog-nifty.com/barrierfree/2020/07/post-4b0beb.html',
      sourceDate: '2020-07',
      notes: 'Photos of the wheelchair area in car 4.',
    }),
    {
      ...factSource({
        id: LEAF,
        title: '名阪特急「ひのとり」公式リーフレット（2026年版）',
        publisher: '近畿日本鉄道',
        url: 'https://www.kintetsu.co.jp/senden/hinotori/assets/pdf/hinotori_leaf.pdf?v=2026',
        sourceDate: '2026',
        notes:
          'Page 2 floor plan showing 6-car and 8-car formations and Sa80300 deck/wheelchair/10-row layout (41 seats). Read for facts only.',
      }),
      retrievedAt: '2026-12-26',
    },
    {
      ...factSource({
        id: WHEELCHAIR_PHOTOS,
        title: 'Kintetsu 80000 One Seat / Wheelchair space / Multipurpose toilet (Commons)',
        publisher: 'Wikimedia Commons (ちょろ)',
        url: 'https://commons.wikimedia.org/wiki/File:Kintetsu_80000_One_Seat.jpg',
        sourceDate: '2020-07-27',
        notes:
          'Interior photos confirming the single wheelchair-priority seat, adjacent wheelchair space and curved multipurpose toilet door. Viewed for verification only; no image included.',
      }),
      retrievedAt: '2026-12-26',
    },
    {
      ...factSource({
        id: WHEELCHAIR_QA,
        title: '近鉄特急ひのとり 31D 席（サ80300）に関する言及',
        publisher: 'Yahoo!知恵袋',
        url: 'https://detail.chiebukuro.yahoo.co.jp/qa/question_detail/q14264618179',
        notes:
          'Secondary mention of ticket number 31D for the wheelchair single seat; not treated as official numbering.',
      }),
      retrievedAt: '2026-12-26',
    },
  ],
  layouts,
  formations: [
    {
      id: 'kintetsu-80000-6car',
      names: text('「火鸟」6 节编组', '「ひのとり」6両編成', 'Hinotori, 6 cars'),
      ends: ENDS,
      cars: [
        car(1, 'kintetsu-80000-premium-nagoya', 'ク80600', { designations: PREMIUM_USE }),
        regular(2, STANDARD, 'モ80500'),
        regular(3, VENDING, 'モ80400'),
        regular(4, WHEELCHAIR_41, 'サ80300'),
        regular(5, STANDARD, 'モ80200'),
        car(6, 'kintetsu-80000-premium-osaka', 'ク80100', { designations: PREMIUM_USE }),
      ],
      published: { seats: 239, total: 239 },
      note: null,
      sourceIds: [WIKI, LEAF, WHEELCHAIR],
    },
    {
      id: 'kintetsu-80000-8car',
      names: text('「火鸟」8 节编组', '「ひのとり」8両編成', 'Hinotori, 8 cars'),
      ends: ENDS,
      cars: [
        car(1, 'kintetsu-80000-premium-nagoya', 'ク80600', { designations: PREMIUM_USE }),
        regular(2, STANDARD, 'モ80500'),
        regular(3, VENDING, 'モ80400'),
        regular(4, 'kintetsu-80000-regular-40', 'サ80800'),
        regular(5, 'kintetsu-80000-regular-48', 'モ80700'),
        regular(6, WHEELCHAIR_41, 'サ80300'),
        regular(7, STANDARD, 'モ80200'),
        car(8, 'kintetsu-80000-premium-osaka', 'ク80100', { designations: PREMIUM_USE }),
      ],
      published: { seats: 327, total: 327 },
      note: null,
      sourceIds: [WIKI, LEAF, WHEELCHAIR],
    },
  ],
  gaps: [],
};
