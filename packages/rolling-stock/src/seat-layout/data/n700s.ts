import {
  aisle,
  area,
  cabEnd,
  capacity,
  car,
  doorPairs,
  factSource,
  mainDeck,
  type SeatColumn,
  SQUARE_END,
  seatRows,
  sequence,
  text,
  wikipediaSource,
  windowPairs,
} from '../build.ts';
import type {
  AreaRecord,
  CapacityDifference,
  CarDesignation,
  CarLayout,
  DoorRecord,
  LayoutEvidence,
  SeatLayoutBook,
} from '../types.ts';

const WIDTH = 3360;
const MIDDLE = 25000;
const LEAD = 27350;
const DOOR = 700;

const DIAGRAM = 'src-n700s-jrc-seat';
const SPEC = 'src-n700s-wikipedia';
const SERVICE = 'src-n700s-jrw-train';

const ORDINARY: readonly SeatColumn[] = [
  { key: 'E', y: 130, width: 500 },
  { key: 'D', y: 630, width: 500 },
  { key: 'C', y: 1730, width: 500 },
  { key: 'B', y: 2230, width: 500 },
  { key: 'A', y: 2730, width: 500 },
];
const GREEN: readonly SeatColumn[] = [
  { key: 'D', y: 130, width: 600 },
  { key: 'C', y: 730, width: 600 },
  { key: 'B', y: 2030, width: 600 },
  { key: 'A', y: 2630, width: 600 },
];

const evidence: LayoutEvidence = {
  arrangement: 'official-diagram',
  numbering: 'official',
  geometry: 'scaled-from-diagram',
  windows: 'official-diagram',
  note: text(
    '座席、席号和设备位置取自 JR 东海的座席图。毫米数是把图按车长比例换算的；车门按图上的出入台位置画，门宽没有标注，按 700 mm 示意。',
    '座席・席番・設備の位置はJR東海の座席表による。寸法は図を車体長に合わせて換算した値。ドアは図の出入台の位置に描き、幅は記載がないため700 mmで示した。',
    'Seats, numbers and facilities follow the JR Central seat map. Millimetres are scaled from that drawing to the car length. Doors sit where the map shows vestibules; their width is not given and is drawn as 700 mm.',
  ),
};

interface CabinInput {
  rows: number;
  /** Centres of the first and last row. */
  first: number;
  last: number;
  green?: boolean;
  skip?: readonly string[];
}

type CabinParts = Pick<CarLayout, 'seats' | 'aisles'> & {
  windows: NonNullable<CarLayout['windows']>;
};

function cabin(input: CabinInput): CabinParts {
  const pitch = (input.last - input.first) / (input.rows - 1);
  const seatLength = input.green ? 850 : 800;
  const centres = sequence(0, input.rows - 1).map((index) => input.first + index * pitch);
  return {
    seats: seatRows({
      columns: input.green ? GREEN : ORDINARY,
      rows: sequence(1, input.rows),
      firstCentre: input.first,
      pitch,
      seatLength,
      numbered: true,
      form: 'transverse-rotating',
      facing: 'variable',
      seatClass: input.green ? 'green' : 'ordinary',
      // The seat map marks no priority seats, and no other source settles it.
      priority: null,
      skip: input.skip ?? [],
    }),
    aisles: [
      input.green
        ? aisle(input.first - 700, input.last + 700, 1330, 700)
        : aisle(input.first - 700, input.last + 700, 1130, 600),
    ],
    // The seat map marks one window per row, slightly off the row centre.
    windows: windowPairs(
      centres.map((centre) => centre + (input.green ? 75 : -125)),
      input.green ? 820 : 620,
    ),
  };
}

const UNIDENTIFIED = text(
  '座席图画出了隔间，没有写用途。',
  '座席表に区画が描かれているが、用途の記載はない。',
  'The seat map draws this compartment without naming it.',
);

/** Washroom end of the odd-numbered cars, measured from the right body end. */
function washroomEnd(length: number): AreaRecord[] {
  const at = (from: number, to: number, y: number, width: number) => ({
    x: length - from,
    y,
    length: from - to,
    width,
  });
  return [
    area('bin-top', 'service', at(3200, 2760, 130, 1000)),
    area('toilet', 'toilet', at(2750, 1490, 130, 1000)),
    area('women-toilet', 'women-toilet', at(1490, 340, 130, 1000)),
    area('bin-bottom', 'service', at(3200, 2760, 2130, 1100)),
    area('locker', 'unidentified', at(2750, 1919, 2130, 1100), { note: UNIDENTIFIED }),
    area('washroom', 'washroom', at(1919, 1002, 2130, 1100)),
    area('urinal', 'urinal', at(917, 230, 2130, 1100)),
  ];
}

/** Rubbish and equipment blocks beside the left vestibule of the even-numbered cars. */
function serviceStart(end: number): AreaRecord[] {
  return [
    area('service-top', 'service', { x: 890, y: 130, length: end - 890, width: 1000 }),
    area('service-bottom', 'service', { x: 890, y: 1830, length: end - 890, width: 1400 }),
  ];
}

const WASHROOM_DOOR = 3609;

interface CarInput extends CabinInput {
  carNo: number;
  id?: string;
  /** Published number of seats. */
  published: number;
  difference?: CapacityDifference;
  doors: readonly number[];
  areas: readonly AreaRecord[];
  end?: 'left-cab' | 'right-cab';
  variant?: readonly [zh: string, ja: string, en: string];
}

function n700sCar(input: CarInput): CarLayout {
  const length = input.end ? LEAD : MIDDLE;
  const nose = cabEnd(6700, 1500);
  const doors: DoorRecord[] = doorPairs(input.doors, DOOR);
  const [zh, ja, en] = input.variant ?? ['', '', ''];
  return {
    id: input.id ?? `n700s-car${input.carNo}`,
    names: text(`${input.carNo} 号车${zh}`, `${input.carNo}号車${ja}`, `Car ${input.carNo}${en}`),
    lengthMm: length,
    widthMm: WIDTH,
    leftEnd: input.end === 'left-cab' ? nose : SQUARE_END,
    rightEnd: input.end === 'right-cab' ? nose : SQUARE_END,
    decks: mainDeck(length),
    doors,
    ...cabin(input),
    areas: input.areas,
    capacity: capacity(input.published, input.published, [SPEC], {
      difference: input.difference ?? null,
    }),
    evidence,
    sourceIds: [DIAGRAM, SPEC],
  };
}

const EVEN_DOORS = [500, 24240] as const;

const car11Areas: readonly AreaRecord[] = [
  area('service-top', 'service', { x: 100, y: 130, length: 3000, width: 1000 }),
  area('service-bottom', 'service', { x: 100, y: 2130, length: 3000, width: 1100 }),
  area(
    'cabinet',
    'unidentified',
    { x: 18760, y: 130, length: 830, width: 1000 },
    {
      note: UNIDENTIFIED,
    },
  ),
  area('multipurpose', 'multipurpose-room', { x: 19600, y: 130, length: 1780, width: 1300 }),
  area('bin', 'service', { x: 18760, y: 2430, length: 2500, width: 800 }),
  area('accessible-toilet', 'accessible-toilet', { x: 22115, y: 130, length: 2380, width: 1300 }),
  area('washroom', 'washroom', { x: 22170, y: 2430, length: 970, width: 800 }),
  area('toilet', 'toilet', { x: 23260, y: 2230, length: 1510, width: 1000 }),
];

const wheelchairSpace = (id: string, row: number, y: number, width: number, seatNo?: string) =>
  area(
    id,
    'wheelchair-space',
    { x: 5012 + (row - 1) * 1062 - 480, y, length: 960, width },
    seatNo ? { seatNo } : {},
  );

const layouts: readonly CarLayout[] = [
  n700sCar({
    carNo: 1,
    rows: 13,
    first: 9916,
    last: 22396,
    published: 65,
    end: 'left-cab',
    doors: [8436, LEAD - WASHROOM_DOOR],
    areas: [
      area('cab', 'cab', { x: 60, y: 100, length: 7840, width: WIDTH - 200 }),
      ...washroomEnd(LEAD),
    ],
  }),
  n700sCar({
    carNo: 2,
    rows: 20,
    first: 2694,
    last: 22712,
    published: 100,
    doors: EVEN_DOORS,
    areas: serviceStart(1880),
  }),
  n700sCar({
    carNo: 3,
    rows: 17,
    first: 3036,
    last: 20046,
    published: 85,
    doors: [1632, MIDDLE - WASHROOM_DOOR],
    areas: [
      area(
        'room-top',
        'unidentified',
        { x: 100, y: 130, length: 1130, width: 1000 },
        {
          note: UNIDENTIFIED,
        },
      ),
      area(
        'room-bottom',
        'unidentified',
        { x: 100, y: 2130, length: 1130, width: 1100 },
        {
          note: UNIDENTIFIED,
        },
      ),
      ...washroomEnd(MIDDLE),
    ],
  }),
  n700sCar({
    carNo: 4,
    rows: 20,
    first: 2694,
    last: 22712,
    published: 100,
    doors: EVEN_DOORS,
    areas: serviceStart(1880),
  }),
  n700sCar({
    carNo: 5,
    rows: 18,
    first: 2023,
    last: 19913,
    published: 90,
    doors: [470, MIDDLE - WASHROOM_DOOR],
    areas: washroomEnd(MIDDLE),
  }),
  n700sCar({
    carNo: 6,
    rows: 20,
    first: 2691,
    last: 22738,
    published: 100,
    doors: EVEN_DOORS,
    areas: serviceStart(1880),
  }),
  n700sCar({
    carNo: 7,
    rows: 15,
    first: 1919,
    last: 16810,
    published: 75,
    skip: ['6B', '7B', '8B', '9B', '10B'],
    difference: {
      published: 75,
      drawn: 70,
      reason: text(
        '定员表按 75 席计。座席图上第 6 至 10 排没有 B 席，这五处改成了「S Work P 席」的隔板，不发售。',
        '定員表は75席。座席表では6〜10番のB席がなく、「S Work Pシート」の仕切りになっていて発売されない。',
        'The capacity table counts 75. On the seat map rows 6 to 10 have no B seat: those five places hold the S Work P seat dividers and are not sold.',
      ),
    },
    doors: [450, 18186],
    areas: [
      area(
        'service-top',
        'unidentified',
        { x: 18560, y: 130, length: 3690, width: 1000 },
        {
          note: text(
            '座席图没有写用途。JR 西日本说明部分编组的 7 号车设有商务间，具体位置没有查到。',
            '座席表に用途の記載はない。JR西日本の案内では一部編成の7号車にビジネスブースがあるが、位置は確認できなかった。',
            'Not named on the seat map. JR West says some sets have a business booth in car 7; its position was not found.',
          ),
        },
      ),
      area(
        'service-bottom',
        'unidentified',
        { x: 18560, y: 2130, length: 3690, width: 1100 },
        {
          note: text(
            '座席图没有写用途。部分编组在这里标有 Supreme Class。',
            '座席表に用途の記載はない。一部編成ではここにSupreme Classの表示がある。',
            'Not named on the seat map. On some sets the map marks Supreme Class here.',
          ),
        },
      ),
      ...washroomEnd(MIDDLE).filter((item) => !item.id.startsWith('bin')),
    ],
  }),
  n700sCar({
    carNo: 8,
    rows: 17,
    first: 3609,
    last: 22625,
    green: true,
    published: 68,
    doors: [24229],
    areas: [
      area('crew-top', 'crew-room', { x: 100, y: 130, length: 2360, width: 1100 }),
      area('crew-bottom', 'crew-room', { x: 100, y: 2130, length: 2360, width: 1100 }),
    ],
  }),
  n700sCar({
    carNo: 9,
    rows: 16,
    first: 2023,
    last: 19827,
    green: true,
    published: 64,
    doors: [MIDDLE - WASHROOM_DOOR],
    areas: [
      area(
        'room-top',
        'unidentified',
        { x: 100, y: 130, length: 910, width: 1000 },
        {
          note: UNIDENTIFIED,
        },
      ),
      area(
        'room-bottom',
        'unidentified',
        { x: 100, y: 2130, length: 910, width: 1100 },
        {
          note: UNIDENTIFIED,
        },
      ),
      ...washroomEnd(MIDDLE),
    ],
  }),
  n700sCar({
    carNo: 10,
    rows: 17,
    first: 2794,
    last: 21745,
    green: true,
    published: 68,
    doors: [500],
    areas: [
      ...serviceStart(1880),
      area(
        'room-top',
        'unidentified',
        { x: 22900, y: 130, length: 1950, width: 1000 },
        {
          note: UNIDENTIFIED,
        },
      ),
      area(
        'room-bottom',
        'unidentified',
        { x: 22900, y: 2130, length: 1950, width: 1100 },
        {
          note: UNIDENTIFIED,
        },
      ),
    ],
  }),
  n700sCar({
    carNo: 11,
    rows: 13,
    first: 5012,
    last: 17755,
    published: 63,
    skip: ['12C', '13C'],
    doors: [3523, 21752],
    variant: ['（2 处轮椅空间）', '（車いすスペース2か所）', ' (2 wheelchair spaces)'],
    areas: [
      ...car11Areas,
      wheelchairSpace('wheelchair-12', 12, 1530, 690),
      wheelchairSpace('wheelchair-13', 13, 1530, 690),
    ],
  }),
  n700sCar({
    carNo: 11,
    id: 'n700s-car11-6spaces',
    rows: 13,
    first: 5012,
    last: 17755,
    published: 59,
    skip: ['11E', '12E', '13E', '11D', '12D', '13D', '11C', '12C', '13C'],
    difference: {
      published: 59,
      drawn: 56,
      reason: text(
        '定员 59 含 11E、12E、13E 三处带席号的轮椅空间；这三处没有座椅，图上另画。',
        '定員59には席番のある車いすスペース11E・12E・13Eの3か所を含む。座席はないため別に描いた。',
        'The published 59 includes the numbered wheelchair spaces 11E, 12E and 13E, which have no seat and are drawn separately.',
      ),
    },
    doors: [3523, 21752],
    variant: ['（6 处轮椅空间）', '（車いすスペース6か所）', ' (6 wheelchair spaces)'],
    areas: [
      ...car11Areas,
      ...[11, 12, 13].flatMap((row) => [
        wheelchairSpace(`wheelchair-${row}e`, row, 130, 950, `${row}E`),
        wheelchairSpace(`wheelchair-${row}c`, row, 1530, 690),
      ]),
    ],
  }),
  n700sCar({
    carNo: 12,
    rows: 20,
    first: 2691,
    last: 22738,
    published: 100,
    doors: EVEN_DOORS,
    areas: serviceStart(1880),
  }),
  n700sCar({
    carNo: 13,
    rows: 18,
    first: 1994,
    last: 19942,
    published: 90,
    doors: [460, MIDDLE - WASHROOM_DOOR],
    areas: washroomEnd(MIDDLE),
  }),
  n700sCar({
    carNo: 14,
    rows: 20,
    first: 2746,
    last: 22717,
    published: 100,
    doors: EVEN_DOORS,
    areas: serviceStart(1880),
  }),
  n700sCar({
    carNo: 15,
    rows: 16,
    first: 4067,
    last: 20019,
    published: 80,
    doors: [2663, MIDDLE - WASHROOM_DOOR],
    areas: [
      area(
        'room-top',
        'unidentified',
        { x: 100, y: 130, length: 2190, width: 1000 },
        {
          note: UNIDENTIFIED,
        },
      ),
      area(
        'room-bottom',
        'unidentified',
        { x: 100, y: 2130, length: 2190, width: 1100 },
        {
          note: UNIDENTIFIED,
        },
      ),
      ...washroomEnd(MIDDLE),
    ],
  }),
  n700sCar({
    carNo: 16,
    rows: 15,
    first: 2211,
    last: 16953,
    published: 75,
    end: 'right-cab',
    doors: [450, 18433],
    areas: [
      ...serviceStart(1400),
      area('cab', 'cab', { x: LEAD - 7900, y: 100, length: 7840, width: WIDTH - 200 }),
    ],
  }),
];

const designation = (
  kind: CarDesignation['kind'],
  condition: CarDesignation['condition'] = null,
): CarDesignation => ({ kind, condition, sourceIds: [SERVICE] });

const NOZOMI = text('「希望」号', '「のぞみ」', 'On Nozomi');
const HIKARI = text(
  '「光」号；光 681 号的 6、15、16 号车为自由席',
  '「ひかり」。ひかり681号の6・15・16号車は自由席',
  'On Hikari; on Hikari 681 cars 6, 15 and 16 are non-reserved',
);
const KODAMA = text(
  '「回声」号，部分车次和日期会改',
  '「こだま」。列車・曜日により変更あり',
  'On Kodama; differs on some trains and days',
);

function designations(carNo: number): CarDesignation[] {
  if (carNo >= 8 && carNo <= 10) {
    return [designation('green')];
  }
  const kind = (reserved: boolean) => (reserved ? 'reserved' : 'non-reserved');
  return [
    ...(carNo === 7
      ? [
          designation(
            'business',
            text(
              '作为指定席发售时为「S Work 车厢」',
              '指定席として発売する列車で「S Work車両」',
              'S Work car, on trains where it is sold as reserved',
            ),
          ),
        ]
      : []),
    designation(kind(carNo >= 3), NOZOMI),
    designation(kind(carNo >= 6), HIKARI),
    designation(kind(carNo === 7 || carNo === 11 || carNo === 12), KODAMA),
  ];
}

export const N700S_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:shinkansen-n700s',
  sources: [
    factSource({
      id: DIAGRAM,
      title: '車両のご案内（N700S 座席表）',
      publisher: 'JR東海',
      url: 'https://railway.jr-central.co.jp/train/shinkansen/n700s/seat.html',
      notes: 'Seat map of all 16 cars, with both versions of car 11. Measured, not reproduced.',
    }),
    wikipediaSource(
      SPEC,
      '新幹線N700S系電車',
      'Body length and width, capacity by car (1,323 in total; 1,319 for sets with six wheelchair spaces).',
    ),
    factSource({
      id: SERVICE,
      title: 'N700系（16両編成）',
      publisher: 'JR西日本',
      url: 'https://www.jr-odekake.net/railroad/train/n700_16/',
      notes:
        'Reserved and non-reserved cars by service, S Work car, business booth, Supreme Class.',
    }),
  ],
  layouts,
  formations: [
    {
      id: 'n700s-16car',
      names: text(
        '东海道·山阳新干线 16 节编组',
        '東海道・山陽新幹線 16両編成',
        'Tokaido-Sanyo Shinkansen, 16 cars',
      ),
      ends: { left: text('博多', '博多', 'Hakata'), right: text('东京', '東京', 'Tokyo') },
      cars: sequence(1, 16).map((carNo) =>
        car(carNo, `n700s-car${carNo}`, null, {
          designations: designations(carNo),
          alternates:
            carNo === 11
              ? [
                  {
                    layoutId: 'n700s-car11-6spaces',
                    condition: text(
                      '设 6 处轮椅空间的编组（全列定员 1,319）',
                      '車いすスペース6か所の編成（編成定員1,319名）',
                      'Sets with six wheelchair spaces (1,319 in total)',
                    ),
                  },
                ]
              : [],
        }),
      ),
      published: { seats: 1323, total: 1323 },
      note: text(
        '指定席和绿色车厢最后一排（7、11 号车除外）与特大行李空间一起发售。「最后一排」随行进方向改变，图上没有标。',
        '指定席とグリーン車の最後部座席（7・11号車を除く）は特大荷物スペースつき座席。進行方向で変わるため図には示していない。',
        'The rearmost row of reserved and Green cars (except 7 and 11) is sold with oversized-baggage space. Which row that is depends on the direction of travel, so it is not marked.',
      ),
      sourceIds: [DIAGRAM, SPEC, SERVICE],
    },
  ],
  gaps: [
    {
      subject: text(
        '7、10 号车的 Supreme Class',
        '7・10号車のSupreme Class',
        'Supreme Class in cars 7 and 10',
      ),
      reason: text(
        '部分编组设有。座席图只放了标志，没有座席位置和席号。',
        '一部編成に設置。座席表にはロゴのみで、座席位置と席番の記載がない。',
        'Fitted on some sets. The seat map shows only a logo, without seat positions or numbers.',
      ),
      checked: ['https://railway.jr-central.co.jp/train/shinkansen/n700s/seat.html'],
    },
  ],
};
