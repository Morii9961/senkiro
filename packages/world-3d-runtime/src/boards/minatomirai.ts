import type { BoardLayout, SignItem } from './layout.ts';
import { cabinet, pen } from './pen.ts';

// Three-colour LED boards of the Minatomirai Line, measured on a photograph of December 2021. That
// station had colour screens a year later; no photograph of those is sharp enough to copy.

const GREEN = '#9dff1e';
const RED = '#ff1f3a';
const SHEET = [1660, 150] as const;
const TRACK = [340, 390] as const;
const WHITE = '#eeefee';

const cell = { kind: 'box', y: 0, h: 16 } as const;

const train = (row: number): SignItem => ({
  kind: 'row',
  row,
  y: row * 16,
  when: { known: ['row.hour'] },
  items: [
    {
      kind: 'rect',
      x: 0,
      y: 0,
      w: 52,
      h: 16,
      fill: RED,
      when: { known: ['row.typeGround'] },
    },
    ...(
      [
        [{ unknown: ['row.typeGround'] }, GREEN],
        [{ known: ['row.typeGround'] }, '#ffd0a0'],
      ] as const
    ).flatMap(([when, fill]): SignItem[] => [
      { ...cell, text: '{row.type.ja}', x: 0, w: 32, fill, when: { ...when, language: 'ja' } },
      { ...cell, text: '{row.cars}両', x: 32, w: 20, fill, when: { ...when, language: 'ja' } },
      {
        ...cell,
        text: '{row.type.en}',
        x: 0,
        w: 30,
        capitals: true,
        fill,
        when: { ...when, language: 'en' },
      },
      {
        ...cell,
        text: '{row.cars}\ncars',
        x: 31,
        w: 20,
        align: 'center',
        fill,
        when: { ...when, language: 'en' },
      },
    ]),
    { ...cell, text: '{row.destination.ja}', x: 56, w: 58, fill: GREEN, when: { language: 'ja' } },
    {
      ...cell,
      text: '{row.destination.en}',
      x: 56,
      w: 66,
      align: 'center',
      capitals: true,
      fill: GREEN,
      when: { language: 'en' },
    },
    { ...cell, text: '{row.hour}:{row.minute}', x: 126, w: 36, fill: GREEN },
  ],
});

/** `side`: where the track number stands, towards the platform edge. */
function board(side: 'left' | 'right'): BoardLayout {
  const box = cabinet([2.2, 0.42, 0.22], 0xd4d6d5, { metalness: 0.3, roughness: 0.4 });
  const from = side === 'left' ? 0.172 : 0;
  const clockX = side === 'left' ? 0.86 : 0.05;
  return {
    id: `minatomirai-${side}`,
    languages: [
      ['ja', 5],
      ['en', 5],
    ],
    panels: [
      {
        id: 'track',
        kind: 'lightbox',
        px: TRACK,
        background: WHITE,
        items: [
          pen(...TRACK).disc(0.5, 0.5, 0.385, '#2b4ea0'),
          pen(...TRACK, 700).text('{track}', 0.5, 0.53, 0.62, '#ffffff'),
        ],
        ...box.front(side === 'left' ? 0.008 : 0.83, 0.02, side === 'left' ? 0.17 : 0.992, 0.98),
      },
      {
        id: 'sheet',
        kind: 'lightbox',
        px: SHEET,
        background: WHITE,
        items: [
          pen(...SHEET).text(
            '{header.direction.ja}方面  for {header.direction.en}',
            side === 'left' ? 0.42 : 0.6,
            0.53,
            0.46,
            '#17181a',
            { room: 0.76 },
          ),
        ],
        ...box.front(from, 0.02, from + 0.82, 0.36),
      },
      {
        id: 'clock',
        kind: 'led',
        px: [44, 18],
        background: '#000000',
        items: [
          {
            kind: 'box',
            text: '{clock}',
            x: 2,
            y: 1,
            w: 40,
            h: 16,
            align: 'center',
            fill: '#ff8a1e',
          },
        ],
        ...box.front(clockX, 0.1, clockX + 0.085, 0.29, 0.003),
      },
      {
        id: 'window',
        kind: 'print',
        px: [16, 16],
        background: '#0b0b0b',
        items: [],
        ...box.front(from, 0.36, from + 0.82, 0.97),
      },
      {
        id: 'matrix',
        kind: 'led',
        px: [336, 48],
        background: '#000000',
        matrix: { rowDots: 48, gapDots: 0, unlit: 0x14130f },
        items: [train(0), train(1)],
        ...box.front(from + 0.056, 0.4, from + 0.764, 0.93, 0.003),
      },
    ],
    housing: box.housing,
  };
}

export const minatomiraiBoards: readonly BoardLayout[] = [board('left'), board('right')];
