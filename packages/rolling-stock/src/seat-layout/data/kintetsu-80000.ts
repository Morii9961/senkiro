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
  MissingFormationCar,
  SeatLayoutBook,
} from '../types.ts';

const WIDTH = 2790;
const LEAD = 21350;
const MIDDLE = 20000;

const FAQ = 'src-kintetsu-faq';
const WIKI = 'src-kintetsu-wikipedia';
const NUMBERS = 'src-kintetsu-premium-numbers';
const WHEELCHAIR = 'src-kintetsu-wheelchair';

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

const wheelchairCar = (carNo: number): MissingFormationCar => ({
  carNo,
  layoutId: null,
  modelCode: 'サ80300',
  designations: [RESERVED],
  alternates: [],
  missing: {
    reason: text(
      '定员 41，含 2 名轮椅席。已知名古屋一端有轮椅空间、前方留空的双人席和多功能洗手间，但各来源对单人席和轮椅空间的位置说法不一，也没有官方席位图，所以不画。',
      '定員41で、車いす対応席2人を含む。名古屋方に車いすスペース、前が空いた2人席、多目的トイレがあることは分かるが、1人席と車いすスペースの位置は資料ごとに異なり、公式の座席図もないため描いていない。',
      'Capacity 41, including two wheelchair places. The Nagoya end has wheelchair space, a pair of seats with clear floor in front and an accessible toilet, but sources disagree on where the single seat and the spaces are, and there is no official seat map, so it is not drawn.',
    ),
    checked: [
      'https://kintetsu-faq.dga.jp/faq_detail.html?id=1043',
      'https://ja.wikipedia.org/wiki/近鉄80000系電車',
      'https://mai0623.cocolog-nifty.com/barrierfree/2020/07/post-4b0beb.html',
      'https://train-shiori.com/hinotori-premium-seat/',
    ],
  },
});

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
      notes: 'Photos of the wheelchair area in car 4. Not enough to draw the car.',
    }),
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
        wheelchairCar(4),
        regular(5, STANDARD, 'モ80200'),
        car(6, 'kintetsu-80000-premium-osaka', 'ク80100', { designations: PREMIUM_USE }),
      ],
      published: { seats: 239, total: 239 },
      note: null,
      sourceIds: [WIKI, WHEELCHAIR],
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
        wheelchairCar(6),
        regular(7, STANDARD, 'モ80200'),
        car(8, 'kintetsu-80000-premium-osaka', 'ク80100', { designations: PREMIUM_USE }),
      ],
      published: { seats: 327, total: 327 },
      note: null,
      sourceIds: [WIKI, WHEELCHAIR],
    },
  ],
  gaps: [],
};
