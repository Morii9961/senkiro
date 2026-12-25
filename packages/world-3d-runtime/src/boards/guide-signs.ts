import { SIGN_FONT } from '../led-surface.ts';
import { jrEastGuideSign } from './jr-east.ts';
import type { GuideSignLayout, SignColour, SignItem } from './layout.ts';

// Suspended exit and transfer guide sign layouts across operators. Palette roles follow each
// operator's published sign system; physical dimensions, exit typography spacing, and pictograms
// are estimated where no head-on scale photograph is linked. All station/exit copy is data-driven.

const FONT = `${SIGN_FONT}, "Noto Sans SC", "Noto Sans KR", sans-serif`;

interface GuideTheme {
  readonly id: string;
  readonly ground: SignColour;
  readonly ink: SignColour;
  readonly subInk: SignColour;
  readonly headerBg: SignColour;
  readonly headerInk: SignColour;
  readonly exitBg: SignColour;
  readonly exitInk: SignColour;
  readonly transferBg: SignColour;
  readonly transferInk: SignColour;
  readonly transferSubInk: SignColour;
  readonly accent: SignColour;
  readonly accent2?: SignColour;
  readonly badgeShape: 'square' | 'circle';
  readonly frameColour: number;
  readonly glow?: number;
  readonly exitCodeStyle?: 'box' | 'pill';
  readonly thinGoldRule?: boolean;
  readonly showNoteBand?: boolean;
  readonly widthM?: number;
}

function arrowGlyph(
  cx: number,
  cy: number,
  size: number,
  fill: SignColour,
  dir: 'down' | 'up' | 'left' | 'right',
): SignItem[] {
  const half = size * 0.45;
  const shaft = size * 0.14;
  const head = size * 0.36;
  const rotate = (pts: readonly (readonly [number, number])[]): (readonly [number, number])[] =>
    pts.map(([dx, dy]) => {
      switch (dir) {
        case 'up':
          return [cx + dx, cy - dy] as const;
        case 'left':
          return [cx + dy, cy + dx] as const;
        case 'right':
          return [cx - dy, cy + dx] as const;
        default:
          return [cx + dx, cy + dy] as const;
      }
    });
  return [
    {
      kind: 'polygon',
      fill,
      points: rotate([
        [-shaft, -half],
        [shaft, -half],
        [shaft, half - head],
        [head, half - head],
        [0, half],
        [-head, half - head],
        [-shaft, half - head],
      ]),
    },
  ];
}

function pictogramItems(
  x: number,
  y: number,
  size: number,
  bg: SignColour,
  fg: SignColour,
): SignItem[] {
  return [
    // Stairs pictogram
    {
      kind: 'rect',
      x,
      y,
      w: size,
      h: size,
      radius: 10,
      fill: bg,
      when: { equals: ['pictogram', 'stairs'] },
    },
    {
      kind: 'polygon',
      points: [
        [x + size * 0.16, y + size * 0.84],
        [x + size * 0.84, y + size * 0.84],
        [x + size * 0.84, y + size * 0.24],
        [x + size * 0.68, y + size * 0.24],
        [x + size * 0.68, y + size * 0.4],
        [x + size * 0.52, y + size * 0.4],
        [x + size * 0.52, y + size * 0.56],
        [x + size * 0.36, y + size * 0.56],
        [x + size * 0.36, y + size * 0.72],
        [x + size * 0.16, y + size * 0.72],
      ],
      fill: fg,
      when: { equals: ['pictogram', 'stairs'] },
    },
    {
      kind: 'ellipse',
      x: x + size * 0.42,
      y: y + size * 0.24,
      rx: size * 0.08,
      ry: size * 0.08,
      fill: fg,
      when: { equals: ['pictogram', 'stairs'] },
    },
    // Airport plane pictogram (for airport-link hubs)
    {
      kind: 'rect',
      x,
      y,
      w: size,
      h: size,
      radius: 10,
      fill: bg,
      when: { equals: ['pictogram', 'airport'] },
    },
    {
      kind: 'polygon',
      points: [
        [x + size * 0.5, y + size * 0.14],
        [x + size * 0.58, y + size * 0.4],
        [x + size * 0.86, y + size * 0.58],
        [x + size * 0.86, y + size * 0.68],
        [x + size * 0.58, y + size * 0.56],
        [x + size * 0.56, y + size * 0.76],
        [x + size * 0.68, y + size * 0.84],
        [x + size * 0.68, y + size * 0.9],
        [x + size * 0.5, y + size * 0.85],
        [x + size * 0.32, y + size * 0.9],
        [x + size * 0.32, y + size * 0.84],
        [x + size * 0.44, y + size * 0.76],
        [x + size * 0.42, y + size * 0.56],
        [x + size * 0.14, y + size * 0.68],
        [x + size * 0.14, y + size * 0.58],
        [x + size * 0.42, y + size * 0.4],
      ],
      fill: fg,
      when: { equals: ['pictogram', 'airport'] },
    },
    // Exit door pictogram
    {
      kind: 'rect',
      x,
      y,
      w: size,
      h: size,
      radius: 10,
      fill: bg,
      when: { equals: ['pictogram', 'exit'] },
    },
    {
      kind: 'rect',
      x: x + size * 0.24,
      y: y + size * 0.16,
      w: size * 0.52,
      h: size * 0.68,
      stroke: fg,
      lineWidth: 5,
      when: { equals: ['pictogram', 'exit'] },
    },
    {
      kind: 'polygon',
      points: [
        [x + size * 0.34, y + size * 0.5],
        [x + size * 0.54, y + size * 0.5],
        [x + size * 0.54, y + size * 0.36],
        [x + size * 0.7, y + size * 0.5],
        [x + size * 0.54, y + size * 0.64],
        [x + size * 0.54, y + size * 0.5],
      ],
      fill: fg,
      when: { equals: ['pictogram', 'exit'] },
    },
    // Elevator pictogram
    {
      kind: 'rect',
      x,
      y,
      w: size,
      h: size,
      radius: 10,
      fill: bg,
      when: { equals: ['pictogram', 'elevator'] },
    },
    {
      kind: 'rect',
      x: x + size * 0.22,
      y: y + size * 0.24,
      w: size * 0.56,
      h: size * 0.56,
      stroke: fg,
      lineWidth: 4,
      when: { equals: ['pictogram', 'elevator'] },
    },
    {
      kind: 'ellipse',
      x: x + size * 0.5,
      y: y + size * 0.42,
      rx: size * 0.08,
      ry: size * 0.08,
      fill: fg,
      when: { equals: ['pictogram', 'elevator'] },
    },
    {
      kind: 'rect',
      x: x + size * 0.39,
      y: y + size * 0.53,
      w: size * 0.22,
      h: size * 0.2,
      radius: 4,
      fill: fg,
      when: { equals: ['pictogram', 'elevator'] },
    },
  ];
}

function buildGuideSign(t: GuideTheme): GuideSignLayout {
  const W = 1536;
  const H = 420;
  const widthM = t.widthM ?? 2.38;
  const heightM = (widthM * H) / W;
  const pad = 12;
  const accentH = t.accent2 ? 12 : 10;
  const topY = pad + accentH;
  const innerH = H - topY - pad;
  const splitX = 796;
  const exitW = splitX - pad - 4;
  const rightX = splitX + 4;
  const rightW = W - rightX - pad;

  const isLightTransfer =
    t.transferBg === '#f7f8f5' || t.transferBg === '#f7f7f8' || t.transferBg === '#f6f6f6';
  const badgeShape = (x: number, y: number, sz: number, idx: number): SignItem[] => {
    const base = `transfers.${idx}`;
    const when = { known: [`${base}.code`] };
    const cx = x + sz / 2;
    const cy = y + sz / 2;
    const circleWhen =
      t.badgeShape === 'circle'
        ? { ...when, notEquals: [`${base}.shape`, 'square'] as const }
        : { ...when, equals: [`${base}.shape`, 'circle'] as const };
    const squareWhen =
      t.badgeShape === 'circle'
        ? { ...when, equals: [`${base}.shape`, 'square'] as const }
        : { ...when, notEquals: [`${base}.shape`, 'circle'] as const };
    return [
      {
        kind: 'ellipse',
        x: cx,
        y: cy,
        rx: sz / 2,
        ry: sz / 2,
        fill: `$${base}.colorHex`,
        when: circleWhen,
      },
      {
        kind: 'ellipse',
        x: cx,
        y: cy,
        rx: sz / 2 - 1.5,
        ry: sz / 2 - 1.5,
        stroke: isLightTransfer ? '#0b0d10' : 'rgba(255,255,255,0.65)',
        lineWidth: 2.5,
        when: circleWhen,
      },
      { kind: 'rect', x, y, w: sz, h: sz, radius: 8, fill: `$${base}.colorHex`, when: squareWhen },
      {
        kind: 'rect',
        x,
        y,
        w: sz,
        h: sz,
        radius: 8,
        stroke: '#0b0d10',
        lineWidth: 3,
        when: { ...squareWhen, notEquals: [`${base}.textHex`, '#ffffff'] as const },
      },
      {
        kind: 'rect',
        x,
        y,
        w: sz,
        h: sz,
        radius: 8,
        stroke: 'rgba(255,255,255,0.45)',
        lineWidth: 1.5,
        when: { ...squareWhen, equals: [`${base}.textHex`, '#ffffff'] as const },
      },
    ];
  };

  const exitRow = (i: number): SignItem[] => {
    const y = topY + 128 + i * 116;
    const base = `exits.${i}`;
    const known = { known: [`${base}.ja`] };
    const hasCode = { known: [`${base}.code`] };
    const noCode = { ...known, unknown: [`${base}.code`] };
    const codeRadius = t.exitCodeStyle === 'pill' ? 18 : 6;
    return [
      {
        kind: 'rect',
        x: 138,
        y: y - 40,
        w: 76,
        h: 62,
        radius: codeRadius,
        fill: t.exitInk,
        when: hasCode,
      },
      {
        kind: 'text',
        text: `{${base}.code}`,
        x: 176,
        y: y - 8,
        w: 64,
        size: 36,
        weight: 700,
        fill: t.exitBg,
        align: 'center',
        baseline: 'middle',
        when: hasCode,
      },
      {
        kind: 'text',
        text: `{${base}.ja}`,
        x: 230,
        y: y - 4,
        w: 540,
        size: 48,
        weight: 700,
        fill: t.exitInk,
        align: 'left',
        when: hasCode,
      },
      {
        kind: 'text',
        text: `{${base}.en}`,
        x: 230,
        y: y + 32,
        w: 540,
        size: 25,
        weight: 600,
        fill: t.exitInk,
        align: 'left',
        when: hasCode,
      },
      {
        kind: 'text',
        text: `{${base}.ja}`,
        x: 138,
        y: y - 4,
        w: 632,
        size: 48,
        weight: 700,
        fill: t.exitInk,
        align: 'left',
        when: noCode,
      },
      {
        kind: 'text',
        text: `{${base}.en}`,
        x: 138,
        y: y + 32,
        w: 632,
        size: 25,
        weight: 600,
        fill: t.exitInk,
        align: 'left',
        when: noCode,
      },
    ];
  };

  const transferRow = (idx: number): SignItem[] => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const colW = (rightW - 44) / 2;
    const bx = rightX + 20 + col * colW;
    const by = topY + 78 + row * 94;
    const sz = 52;
    const base = `transfers.${idx}`;
    const when = { known: [`${base}.code`] };
    return [
      ...badgeShape(bx, by, sz, idx),
      {
        kind: 'text',
        text: `{${base}.code}`,
        x: bx + sz / 2,
        y: by + sz / 2 + 1,
        w: sz - 8,
        size: 26,
        weight: 700,
        fill: '#ffffff',
        align: 'center',
        baseline: 'middle',
        when: { ...when, equals: [`${base}.textHex`, '#ffffff'] as const },
      },
      {
        kind: 'text',
        text: `{${base}.code}`,
        x: bx + sz / 2,
        y: by + sz / 2 + 1,
        w: sz - 8,
        size: 26,
        weight: 700,
        fill: '#101214',
        align: 'center',
        baseline: 'middle',
        when: { ...when, notEquals: [`${base}.textHex`, '#ffffff'] as const },
      },
      {
        kind: 'text',
        text: `{${base}.ja}`,
        x: bx + sz + 12,
        y: by + 27,
        w: colW - sz - 34,
        size: 28,
        weight: 700,
        fill: t.transferInk,
        align: 'left',
        when,
      },
      {
        kind: 'text',
        text: `{${base}.en}`,
        x: bx + sz + 12,
        y: by + 51,
        w: colW - sz - 34,
        size: 19,
        weight: 600,
        fill: t.transferSubInk,
        align: 'left',
        when,
      },
    ];
  };

  const items: SignItem[] = [
    // Operator accent bar across top edge.
    t.accent2
      ? { kind: 'rect', x: pad, y: pad, w: (W - pad * 2) * 0.65, h: accentH, fill: t.accent }
      : { kind: 'rect', x: pad, y: pad, w: W - pad * 2, h: accentH, fill: t.accent },
    ...(t.accent2
      ? [
          {
            kind: 'rect' as const,
            x: pad + (W - pad * 2) * 0.65,
            y: pad,
            w: (W - pad * 2) * 0.35,
            h: accentH,
            fill: t.accent2,
          },
        ]
      : []),
    ...(t.thinGoldRule
      ? [{ kind: 'rect' as const, x: pad, y: topY, w: W - pad * 2, h: 3, fill: '#d4b16a' }]
      : []),
    // Left exit block.
    {
      kind: 'rect',
      x: pad,
      y: topY + (t.thinGoldRule ? 3 : 0),
      w: exitW,
      h: innerH - (t.thinGoldRule ? 3 : 0),
      fill: t.exitBg,
    },
    ...(['down', 'up', 'left', 'right'] as const).flatMap((dir): SignItem[] =>
      arrowGlyph(74, topY + 114, 114, t.exitInk, dir).map(
        (item): SignItem => ({
          ...item,
          when: { equals: ['arrow', dir] as const },
        }),
      ),
    ),
    ...arrowGlyph(74, topY + 114, 114, t.exitInk, 'down').map(
      (item): SignItem => ({
        ...item,
        when: { unknown: ['arrow'] },
      }),
    ),
    ...pictogramItems(34, topY + 214, 80, t.exitInk, t.exitBg),
    {
      kind: 'text',
      text: '出口  Exit',
      x: 138,
      y: topY + 48,
      size: 31,
      weight: 700,
      fill: t.exitInk,
      align: 'left',
    },
    { kind: 'rect', x: 138, y: topY + 62, w: exitW - 150, h: 4, fill: t.exitInk },
    ...exitRow(0),
    ...exitRow(1),
    // Right transfer block.
    {
      kind: 'rect',
      x: rightX,
      y: topY + (t.thinGoldRule ? 3 : 0),
      w: rightW,
      h: innerH - (t.thinGoldRule ? 3 : 0),
      fill: t.transferBg,
    },
    {
      kind: 'rect',
      x: rightX,
      y: topY + (t.thinGoldRule ? 3 : 0),
      w: rightW,
      h: 60,
      fill: t.headerBg,
    },
    {
      kind: 'text',
      text: 'のりかえ   Transfer',
      x: rightX + 24,
      y: topY + (t.thinGoldRule ? 3 : 0) + 31,
      size: 30,
      weight: 700,
      fill: t.headerInk,
      align: 'left',
      baseline: 'middle',
    },
    ...[0, 1, 2, 3].flatMap(transferRow),
    // Optional connecting lines strip.
    {
      kind: 'rect',
      x: rightX,
      y: H - pad - 88,
      w: rightW,
      h: 88,
      fill: t.exitBg,
      when: { known: ['otherTransfers.ja'] },
    },
    {
      kind: 'rect',
      x: rightX,
      y: H - pad - 88,
      w: rightW,
      h: 3,
      fill: t.exitInk,
      when: { known: ['otherTransfers.ja'] },
    },
    {
      kind: 'text',
      text: '{otherTransfers.ja}',
      x: rightX + 22,
      y: H - pad - 50,
      w: rightW - 44,
      size: 27,
      weight: 700,
      fill: t.exitInk,
      align: 'left',
      when: { known: ['otherTransfers.ja'] },
    },
    {
      kind: 'text',
      text: '{otherTransfers.en}',
      x: rightX + 22,
      y: H - pad - 18,
      w: rightW - 44,
      size: 21,
      weight: 600,
      fill: t.exitInk,
      align: 'left',
      when: { known: ['otherTransfers.en'] },
    },
    // Optional special-car / boarding note bar at bottom of exit column (two clean lines).
    ...(t.showNoteBand
      ? [
          {
            kind: 'rect' as const,
            x: pad,
            y: H - pad - 60,
            w: exitW,
            h: 60,
            fill: t.headerBg,
            when: { known: ['specialNote.ja'] },
          },
          {
            kind: 'text' as const,
            text: '{specialNote.ja}',
            x: pad + 18,
            y: H - pad - 36,
            w: exitW - 36,
            size: 22,
            weight: 700,
            fill: t.headerInk,
            align: 'left' as const,
            baseline: 'middle' as const,
            when: { known: ['specialNote.ja'] },
          },
          {
            kind: 'text' as const,
            text: '{specialNote.en}',
            x: pad + 18,
            y: H - pad - 13,
            w: exitW - 36,
            size: 17,
            weight: 500,
            fill: t.headerInk,
            align: 'left' as const,
            baseline: 'middle' as const,
            when: { known: ['specialNote.en'] },
          },
        ]
      : []),
  ];

  return {
    id: t.id,
    panel: {
      id: `${t.id}-guide`,
      kind: 'lightbox',
      px: [W, H],
      background: t.ground,
      font: FONT,
      items,
    },
    sizeM: [widthM, heightM],
    faceZ: 0.072,
    dropM: 0.84,
    housing: [
      {
        size: [widthM + 0.08, heightM + 0.06, 0.14],
        at: [0, 0, 0],
        colour: t.frameColour,
        metalness: 0.42,
        roughness: 0.48,
      },
    ],
    hangers: [
      { x: -widthM * 0.32, y: heightM / 2 + 0.42, radius: 0.018, height: 0.84, colour: 0x8b9297 },
      { x: widthM * 0.32, y: heightM / 2 + 0.42, radius: 0.018, height: 0.84, colour: 0x8b9297 },
    ],
    glow: t.glow ?? 0.92,
    materialMode: 'backlit-acrylic',
  };
}

/** Every suspended exit/transfer guide sign layout, keyed by operator style id. */
export const GUIDE_SIGN_LAYOUTS: Readonly<Record<string, GuideSignLayout>> = Object.fromEntries(
  [
    jrEastGuideSign,
    // JR West: daylight white platform style & dark concourse style.
    buildGuideSign({
      id: 'jr-west-white',
      ground: '#141517',
      ink: '#121417',
      subInk: '#2a2e33',
      headerBg: '#17181b',
      headerInk: '#ffffff',
      exitBg: '#ffd400',
      exitInk: '#101214',
      transferBg: '#f7f8f5',
      transferInk: '#101214',
      transferSubInk: '#2c3035',
      accent: '#1668e0',
      badgeShape: 'square',
      frameColour: 0x1e2226,
    }),
    buildGuideSign({
      id: 'jr-west-black',
      ground: '#0f1012',
      ink: '#f4f5f7',
      subInk: '#c8cbd0',
      headerBg: '#0b0c0e',
      headerInk: '#ffffff',
      exitBg: '#ffd400',
      exitInk: '#101214',
      transferBg: '#1c1e22',
      transferInk: '#f4f5f7',
      transferSubInk: '#c4c8ce',
      accent: '#dd1f38',
      badgeShape: 'square',
      frameColour: 0x141516,
    }),
    // Osaka Metro: dark base + circular line badges + yellow exit code blocks.
    buildGuideSign({
      id: 'osaka-metro',
      ground: '#111316',
      ink: '#f5f6f8',
      subInk: '#cdd0d5',
      headerBg: '#0b0d10',
      headerInk: '#ffffff',
      exitBg: '#ffd400',
      exitInk: '#111316',
      transferBg: '#1b1e23',
      transferInk: '#f5f6f8',
      transferSubInk: '#c9cdd3',
      accent: '#e5171f',
      badgeShape: 'circle',
      exitCodeStyle: 'box',
      frameColour: 0x181a1e,
    }),
    // Minatomirai Line: deep navy + yellow exit codes + rounded square badges.
    buildGuideSign({
      id: 'minatomirai',
      ground: '#0e172c',
      ink: '#f5f7fa',
      subInk: '#c6d1e2',
      headerBg: '#0b1223',
      headerInk: '#ffffff',
      exitBg: '#ffd400',
      exitInk: '#101520',
      transferBg: '#162442',
      transferInk: '#f5f7fa',
      transferSubInk: '#c6d1e2',
      accent: '#1d50b4',
      badgeShape: 'square',
      exitCodeStyle: 'box',
      frameColour: 0x1c2330,
    }),
    // Nagoya Subway: crisp white/light integrated manual + JIS safety yellow exit block.
    buildGuideSign({
      id: 'nagoya-subway',
      ground: '#2b2d30',
      ink: '#1e2022',
      subInk: '#404449',
      headerBg: '#23262a',
      headerInk: '#ffffff',
      exitBg: '#f4c81c',
      exitInk: '#181a1c',
      transferBg: '#f7f7f8',
      transferInk: '#1c1e20',
      transferSubInk: '#3d4146',
      accent: '#f5c300',
      badgeShape: 'circle',
      exitCodeStyle: 'box',
      frameColour: 0x3b3e42,
    }),
    // Meitetsu: scarlet ribbon + dark charcoal contrast + yellow exit block.
    buildGuideSign({
      id: 'meitetsu',
      ground: '#171518',
      ink: '#f4f5f6',
      subInk: '#c8cbd0',
      headerBg: '#100e11',
      headerInk: '#ffffff',
      exitBg: '#ffd400',
      exitInk: '#141518',
      transferBg: '#232024',
      transferInk: '#f4f5f6',
      transferSubInk: '#caccd0',
      accent: '#d6203a',
      badgeShape: 'square',
      frameColour: 0x2b282c,
      showNoteBand: true,
    }),
    // Sapporo Subway: black negative backlit + high-contrast yellow exit section.
    buildGuideSign({
      id: 'sapporo-subway',
      ground: '#0b0c0e',
      ink: '#f4f5f6',
      subInk: '#c5c8cc',
      headerBg: '#060708',
      headerInk: '#f4e022',
      exitBg: '#f4e022',
      exitInk: '#101112',
      transferBg: '#16181a',
      transferInk: '#f4f5f6',
      transferSubInk: '#c8cbd0',
      accent: '#f08300',
      badgeShape: 'circle',
      exitCodeStyle: 'box',
      frameColour: 0x1e2022,
    }),
    // Hankyu: restrained maroon/navy aesthetic with thin gold divider.
    buildGuideSign({
      id: 'hankyu',
      ground: '#1b0d14',
      ink: '#f7f5f0',
      subInk: '#d8d0c5',
      headerBg: '#2a121d',
      headerInk: '#f7f5f0',
      exitBg: '#f4f0e6',
      exitInk: '#2a121d',
      transferBg: '#111638',
      transferInk: '#f7f5f0',
      transferSubInk: '#d6d4dc',
      accent: '#641c2f',
      badgeShape: 'square',
      thinGoldRule: true,
      frameColour: 0x3b222c,
    }),
    // Kintetsu: deep charcoal-navy + high-contrast yellow exit block + line-colour squares.
    buildGuideSign({
      id: 'kintetsu',
      ground: '#141724',
      ink: '#f5f5f5',
      subInk: '#c8cbd4',
      headerBg: '#0e111b',
      headerInk: '#ffffff',
      exitBg: '#ffd400',
      exitInk: '#141724',
      transferBg: '#1e2234',
      transferInk: '#f5f5f5',
      transferSubInk: '#c9cdd8',
      accent: '#e3175f',
      badgeShape: 'square',
      frameColour: 0x262936,
      showNoteBand: true,
    }),
    // Kyoto Subway: indigo municipal base + line colour stripe + yellow exit block.
    buildGuideSign({
      id: 'kyoto-subway',
      ground: '#0f1b33',
      ink: '#f6f7fa',
      subInk: '#cbd4e4',
      headerBg: '#0b1426',
      headerInk: '#ffffff',
      exitBg: '#ffd833',
      exitInk: '#121826',
      transferBg: '#182b4f',
      transferInk: '#f6f7fa',
      transferSubInk: '#cdd6e6',
      accent: '#14a06a',
      badgeShape: 'circle',
      exitCodeStyle: 'box',
      frameColour: 0x1e2c44,
    }),
    // JR Central: minimalist orange + dark charcoal + white functionalist system.
    buildGuideSign({
      id: 'jr-central',
      ground: '#181a1c',
      ink: '#17181a',
      subInk: '#3d4044',
      headerBg: '#232629',
      headerInk: '#ffffff',
      exitBg: '#ffd400',
      exitInk: '#141517',
      transferBg: '#f6f6f6',
      transferInk: '#17181a',
      transferSubInk: '#3e4145',
      accent: '#f77321',
      badgeShape: 'square',
      frameColour: 0x2c2f33,
    }),
    // JR Hokkaido: crisp charcoal + fresh green accent + high-contrast yellow exit block.
    buildGuideSign({
      id: 'jr-hokkaido',
      ground: '#151a1e',
      ink: '#f5f6f7',
      subInk: '#c9cfd4',
      headerBg: '#0f1316',
      headerInk: '#ffffff',
      exitBg: '#f4df2b',
      exitInk: '#151a1e',
      transferBg: '#1f262c',
      transferInk: '#f5f6f7',
      transferSubInk: '#c9cfd4',
      accent: '#68c043',
      badgeShape: 'square',
      frameColour: 0x2b3238,
      showNoteBand: true,
    }),
    // Keihan: deep blue/indigo + thin gold line + yellow exit block + special-car note slot.
    buildGuideSign({
      id: 'keihan',
      ground: '#0f0e4a',
      ink: '#f6f6fa',
      subInk: '#cfd0e8',
      headerBg: '#1a1670',
      headerInk: '#ffffff',
      exitBg: '#ffd400',
      exitInk: '#14142b',
      transferBg: '#17165c',
      transferInk: '#f6f6fa',
      transferSubInk: '#d0d2ea',
      accent: '#9b1c48',
      badgeShape: 'square',
      thinGoldRule: true,
      frameColour: 0x242450,
      showNoteBand: true,
    }),
    // Nankai: dark charcoal panel + dual blue/orange connected top bar + bluish-yellow exit block.
    buildGuideSign({
      id: 'nankai',
      ground: '#121417',
      ink: '#f6f7f8',
      subInk: '#c8ccd2',
      headerBg: '#0d0f12',
      headerInk: '#ffffff',
      exitBg: '#ffe23a',
      exitInk: '#101215',
      transferBg: '#1c1f24',
      transferInk: '#f6f7f8',
      transferSubInk: '#c8ccd2',
      accent: '#005bac',
      accent2: '#f39800',
      badgeShape: 'square',
      frameColour: 0x22252a,
      showNoteBand: true,
    }),
    // Tokyo Metro: charcoal panel + Windsor yellow exit codes + circular line transfer rings.
    buildGuideSign({
      id: 'tokyo-metro',
      ground: '#15181b',
      ink: '#f5f6f8',
      subInk: '#c8ccd1',
      headerBg: '#0f1214',
      headerInk: '#ffffff',
      exitBg: '#ffd200',
      exitInk: '#15181b',
      transferBg: '#1f2328',
      transferInk: '#f5f6f8',
      transferSubInk: '#c8ccd1',
      accent: '#009bbf',
      badgeShape: 'circle',
      exitCodeStyle: 'pill',
      frameColour: 0x26292d,
    }),
  ].map((layout) => [layout.id, layout]),
);
