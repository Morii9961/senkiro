import type { BoardLayout } from './layout.ts';
import { cabinet, pen } from './pen.ts';

// One-train LCD of Kintetsu, measured on a photograph of April 2017 taken with a train coming in.

const W = 1376;
const H = 800;
const s = pen(W, H);
const box = cabinet([1.55, 0.77, 0.26], 0xc9cccd, { metalness: 0.55, roughness: 0.35 });
const FACE = [1550, 640] as const;
const f = pen(...FACE);
const WHITE = '#f2f3f4';
const LINE = '#5d6064';
const GREEN = '#35e85a';

export const kintetsuBoard: BoardLayout = {
  id: 'kintetsu',
  languages: [['ja', 5]],
  panels: [
    {
      id: 'face',
      kind: 'print',
      px: FACE,
      background: '#6a6e75',
      items: [
        f.rect(0.072, 0.065, 0.214, 0.415, '#f6f6f4', { radius: 14 }),
        pen(...FACE, 700).text('{track}', 0.143, 0.25, 0.36, '#151d5c'),
        ...(
          [
            ['発車時刻', 'Dep. Time', 0.345],
            ['種別', 'Sort', 0.508],
            ['行先', 'Destination', 0.667],
            ['両数', 'Cars', 0.845],
          ] as const
        ).map(([ja, en, x]) =>
          f.text(ja, x, 0.027, 0.04, '#f0f1f2', {
            align: 'left',
            trail: [
              {
                kind: 'text',
                text: en,
                x: 6,
                y: 1,
                size: 21,
                fill: '#f0f1f2',
                baseline: 'middle',
              },
            ],
          }),
        ),
      ],
      ...box.front(0.003, 0.085, 0.997, 0.905),
    },
    {
      id: 'screen',
      kind: 'lcd',
      px: [W, H],
      background: '#0b0b0d',
      items: [
        {
          kind: 'row',
          row: 0,
          y: 0,
          when: { known: ['row.hour'] },
          items: [
            s.text('先 発', 0.12, 0.145, 0.095, GREEN, { tracking: 8 }),
            s.text('{row.hour}:{row.minute}', 0.14, 0.255, 0.115, WHITE),
            {
              kind: 'rect',
              x: 0.232 * W,
              y: 0.092 * H,
              w: 0.246 * W,
              h: 0.2 * H,
              fill: '$row.typeGround',
              stroke: WHITE,
              lineWidth: 6,
            },
            s.text('{row.type.ja}', 0.355, 0.195, 0.125, WHITE, {
              room: 0.21,
              when: { unknown: ['row.name'] },
            }),
            s.text('{row.type.ja}', 0.243, 0.195, 0.115, WHITE, {
              align: 'left',
              room: 0.095,
              when: { known: ['row.name'] },
            }),
            {
              kind: 'box',
              text: '{row.name.en}',
              x: 0.342 * W,
              y: 0.135 * H,
              w: 0.13 * W,
              h: 0.12 * H,
              align: 'center',
              fill: WHITE,
              when: { known: ['row.name'] },
            },
            s.text('{row.destination.ja}', 0.661, 0.165, 0.135, WHITE, {
              gaps: [0, 0, 2.1, 0.55, 0.1],
              room: 0.33,
            }),
            s.rect(0.752, 0.234, 0.845, 0.31, '$row.destinationColour', {
              when: { known: ['row.destinationCode.whole'] },
            }),
            s.text('{row.destinationCode.whole}', 0.7985, 0.275, 0.07, WHITE, {
              weight: 700,
              when: { known: ['row.destinationCode.whole'] },
            }),
            s.text('{row.cars}', 0.892, 0.165, 0.13, WHITE, { when: { known: ['row.cars'] } }),
            s.text('両', 0.944, 0.185, 0.066, WHITE, { when: { known: ['row.cars'] } }),
            ...[0, 1].map((i) =>
              s.text(`{row.stops.${i}}`, 0.04, 0.405 + i * 0.09, 0.07, WHITE, {
                align: 'left',
                room: 0.93,
                when: { known: [`row.stops.${i}`] },
              }),
            ),
          ],
        },
        s.rect(0.02, 0.345, 0.98, 0.348, LINE),
        s.rect(0.02, 0.652, 0.98, 0.656, LINE),
        s.text('電車にご注意ください', 0.5, 0.81, 0.115, '#ff4a2a', {
          room: 0.9,
          when: { phase: ['approaching'] },
        }),
      ],
      ...box.front(0.333, 0.142, 0.93, 0.838, 0.002),
    },
  ],
  housing: box.housing,
};
