/**
 * Flowers of the month for the rear sign of a train that has left the station. Original pixel art,
 * drawn from a few shape rules; only the choice of flower per month follows the real trains.
 */
type Rgb = readonly [number, number, number];

interface Bloom {
  readonly name: string;
  readonly petals: number;
  /** How deep the gaps between petals are cut, 0–1, and how pointed the petals end. */
  readonly gap: number;
  readonly point: number;
  /** Radius of the middle as a share of the flower. */
  readonly eye: number;
  readonly petal: Rgb;
  readonly shade: Rgb;
  readonly middle: Rgb;
  readonly leaf: Rgb;
  readonly kind?: 'cluster' | 'trumpet' | 'grass' | 'leaves' | 'upswept';
}

const LEAF: Rgb = [38, 150, 44];
const DARK_LEAF: Rgb = [18, 110, 42];
const GOLD: Rgb = [255, 206, 40];

const MONTHS: readonly Bloom[] = [
  {
    name: 'ツバキ',
    petals: 5,
    gap: 0.16,
    point: 0.4,
    eye: 0.34,
    petal: [232, 24, 48],
    shade: [160, 8, 34],
    middle: GOLD,
    leaf: DARK_LEAF,
  },
  {
    name: 'ウメ',
    petals: 5,
    gap: 0.3,
    point: 0.45,
    eye: 0.24,
    petal: [255, 120, 170],
    shade: [214, 54, 116],
    middle: GOLD,
    leaf: [120, 70, 40],
  },
  {
    name: 'タンポポ',
    petals: 18,
    gap: 0.24,
    point: 1,
    eye: 0.3,
    petal: [255, 222, 20],
    shade: [240, 160, 0],
    middle: [255, 176, 0],
    leaf: LEAF,
  },
  {
    name: 'サクラ',
    petals: 5,
    gap: 0.42,
    point: 0.6,
    eye: 0.18,
    petal: [255, 196, 218],
    shade: [250, 130, 176],
    middle: [230, 60, 120],
    leaf: [150, 80, 50],
  },
  {
    name: 'アヤメ',
    petals: 3,
    gap: 0.62,
    point: 0.8,
    eye: 0.24,
    petal: [120, 70, 236],
    shade: [70, 30, 170],
    middle: GOLD,
    leaf: LEAF,
  },
  {
    name: 'アジサイ',
    petals: 4,
    gap: 0.4,
    point: 0.5,
    eye: 0.2,
    petal: [110, 150, 255],
    shade: [150, 90, 236],
    middle: [236, 240, 255],
    leaf: DARK_LEAF,
    kind: 'cluster',
  },
  {
    name: 'アサガオ',
    petals: 5,
    gap: 0.05,
    point: 0.3,
    eye: 0.16,
    petal: [60, 90, 255],
    shade: [120, 60, 230],
    middle: [255, 255, 255],
    leaf: LEAF,
    kind: 'trumpet',
  },
  {
    name: 'ヒマワリ',
    petals: 14,
    gap: 0.42,
    point: 1,
    eye: 0.48,
    petal: [255, 200, 0],
    shade: [255, 146, 0],
    middle: [120, 62, 12],
    leaf: LEAF,
  },
  {
    name: 'キク',
    petals: 22,
    gap: 0.34,
    point: 0.8,
    eye: 0.2,
    petal: [255, 240, 190],
    shade: [255, 196, 60],
    middle: [250, 170, 20],
    leaf: DARK_LEAF,
  },
  {
    name: 'ススキ',
    petals: 1,
    gap: 0,
    point: 1,
    eye: 0,
    petal: [255, 226, 160],
    shade: [214, 164, 84],
    middle: [255, 240, 170],
    leaf: [110, 140, 50],
    kind: 'grass',
  },
  {
    name: 'イチョウ・カエデ',
    petals: 7,
    gap: 0.6,
    point: 1,
    eye: 0,
    petal: [255, 70, 20],
    shade: [255, 210, 30],
    middle: [180, 40, 10],
    leaf: [150, 80, 20],
    kind: 'leaves',
  },
  {
    name: 'シクラメン',
    petals: 5,
    gap: 0.55,
    point: 1,
    eye: 0.2,
    petal: [250, 60, 150],
    shade: [180, 20, 100],
    middle: [120, 10, 60],
    leaf: DARK_LEAF,
    kind: 'upswept',
  },
];

export const FLOWER_GRID = { width: 192, height: 32 } as const;

export function flowerOfMonth(month: number): string {
  return (MONTHS[(((month - 1) % 12) + 12) % 12] as Bloom).name;
}

/** RGBA pixels of one of the two frames that take turns. Black is unlit. */
export function drawMonthFlower(month: number, frame: 0 | 1): Uint8ClampedArray {
  const { width, height } = FLOWER_GRID;
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 3; i < out.length; i += 4) {
    out[i] = 255;
  }
  const b = MONTHS[(((month - 1) % 12) + 12) % 12] as Bloom;
  const put = (x: number, y: number, c: Rgb) => {
    const [i, j] = [Math.round(x), Math.round(y)];
    if (i >= 0 && j >= 0 && i < width && j < height) {
      out.set(c, (j * width + i) * 4);
    }
  };
  const blade = (x0: number, y0: number, x1: number, y1: number, c: Rgb, thick = 1) => {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5);
    for (let k = 0; k <= n; k += 1) {
      const t = k / n;
      for (let w = 0; w < thick * Math.sin(Math.PI * Math.min(1, t + 0.12)); w += 1) {
        put(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + w, c);
      }
    }
  };
  /** `turn` in radians; `squash` below 1 shows the flower from the side. */
  const bloom = (cx: number, cy: number, r: number, turn: number, squash = 1, swap = false) => {
    const [petal, shade] = swap ? [b.shade, b.petal] : [b.petal, b.shade];
    for (let j = -Math.ceil(r); j <= r; j += 1) {
      for (let i = -Math.ceil(r); i <= r; i += 1) {
        const y = j / squash;
        const d = Math.hypot(i, y) / r;
        const a = Math.atan2(y, i) + turn;
        const wave = Math.abs(Math.cos((a * b.petals) / 2)) ** b.point;
        if (d > 1 - b.gap + b.gap * wave) {
          continue;
        }
        const ridge = wave > 0.93 && d > b.eye;
        const star = b.kind === 'trumpet' && wave > 0.95 && d < 0.8;
        put(
          cx + i,
          cy + j,
          star || d < b.eye ? b.middle : ridge || d < b.eye + 0.18 ? shade : petal,
        );
      }
    }
  };
  const drift = frame * 9;
  const spin = frame * 0.32;
  switch (b.kind) {
    case 'grass':
      // Autumn grass under a full moon.
      for (let k = 0; k < 15; k += 1) {
        const x = 6 + k * 13;
        const sway = (frame ? 7 : 3) + (k % 3) * 2;
        blade(x, 31, x + sway, 10 + (k % 4) * 2, b.leaf);
        for (let h = 0; h < 10; h += 1) {
          blade(
            x + sway + h * 0.7,
            10 + (k % 4) * 2 - h * 0.7,
            x + sway + h * 0.7 + 4,
            13 + (k % 4) * 2 - h * 0.4,
            h % 2 ? b.petal : b.shade,
          );
        }
      }
      for (let j = -8; j <= 8; j += 1) {
        for (let i = -8; i <= 8; i += 1) {
          if (Math.hypot(i, j) <= 8) {
            put(96 + i, 11 + j, b.middle);
          }
        }
      }
      break;
    case 'leaves':
      // A red maple leaf and a yellow ginkgo fan, falling in turn.
      for (let k = 0; k < 8; k += 1) {
        const cx = 14 + k * 24;
        const cy = 15 + ((k + frame) % 2 ? 3 : -3);
        const turn = k * 0.7 + spin;
        if (k % 2) {
          bloom(cx, cy, 13, turn);
          blade(cx, cy, cx + 8 * Math.cos(turn), cy + 13, b.middle);
        } else {
          for (let j = -13; j <= 13; j += 1) {
            for (let i = -13; i <= 13; i += 1) {
              const a = Math.atan2(-(j - 8), i) + (frame ? 0.18 : -0.18);
              const d = Math.hypot(i, j - 8);
              const notch = Math.abs(a - Math.PI / 2) < 0.09 && d > 11;
              if (d < 19 && a > 0.5 && a < Math.PI - 0.5 && !notch) {
                put(cx + i, cy + j, Math.floor(a * 14) % 3 ? b.shade : [230, 170, 0]);
              }
            }
          }
          blade(cx, cy + 8, cx, cy + 14, [200, 150, 0]);
        }
      }
      break;
    case 'cluster':
      for (const [k, cx] of [22, 66, 118, 164].entries()) {
        blade(cx - 20, 30, cx + 20, 25, b.leaf, 5);
        for (let n = 0; n < 34; n += 1) {
          const a = n * 2.4;
          const r = 15 * Math.sqrt(n / 34);
          bloom(
            cx + r * 1.25 * Math.cos(a),
            15 + r * 0.86 * Math.sin(a),
            3.6,
            0.78 + a * 0.1 + spin,
            1,
            (n + k + frame) % 3 === 0,
          );
        }
      }
      break;
    case 'upswept':
      for (let k = 0; k < 7; k += 1) {
        const cx = 16 + k * 27 + frame * 2;
        const cy = 12 + (k % 2) * 4;
        blade(cx - 11, 30, cx + 11, 27, b.leaf, 4);
        blade(cx, cy, cx, 29, [150, 40, 60]);
        for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
          const x = cx + Math.sin(a) * 11;
          blade(
            cx,
            cy + 5,
            x,
            cy - 10 * Math.cos(a * 0.8),
            Math.abs(a) > 0.6 ? b.shade : b.petal,
            5,
          );
          blade(cx, cy + 4, x, cy - 9 * Math.cos(a * 0.8), b.petal, 2);
        }
        blade(cx - 3, cy + 6, cx + 3, cy + 6, b.middle, 2);
      }
      break;
    default:
      for (let k = 0; k < 9; k += 1) {
        const x = -6 + k * 25 + drift;
        blade(x, 31, x + 16, 20 + (k % 2) * 4, b.leaf, 4);
        blade(x + 20, 29, x + 6, 18, b.leaf, 3);
      }
      for (let k = 0; k < 8; k += 1) {
        const big = (k + frame) % 2 === 0;
        bloom(
          10 + k * 25 + drift * 0.5,
          big ? 15 : 20,
          big ? 14 : 9.5,
          k * 0.9 + spin,
          big ? 1 : 0.86,
        );
      }
  }
  return out;
}
