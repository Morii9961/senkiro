import type { BoardLayout, SignItem } from './layout.ts';
import { cabinet, pen } from './pen.ts';

// Three-colour LED boards of Nagoya Subway with a clock beside the matrix, measured on a photograph
// of May 2025. It shows no approaching train and no Latin on the matrix, so neither is drawn.

const box = cabinet([2.4, 0.38, 0.28], 0x222426, { metalness: 0.4, roughness: 0.45 });
const SHEET = [2000, 72] as const;
const sheet = pen(...SHEET);
const CLOCK = 256;
const dial = pen(CLOCK, CLOCK);
const INK = '#1f2022';

const train = (row: number): SignItem => ({
  kind: 'row',
  row,
  y: row * 32,
  when: { known: ['row.hour'] },
  items: [
    {
      kind: 'box',
      text: '{row.hour}:{row.minute}',
      x: 0,
      y: 1,
      w: 76,
      h: 30,
      fill: '#8dff1e',
    },
    { kind: 'box', text: '{row.destination.ja}', x: 152, y: 1, w: 180, h: 30, fill: '#ff5a1e' },
  ],
});

const numerals = Array.from({ length: 12 }, (_, i) => {
  const angle = ((i + 1) / 12) * Math.PI * 2;
  return dial.text(
    `${i + 1}`,
    0.5 + Math.sin(angle) * 0.37,
    0.51 - Math.cos(angle) * 0.37,
    0.115,
    INK,
  );
});

export const nagoyaSubwayBoard: BoardLayout = {
  id: 'nagoya-subway',
  languages: [['ja', 5]],
  panels: [
    {
      id: 'sheet',
      kind: 'print',
      px: SHEET,
      background: '#222426',
      items: [
        sheet.text('発車時刻', 0.07, 0.62, 0.3, '#e6e7e8'),
        sheet.text('行　先', 0.375, 0.62, 0.3, '#e6e7e8'),
        sheet.text(
          '{header.direction.ja}方面 For {header.direction.en}',
          0.935,
          0.5,
          0.56,
          '#e6e7e8',
          { align: 'right', room: 0.52 },
        ),
        ...sheet.arrow(0.99, 0.945, 0.5, 0.36, 0.12, '#e6e7e8', {}),
      ],
      ...box.front(0.15, 0.01, 0.972, 0.195),
    },
    {
      id: 'track',
      kind: 'print',
      px: [48, 84],
      background: '#e8e8e6',
      items: [pen(48, 84).text('{track}', 0.5, 0.54, 0.85, INK)],
      ...box.front(0.978, 0.05, 0.999, 0.28),
    },
    {
      id: 'clock',
      kind: 'lightbox',
      px: [CLOCK, CLOCK],
      background: '#dfe3e2',
      items: [
        ...numerals,
        {
          kind: 'hands',
          time: 'clock',
          x: CLOCK / 2,
          y: CLOCK / 2,
          hour: [58, 11],
          minute: [86, 8],
          stroke: INK,
        },
      ],
      ...box.front(0.022, 0.19, 0.112, 0.76),
    },
    {
      id: 'matrix',
      kind: 'led',
      px: [480, 64],
      background: '#000000',
      matrix: { rowDots: 32, gapDots: 0, unlit: 0x12110d },
      items: [train(0), train(1)],
      ...box.front(0.148, 0.215, 0.975, 0.913),
    },
  ],
  housing: [
    ...box.housing,
    // The gap between the clock and the matrix.
    { size: [0.006, 0.38, 0.284], at: [-0.89, 0, 0], colour: 0x0c0d0e },
  ],
};
