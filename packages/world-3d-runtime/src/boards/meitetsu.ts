import type { BoardLayout, SignItem } from './layout.ts';
import { cabinet, pen } from './pen.ts';

// Three-train LCD of Meitetsu, measured on photographs of 2022 (screen) and 2015 (cabinet). They
// show no change while a train comes in: the boarding lamps over the platform do that.

const W = 1536;
const H = 960;
const s = pen(W, H);
const box = cabinet([1.25, 1.08, 0.42], 0x56585a, { metalness: 0.35, roughness: 0.5 });
const WHITE = '#f4f5f6';

/** Label, top and height of the boxes, and Latin line of each train, in parts of the height. */
const ROWS = [
  ['先　発', 0.047, 0.08, 0.2, 0.312],
  ['次　発', 0.43, 0.46, 0.175, 0.662],
  ['次々発', 0.708, 0.735, 0.175, 0.937],
] as const;

const TRAINS: SignItem[] = ROWS.map(([label, labelY, top, h, latin], row) => {
  const middle = top + h * 0.52;
  const boxed = { y: top * H, h: h * H, lineWidth: 5 };
  const cars = { when: { known: ['row.cars'] } };
  return {
    kind: 'row',
    row,
    y: 0,
    when: { known: ['row.hour'] },
    items: [
      s.text(label, 0.095, labelY, 0.042, WHITE),
      {
        ...boxed,
        kind: 'rect',
        x: 0.027 * W,
        w: 0.135 * W,
        fill: '$row.typeColour',
        stroke: WHITE,
      },
      s.text('{row.typeShort}', 0.0945, middle, h * 0.95, WHITE, { room: 0.125 }),
      s.text('{row.type.en}', 0.0945, latin, 0.042, WHITE, { room: 0.14 }),
      { ...boxed, kind: 'rect', x: 0.185 * W, w: 0.292 * W, stroke: '$row.destinationColour' },
      s.text('{row.destination.ja}', 0.331, middle, h * 0.75, WHITE, {
        gaps: [0, 0, 1.15, 0.25],
        room: 0.275,
      }),
      s.text('{row.destination.en}', 0.331, latin, 0.05, WHITE, { room: 0.29 }),
      s.text('{row.hour}:{row.minute}', 0.585, middle, h * 1.1, WHITE, { room: 0.125 }),
      s.text('{row.name.ja}', 0.663, top + h * 0.33, 0.048, WHITE, {
        align: 'left',
        room: 0.2,
        when: { known: ['row.name'] },
      }),
      s.text('{row.cars}', 0.93, top + h * 0.62, h * 0.78, WHITE, {
        align: 'right',
        room: 0.05,
        ...cars,
      }),
      s.text('両', 0.957, top + h * 0.78, 0.062, WHITE, cars),
    ],
  };
});

const STOPS = { known: ['rows.0.stops.0'] };

export const meitetsuBoard: BoardLayout = {
  id: 'meitetsu',
  languages: [['ja', 5]],
  panels: [
    {
      id: 'header',
      kind: 'lightbox',
      px: [900, 160],
      background: '#141a38',
      items: [
        ...pen(900, 160).arrow(0.06, 0.2, 0.5, 0.5, 0.11, '#ffffff', { known: ['left'] }),
        pen(900, 160, 700).text('{left}', 0.27, 0.53, 0.72, '#ffffff', {
          when: { known: ['left'] },
        }),
        ...pen(900, 160).arrow(0.94, 0.8, 0.5, 0.5, 0.11, '#ffffff', { known: ['right'] }),
        pen(900, 160, 700).text('{right}', 0.73, 0.53, 0.72, '#ffffff', {
          when: { known: ['right'] },
        }),
      ],
      ...box.front(0.2, 0.05, 0.84, 0.17),
    },
    {
      id: 'screen',
      kind: 'lcd',
      px: [W, H],
      background: '#15140f',
      items: [
        {
          kind: 'rect',
          x: 0.69 * W,
          y: 0.045 * H,
          w: 0.275 * W,
          h: 0.06 * H,
          stroke: WHITE,
          lineWidth: 2,
          when: { known: ['clock'] },
        },
        s.text('只今の時刻', 0.773, 0.077, 0.05, WHITE, { when: { known: ['clock'] } }),
        s.text('{clock}', 0.957, 0.077, 0.052, WHITE, {
          align: 'right',
          when: { known: ['clock'] },
        }),
        {
          kind: 'rect',
          x: 0.045 * W,
          y: 0.35 * H,
          w: 0.083 * W,
          h: 0.052 * H,
          stroke: WHITE,
          lineWidth: 2,
          when: STOPS,
        },
        s.text('停車駅', 0.0865, 0.377, 0.044, WHITE, { when: STOPS }),
        s.text('{rows.0.stops.0}', 0.165, 0.377, 0.05, WHITE, {
          align: 'left',
          room: 0.8,
          when: STOPS,
        }),
        ...TRAINS,
      ],
      ...box.front(0.08, 0.26, 0.92, 0.86),
    },
  ],
  housing: box.housing,
};
