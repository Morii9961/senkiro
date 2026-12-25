import type { BoardLayout, SignItem } from './layout.ts';
import { cabinet, pen } from './pen.ts';

// Wide LCD boards of Sapporo Subway, measured on photographs of December 2026. The city's mark is
// left out. Sizes in metres are estimates.

const W = 1600;
const H = 384;
const box = cabinet([2.1, 0.55, 0.3], 0x2f3232, { metalness: 0.3, roughness: 0.55 });
const s = pen(W, H, 500);
const SHEET = [400, 550] as const;
const p = pen(...SHEET, 700);
const PALE = '#d9dbda';

/** The first train without a label, the one after it marked as such. */
function train(row: number): SignItem {
  const turn = { everyS: 5, of: 3, is: row === 0 ? [0, 1] : [2] };
  return {
    kind: 'row',
    row,
    y: 0,
    when: { turn, known: ['row.hour'] },
    items: [
      s.text('{row.hour}:{row.minute}', 0.157, 0.27, 0.47, '#ffffff', { room: 0.255 }),
      ...(row === 1 ? [s.text('後発', 0.345, 0.24, 0.22, '#f45cf0')] : []),
      ...s.code('row.destinationCode', 0.446, 0.265, 0.185, '#23252c', '#f3f3f6', {
        stroke: '$row.destinationColour',
        lineWidth: 11,
      }),
      s.text('{row.destination.ja}', 0.715, 0.26, 0.37, '#ffffff', {
        gaps: [0, 0, 1, 0.3],
        room: 0.41,
      }),
      s.text('行', 0.962, 0.34, 0.24, '#ffffff'),
      s.text('for {row.destination.en}', 0.68, 0.61, 0.19, '#79c0ff', { room: 0.5 }),
    ],
  };
}

const at = (points: readonly (readonly [number, number])[]) =>
  points.map(([x, y]) => [x * W, y * H] as const);

/** The wooden clock tower drawn faintly behind the time. */
const tower: SignItem[] = [
  {
    kind: 'polygon',
    points: at([
      [0.03, 0.77],
      [0.045, 0.66],
      [0.15, 0.66],
      [0.158, 0.77],
    ]),
    fill: '#c98cae',
  },
  {
    kind: 'polygon',
    points: at([
      [0.062, 0.77],
      [0.094, 0.63],
      [0.125, 0.77],
    ]),
    fill: '#a9aed0',
    stroke: '#d3a3c4',
    lineWidth: 3,
  },
  {
    kind: 'rect',
    x: 0.081 * W,
    y: 0.5 * H,
    w: 0.027 * W,
    h: 0.14 * H,
    fill: '#a9aed0',
    stroke: '#c7c9e2',
    lineWidth: 2,
  },
  {
    kind: 'polygon',
    points: at([
      [0.075, 0.51],
      [0.0945, 0.43],
      [0.114, 0.51],
    ]),
    fill: '#a9aed0',
    stroke: '#d3a3c4',
    lineWidth: 4,
  },
  {
    kind: 'polygon',
    open: true,
    points: at([
      [0.0945, 0.54],
      [0.0945, 0.585],
      [0.099, 0.585],
    ]),
    stroke: '#5b5f86',
    lineWidth: 3,
  },
];

export const sapporoSubwayBoard: BoardLayout = {
  id: 'sapporo-subway',
  languages: [['ja', 5]],
  panels: [
    {
      id: 'sheet',
      kind: 'print',
      px: SHEET,
      background: '#2f3232',
      items: [
        p.text('{track}', 0.47, 0.34, 0.4, PALE),
        p.text('{header.direction.ja}', 0.42, 0.64, 0.125, PALE, {
          room: 0.62,
          trail: [
            {
              kind: 'text',
              text: '方面',
              x: 4,
              y: 8,
              size: 48,
              weight: 700,
              baseline: 'middle',
              fill: PALE,
            },
          ],
        }),
        p.text('for {header.direction.en}', 0.5, 0.78, 0.085, PALE, { room: 0.92 }),
      ],
      ...box.front(0, 0, 0.19, 1),
    },
    {
      id: 'screen',
      kind: 'lcd',
      px: [W, H],
      background: {
        gradient: [
          [0, '#3c446e'],
          [0.76, '#5a638f'],
          [0.77, '#08080c'],
          [1, '#08080c'],
        ],
      },
      items: [...tower, train(0), train(1)],
      ...box.front(0.195, 0.15, 0.895, 0.79),
    },
  ],
  housing: box.housing,
};
