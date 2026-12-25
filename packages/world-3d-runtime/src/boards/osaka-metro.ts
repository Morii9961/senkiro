import type { BoardLayout, SignItem, SignWhen } from './layout.ts';

// Full-colour matrix boards of Osaka Metro, measured on photographs of April 2024 and April 2026;
// the bands for a train coming in and leaving are from photographs of February 2021.
// Sizes are counted in diodes; the pitch is an estimate, as no drawing gives it.

const PITCH_M = 0.004;
const W = 448;
const H = 160;
/** Housing around the matrix, in diodes: the coloured track panel stands on the left. */
const LEFT = 44;
const RIGHT = 18;
const TOP = 17;
const BOTTOM = 14;
const PRINT = 4;
const WHITE = '#ffffff';
const FIRST = '#ff3cf0';
const SECOND = '#3a8bff';
const ORANGE = '#ffa01e';
const HOUSING = 0x15171a;

const small = { kind: 'box', weight: 300, fill: WHITE } as const;

/** `line` is the place on the board: the upper one is larger. */
function train(row: number, line: 0 | 1, when: SignWhen): SignItem {
  const first = line === 0;
  const colour = row === 0 ? FIRST : SECOND;
  const size = first ? 34 : 26;
  const gap = first ? 20 : 26;
  return {
    kind: 'row',
    row,
    y: line * 52,
    when: { ...when, known: ['row.hour', ...(when.known ?? [])] },
    items: [
      {
        kind: 'text',
        text: '{row.hour}:{row.minute}',
        x: 95,
        y: 31,
        w: 90,
        size: 31,
        align: 'right',
        fill: WHITE,
      },
      { ...small, text: row === 0 ? '先発' : '次発', x: 104, y: 12, w: 32, h: 16, fill: colour },
      {
        ...small,
        text: row === 0 ? '1st.' : '2nd.',
        x: 104,
        y: 38,
        w: 32,
        h: 12,
        fill: colour,
        align: 'center',
      },
      {
        kind: 'text',
        text: '{row.destination.ja}',
        x: 250,
        y: first ? 32 : 30,
        w: 216,
        size,
        weight: first ? 700 : 500,
        tracking: gap,
        align: 'center',
        fill: WHITE,
      },
      {
        ...small,
        text: '{row.destinationReading}',
        x: 150,
        y: 38,
        w: 200,
        h: 12,
        align: 'center',
        when: { language: 'ja', known: ['row.destinationReading'] },
      },
      {
        ...small,
        text: 'for {row.destination.en}',
        x: 150,
        y: 38,
        w: 200,
        h: 12,
        halfW: 8,
        align: 'center',
        when: { language: 'en' },
      },
      {
        kind: 'rect',
        x: 374,
        y: 7,
        w: 66,
        h: 25,
        fill: '$header.lineColorHex',
        when: { known: ['row.destinationCode.whole'] },
      },
      {
        kind: 'text',
        text: '{row.destinationCode.whole}',
        x: 407,
        y: 28,
        w: 60,
        size: 24,
        align: 'center',
        fill: WHITE,
        when: { known: ['row.destinationCode.whole'] },
      },
    ],
  };
}

/** This station and the one before it, with outlined arrows pointing the way the train comes. */
function position(
  field: 'here' | 'previous',
  x: number,
  arrow: number,
  when: SignWhen,
): SignItem[] {
  const y = 60;
  return [
    {
      ...small,
      text: `{${field}.ja}`,
      x: x - 32,
      y,
      w: 80,
      h: 16,
      spread: true,
      align: 'right',
      when,
    },
    {
      ...small,
      text: `{${field}Reading}`,
      x: x - 32,
      y: y + 17,
      w: 142,
      h: 12,
      align: 'center',
      when: { ...when, language: 'ja', known: [...(when.known ?? []), `${field}Reading`] },
    },
    {
      ...small,
      text: `{${field}.en}`,
      x: x - 32,
      y: y + 17,
      w: 142,
      h: 12,
      halfW: 8,
      align: 'center',
      when: { ...when, language: 'en' },
    },
    { kind: 'rect', x: x + 54.5, y: y - 0.5, w: 24, h: 16, stroke: WHITE, when },
    {
      ...small,
      text: `{${field}Code.whole}`,
      x: x + 56,
      y: y + 2,
      w: 21,
      h: 12,
      align: 'center',
      when,
    },
    {
      kind: 'polygon',
      points: [
        [0, 11],
        [15, 1],
        [15, 6],
        [30, 6],
        [30, 17],
        [15, 17],
        [15, 22],
      ].map(([px, py]) => [arrow + (px as number), y + 2 + (py as number)] as const),
      stroke: ORANGE,
      lineWidth: 2,
      when,
    },
  ];
}

const dotted = (y: number, when: SignWhen = {}): SignItem[] =>
  Array.from({ length: W / 2 }, (_, i) => ({
    kind: 'rect',
    x: i * 2,
    y,
    w: 1,
    h: 1,
    fill: '#b8b8b8',
    when,
  }));

const IDLE: SignWhen = { phase: ['idle'] };
const WITH_POSITION: SignWhen = {
  ...IDLE,
  known: ['here', 'hereCode.whole', 'previous', 'previousCode.whole'],
};
const WITHOUT_POSITION: SignWhen = { ...IDLE, unknown: ['previous'] };

const COMING: SignWhen = { phase: ['approaching'] };
const LEAVING: SignWhen = { phase: ['dwelling'] };

/** One coach from the side, in dots, with the line's stripe. */
const coach = (x: number, cabLeft: boolean): SignItem[] => {
  const part = (px: number, y: number, w: number, h: number, fill: string): SignItem => ({
    kind: 'rect',
    x: x + px,
    y: 62 + y,
    w,
    h,
    fill,
    when: COMING,
  });
  return [
    part(cabLeft ? 3 : 0, 3, cabLeft ? 65 : 68, 26, '#c9c6cc'),
    ...(cabLeft ? [part(0, 9, 3, 20, '#c9c6cc'), part(1, 10, 4, 9, '#3f7fc0')] : []),
    part(0, 4, 68, 2, '$header.lineColorHex'),
    part(0, 20, 68, 3, '$header.lineColorHex'),
    ...[9, 27, 45].map((d) => part(d, 9, 11, 9, '#4d8fd0')),
    ...[21, 39, 57].flatMap((d) => [part(d, 7, 5, 22, '#8b8890'), part(d + 1, 9, 3, 8, '#2f5f94')]),
    ...[6, 14, 48, 56].map((d) => part(d, 30, 6, 4, '#55555c')),
  ];
};

const band = (x: number, w: number, when: SignWhen): SignItem => ({
  kind: 'rect',
  x,
  y: 62,
  w,
  h: 37,
  fill: ORANGE,
  when,
});

const m = (dots: number) => dots * PITCH_M;
const X0 = -(LEFT + W + RIGHT) / 2;
const Y0 = (TOP + H + BOTTOM) / 2;
const DEPTH_M = 0.34;
const FACE = DEPTH_M / 2 + 0.001;

export const osakaMetroBoard: BoardLayout = {
  id: 'osaka-metro',
  languages: [
    ['ja', 5],
    ['en', 5],
  ],
  panels: [
    {
      id: 'sheet',
      kind: 'print',
      px: [W * PRINT, TOP * PRINT],
      background: '#0d0f12',
      items: [
        {
          kind: 'text',
          text: '発車時刻',
          x: 5 * PRINT,
          y: 9 * PRINT,
          size: 10.4 * PRINT,
          baseline: 'middle',
          fill: '#e8eaec',
        },
        {
          kind: 'text',
          text: 'Departure Time',
          x: 50 * PRINT,
          y: 9.6 * PRINT,
          w: 47 * PRINT,
          size: 7 * PRINT,
          baseline: 'middle',
          fill: '#e8eaec',
        },
        {
          kind: 'text',
          text: '行',
          x: 200 * PRINT,
          y: 9 * PRINT,
          size: 12.5 * PRINT,
          baseline: 'middle',
          fill: '#c9cbce',
        },
        {
          kind: 'text',
          text: '先',
          x: 228 * PRINT,
          y: 9 * PRINT,
          size: 12.5 * PRINT,
          baseline: 'middle',
          fill: '#c9cbce',
        },
        {
          kind: 'text',
          text: 'Destination',
          x: 247 * PRINT,
          y: 9.8 * PRINT,
          w: 48 * PRINT,
          size: 9 * PRINT,
          baseline: 'middle',
          fill: '#c9cbce',
        },
      ],
      sizeM: [m(W), m(TOP)],
      at: [m(X0 + LEFT + W / 2), m(Y0 - TOP / 2), FACE],
    },
    {
      id: 'track',
      kind: 'lightbox',
      px: [36 * PRINT, H * PRINT],
      background: '$header.lineColorHex',
      font: 'Arial, "Helvetica Neue", sans-serif',
      items: [
        {
          kind: 'text',
          text: '{track}',
          x: 18 * PRINT,
          y: 142 * PRINT,
          w: 27 * PRINT,
          size: 168 * PRINT,
          weight: 700,
          align: 'center',
          fill: WHITE,
        },
      ],
      sizeM: [m(36), m(H)],
      at: [m(X0 + LEFT - 22), m(Y0 - TOP - H / 2), FACE],
    },
    {
      id: 'matrix',
      kind: 'led',
      px: [W, H],
      background: '#000000',
      matrix: { rowDots: H, gapDots: 0, unlit: 0x0b0b10 },
      items: [
        train(0, 0, { notPhase: ['dwelling'] }),
        train(1, 1, WITHOUT_POSITION),
        // Once the train stands here, the line above is for the one after it.
        train(1, 0, LEAVING),
        ...coach(66, true),
        ...coach(136, false),
        band(208, 238, COMING),
        {
          kind: 'box',
          text: '電車が到着します',
          x: 216,
          y: 67,
          w: 216,
          h: 27,
          fill: '#000000',
          when: COMING,
        },
        band(2, 444, LEAVING),
        {
          kind: 'box',
          text: '電車が発車します',
          x: 18,
          y: 67,
          w: 208,
          h: 27,
          fill: '#000000',
          when: LEAVING,
        },
        {
          kind: 'box',
          text: 'Train Departing',
          x: 252,
          y: 67,
          w: 182,
          h: 27,
          halfW: 12,
          fill: '#000000',
          when: LEAVING,
        },
        ...dotted(51, WITHOUT_POSITION),
        ...position('here', 42, 173, WITH_POSITION),
        ...position('previous', 261, 401, WITH_POSITION),
        // The band below carries passing announcements and is dark between them.
        ...dotted(103),
      ],
      sizeM: [m(W), m(H)],
      at: [m(X0 + LEFT + W / 2), m(Y0 - TOP - H / 2), FACE],
    },
  ],
  housing: [
    {
      size: [m(LEFT + W + RIGHT), m(TOP + H + BOTTOM), DEPTH_M],
      at: [0, 0, 0],
      colour: HOUSING,
      metalness: 0.35,
      roughness: 0.4,
    },
    {
      size: [m(LEFT + W + RIGHT - 50), 0.07, DEPTH_M - 0.08],
      at: [0, m(Y0) + 0.035, 0],
      colour: 0x0e1012,
      metalness: 0.35,
      roughness: 0.5,
    },
  ],
};
