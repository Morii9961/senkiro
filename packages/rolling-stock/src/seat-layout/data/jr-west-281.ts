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
  tagSeats,
  text,
  wikipediaSource,
} from '../build.ts';
import type { AreaRecord, CarLayout, SeatLayoutBook } from '../types.ts';

const WIDTH = 2915;
const DIAGRAM = 'src-281-jrw-haruka';
const SPEC = 'src-281-wikipedia';

const ORDINARY: readonly SeatColumn[] = [
  { key: 'D', y: 110, width: 510 },
  { key: 'C', y: 620, width: 510 },
  { key: 'B', y: 1785, width: 510 },
  { key: 'A', y: 2295, width: 510 },
];
const GREEN: readonly SeatColumn[] = [
  { key: 'C', y: 110, width: 540 },
  { key: 'B', y: 1725, width: 540 },
  { key: 'A', y: 2265, width: 540 },
];

/** Horizontal span on the official drawing, in its own pixels. */
type Span = readonly [from: number, to: number];

interface CarInput {
  carNo: number;
  /** Left and right body line on the drawing. */
  body: Span;
  lengthMm: number;
  rows: number;
  /** Centres of the first and last row. */
  rowSpan: Span;
  doors: readonly number[];
  luggage: readonly Span[];
  /** Areas on the top and bottom side at the right end. */
  top?: readonly (readonly [AreaRecord['kind'], Span])[];
  bottom?: readonly (readonly [AreaRecord['kind'], Span])[];
  cab?: 'left' | 'right';
  green?: boolean;
  skip?: readonly string[];
  wheelchairSeats?: readonly string[];
  published: number;
}

function harukaCar(input: CarInput): CarLayout {
  const scale = input.lengthMm / (input.body[1] - input.body[0]);
  const at = (px: number) => (px - input.body[0]) * scale;
  const place = ([from, to]: Span, side: 'top' | 'bottom', width: number) => ({
    x: at(from),
    y: side === 'top' ? 110 : WIDTH - 110 - width,
    length: at(to) - at(from),
    width,
  });
  const pitch = (at(input.rowSpan[1]) - at(input.rowSpan[0])) / (input.rows - 1);
  const cab = cabEnd(500, 2200);
  const seats = seatRows({
    columns: input.green ? GREEN : ORDINARY,
    rows: sequence(1, input.rows),
    firstCentre: at(input.rowSpan[0]),
    pitch,
    seatLength: 740,
    numbered: true,
    form: 'transverse-rotating',
    facing: 'variable',
    seatClass: input.green ? 'green' : 'ordinary',
    priority: null,
    skip: input.skip ?? [],
  });
  return {
    id: `281-car${input.carNo}`,
    names: text(`${input.carNo} 号车`, `${input.carNo}号車`, `Car ${input.carNo}`),
    lengthMm: input.lengthMm,
    widthMm: WIDTH,
    leftEnd: input.cab === 'left' ? cab : SQUARE_END,
    rightEnd: input.cab === 'right' ? cab : SQUARE_END,
    decks: mainDeck(input.lengthMm),
    doors: doorPairs(input.doors.map(at), 630),
    windows: null,
    seats: tagSeats(seats, input.wheelchairSeats ?? [], 'wheelchair-priority'),
    areas: [
      ...input.luggage.flatMap((span, index) => [
        area(`luggage-${index + 1}-top`, 'luggage', place(span, 'top', 1000)),
        area(`luggage-${index + 1}-bottom`, 'luggage', place(span, 'bottom', 1000)),
      ]),
      ...(input.top ?? []).map(([kind, span]) => area(kind, kind, place(span, 'top', 1000))),
      ...(input.bottom ?? []).map(([kind, span]) => area(kind, kind, place(span, 'bottom', 1000))),
      ...(input.cab === 'left'
        ? [area('cab', 'cab', { x: 60, y: 100, length: at(86) - 60, width: WIDTH - 200 })]
        : []),
      ...(input.cab === 'right'
        ? [
            area(
              'closed',
              'unidentified',
              { x: at(414), y: 100, length: at(618) - at(414), width: WIDTH - 200 },
              {
                note: text(
                  '官方图涂成灰色，没有写用途。',
                  '公式図では灰色で、用途の記載はない。',
                  'Greyed out on the official map without a name.',
                ),
              },
            ),
            area('cab', 'cab', {
              x: at(618) + 10,
              y: 100,
              length: input.lengthMm - at(618) - 70,
              width: WIDTH - 200,
            }),
          ]
        : []),
    ],
    aisles: [
      input.green
        ? aisle(at(input.rowSpan[0]) - 400, at(input.rowSpan[1]) + 400, 650, 1075)
        : aisle(at(input.rowSpan[0]) - 400, at(input.rowSpan[1]) + 400, 1130, 655),
    ],
    capacity: capacity(input.published, input.published, [DIAGRAM, SPEC]),
    evidence: {
      arrangement: 'official-diagram',
      numbering: 'official',
      geometry: 'scaled-from-diagram',
      windows: 'not-found',
      note: text(
        '座席、席号和设备取自 JR 西日本的座席图，毫米数按图换算。官方图没有画车窗，也没有标优先席。JR 西日本说明部分列车的座席会不同。',
        '座席・席番・設備はJR西日本の座席図による。寸法は図から換算した。公式図に窓と優先席の表示はない。列車により座席が異なる場合があると案内されている。',
        'Seats, numbers and facilities follow the JR West seat map; millimetres are scaled from it. The map shows neither windows nor priority seats. JR West says seats may differ on some trains.',
      ),
    },
    sourceIds: [DIAGRAM, SPEC],
  };
}

const LEAD = 20740;
const MIDDLE = 20000;

const layouts: readonly CarLayout[] = [
  harukaCar({
    carNo: 1,
    body: [17, 687],
    lengthMm: LEAD,
    rows: 10,
    rowSpan: [111, 426.5],
    doors: [547],
    luggage: [[459, 526]],
    top: [['toilet', [600, 683]]],
    bottom: [
      ['washroom', [600, 636]],
      ['urinal', [637, 683]],
    ],
    cab: 'left',
    green: true,
    published: 30,
  }),
  harukaCar({
    carNo: 2,
    body: [21, 688],
    lengthMm: MIDDLE,
    rows: 12,
    rowSpan: [198, 551],
    doors: [80, 670],
    luggage: [
      [102, 171],
      [583, 649],
    ],
    published: 48,
  }),
  harukaCar({
    carNo: 3,
    body: [18, 689],
    lengthMm: MIDDLE,
    rows: 11,
    rowSpan: [168.5, 490],
    doors: [41.5, 610],
    luggage: [
      [71, 139],
      [521, 588],
    ],
    top: [['accessible-toilet', [627, 685]]],
    bottom: [
      ['washroom', [627, 657]],
      ['urinal', [658, 685]],
    ],
    skip: ['10C', '11C'],
    wheelchairSeats: ['10D', '11D'],
    published: 42,
  }),
  harukaCar({
    carNo: 4,
    body: [18, 687],
    lengthMm: MIDDLE,
    rows: 12,
    rowSpan: [164, 517],
    doors: [41.5, 608],
    luggage: [
      [71, 139],
      [541, 585],
    ],
    top: [['toilet', [626, 684]]],
    bottom: [
      ['washroom', [626, 655]],
      ['urinal', [657, 684]],
    ],
    published: 48,
  }),
  harukaCar({
    carNo: 5,
    body: [18, 689],
    lengthMm: MIDDLE,
    rows: 12,
    rowSpan: [164, 518],
    doors: [41.5, 660],
    luggage: [
      [71, 139],
      [543, 611],
    ],
    published: 48,
  }),
  harukaCar({
    carNo: 6,
    body: [17, 690],
    lengthMm: LEAD,
    rows: 8,
    rowSpan: [164, 389],
    doors: [41.5],
    luggage: [[72, 139]],
    cab: 'right',
    published: 32,
  }),
];

export const JR_WEST_281_BOOK: SeatLayoutBook = {
  vehicleId: 'sk:vehicle:jp:jr-west-281',
  sources: [
    factSource({
      id: DIAGRAM,
      title: 'はるか｜特急列車｜車両案内',
      publisher: 'JR西日本',
      url: 'https://www.jr-odekake.net/railroad/train/haruka/',
      notes:
        'Seat map of cars 1 to 9 with seats per car. Cars 7 to 9 are 271 series. Measured, not reproduced.',
    }),
    wikipediaSource(SPEC, 'JR西日本281系電車', 'Body dimensions and total capacity (30 + 218).'),
  ],
  layouts,
  formations: [
    {
      id: '281-6car',
      names: text('「遥」号 6 节编组', '「はるか」6両編成', 'Haruka, 6 cars'),
      ends: {
        left: text('京都', '京都', 'Kyoto'),
        right: text('关西机场', '関西空港', 'Kansai Airport'),
      },
      cars: sequence(1, 6).map((carNo) =>
        car(carNo, `281-car${carNo}`, null, {
          designations: [
            ...(carNo === 1
              ? [{ kind: 'green', condition: null, sourceIds: [DIAGRAM] } as const]
              : []),
            {
              kind: carNo <= 4 ? 'reserved' : 'non-reserved',
              condition: null,
              sourceIds: [DIAGRAM],
            },
          ],
        }),
      ),
      published: { seats: 248, total: 248 },
      note: text(
        '9 节运行时，7 至 9 号车为 271 系，不属于本车型，这里没有画。',
        '9両運転時の7〜9号車は271系で、本形式ではないため描いていない。',
        'On nine-car trains, cars 7 to 9 are 271 series. They belong to another type and are not drawn here.',
      ),
      sourceIds: [DIAGRAM, SPEC],
    },
  ],
  gaps: [],
};
