import type { HousingBox, NameSignLayout, SignColour, SignItem, SignWhen } from './layout.ts';

// Name signs, measured on near head-on photographs of each operator's own signs. Positions are
// parts of the face's width and height, sizes parts of its height. Company marks are left out.

type Side = 'left' | 'right';
type TextItem = Extract<SignItem, { kind: 'text' }>;

/** Space between the characters of a name with 0, 1, 2 … of them, in ems. */
const WIDE = [0, 0, 1.1, 0.5, 0.15];

const other = (side: Side): Side => (side === 'left' ? 'right' : 'left');

/** `weight` is the usual weight of the operator's lettering. */
function pen(W: number, H: number, weight = 500) {
  const text = (
    template: string,
    x: number,
    y: number,
    size: number,
    fill: SignColour,
    more: Partial<TextItem> & { readonly room?: number } = {},
  ): SignItem => {
    const { room, ...rest } = more;
    return {
      kind: 'text',
      text: template,
      x: x * W,
      y: y * H,
      size: size * H,
      weight,
      fill,
      align: 'center',
      baseline: 'middle',
      ...(room ? { w: room * W } : {}),
      ...rest,
    };
  };
  const rect = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    fill: SignColour,
    more: { readonly radius?: number; readonly when?: SignWhen } = {},
  ): SignItem => ({
    kind: 'rect',
    x: x0 * W,
    y: y0 * H,
    w: (x1 - x0) * W,
    h: (y1 - y0) * H,
    fill,
    ...more,
  });
  const disc = (
    x: number,
    y: number,
    r: number,
    fill: SignColour,
    more: {
      readonly stroke?: SignColour;
      readonly lineWidth?: number;
      readonly when?: SignWhen;
    } = {},
  ): SignItem => ({ kind: 'ellipse', x: x * W, y: y * H, rx: r * H, ry: r * H, fill, ...more });
  /** Straight arrow from `x0` to its tip, `h` high. */
  const arrow = (
    tip: number,
    tail: number,
    y: number,
    h: number,
    line: number,
    stroke: SignColour,
    when: SignWhen,
  ): SignItem[] => {
    const back = (tip < tail ? 1 : -1) * h * 0.5 * H;
    const stroked = { kind: 'polygon', open: true, stroke, lineWidth: line * H, when } as const;
    return [
      {
        ...stroked,
        points: [
          [tail * W, y * H],
          [tip * W, y * H],
        ],
      },
      {
        ...stroked,
        points: [
          [tip * W + back, (y - h / 2) * H],
          [tip * W, y * H],
          [tip * W + back, (y + h / 2) * H],
        ],
      },
    ];
  };
  /** Letters over digits in a disc. */
  const code = (
    field: string,
    x: number,
    y: number,
    r: number,
    ink: SignColour,
    ground: SignColour,
    more: {
      readonly stroke?: SignColour;
      readonly lineWidth?: number;
      readonly when?: SignWhen;
    } = {},
  ): SignItem[] => {
    const when = { ...more.when, known: [...(more.when?.known ?? []), `${field}.whole`] };
    return [
      disc(x, y, r, ground, { ...more, when }),
      text(`{${field}.letters}`, x, y - r * 0.45, r * 0.72, ink, { when }),
      text(`{${field}.digits}`, x, y + r * 0.3, r * 1.05, ink, { when }),
    ];
  };
  return { text, rect, disc, arrow, code, x: (f: number) => f * W, y: (f: number) => f * H };
}

const BOX_DEPTH_M = 0.09;

function sign(
  id: string,
  px: readonly [number, number],
  widthM: number,
  background: SignColour,
  items: readonly SignItem[],
  frame: { readonly colour: number; readonly rimM: number },
  glow = 0.55,
): NameSignLayout {
  const sizeM = [widthM, (widthM * px[1]) / px[0]] as const;
  const box: HousingBox = {
    size: [sizeM[0] + 2 * frame.rimM, sizeM[1] + 2 * frame.rimM, BOX_DEPTH_M],
    at: [0, 0, 0],
    colour: frame.colour,
    metalness: 0.4,
    roughness: 0.45,
  };
  return {
    id,
    panel: { id, kind: 'lightbox', px, background, items },
    sizeM,
    faceZ: BOX_DEPTH_M / 2 + 0.002,
    dropM: 0.5,
    housing: [box],
    glow,
  };
}

const both = (make: (side: Side) => readonly SignItem[]): SignItem[] =>
  (['left', 'right'] as const).flatMap(make);
/** The neighbour on `side`, only if trains run towards it, or only if they come from it. */
const next = (side: Side): SignWhen => ({ equals: ['towards', side], known: [`${side}.name`] });
const last = (side: Side): SignWhen => ({
  equals: ['towards', other(side)],
  known: [`${side}.name`],
});
const at = (side: Side, x: number): number => (side === 'left' ? x : 1 - x);

/** JR West: kanji, reading and Latin on one ground, neighbours on a band in the line's colour. */
function jrWest(id: string, ground: SignColour, ink: SignColour): NameSignLayout {
  const W = 1480;
  const H = 400;
  const p = pen(W, H, 700);
  return sign(
    id,
    [W, H],
    1.85,
    ground,
    [
      p.text('{name.ja}', 0.5, 0.29, 0.34, ink, { gaps: WIDE, room: 0.6 }),
      p.text('{reading}　{name.en}', 0.5, 0.585, 0.145, ink, { room: 0.8 }),
      p.rect(0.925, 0.14, 0.975, 0.32, '#1650d0', { when: { known: ['zone'] } }),
      p.text('{zone}', 0.95, 0.235, 0.16, '#ffffff', { when: { known: ['zone'] } }),
      p.rect(0, 0.72, 1, 1, '$lineColorHex'),
      ...both((side) => [
        ...p.arrow(at(side, 0.016), at(side, 0.072), 0.87, 0.16, 0.035, '#ffffff', next(side)),
        ...[next(side), last(side)].flatMap((when, i) => {
          const x = at(side, i === 0 ? 0.09 : 0.034);
          return [
            p.text(`{${side}.reading}`, x, 0.81, 0.115, '#ffffff', {
              align: side,
              when,
              room: 0.4,
            }),
            p.text(`{${side}.name.en}`, x, 0.92, 0.1, '#ffffff', { align: side, when, room: 0.4 }),
          ];
        }),
      ]),
    ],
    { colour: 0x141516, rimM: 0.035 },
  );
}

/** Osaka Metro: numbers in a coloured band between the name and the neighbours. */
const osakaMetro = (() => {
  const W = 1240;
  const H = 700;
  const p = pen(W, H, 700);
  const ink = '#33363a';
  const band = 0.65;
  return sign(
    'osaka-metro',
    [W, H],
    1.24,
    '#fbfbfa',
    [
      p.text('{reading}', 0.5, 0.21, 0.062, ink, { tracking: 4, when: { known: ['reading'] } }),
      p.text('{name.ja}', 0.5, 0.365, 0.168, ink, { gaps: WIDE, room: 0.56 }),
      p.text('{name.en}', 0.5, 0.515, 0.088, ink, { room: 0.9 }),
      p.disc(0.915, 0.134, 0.077, '$lineColorHex', { when: { known: ['lineCode'] } }),
      p.text('{lineCode}', 0.915, 0.14, 0.12, '#ffffff', { when: { known: ['lineCode'] } }),
      p.text('{line.ja}', 0.885, 0.264, 0.064, ink, { room: 0.2 }),
      p.text('{line.en}', 0.885, 0.327, 0.036, ink, { room: 0.2 }),
      p.rect(0, 0.59, 1, 0.71, '$lineColorHex'),
      p.rect(0.157, 0.59, 0.161, 0.71, '#ffffff'),
      p.rect(0.839, 0.59, 0.843, 0.71, '#ffffff'),
      p.text('{code.whole}', 0.5, band, 0.1, '#ffffff', { when: { known: ['code.whole'] } }),
      ...both((side) => [
        p.text(`{${side}.code.whole}`, at(side, 0.079), band, 0.08, '#ffffff', {
          when: { known: [`${side}.code.whole`] },
        }),
        ...[0, 1, 2].map((i): SignItem => {
          const x = at(side, 0.2 + i * 0.021);
          const d = side === 'left' ? 0.021 : -0.021;
          return {
            kind: 'polygon',
            open: true,
            points: [
              [(x + d) * W, 0.612 * H],
              [x * W, band * H],
              [(x + d) * W, 0.688 * H],
            ],
            stroke: '#ffffff',
            lineWidth: 6,
            when: { equals: ['towards', side] },
          };
        }),
        ...[next(side), last(side)].flatMap((when, i) => {
          const colour = i === 0 ? ink : '#9a9c9f';
          const x = at(side, 0.029);
          const own = { align: side, when, room: 0.42 } as const;
          return [
            p.text(`{${side}.reading}`, x, 0.757, 0.036, colour, own),
            p.text(`{${side}.name.ja}`, x, 0.842, 0.1, colour, own),
            p.text(`{${side}.name.en}`, x, 0.935, 0.05, colour, own),
          ];
        }),
      ]),
    ],
    { colour: 0xb9b2a4, rimM: 0.018 },
  );
})();

/** Kyoto Subway, older line: a dark face with the reading large and a lit band as the track. */
const kyotoSubwayDark = (() => {
  const W = 1330;
  const H = 500;
  const p = pen(W, H, 700);
  const lit = '#ffdf2b';
  const green = '#2e7d4a';
  const dark = '#14110e';
  return sign(
    'kyoto-subway-dark',
    [W, H],
    1.6,
    dark,
    [
      ...p.code('code', 0.2, 0.31, 0.17, '#e9f1e6', green),
      p.text('{reading}', 0.51, 0.23, 0.26, lit, { room: 0.56 }),
      p.text('{nameCapitals}', 0.5, 0.46, 0.13, lit, { room: 0.56 }),
      p.rect(0, 0.585, 1, 0.735, lit),
      p.disc(0.503, 0.66, 0.057, dark),
      p.text('{name.ja}', 0.503, 0.828, 0.15, lit),
      ...both((side) => {
        const x = at(side, 0.05);
        const own = { align: side, room: 0.3 } as const;
        return [
          p.rect(at(side, 0.073) - 0.0205, 0.605, at(side, 0.073) + 0.0205, 0.715, dark, {
            when: last(side),
          }),
          ...p.arrow(at(side, 0.05), at(side, 0.115), 0.66, 0.15, 0.032, dark, next(side)),
          p.text(`{${side}.name.ja}`, x, 0.828, 0.15, lit, {
            ...own,
            when: { known: [`${side}.name`] },
          }),
          p.text(`{${side}.nameCapitals}`, x, 0.943, 0.075, lit, {
            ...own,
            when: { known: [`${side}.nameCapitals`] },
          }),
          ...p.code(`${side}.code`, at(side, 0.31), 0.85, 0.085, '#e9f1e6', green, {
            when: next(side),
          }),
        ];
      }),
    ],
    { colour: 0x6b655c, rimM: 0.045 },
  );
})();

/** Kyoto Subway, newer line: a white face over a lit band in the line's colour. */
const kyotoSubwayLight = (() => {
  const W = 1450;
  const H = 500;
  const p = pen(W, H, 700);
  const ink = '#33302d';
  return sign(
    'kyoto-subway-light',
    [W, H],
    1.6,
    '#fffdf8',
    [
      ...p.code('code', 0.26, 0.245, 0.135, '#ffffff', '$lineColorHex'),
      p.text('{name.ja}', 0.49, 0.27, 0.225, ink, { room: 0.36 }),
      p.text('{name.en}', 0.49, 0.45, 0.145, ink, { room: 0.36 }),
      p.rect(0, 0.645, 1, 1, '$lineColorHex'),
      p.text('{reading}', 0.484, 0.83, 0.185, '#ffffff', { tracking: 5 }),
      ...both((side) => {
        const own = { align: side, when: { known: [`${side}.name`] }, room: 0.27 } as const;
        return [
          p.text(`{${side}.name.ja}`, at(side, 0.045), 0.467, 0.14, ink, own),
          p.text(`{${side}.name.en}`, at(side, 0.045), 0.58, 0.08, ink, own),
          ...p.code(`${side}.code`, at(side, 0.105), 0.285, 0.092, '#ffffff', '$lineColorHex', {
            when: next(side),
          }),
          ...p.arrow(at(side, 0.055), at(side, 0.12), 0.83, 0.19, 0.036, '#ffffff', next(side)),
        ];
      }),
    ],
    { colour: 0x3a1512, rimM: 0.06 },
  );
})();

/** Nagoya Subway: one strip with the line running through all three stations. */
const nagoyaSubway = (() => {
  const W = 1580;
  const H = 500;
  const p = pen(W, H);
  const ink = '#2b2d30';
  const ring = { stroke: '#ffffff', lineWidth: 10 };
  return sign(
    'nagoya-subway',
    [W, H],
    1.6,
    '#f7f7f8',
    [
      p.rect(0, 0.56, 1, 0.73, '$lineColorHex'),
      p.text('{reading}', 0.515, 0.1, 0.09, ink),
      p.text('{name.ja}', 0.515, 0.26, 0.19, ink, { room: 0.34 }),
      p.text('{name.en}', 0.515, 0.41, 0.125, ink, { room: 0.34 }),
      p.disc(0.515, 0.64, 0.165, '#ffffff', { when: { known: ['code.whole'] } }),
      ...p.code('code', 0.515, 0.64, 0.135, ink, '#ffffff', {
        stroke: '$lineColorHex',
        lineWidth: 14,
      }),
      ...both((side) => {
        const own = { align: side, when: { known: [`${side}.name`] }, room: 0.28 } as const;
        const x = at(side, 0.033);
        const d = side === 'left' ? 0.022 : -0.022;
        return [
          p.text(`{${side}.reading}`, x, 0.183, 0.075, ink, own),
          p.text(`{${side}.name.ja}`, x, 0.315, 0.15, ink, own),
          p.text(`{${side}.name.en}`, x, 0.43, 0.1, ink, own),
          ...[0.19, 0.216].map(
            (tip): SignItem => ({
              kind: 'polygon',
              open: true,
              points: [
                [(at(side, tip) + d) * W, 0.55 * H],
                [at(side, tip) * W, 0.645 * H],
                [(at(side, tip) + d) * W, 0.74 * H],
              ],
              stroke: '#ffffff',
              lineWidth: 14,
              when: next(side),
            }),
          ),
          ...p.code(`${side}.code`, at(side, 0.072), 0.645, 0.115, ink, '#ffffff', {
            ...ring,
            when: next(side),
          }),
        ];
      }),
    ],
    { colour: 0xc9cccf, rimM: 0.006 },
    0.25,
  );
})();

/** Hankyu: white on navy with the reading largest, and a coloured head for the direction. */
const hankyu = (() => {
  const W = 1260;
  const H = 700;
  const p = pen(W, H);
  const teal = '#4cc5a3';
  const ringed = { stroke: teal, lineWidth: 6 };
  return sign(
    'hankyu',
    [W, H],
    1.35,
    '#0e1550',
    [
      p.text('{reading}', 0.5, 0.21, 0.225, '#ffffff', { room: 0.8 }),
      p.text('{name.ja}', 0.5, 0.45, 0.155, '#ffffff', { room: 0.6, tracking: 6 }),
      p.text('{name.en}', 0.5, 0.605, 0.12, '#ffffff', { room: 0.6 }),
      ...p.code('code', 0.9, 0.44, 0.115, teal, '#ffffff', ringed),
      p.rect(0.04, 0.692, 0.96, 0.701, '#ffffff'),
      ...both((side) => [
        ...[next(side), last(side)].flatMap((when, i) => {
          const x = at(side, i === 0 ? 0.228 : 0.04);
          const own = { align: side, when, room: 0.36 } as const;
          return [
            p.text(`{${side}.reading}`, x, 0.82, 0.082, '#ffffff', own),
            p.text(`{${side}.name.en}`, x, 0.902, 0.066, '#ffffff', own),
          ];
        }),
        ...p.code(`${side}.code`, at(side, 0.172), 0.855, 0.075, teal, '#ffffff', {
          ...ringed,
          when: next(side),
        }),
        {
          kind: 'polygon',
          points: (
            [
              [0.036, 0.855],
              [0.122, 0.78],
              [0.1, 0.855],
              [0.122, 0.93],
            ] as const
          ).map(([x, y]) => [at(side, x) * W, y * H] as const),
          fill: '#ff7a3c',
          when: next(side),
        },
      ]),
    ],
    { colour: 0xb4b9bf, rimM: 0.05 },
  );
})();

/** Kintetsu: a large number box beside the name, Latin on a dark band. */
const kintetsu = (() => {
  const W = 1430;
  const H = 700;
  const p = pen(W, H, 700);
  const ink = '#3a3236';
  const box = (field: string, x0: number, y0: number, x1: number, y1: number, size: number) => {
    const when = { known: [`${field}.whole`] };
    return [
      p.rect(x0, y0, x1, y1, '$lineColorHex', { radius: size * 100, when }),
      p.text(`{${field}.whole}`, (x0 + x1) / 2, (y0 + y1) / 2 + size * 0.03, size, '#ffffff', {
        room: (x1 - x0) * 0.88,
        when,
      }),
    ];
  };
  return sign(
    'kintetsu',
    [W, H],
    1.3,
    '#f7f5f3',
    [
      p.text('{name.ja}', 0.36, 0.22, 0.25, ink, {
        gaps: WIDE,
        room: 0.6,
        when: { unknown: ['namePrefix'] },
      }),
      p.text('{namePrefix}', 0.08, 0.2, 0.18, ink, {
        align: 'left',
        gaps: [0, 0, 0.35],
        trail: [
          {
            kind: 'text',
            text: '{name.ja}',
            x: 0.02 * W,
            y: 0.02 * H,
            size: 0.25 * H,
            fill: ink,
            baseline: 'middle',
            gaps: [0, 0, 0.45],
          },
        ],
        when: { known: ['namePrefix'] },
      }),
      p.text('{reading}', 0.36, 0.44, 0.115, ink, { tracking: 4, room: 0.6 }),
      ...box('code', 0.7, 0.04, 0.977, 0.38, 0.36),
      p.rect(0, 0.55, 1, 0.708, ink),
      p.text('{name.en}', 0.5, 0.632, 0.15, '#ffffff', { room: 0.72 }),
      ...both((side) => {
        const own = { align: side, when: { known: [`${side}.name`] }, room: 0.3 } as const;
        const x = side === 'left' ? 0.03 : 0.867;
        return [
          ...p.arrow(at(side, 0.03), at(side, 0.104), 0.63, 0.12, 0.024, '#ffffff', next(side)),
          ...box(`${side}.code`, x, 0.763, x + 0.103, 0.88, 0.125),
          p.text(`{${side}.name.ja}`, at(side, 0.156), 0.83, 0.11, ink, {
            ...own,
            gaps: [0, 0, 0.9, 0.2],
          }),
          p.text(`{${side}.name.en}`, at(side, 0.156), 0.92, 0.075, ink, own),
        ];
      }),
    ],
    { colour: 0xd8d6d2, rimM: 0.02 },
    0.3,
  );
})();

/** Meitetsu: a tricolour ribbon, the number in a two-part box, Latin names in capitals. */
const meitetsu = (() => {
  const W = 1500;
  const H = 690;
  const p = pen(W, H);
  const ink = '#33434f';
  const box = (
    field: string,
    x: number,
    y: number,
    w: number,
    extra: SignWhen = {},
  ): SignItem[] => {
    const h = (w * W) / H;
    const when = { ...extra, known: [...(extra.known ?? []), `${field}.whole`] };
    return [
      p.rect(x, y, x + w, y + h, '$lineColorHex', { radius: w * 180, when }),
      p.rect(x + w * 0.06, y + h * 0.5, x + w * 0.94, y + h * 0.94, '#ffffff', {
        radius: w * 120,
        when,
      }),
      p.text(`{${field}.letters}`, x + w / 2, y + h * 0.28, h * 0.42, '#ffffff', { when }),
      p.text(`{${field}.digits}`, x + w / 2, y + h * 0.73, h * 0.44, '$lineColorHex', { when }),
    ];
  };
  const ribbon = (x0: number, x1: number, s0: number, s1: number, fill: SignColour): SignItem => ({
    kind: 'polygon',
    points: [
      [(x0 + s0) * W, 0.658 * H],
      [(x1 + s1) * W, 0.658 * H],
      [x1 * W, 0.716 * H],
      [x0 * W, 0.716 * H],
    ],
    fill,
  });
  return sign(
    'meitetsu',
    [W, H],
    1.3,
    '#fbfbfb',
    [
      p.text('{name.ja}', 0.492, 0.215, 0.235, ink, { room: 0.62 }),
      p.text('{reading}', 0.492, 0.42, 0.108, ink, { room: 0.62 }),
      p.text('{nameCapitals}', 0.492, 0.555, 0.09, ink, { room: 0.62 }),
      ...box('code', 0.88, 0.105, 0.092),
      ribbon(0.01, 0.39, 0.05, 0.05, '#35b5b8'),
      ribbon(0.38, 0.585, 0.05, 0.05, '#e0245c'),
      ribbon(0.575, 0.94, 0.05, 0.05, '#1f4fc4'),
      ...both((side) => [
        ...[next(side), last(side)].flatMap((when, i) => {
          const x = at(side, i === 0 ? 0.085 : 0.022);
          const own = { align: side, when, room: 0.38 } as const;
          return [
            p.text(`{${side}.name.ja}`, x, 0.797, 0.105, ink, own),
            p.text(`{${side}.nameCapitals}`, x, 0.895, 0.082, ink, {
              ...own,
              when: { ...when, known: [`${side}.nameCapitals`] },
            }),
          ];
        }),
        ...box(`${side}.code`, side === 'left' ? 0.028 : 0.925, 0.742, 0.047, next(side)),
      ]),
    ],
    { colour: 0xd5d8da, rimM: 0.015 },
  );
})();

/** Keihan: white on striped blue, the track as a white band broken by heads in its direction. */
const keihan = (() => {
  const W = 1510;
  const H = 700;
  const p = pen(W, H, 700);
  const blue = '#1a16b0';
  return sign(
    'keihan',
    [W, H],
    1.5,
    blue,
    [
      ...[0.1, 0.16, 0.22, 0.28, 0.34, 0.4, 0.46, 0.52, 0.575].map((y) =>
        p.rect(0, y, 1, y + 0.008, '#4a48e0'),
      ),
      p.text('{name.ja}', 0.49, 0.25, 0.27, '#ffffff', {
        room: 0.56,
        trail: [
          {
            kind: 'text',
            text: '{code.letters}',
            x: 0.035 * W,
            y: 0.055 * H,
            size: 0.075 * H,
            fill: '#ffffff',
            baseline: 'middle',
            when: { known: ['code.whole'] },
          },
          {
            kind: 'rect',
            x: 0.083 * W,
            y: -0.045 * H,
            w: 0.082 * W,
            h: 0.135 * H,
            fill: '#ffffff',
            when: { known: ['code.whole'] },
          },
          {
            kind: 'text',
            text: '{code.digits}',
            x: 0.124 * W,
            y: 0.026 * H,
            size: 0.15 * H,
            fill: blue,
            align: 'center',
            baseline: 'middle',
            when: { known: ['code.whole'] },
          },
        ],
      }),
      p.text('{reading}', 0.49, 0.46, 0.112, '#ffffff', { room: 0.7 }),
      p.rect(0, 0.633, 1, 0.742, '#ffffff'),
      p.text('{name.en}', 0.5, 0.69, 0.09, blue, { room: 0.44 }),
      ...both((side) => {
        const own = { align: side, when: { known: [`${side}.name`] }, room: 0.36 } as const;
        const lean = side === 'left' ? -0.024 : 0.024;
        const heads = [0.225, 0.765].map(
          (x): SignItem => ({
            kind: 'polygon',
            points: (
              [
                [x - lean, 0.633],
                [x - lean + 0.03, 0.633],
                [x + 0.03, 0.6875],
                [x - lean + 0.03, 0.742],
                [x - lean, 0.742],
                [x, 0.6875],
              ] as const
            ).map(([px, py]) => [px * W, py * H] as const),
            fill: blue,
            when: { equals: ['towards', side] },
          }),
        );
        const code = { ...next(side), known: [`${side}.code.whole`] };
        const x0 = side === 'left' ? 0.055 : 0.893;
        return [
          ...heads,
          p.disc(at(side, 0.065), 0.6875, 0.036, blue, { when: last(side) }),
          p.text(`{${side}.code.letters}`, x0 - 0.017, 0.7, 0.055, blue, { when: code }),
          p.rect(x0, 0.648, x0 + 0.057, 0.727, blue, { when: code }),
          p.text(`{${side}.code.digits}`, x0 + 0.0285, 0.69, 0.088, '#ffffff', { when: code }),
          p.text(`{${side}.name.ja}`, at(side, 0.046), 0.835, 0.1, '#ffffff', own),
          p.text(`{${side}.name.en}`, at(side, 0.046), 0.91, 0.056, '#ffffff', own),
        ];
      }),
    ],
    { colour: 0x8d9094, rimM: 0.04 },
  );
})();

/** JR Central: reading, kanji, and Latin on a band in the company's orange. */
const jrCentral = (() => {
  const W = 1540;
  const H = 600;
  const p = pen(W, H, 700);
  const ink = '#17181a';
  const when = { known: ['code.whole'] };
  return sign(
    'jr-central',
    [W, H],
    1.85,
    '#fbfbfb',
    [
      p.text('{reading}', 0.505, 0.25, 0.31, ink, { gaps: [0, 0, 0.9, 0.45, 0.2], room: 0.6 }),
      p.text('{name.ja}', 0.505, 0.486, 0.15, ink, { gaps: [0, 0, 2.4, 1, 0.5], room: 0.6 }),
      p.rect(0, 0.597, 1, 0.722, '$lineColorHex'),
      p.text('{name.en}', 0.505, 0.665, 0.105, '#ffffff', { room: 0.6 }),
      p.rect(0.87, 0.29, 0.98, 0.574, '$lineColorHex', { when }),
      p.rect(0.8765, 0.39, 0.9735, 0.557, '#ffffff', { when }),
      p.text('{code.letters}', 0.925, 0.345, 0.095, '#ffffff', { when }),
      p.text('{code.digits}', 0.925, 0.48, 0.17, ink, { when }),
      p.text('（{town}）', 0.505, 0.825, 0.096, ink, { tracking: 3, when: { known: ['town'] } }),
      ...both((side) => {
        const x = side === 'left' ? 0.042 : 0.785;
        const own = {
          align: 'left',
          when: { known: [`${side}.name`] },
          room: side === 'left' ? 0.26 : 0.2,
        } as const;
        return [
          p.text(`{${side}.reading}`, x, 0.82, 0.105, ink, {
            ...own,
            gaps: [0, 0, 1.2, 0.5, 0.05],
          }),
          p.text(`{${side}.name.en}`, x, 0.925, 0.09, ink, own),
        ];
      }),
    ],
    { colour: 0x3c3d3f, rimM: 0.012 },
    0.3,
  );
})();

/** JR Hokkaido: a squarer board with a green double-headed band. */
const jrHokkaido = (() => {
  const W = 1070;
  const H = 800;
  const p = pen(W, H, 700);
  const ink = '#34383d';
  return sign(
    'jr-hokkaido',
    [W, H],
    1.2,
    '#eceded',
    [
      p.text('{reading}', 0.5, 0.17, 0.205, ink, { gaps: [0, 0, 2.5, 1.2, 0.6, 0.2], room: 0.86 }),
      p.text('{name.ja}', 0.5, 0.39, 0.112, ink, { gaps: [0, 0, 1.6, 0.65, 0.2], room: 0.55 }),
      ...p.code('code', 0.887, 0.38, 0.1, ink, '#eceded', { stroke: '#2f7fd8', lineWidth: 13 }),
      {
        kind: 'polygon',
        points: (
          [
            [0.027, 0.572],
            [0.085, 0.518],
            [0.917, 0.518],
            [0.975, 0.572],
            [0.917, 0.627],
            [0.085, 0.627],
          ] as const
        ).map(([x, y]) => [x * W, y * H] as const),
        fill: '#68c043',
      },
      p.disc(0.16, 0.572, 0.044, '#eceded'),
      p.disc(0.845, 0.572, 0.044, '#eceded'),
      p.text('{name.en}', 0.503, 0.577, 0.105, '#eceded', { room: 0.58 }),
      ...both((side) => {
        const own = { when: { known: [`${side}.name`] }, room: 0.42 } as const;
        return [
          p.text(`{${side}.reading}`, at(side, 0.25), 0.78, 0.1, ink, {
            ...own,
            gaps: [0, 0, 1.4, 0.7, 0.2],
          }),
          p.text(`{${side}.name.en}`, at(side, 0.25), 0.868, 0.075, ink, own),
        ];
      }),
    ],
    { colour: 0xe4e5e6, rimM: 0.004 },
    0.12,
  );
})();

/** Tokyo Metro: names above, numbers in discs on a band in the line's colour. */
const tokyoMetro = (() => {
  const W = 1920;
  const H = 480;
  const p = pen(W, H, 700);
  const ink = '#1c1c1e';
  const gone = '#c9cacc';
  return sign(
    'tokyo-metro',
    [W, H],
    1.8,
    '#fdfdfd',
    [
      p.rect(0, 0.665, 1, 1, '$lineColorHex'),
      p.text('{name.ja}', 0.485, 0.24, 0.26, ink, { gaps: WIDE, room: 0.3 }),
      p.text('{reading}', 0.485, 0.44, 0.115, ink, { room: 0.3 }),
      p.text('{name.en}', 0.485, 0.57, 0.135, ink, { room: 0.3 }),
      ...p.code('code', 0.485, 0.83, 0.15, ink, '#ffffff'),
      ...both((side) => [
        ...[next(side), last(side)].flatMap((when, i) => {
          const colour = i === 0 ? ink : gone;
          const x = at(side, i === 0 ? 0.225 : 0.17);
          const own = { when, room: 0.25 } as const;
          return [
            p.text(`{${side}.name.ja}`, x, 0.325, 0.19, colour, own),
            p.text(`{${side}.reading}`, x, 0.48, 0.088, colour, own),
            p.text(`{${side}.name.en}`, x, 0.59, 0.105, colour, own),
          ];
        }),
        ...p.code(`${side}.code`, at(side, 0.14), 0.83, 0.115, ink, '#ffffff', {
          when: next(side),
        }),
        ...p.arrow(at(side, 0.022), at(side, 0.092), 0.43, 0.26, 0.055, ink, next(side)),
      ]),
    ],
    { colour: 0xe9e9ea, rimM: 0.02 },
  );
})();

/** Nankai: white on grey, the track as a band that breaks before the next station. */
const nankai = (() => {
  const W = 1500;
  const H = 700;
  const p = pen(W, H);
  const ground = '#474d4a';
  const dim = '#b9bdbb';
  const code = (field: string, x: number, y: number, r: number, when: SignWhen): SignItem[] => {
    const known = { ...when, known: [...(when.known ?? []), `${field}.whole`] };
    return [
      p.disc(x, y, r, '#eceeed', { when: known }),
      p.rect(x - (r * H) / W, y - 0.003, x + (r * H) / W, y + 0.003, ground, { when: known }),
      p.text(`{${field}.letters}`, x, y - r * 0.42, r * 0.72, ground, { when: known }),
      p.text(`{${field}.digits}`, x, y + r * 0.5, r * 0.72, ground, { when: known }),
    ];
  };
  return sign(
    'nankai',
    [W, H],
    1.5,
    ground,
    [
      p.text('{name.ja}', 0.495, 0.225, 0.21, '#ffffff', { gaps: [0, 0, 0.65, 0.3], room: 0.8 }),
      p.text('{reading}｜{name.en}', 0.495, 0.435, 0.115, '#ffffff', { room: 0.9 }),
      p.rect(0, 0.575, 1, 0.637, '$lineColorHex'),
      p.rect(0, 0.89, 1, 1, '#f4f4f2'),
      ...code('code', 0.493, 0.76, 0.092, {}),
      ...both((side) => {
        const lean = side === 'left' ? -0.018 : 0.018;
        const x = at(side, 0.12);
        return [
          {
            kind: 'polygon',
            points: (
              [
                [x + lean, 0.574],
                [x + lean + 0.014, 0.574],
                [x - lean + 0.014, 0.638],
                [x - lean, 0.638],
              ] as const
            ).map(([px, py]) => [px * W, py * H] as const),
            fill: ground,
            when: next(side),
          },
          ...code(`${side}.code`, at(side, 0.066), 0.76, 0.067, {}),
          ...[next(side), last(side)].flatMap((when, i) => {
            const own = { align: side, when, room: 0.3 } as const;
            const colour = i === 0 ? '#ffffff' : dim;
            return [
              p.text(`{${side}.name.ja}`, at(side, 0.112), 0.732, 0.1, colour, own),
              p.text(`{${side}.name.en}`, at(side, 0.112), 0.822, 0.076, colour, own),
            ];
          }),
        ];
      }),
    ],
    { colour: 0x8b8578, rimM: 0.025 },
  );
})();

/** Sapporo Subway: a long arrow in the line's colour on black, neighbours in yellow. */
const sapporoSubway = (() => {
  const W = 1500;
  const H = 500;
  const p = pen(W, H, 700);
  const yellow = '#f4e63a';
  const ink = '#1b1d1c';
  return sign(
    'sapporo-subway',
    [W, H],
    1.7,
    '#0d0e0e',
    [
      ...p.code('code', 0.19, 0.25, 0.14, ink, '#eef0ee', {
        stroke: '$lineColorHex',
        lineWidth: 11,
      }),
      p.text('{name.ja}', 0.5, 0.24, 0.24, '#ffffff', { gaps: [0, 0, 0.9, 0.6], room: 0.5 }),
      p.text('{name.en}', 0.5, 0.43, 0.12, '#ffffff', { room: 0.5 }),
      ...both((side) => {
        const code = { ...next(side), known: [`${side}.code.whole`] };
        const own = { align: side, room: 0.34 } as const;
        return [
          {
            kind: 'polygon',
            points: (
              [
                [0.04, 0.57],
                [0.925, 0.57],
                [0.925, 0.535],
                [0.965, 0.62],
                [0.925, 0.705],
                [0.925, 0.67],
                [0.04, 0.67],
              ] as const
            ).map(([x, y]) => [(side === 'right' ? x : 1 - x) * W, y * H] as const),
            fill: '$lineColorHex',
            when: { equals: ['towards', side] },
          },
          p.disc(at(side, 0.135), 0.62, 0.045, '#ffffff', { when: next(side) }),
          p.text(`{${side}.code.whole}`, at(side, 0.1), 0.505, 0.11, yellow, {
            align: side,
            when: code,
          }),
          p.text(`次は {${side}.name.ja}`, at(side, 0.1), 0.77, 0.135, yellow, {
            ...own,
            when: next(side),
          }),
          p.text(`{${side}.name.ja}`, at(side, 0.1), 0.77, 0.135, yellow, {
            ...own,
            when: last(side),
          }),
          p.text(`{${side}.name.en}`, at(side, 0.1), 0.875, 0.08, yellow, {
            ...own,
            when: { known: [`${side}.name`] },
          }),
        ];
      }),
      p.disc(0.5, 0.62, 0.045, '#ffffff'),
    ],
    { colour: 0x8a8880, rimM: 0.04 },
  );
})();

/** Minatomirai Line: the terminus shares its board with the line it runs through to. */
const minatomirai = (() => {
  const W = 1530;
  const H = 500;
  const p = pen(W, H);
  const code = (
    field: string,
    colour: SignColour,
    x: number,
    r: number,
    when: SignWhen,
  ): SignItem[] => {
    const known = { ...when, known: [...(when.known ?? []), `${field}.whole`] };
    const w = (r * H) / W;
    const y = 0.585;
    return [
      p.rect(x - w, y - r, x + w, y + r, '#ffffff', { radius: r * 160, when: known }),
      p.rect(x - w * 0.88, y - r * 0.88, x + w * 0.88, y + r * 0.88, colour, {
        radius: r * 130,
        when: known,
      }),
      p.text(`{${field}.letters}`, x, y - r * 0.42, r * 0.68, '#ffffff', { when: known }),
      p.text(`{${field}.digits}`, x, y + r * 0.36, r * 1.05, '#ffffff', { when: known }),
    ];
  };
  const through = { known: ['lineColor2Hex'] };
  return sign(
    'minatomirai',
    [W, H],
    1.6,
    '#262220',
    [
      p.text('{name.ja}', 0.5, 0.19, 0.25, '#ffffff', { gaps: [0, 0, 0.45, 0.15], room: 0.7 }),
      p.text('{name.en}', 0.5, 0.395, 0.105, '#ffffff', { room: 0.7 }),
      p.rect(0.01, 0.52, 0.99, 0.65, '$lineColorHex'),
      p.rect(0.5, 0.52, 0.99, 0.65, '$lineColor2Hex', { when: through }),
      ...code('code', '$lineColorHex', 0.5, 0.125, { unknown: ['lineColor2Hex'] }),
      ...code('code', '$lineColorHex', 0.456, 0.125, through),
      ...code('code2', '$lineColor2Hex', 0.546, 0.125, through),
      p.text('{reading}', 0.5, 0.8, 0.115, '#ffffff', { room: 0.4 }),
      ...both((side) => {
        const own = { when: { known: [`${side}.name`] }, room: 0.26 } as const;
        const x = at(side, 0.12);
        return [
          p.text(`{${side}.name.ja}`, x, 0.745, 0.115, '#ffffff', own),
          p.text(`{${side}.name.en}`, x, 0.84, 0.075, '#ffffff', own),
          ...p.arrow(at(side, 0.2), at(side, 0.255), 0.775, 0.15, 0.03, '#ffffff', next(side)),
          ...code(`${side}.code`, '$lineColorHex', x, 0.09, {
            ...next(side),
            unknown: ['lineColor2Hex'],
          }),
          ...code(`${side}.code`, '$lineColor2Hex', x, 0.09, { ...next(side), ...through }),
        ];
      }),
    ],
    { colour: 0x4a4644, rimM: 0.03 },
  );
})();

/** Every name sign there is, by id. */
export const NAME_SIGN_LAYOUTS: Readonly<Record<string, NameSignLayout>> = Object.fromEntries(
  [
    jrWest('jr-west-white', '#fcfcfc', '#17181a'),
    jrWest('jr-west-black', '#17181b', '#ffffff'),
    osakaMetro,
    kyotoSubwayDark,
    kyotoSubwayLight,
    nagoyaSubway,
    hankyu,
    kintetsu,
    meitetsu,
    keihan,
    jrCentral,
    jrHokkaido,
    tokyoMetro,
    nankai,
    sapporoSubway,
    minatomirai,
  ].map((layout) => [layout.id, layout]),
);
