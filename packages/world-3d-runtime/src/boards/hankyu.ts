import type { BoardLayout, SignItem, SignTemplate } from './layout.ts';
import { cabinet, pen } from './pen.ts';

// Full-colour matrix of Hankyu: one train, a notice and a third line that tells where the next
// train is, measured on photographs of June 2025. Notices pass by and are dark between them.

const box = cabinet([1.95, 0.42, 0.34], 0xdcdcd6, { metalness: 0.2, roughness: 0.5 });
const GREEN = '#a6ff3c';
const ORANGE = '#ff9a2e';
const RED = '#ff4a1e';
const WHITE = '#ffffff';
const TRACK = [280, 420] as const;
const ROW = 26;

const cell = (
  text: SignTemplate,
  x: number,
  w: number,
  fill: string,
  more: Partial<Extract<SignItem, { kind: 'box' }>> = {},
): SignItem => ({ kind: 'box', text, x, y: 0, w, h: 24, fill, ...more });

export const hankyuBoard: BoardLayout = {
  id: 'hankyu',
  languages: [
    ['ja', 5],
    ['en', 5],
  ],
  panels: [
    {
      id: 'track',
      kind: 'print',
      px: TRACK,
      background: '#d2d2cb',
      items: [
        pen(...TRACK).disc(0.52, 0.5, 0.29, '#0d6650'),
        pen(...TRACK, 700).text('{track}', 0.52, 0.52, 0.44, WHITE),
      ],
      ...box.front(0, 0, 0.144, 1),
    },
    {
      id: 'matrix',
      kind: 'led',
      px: [384, 76],
      background: '#000000',
      matrix: { rowDots: 24, gapDots: 2, unlit: 0x15161a },
      items: [
        {
          kind: 'row',
          row: 0,
          y: 0,
          when: { known: ['row.hour'] },
          items: [
            cell('先発', 10, 50, ORANGE, { when: { language: 'ja' } }),
            cell('First', 10, 50, ORANGE, { halfW: 8, when: { language: 'en' } }),
            cell('{row.hour}:{row.minute}', 78, 58, GREEN, { align: 'right' }),
            { kind: 'rect', x: 143, y: 0, w: 76, h: 24, fill: '$row.typeGround' },
            cell('{row.type}', 145, 72, WHITE, { align: 'center', spread: true }),
            cell('{row.destination.ja}', 222, 160, WHITE, {
              align: 'center',
              spread: true,
              when: { language: 'ja' },
            }),
            cell('{row.destination.en}', 222, 160, WHITE, {
              halfW: 9,
              when: { language: 'en' },
            }),
          ],
        },
        {
          kind: 'row',
          row: 0,
          y: ROW * 2,
          when: { phase: ['approaching'], known: ['previous'] },
          items: [
            cell('{previous.ja}', 160, 60, RED, { align: 'right' }),
            {
              kind: 'polygon',
              points: [
                [238, 12],
                [229, 4],
                [229, 9],
                [222, 9],
                [222, 15],
                [229, 15],
                [229, 20],
              ].map(([x, y]) => [(x as number) + 6, y as number] as const),
              stroke: RED,
              lineWidth: 1.5,
            },
            cell('当駅', 252, 50, RED),
          ],
        },
      ],
      ...box.front(0.17, 0.15, 0.925, 0.845),
    },
  ],
  housing: box.housing,
};
