import type { BoardLayout, SignColour, SignItem, SignWhen } from './layout.ts';
import { cabinet, pen } from './pen.ts';

// LCD boards of Kyoto Subway, in use since November 2022, measured on photographs of January 2023.

const W = 1540;
const H = 840;
const s = pen(W, H);
const bold = pen(W, H, 700);
const box = cabinet([1.75, 0.7, 0.3], 0xd3d2cd, { metalness: 0.2, roughness: 0.5 });
const SIDE = [560, 700] as const;
const f = pen(...SIDE);
const WHITE = '#ffffff';
const INK = '#26282a';
const YELLOW = '#fff07a';
const BLUE = '#7fdcff';
const LINE = '#c4cbe0';

const round = (x: number, y: number, r: number): SignItem[] =>
  s.code('row.destinationCode', x, y, r, '$row.destinationInk', '$row.destinationColour');

const first: SignItem = {
  kind: 'row',
  row: 0,
  y: 0,
  when: { known: ['row.hour'] },
  items: [
    s.text('{row.hour}:{row.minute}', 0.163, 0.155, 0.19, WHITE),
    s.rect(0.015, 0.256, 0.302, 0.355, YELLOW, { radius: 8 }),
    s.rect(0.159, 0.256, 0.162, 0.355, '#0b0b0d'),
    s.text('先 発', 0.087, 0.308, 0.075, INK),
    s.text('せんぱつ', 0.232, 0.308, 0.07, INK, { room: 0.125, when: { language: 'ja' } }),
    s.text('1st', 0.232, 0.308, 0.08, INK, { when: { language: 'en' } }),
    ...round(0.376, 0.205, 0.105),
    s.text('{row.destination.ja}', 0.67, 0.215, 0.27, WHITE, {
      gaps: [0, 0, 0.95, 0.2],
      room: 0.44,
    }),
    s.text('行', 0.938, 0.268, 0.13, WHITE),
    s.text('{row.destinationReading}', 0.57, 0.45, 0.13, WHITE, {
      room: 0.6,
      when: { language: 'ja' },
      trail: [
        { kind: 'text', text: 'ゆき', x: 8, y: 8, size: 66, fill: WHITE, baseline: 'middle' },
      ],
    }),
    s.text('for {row.destination.en}', 0.527, 0.45, 0.15, WHITE, {
      room: 0.92,
      when: { language: 'en' },
    }),
  ],
};

const second: SignItem = {
  kind: 'row',
  row: 1,
  y: 0,
  when: { known: ['row.hour'] },
  items: [
    s.rect(0.01, 0.627, 0.086, 0.681, BLUE, { radius: 4 }),
    s.rect(0.01, 0.686, 0.086, 0.74, BLUE, { radius: 4 }),
    s.text('次 発', 0.048, 0.656, 0.043, INK),
    s.text('じはつ', 0.048, 0.714, 0.043, INK, { when: { language: 'ja' } }),
    s.text('2nd', 0.048, 0.714, 0.05, INK, { when: { language: 'en' } }),
    s.text('{row.hour}:{row.minute}', 0.204, 0.686, 0.128, WHITE),
    s.text('{row.type.ja}', 0.379, 0.656, 0.06, YELLOW),
    s.text('{row.typeReading}', 0.379, 0.716, 0.045, YELLOW, {
      when: { language: 'ja', known: ['row.typeReading'] },
    }),
    s.text('{row.type.en}', 0.379, 0.716, 0.058, YELLOW, { when: { language: 'en' } }),
    ...round(0.489, 0.684, 0.055),
    s.text('{row.destination.ja}', 0.532, 0.686, 0.115, WHITE, {
      align: 'left',
      room: 0.185,
      trail: [{ kind: 'text', text: '行', x: 8, y: 12, size: 50, fill: WHITE, baseline: 'middle' }],
    }),
    s.text('{row.destinationReading}ゆき', 0.77, 0.692, 0.08, WHITE, {
      align: 'left',
      room: 0.215,
      when: { language: 'ja', known: ['row.destinationReading'] },
    }),
    s.text('for', 0.77, 0.655, 0.055, WHITE, { align: 'left', when: { language: 'en' } }),
    s.text('{row.destination.en}', 0.77, 0.716, 0.068, WHITE, {
      align: 'left',
      room: 0.215,
      when: { language: 'en' },
    }),
  ],
};

/** One station of the row that shows the train coming nearer. */
function stop(
  field: 'here' | 'previous' | 'earlier',
  x0: number,
  x1: number,
  colours: readonly [ground: SignColour, code: SignColour, ink: SignColour],
  when: SignWhen,
): SignItem[] {
  const [ground, code, ink] = colours;
  const name = (x0 + x1) / 2 + 0.03;
  return [
    s.rect(x0, 0.83, x1, 0.975, ground, { radius: 60, when }),
    ...s.code(`${field}Code`, x0 + 0.042, 0.9, 0.066, WHITE, code, { when }),
    ...(field === 'here'
      ? [
          s.text('当　駅', name, 0.874, 0.066, ink, { when }),
          s.text('This Station', name, 0.94, 0.05, ink, { when }),
        ]
      : [
          s.text(`{${field}.ja}`, name, 0.874, 0.066, ink, { gaps: [0, 0, 1], room: 0.17, when }),
          s.text(`{${field}.en}`, name, 0.94, 0.05, ink, { room: 0.17, when }),
        ]),
  ];
}

const POSITION: SignWhen = {
  phase: ['idle'],
  known: ['hereCode.whole', 'previousCode.whole', 'earlierCode.whole'],
};
const COMING: SignWhen = { phase: ['approaching'] };

/** The band glows upwards from the lower edge. */
const glow = (when: SignWhen): SignItem[] =>
  ['#0a2a18', '#0d5a30', '#12944d', '#1fc468'].map((fill, i) =>
    s.rect(0, 0.92 + i * 0.02, 1, 0.94 + i * 0.02, fill, { when }),
  );

export const kyotoSubwayBoard: BoardLayout = {
  id: 'kyoto-subway',
  languages: [
    ['ja', 5],
    ['en', 5],
  ],
  panels: [
    {
      id: 'side',
      kind: 'print',
      px: SIDE,
      background: '#d3d2cd',
      items: [
        f.rect(0.1, 0, 0.27, 0.52, '$header.lineColorHex'),
        ...(['next', 'last'] as const).flatMap((end, i) =>
          f.code(`header.${end}`, 0.185, 0.58 + i * 0.3, 0.07, WHITE, '$header.lineColorHex', {
            stroke: '#d3d2cd',
            lineWidth: 8,
          }),
        ),
        ...[0, 1, 2].map(
          (i): SignItem => ({
            kind: 'polygon',
            open: true,
            points: (
              [
                [0.13, 0.67 + i * 0.045],
                [0.185, 0.705 + i * 0.045],
                [0.24, 0.67 + i * 0.045],
              ] as const
            ).map(([x, y]) => [x * SIDE[0], y * SIDE[1]] as const),
            stroke: '$header.lineColorHex',
            lineWidth: 9,
          }),
        ),
        {
          kind: 'rect',
          x: 0.41 * SIDE[0],
          y: 0.09 * SIDE[1],
          w: 0.42 * SIDE[0],
          h: 0.345 * SIDE[1],
          radius: 24,
          stroke: INK,
          lineWidth: 4,
        },
        pen(...SIDE, 700).text('{track}', 0.62, 0.275, 0.33, INK),
        f.text('{header.direction.ja}', 0.33, 0.6, 0.1, INK, {
          align: 'left',
          room: 0.64,
          when: { known: ['header.direction2'] },
        }),
        f.text('{header.direction2.ja}', 0.33, 0.73, 0.1, INK, {
          align: 'left',
          room: 0.48,
          trail: [
            { kind: 'text', text: '方面', x: 4, y: 12, size: 40, fill: INK, baseline: 'middle' },
          ],
          when: { known: ['header.direction2'] },
        }),
        f.text('{header.direction.ja}', 0.33, 0.66, 0.1, INK, {
          align: 'left',
          room: 0.48,
          trail: [
            { kind: 'text', text: '方面', x: 4, y: 12, size: 40, fill: INK, baseline: 'middle' },
          ],
          when: { unknown: ['header.direction2'] },
        }),
        f.text('for {header.direction.en}', 0.33, 0.835, 0.055, INK, { align: 'left', room: 0.64 }),
        f.text('{header.direction2.en}', 0.33, 0.9, 0.055, INK, {
          align: 'left',
          room: 0.64,
          when: { known: ['header.direction2'] },
        }),
      ],
      ...box.front(0, 0, 0.32, 1),
    },
    {
      id: 'screen',
      kind: 'lcd',
      px: [W, H],
      background: '#0b0b0d',
      items: [
        first,
        s.rect(0, 0.564, 1, 0.569, LINE),
        second,
        s.rect(0, 0.802, 1, 0.807, LINE),
        ...glow(POSITION),
        ...stop('here', 0, 0.27, [WHITE, '#17181a', INK], POSITION),
        ...s.arrow(0.284, 0.342, 0.9, 0.07, 0.022, WHITE, POSITION),
        ...stop('previous', 0.353, 0.627, ['#5f6670', '#1cc6a4', WHITE], POSITION),
        ...s.arrow(0.643, 0.702, 0.9, 0.07, 0.022, WHITE, POSITION),
        ...stop('earlier', 0.716, 0.99, [WHITE, '#17181a', INK], POSITION),
        ...glow(COMING),
        s.text('まもなく電車がまいります', 0.5, 0.872, 0.118, '#fff2b8', { when: COMING }),
        bold.text('The train will arrive shortly.', 0.5, 0.96, 0.066, WHITE, { when: COMING }),
      ],
      ...box.front(0.322, 0.055, 0.972, 0.945),
    },
  ],
  housing: box.housing,
};
