import type { HousingBox, SignColour, SignItem, SignWhen } from './layout.ts';

type TextItem = Extract<SignItem, { kind: 'text' }>;

/**
 * Drawing in parts of a face, as measured on photographs: positions in parts of its width and
 * height, sizes in parts of its height. `weight` is the usual weight of the operator's lettering.
 */
export function pen(W: number, H: number, weight = 500) {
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

/** One box as a housing, and where a part of its front lies, counted from the top left corner. */
export function cabinet(
  size: readonly [width: number, height: number, depth: number],
  colour: number,
  finish: { readonly metalness?: number; readonly roughness?: number } = {},
) {
  const [w, h, d] = size;
  const housing: HousingBox[] = [{ size, at: [0, 0, 0], colour, ...finish }];
  const front = (x0: number, y0: number, x1: number, y1: number, lift = 0.001) => ({
    sizeM: [(x1 - x0) * w, (y1 - y0) * h] as const,
    at: [((x0 + x1) / 2 - 0.5) * w, (0.5 - (y0 + y1) / 2) * h, d / 2 + lift] as const,
  });
  return { housing, front };
}
