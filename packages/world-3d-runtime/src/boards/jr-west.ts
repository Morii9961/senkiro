import type {
  BoardLayout,
  HousingBox,
  PlacedPanel,
  SignItem,
  SignTemplate,
  SignWhen,
} from './layout.ts';

// Three-colour matrix boards of JR West, read off photographs taken from 2020 to 2026. Every
// diode, column and gap below is counted; the pitch is an estimate, as no drawing gives it.

const PITCH_M = 0.0065;
const ROW_DOTS = 16;
const GAP_DOTS = 3;
const GREEN = '#4dff1e';
const AMBER = '#ff9a2e';
const HOUSING = 0x17191b;
const INK = '#101214';
const WHITE = '#f4f6f8';
/** Canvas pixels per diode on the printed parts. */
const PRINT = 6;

/** Where a row's columns start, in diodes. */
interface Columns {
  readonly dots: number;
  readonly type: readonly [number, number];
  /** Coaches' marks and numbers; an approaching train covers this and the time. */
  readonly position: readonly [number, number];
  readonly digits: 'half' | 'full';
  readonly time: number;
  readonly destination: number;
  readonly delay: number;
  readonly arrows: boolean;
}

const LEFT_ARROW = [
  [0, 7.5],
  [7, 1],
  [7, 5],
  [15, 5],
  [15, 11],
  [7, 11],
  [7, 14],
] as const;

function trainRow(row: number, c: Columns): SignItem {
  const text = { y: 0, h: ROW_DOTS, weight: 300, kind: 'box' } as const;
  const approach = { phase: ['approaching'] };
  const running = row === 0 ? { notPhase: ['approaching'] } : {};
  const digit = c.digits === 'half' ? 8 : 16;
  const [at, width] = c.position;
  const items: SignItem[] = [
    {
      ...text,
      text: '{row.type}',
      x: c.type[0],
      w: c.type[1],
      fill: '$row.typeColour',
      spread: c.type[1] === 64,
      align: c.type[1] === 64 ? 'center' : 'left',
      when: { language: 'ja' },
    },
    {
      ...text,
      text: '{row.type}',
      x: c.type[0],
      w: c.type[1],
      fill: '$row.typeColour',
      ...(c.type[1] === 64 ? { align: 'center' as const } : {}),
      when: { language: 'en' },
    },
    {
      ...text,
      text: '{row.mark}',
      x: at,
      w: 16,
      fill: GREEN,
      when: { ...running, known: ['row.mark'], unknown: ['row.name'] },
    },
    {
      ...text,
      text: '{row.from}',
      x: at + 16,
      w: digit,
      fill: GREEN,
      align: 'center',
      when: { ...running, known: ['row.mark'], unknown: ['row.name'] },
    },
    {
      ...text,
      text: '～',
      x: at + 16 + digit,
      w: 16,
      fill: GREEN,
      when: { ...running, known: ['row.mark'], unknown: ['row.name'] },
    },
    {
      ...text,
      text: '{row.to}',
      x: at + 32 + digit,
      w: digit,
      fill: GREEN,
      align: 'center',
      when: { ...running, known: ['row.mark'], unknown: ['row.name'] },
    },
    {
      ...text,
      text: '{row.name}',
      x: at,
      w: width,
      fill: '$row.nameColour',
      when: { ...running, known: ['row.name'] },
    },
    { ...text, text: '{row.hour}', x: c.time, w: 16, fill: AMBER, align: 'right', when: running },
    { ...text, text: ':', x: c.time + 16, w: 16, fill: AMBER, align: 'center', when: running },
    {
      ...text,
      text: '{row.minute}',
      x: c.time + 32,
      w: 16,
      fill: AMBER,
      align: 'right',
      when: running,
    },
    // Japanese: a short name is centred, a direction shares the field with the terminus.
    {
      ...text,
      text: '{row.destination}',
      x: c.destination,
      w: 64,
      fill: GREEN,
      align: 'center',
      spread: true,
      when: { language: 'ja', unknown: ['row.via', 'row.destinationWord'] },
    },
    {
      ...text,
      text: '{row.destination}',
      x: c.destination,
      w: 48,
      fill: GREEN,
      when: { language: 'ja', known: ['row.destinationWord'] },
    },
    {
      ...text,
      text: '{row.destinationWord}',
      x: c.destination + 48,
      y: 7,
      w: 16,
      h: 9,
      fill: GREEN,
      when: { language: 'ja', known: ['row.destinationWord'] },
    },
    {
      ...text,
      text: '{row.via}',
      x: c.destination,
      w: 16,
      fill: GREEN,
      when: { language: 'ja', known: ['row.via'] },
    },
    {
      ...text,
      text: '{row.viaWord}',
      x: c.destination + 16,
      y: 7,
      w: 16,
      h: 9,
      fill: GREEN,
      when: { language: 'ja', known: ['row.via'] },
    },
    {
      ...text,
      text: '{row.destination}',
      x: c.destination + 32,
      w: 32,
      fill: GREEN,
      when: { language: 'ja', known: ['row.via'] },
    },
    {
      ...text,
      text: '{row.destination}',
      x: c.destination,
      w: 64,
      fill: GREEN,
      when: { language: 'en' },
    },
    {
      ...text,
      text: '{row.delay}',
      x: c.delay,
      w: 64,
      fill: '#ff2436',
      when: { known: ['row.delay'] },
    },
  ];
  if (row === 0) {
    // Reversed Japanese and plain English take turns while the train comes in.
    const turn = (is: number) => ({ ...approach, turn: { everyS: 2, of: 2, is: [is] } });
    const span = c.time + 48 - at;
    items.push(
      { kind: 'rect', x: at, y: 0, w: span, h: ROW_DOTS, fill: AMBER, when: turn(0) },
      {
        ...text,
        text: '電車がまいります',
        x: at,
        w: span,
        fill: '#000000',
        weight: 500,
        when: turn(0),
      },
      { ...text, text: 'Train Approaching', x: at, w: span, fill: AMBER, when: turn(1) },
    );
  }
  if (c.arrows) {
    items.push(
      { kind: 'polygon', points: LEFT_ARROW, fill: AMBER, when: { equals: ['row.side', 'left'] } },
      {
        kind: 'polygon',
        points: LEFT_ARROW.map(([x, y]) => [c.dots - x, y] as const),
        fill: AMBER,
        when: { equals: ['row.side', 'right'] },
      },
    );
  }
  return { kind: 'row', row, y: row * (ROW_DOTS + GAP_DOTS), items, when: { known: ['row.hour'] } };
}

/** The last three stations of the coming train, which stands at the one in the middle. */
function positionLine(row: number): SignItem[] {
  const y = row * (ROW_DOTS + GAP_DOTS);
  const when: SignWhen = { phase: ['idle'], known: ['previous', 'earlier'] };
  const outline = (points: readonly (readonly [number, number])[], x: number) =>
    points.map(([px, py]) => [x + px, y + py] as const);
  const tag = (text: string, x: number, there: boolean): SignItem[] => [
    {
      kind: 'polygon',
      points: outline(
        [
          [0.5, 0.5],
          [40, 0.5],
          [47.5, 8],
          [40, 15.5],
          [0.5, 15.5],
        ],
        x,
      ),
      ...(there ? { fill: AMBER } : {}),
      stroke: AMBER,
      when,
    },
    {
      kind: 'box',
      text,
      x: x + 2,
      y: y + 1,
      w: 38,
      h: 14,
      weight: 300,
      align: 'center',
      spread: true,
      fill: there ? '#000000' : AMBER,
      when,
    },
  ];
  const arrow = (x: number): SignItem => ({
    kind: 'polygon',
    points: outline(
      [
        [0.5, 5.5],
        [7, 5.5],
        [7, 2.5],
        [13, 8],
        [7, 13.5],
        [7, 10.5],
        [0.5, 10.5],
      ],
      x,
    ),
    stroke: AMBER,
    when,
  });
  return [
    ...tag('{earlier.ja}', 32, false),
    arrow(97),
    ...tag('{previous.ja}', 128, true),
    arrow(193),
    ...tag('当駅', 225, false),
  ];
}

/** Everything printed is placed in diodes from the matrix's top left corner, negative upwards. */
interface Print {
  readonly margin: number;
  readonly top: number;
}

const printed = ({ margin, top }: Print) => {
  const x = (at: number) => (at + margin) * PRINT;
  const y = (at: number) => (at - top) * PRINT;
  return {
    x,
    y,
    text: (
      text: SignTemplate,
      at: readonly [number, number],
      size: number,
      more: Partial<Extract<SignItem, { kind: 'text' }>> = {},
    ): SignItem => ({
      kind: 'text',
      text,
      x: x(at[0]),
      y: y(at[1]),
      size: size * PRINT,
      weight: 500,
      fill: WHITE,
      baseline: 'middle',
      ...more,
      ...(more.w ? { w: more.w * PRINT } : {}),
    }),
  };
};

/** Symbol, line name and direction. Sizes differ between the older and the newer housings. */
interface HeaderSize {
  readonly symbol: number;
  readonly line: readonly [number, number];
  readonly direction: readonly [number, number, number];
  /** Heights of the line's and the direction's two texts. */
  readonly ys: readonly [number, number, number, number];
}

function headerBlock(
  field: 'header' | 'header2',
  print: Print,
  size: HeaderSize,
  at: { readonly symbol: number; readonly line: number; readonly direction: number },
  room: { readonly line: number; readonly direction: number },
  when: SignWhen,
): SignItem[] {
  const p = printed(print);
  const [lineJa, lineEn, directionJa, directionEn] = size.ys;
  const symbolY = (lineJa + lineEn) / 2 - size.symbol / 2;
  return [
    {
      kind: 'rect',
      x: p.x(at.symbol),
      y: p.y(symbolY),
      w: size.symbol * PRINT,
      h: size.symbol * PRINT,
      fill: `$${field}.lineColorHex`,
      when,
    },
    p.text(
      `{${field}.lineCode}`,
      [at.symbol + size.symbol / 2, symbolY + size.symbol * 0.53],
      size.symbol * 0.84,
      { align: 'center', when },
    ),
    p.text(`{${field}.line.ja}`, [at.line, lineJa], size.line[0], { w: room.line, when }),
    p.text(`{${field}.line.en}`, [at.line, lineEn], size.line[1], { w: room.line, when }),
    p.text(`{${field}.direction.ja}`, [at.direction, directionJa], size.direction[0], {
      w: room.direction - 2.6 * size.direction[2],
      trail: [
        {
          kind: 'text',
          text: '方面',
          x: size.direction[2] * 0.5 * PRINT,
          y: 0.4 * PRINT,
          size: size.direction[2] * PRINT,
          baseline: 'middle',
          fill: WHITE,
        },
      ],
      when,
    }),
    p.text(`for {${field}.direction.en}`, [at.direction, directionEn], size.direction[1], {
      w: room.direction,
      when,
    }),
  ];
}

const HEADS = {
  type: ['種　　別', 'Type'],
  position: ['乗車位置', 'Boarding Position'],
  nameOrPosition: ['列車名／乗車位置', 'Train Name／Boarding Position'],
  time: ['時　　刻', 'Departure Time'],
  destination: ['行　　先', 'Destination'],
  delay: ['遅　　れ', 'Delay'],
} as const;

const columnHeads = (
  print: Print,
  heads: readonly (readonly [keyof typeof HEADS, number])[],
  fill: string,
): SignItem[] => {
  const p = printed(print);
  return heads.flatMap(([head, x]) => [
    p.text(HEADS[head][0], [x, -8.9], 5.1, {
      align: 'center',
      fill,
      ...(head === 'position' ? { tracking: 4 * PRINT * 0.9 } : {}),
    }),
    p.text(HEADS[head][1], [x, -4.2], 4.2, { align: 'center', fill }),
  ]);
};

/** The matrix, the sheet around it and the box they hang in, all measured in diodes. */
function board(
  id: string,
  columns: Columns,
  print: Print,
  below: number,
  rows: number,
  sheet: readonly SignItem[],
  {
    lit,
    position = false,
  }: {
    readonly lit?: {
      readonly from: number;
      readonly to: number;
      readonly items: readonly SignItem[];
    };
    readonly position?: boolean;
  } = {},
): BoardLayout {
  const h = rows * (ROW_DOTS + GAP_DOTS) - GAP_DOTS;
  const trains = Array.from({ length: rows }, (_, row) => trainRow(row, columns));
  const w = columns.dots + 2 * print.margin;
  const total = h + below - print.top;
  const middle = (below + h + print.top) / 2;
  const z = 0.13;
  const face = (y0: number, y1: number, offset: number) =>
    [0, (middle - (y0 + y1) / 2) * PITCH_M, z + offset] as const;
  const panels: PlacedPanel[] = [
    {
      id: 'sheet',
      kind: 'print',
      px: [w * PRINT, -print.top * PRINT],
      background: INK,
      items: sheet,
      sizeM: [w * PITCH_M, -print.top * PITCH_M],
      at: face(print.top, 0, 0.001),
    },
    {
      id: 'matrix',
      kind: 'led',
      px: [columns.dots, h],
      background: '#000000',
      matrix: { rowDots: ROW_DOTS, gapDots: GAP_DOTS, unlit: 0x3a3330 },
      items: position
        ? [
            ...trains.slice(0, -1),
            // The last row gives way to the train's position until the train comes in.
            ...trains.slice(-1).flatMap((last): SignItem[] => [
              { ...last, when: { known: ['row.hour'], unknown: ['previous'] } },
              { ...last, when: { known: ['row.hour', 'previous'], notPhase: ['idle'] } },
            ]),
            ...positionLine(rows - 1),
          ]
        : trains,
      sizeM: [columns.dots * PITCH_M, h * PITCH_M],
      at: face(0, h, 0.001),
    },
  ];
  if (lit) {
    panels.push({
      id: 'header',
      kind: 'lightbox',
      px: [columns.dots * PRINT, (lit.to - lit.from) * PRINT],
      background: '#07080a',
      items: lit.items,
      sizeM: [columns.dots * PITCH_M, (lit.to - lit.from) * PITCH_M],
      at: face(lit.from, lit.to, 0.003),
    });
  }
  const size = [w * PITCH_M, total * PITCH_M] as const;
  const box = (
    s: readonly [number, number, number],
    at: readonly [number, number, number],
  ): HousingBox => ({ size: s, at, colour: HOUSING, metalness: 0.4, roughness: 0.45 });
  const postX = size[0] * 0.355;
  return {
    id,
    languages: [
      ['ja', 6],
      ['en', 6],
    ],
    panels,
    housing: [
      box([size[0], size[1], 2 * z], [0, 0, 0]),
      // Lip under the matrix, where the front folds down.
      box([size[0], 0.02, 2 * z + 0.05], [0, -size[1] / 2 - 0.01, 0]),
      ...[-postX, postX].map((x) => box([0.12, 0.3, 0.12], [x, size[1] / 2 + 0.15, 0])),
    ],
  };
}

const SIDE_PRINT: Print = { margin: 9, top: -33 };

/**
 * Side or island platform of an urban loop: five rows, one track, header printed on the sheet.
 * Photographs: platforms 1 and 2 of the loop's main station, September 2020 to May 2026.
 */
export const jrWestLoopBoard: BoardLayout = (() => {
  const p = printed(SIDE_PRINT);
  const number = (field: 'left' | 'right', x: number) =>
    p.text(`{${field}}`, [x, -21.5], 20, { align: 'center', when: { known: [field] } });
  return board(
    'jr-west-loop',
    {
      dots: 288,
      type: [0, 64],
      position: [64, 48],
      digits: 'half',
      time: 112,
      destination: 160,
      delay: 224,
      arrows: false,
    },
    SIDE_PRINT,
    9,
    5,
    [
      number('left', 6),
      number('right', 282),
      ...headerBlock(
        'header',
        SIDE_PRINT,
        {
          symbol: 9.4,
          line: [5.4, 4.5],
          direction: [8.6, 6.4, 6.8],
          ys: [-27.2, -21.8, -25.4, -17],
        },
        { symbol: 70.5, line: 82.7, direction: 138.5 },
        { line: 53, direction: 86 },
        { unknown: ['left'] },
      ),
      // With the number on the left the line stands beside it and the direction takes the rest.
      ...headerBlock(
        'header',
        SIDE_PRINT,
        {
          symbol: 9.3,
          line: [4.8, 4.5],
          direction: [7.6, 6.2, 5],
          ys: [-26.5, -21.4, -25, -16.7],
        },
        { symbol: 19, line: 30.9, direction: 72.3 },
        { line: 38, direction: 215 },
        { known: ['left'] },
      ),
      ...[0, 1, 2, 3].flatMap((i): SignItem[] => {
        const x = 19.1 + i * 6.75;
        const when: SignWhen = { known: ['left', `header.through.${i}.letter`] };
        return [
          {
            kind: 'rect',
            x: p.x(x),
            y: p.y(-18.2),
            w: 4.6 * PRINT,
            h: 5.1 * PRINT,
            fill: `$header.through.${i}.colorHex`,
            when,
          },
          p.text(`{header.through.${i}.letter}`, [x + 2.3, -15.5], 4.8, {
            align: 'center',
            fill: `$header.through.${i}.inkHex`,
            when,
          }),
        ];
      }),
      ...columnHeads(
        SIDE_PRINT,
        [
          ['type', 32],
          ['position', 88.4],
          ['time', 136.6],
          ['destination', 192.2],
          ['delay', 255.8],
        ],
        WHITE,
      ),
    ],
    { position: true },
  );
})();

const ISLAND_PRINT: Print = { margin: 9, top: -61 };
const LIT_PRINT: Print = { margin: 0, top: -46 };

/**
 * Board shared by the two tracks of an island: arrows at both ends say which side a train leaves
 * from, and the header is lit from behind. Photographs: platforms 0 to 5, March 2025 to July 2026.
 */
export const jrWestIslandBoard: BoardLayout = (() => {
  const p = printed(LIT_PRINT);
  const size: HeaderSize = {
    symbol: 16,
    line: [7.6, 6.2],
    direction: [10.6, 7.8, 7.6],
    ys: [-37.4, -28.2, -36, -25.4],
  };
  const number = (field: 'left' | 'right', x: number) =>
    p.text(`{${field}}`, [x, -31.4], 28, { align: 'center', when: { known: [field] } });
  return board(
    'jr-west-island',
    {
      dots: 320,
      type: [16, 32],
      position: [48, 80],
      digits: 'full',
      time: 128,
      destination: 176,
      delay: 240,
      arrows: true,
    },
    ISLAND_PRINT,
    9,
    5,
    columnHeads(
      ISLAND_PRINT,
      [
        ['type', 32],
        ['nameOrPosition', 88.5],
        ['time', 153],
        ['destination', 208.7],
        ['delay', 272],
      ],
      '#77736c',
    ),
    {
      lit: {
        from: -46,
        to: -18,
        items: [
          number('left', 9.5),
          number('right', 310.5),
          ...headerBlock(
            'header',
            LIT_PRINT,
            size,
            { symbol: 45, line: 65, direction: 122 },
            { line: 50, direction: 156 },
            { unknown: ['header2.line'] },
          ),
          ...headerBlock(
            'header',
            LIT_PRINT,
            size,
            { symbol: 22, line: 41, direction: 72 },
            { line: 28, direction: 81 },
            { known: ['header2.line'] },
          ),
          ...headerBlock(
            'header2',
            LIT_PRINT,
            size,
            { symbol: 160, line: 179, direction: 215 },
            { line: 33, direction: 85 },
            { known: ['header2.line'] },
          ),
        ],
      },
    },
  );
})();
