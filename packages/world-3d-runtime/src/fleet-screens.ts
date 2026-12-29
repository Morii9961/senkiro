import type { CabTelemetry } from '@senkiro/world-3d-motion';
import type * as THREE from 'three';
import type {
  FleetScreen,
  FleetScreenFrame,
  FleetSpec,
  PixelRect,
  ScreenElement,
} from './fleet.ts';
import { type SignSurface, signSurface, whenSignFontReady } from './led-surface.ts';
import type { AlignmentService } from './rail-alignment.ts';
import { type TrainSignState, trainSignState } from './signage.ts';
import type { DisplayStation } from './train-displays.ts';
import { SIGN_FRAME_S } from './train-signs.ts';

const KEYS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
/** Paint of a matrix as the baked frames have it: panel, dead dot, and the glow around a live one. */
const PANEL = '040506';
const DEAD_DOT = '15171a';
const GLOW = 0.42;
/** A page about a stop nobody has photographed is left dark instead of naming a wrong one. */
const DARK: FleetScreenFrame = { id: 'dark', elements: [] };
const EM = 200;

export interface FleetScreenInput {
  readonly telemetry: CabTelemetry;
  readonly stations: readonly DisplayStation[];
  readonly service: AlignmentService;
}

/**
 * The picture a screen shows. The photographs of these trains do not say how long a frame stays
 * nor in which order they come, so frames take turns like those of the built-in train.
 */
export function frameOf(
  screen: Pick<FleetScreen, 'rule' | 'frames'>,
  elapsedS: number,
  nextJa: string,
): FleetScreenFrame {
  const { frames, rule } = screen;
  if (rule === 'next') {
    return frames.find((f) => f.next === nextJa) ?? DARK;
  }
  const turn = rule === 'rotate' ? Math.floor(elapsedS / SIGN_FRAME_S) % frames.length : 0;
  return frames[turn] ?? DARK;
}

/** Size of the painted picture; a drawn frame has to match it, or the texture would be off. */
export function screenPixels(screen: FleetScreen): readonly [number, number] {
  if (screen.kind === 'lcd') {
    return screen.size as readonly [number, number];
  }
  const [w, h] = screen.dots as readonly [number, number];
  const [mx, my] = screen.margin ?? [0, 0];
  const px = screen.dotPx as number;
  return [(w + 2 * mx) * px, (h + 2 * my) * px];
}

export function fontOf(spec: Pick<FleetSpec, 'fonts'>, id: string, px: number): string {
  const [family, style] = spec.fonts[id] ?? ['Noto Sans JP', 'bold'];
  return `${style === 'bold' ? 700 : 400} ${px}px "${family}", "Noto Sans JP", Arial, sans-serif`;
}

/** Sets the ink of a text into a box, squeezed or stretched to fill it. */
export function fitInk(
  c: CanvasRenderingContext2D,
  text: string,
  [x, y, w, h]: PixelRect,
  slant = 0,
): void {
  const m = c.measureText(text);
  const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
  const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
  if (width <= 0 || height <= 0) {
    return;
  }
  c.save();
  c.translate(x, y);
  c.scale(w / (width + slant * height), h / height);
  c.transform(
    1,
    0,
    -slant,
    1,
    m.actualBoundingBoxLeft + slant * m.actualBoundingBoxDescent,
    m.actualBoundingBoxAscent,
  );
  c.fillText(text, 0, 0);
  c.restore();
}

const mixHex = (from: string, to: string, t: number): string =>
  `#${[0, 2, 4]
    .map((i) => {
      const [a, b] = [from, to].map((v) => Number.parseInt(v.slice(i, i + 2), 16)) as [
        number,
        number,
      ];
      return Math.round(a + (b - a) * t)
        .toString(16)
        .padStart(2, '0');
    })
    .join('')}`;

function drawLed(c: CanvasRenderingContext2D, screen: FleetScreen, frame: FleetScreenFrame): void {
  const [w, h] = screenPixels(screen);
  const k = screen.dotPx as number;
  const [mx, my] = screen.margin ?? [0, 0];
  c.fillStyle = `#${PANEL}`;
  c.fillRect(0, 0, w, h);
  c.save();
  c.translate(mx * k, my * k);
  const dots = new Map<string, [number, number][]>();
  frame.rows?.forEach((row, y) => {
    for (let x = 0; x < row.length; x += 1) {
      const key = row.charAt(x);
      const list = dots.get(key);
      if (list) {
        list.push([x, y]);
      } else {
        dots.set(key, [[x, y]]);
      }
    }
  });
  const discs = (cells: readonly [number, number][], share: number) => {
    c.beginPath();
    for (const [x, y] of cells) {
      const [cx, cy] = [(x + 0.5) * k, (y + 0.5) * k];
      c.moveTo(cx + (share * k) / 2, cy);
      c.arc(cx, cy, (share * k) / 2, 0, 2 * Math.PI);
    }
    c.fill();
  };
  for (const [key, cells] of dots) {
    const colour = key === '.' ? undefined : frame.palette?.[KEYS.indexOf(key)];
    if (!colour) {
      c.fillStyle = `#${DEAD_DOT}`;
      discs(cells, 0.5);
      continue;
    }
    c.fillStyle = mixHex(PANEL, colour, GLOW);
    for (const [x, y] of cells) {
      c.fillRect(x * k, y * k, k, k);
    }
    c.fillStyle = `#${colour}`;
    discs(cells, 0.86);
  }
  c.restore();
}

type Box = PixelRect;
const NOWHERE: Box = [0, 0, 0, 0];

function round(c: CanvasRenderingContext2D, [x, y, w, h]: Box, r: number, colour: string): void {
  c.fillStyle = `#${colour}`;
  c.beginPath();
  c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
  c.fill();
}

function disc(c: CanvasRenderingContext2D, x: number, y: number, d: number, colour: string): void {
  c.fillStyle = `#${colour}`;
  c.beginPath();
  c.arc(x, y, d / 2, 0, 2 * Math.PI);
  c.fill();
}

function poly(c: CanvasRenderingContext2D, points: readonly number[], colour: string): void {
  c.fillStyle = `#${colour}`;
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) {
    c.lineTo(points[i] as number, points[i + 1] as number);
  }
  c.fill();
}

/** The drawing helpers of `artkit.ps1` that a display page needs, one per element kind. */
function drawElement(
  c: CanvasRenderingContext2D,
  spec: FleetSpec,
  e: ScreenElement,
  speedKmh: number,
): void {
  const colour = e.lit && speedKmh >= e.lit[0] ? e.lit[1] : (e.color ?? 'ffffff');
  const box = e.box ?? NOWHERE;
  const at = e.at ?? ([0, 0] as const);
  const { font = 'jp' } = e;
  const words = e.s ?? '';
  const write = (text: string, face: string, into: Box, ink: string, slant = 0) => {
    c.fillStyle = `#${ink}`;
    c.font = fontOf(spec, face, EM);
    fitInk(c, text, into, slant);
  };
  switch (e.t) {
    case 'rect': {
      const [x, y, w, h] = box;
      if (e.to) {
        const along = e.along === 'x';
        const g = c.createLinearGradient(x, y, along ? x + w : x, along ? y : y + h);
        g.addColorStop(0, `#${colour}`);
        g.addColorStop(1, `#${e.to}`);
        c.fillStyle = g;
        c.fillRect(x, y, w, h);
      } else {
        round(c, box, e.radius ?? 0, colour);
      }
      return;
    }
    case 'round':
      round(c, box, e.radius ?? 0, colour);
      return;
    case 'disc': {
      const [x, y] = at;
      disc(c, x, y, e.d ?? 0, colour);
      return;
    }
    case 'poly':
      poly(c, e.points ?? [], colour);
      return;
    case 'text': {
      const text = e.bind === 'speed' ? String(Math.round(speedKmh)) : words;
      if (e.box) {
        const [x, y, w, h] = e.box;
        // Figures keep their size: a single one takes half the field, a third one squeezes in.
        const width = e.bind === 'speed' ? (w * Math.min(2, text.length)) / 2 : w;
        write(text, font, [x + w - width, y, width, h], colour, e.slant);
        return;
      }
      const [x, y] = at;
      c.save();
      c.translate(x, y);
      c.rotate(((e.rotate ?? 0) * Math.PI) / 180);
      c.fillStyle = `#${colour}`;
      c.font = fontOf(spec, font, e.size ?? 0);
      c.fillText(text, 0, 0);
      c.restore();
      return;
    }
    case 'symbol': {
      const [x, y, s] = box;
      const { code } = e;
      if (e.edge) {
        round(c, [x - s * 0.035, y - s * 0.035, s * 1.07, s * 1.07], s * 0.12, e.edge);
      }
      if (code) {
        round(c, [x - s * 0.11, y - s * 0.34, s * 1.22, s * 1.45], s * 0.16, '1b1d22');
        write(code, 'en', [x + s * 0.12, y - s * 0.25, s * 0.76, s * 0.19], 'ffffff');
      }
      round(c, [x, y, s, s], s * 0.1, e.ring ?? '1f55e0');
      const t = Math.max(1.6, s * 0.085);
      round(c, [x + t, y + t, s - 2 * t, s - 2 * t], s * 0.03, 'ffffff');
      write(e.top ?? '', 'sym', [x + s * 0.3, y + s * 0.17, s * 0.4, s * 0.23], '1b1d22');
      write(e.bottom ?? '', 'sym', [x + s * 0.21, y + s * 0.48, s * 0.58, s * 0.35], '1b1d22');
      return;
    }
    case 'mark': {
      const [x, y, s] = box;
      if (e.shape === 'ring') {
        disc(c, x + s / 2, y + s / 2, s, colour);
        disc(c, x + s / 2, y + s / 2, s * 0.62, 'ffffff');
      } else if (e.shape === 'box') {
        round(c, [x, y, s, s], 2, colour);
        round(c, [x + 2, y + 2, s - 4, s - 4], 0, 'ffffff');
        write(words, 'en', [x + 3, y + 4, s - 6, s - 8], '17171d');
      } else {
        round(c, [x, y, s, s], 2, colour);
        round(c, [x + 3.5, y + 2.5, s - 7, s - 6], 2, 'ffffff');
        round(c, [x + 5, y + 4, s - 10, 3], 0, colour);
      }
      return;
    }
    case 'clover': {
      const [x, y, s] = box;
      for (const [u, v] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ] as const) {
        round(
          c,
          [x + s * (0.27 + 0.23 * u), y + s * (0.27 + 0.23 * v), s * 0.46, s * 0.46],
          s * 0.14,
          '1f9a3c',
        );
      }
      return;
    }
    case 'pict': {
      const [x, y, s] = box;
      const ink = '17171d';
      if (words === 'stairs') {
        for (let i = 0; i < 5; i += 1) {
          const [u, v] = [x + s * (0.12 + 0.16 * i), y + s * (0.86 - 0.13 * i)];
          round(c, [u, v, s * 0.17, s * 0.07], 0, ink);
          round(c, [u, v, s * 0.03, s * 0.13], 0, ink);
        }
        for (const [u, v] of [
          [0.26, 0.3],
          [0.62, 0.02],
        ] as const) {
          disc(c, x + s * (u + 0.06), y + s * (v + 0.06), s * 0.12, ink);
          round(c, [x + s * u, y + s * (v + 0.13), s * 0.1, s * 0.22], s * 0.05, ink);
          poly(
            c,
            [
              [u + 0.02, v + 0.3],
              [u + 0.08, v + 0.3],
              [u + 0.16, v + 0.46],
              [u + 0.11, v + 0.46],
              [u + 0.05, v + 0.36],
              [u - 0.02, v + 0.48],
              [u - 0.07, v + 0.46],
            ].flatMap(([p, q]) => [x + s * (p as number), y + s * (q as number)]),
            ink,
          );
        }
        return;
      }
      poly(
        c,
        [0.24, 0.24, 0.34, 0.06, 0.44, 0.24].map((v, i) => (i % 2 ? y : x) + s * v),
        ink,
      );
      poly(
        c,
        [0.56, 0.08, 0.76, 0.08, 0.66, 0.26].map((v, i) => (i % 2 ? y : x) + s * v),
        ink,
      );
      round(c, [x + s * 0.14, y + s * 0.34, s * 0.72, s * 0.6], 0, ink);
      round(c, [x + s * 0.19, y + s * 0.39, s * 0.62, s * 0.5], 0, 'ffffff');
      for (let i = 0; i < 3; i += 1) {
        disc(c, x + s * (0.32 + 0.18 * i), y + s * 0.5, s * 0.11, ink);
        round(c, [x + s * (0.26 + 0.18 * i), y + s * 0.58, s * 0.12, s * 0.26], 0, ink);
      }
      return;
    }
    default:
      throw new Error(`Unknown screen element ${e.t}.`);
  }
}

/** Every element kind the interpreter above knows, for the check of the data files. */
export const ELEMENT_KINDS: ReadonlySet<string> = new Set([
  'rect',
  'round',
  'disc',
  'poly',
  'text',
  'symbol',
  'mark',
  'clover',
  'pict',
]);

export function drawFrame(
  c: CanvasRenderingContext2D,
  spec: FleetSpec,
  screen: FleetScreen,
  frame: FleetScreenFrame,
  speedKmh = 0,
): void {
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  if (screen.kind === 'led') {
    drawLed(c, screen, frame);
    return;
  }
  const [w, h] = screenPixels(screen);
  c.fillStyle = '#000000';
  c.fillRect(0, 0, w, h);
  for (const e of frame.elements ?? []) {
    drawElement(c, spec, e, speedKmh);
  }
}

interface Mounted {
  readonly material: THREE.MeshStandardMaterial;
  readonly map: THREE.Texture | null;
  readonly emissiveMap: THREE.Texture | null;
}

interface LiveScreen {
  readonly screen: FleetScreen;
  readonly mounted: Mounted[];
  readonly drawn: Map<string, SignSurface>;
  shown: string;
}

/**
 * The screens of a pack train. The models carry one picture each; this puts the others in their
 * place while the train runs, painted the way the models' own pictures were.
 */
export class FleetScreens {
  readonly #spec: FleetSpec;
  readonly #live: readonly LiveScreen[];
  #elapsed = 0;
  #speedKmh = -1;
  #fontAsked = false;
  /** What the signs say now, for checks. */
  shown: TrainSignState | null = null;

  constructor(spec: FleetSpec) {
    this.#spec = spec;
    this.#live = spec.screens.map((screen) => ({
      screen,
      mounted: [],
      drawn: new Map(),
      shown: screen.frames.find((f) => f.baked)?.id ?? '',
    }));
  }

  /** Takes over a car's own copy of a screen material; others are left alone. */
  mount(sourceName: string, material: THREE.MeshStandardMaterial): void {
    for (const s of this.#live) {
      if (s.screen.material === sourceName) {
        s.mounted.push({ material, map: material.map, emissiveMap: material.emissiveMap });
        // A car that comes nearer gets new materials while the screen already shows another page.
        const drawn = s.drawn.get(s.shown);
        if (drawn && !s.screen.frames.find((f) => f.id === s.shown)?.baked) {
          material.map = drawn.texture;
          material.emissiveMap = drawn.texture;
        }
      }
    }
  }

  /** Forgets materials that are about to be disposed of. */
  unmount(materials: ReadonlySet<THREE.Material>): void {
    for (const { mounted } of this.#live) {
      for (let i = mounted.length - 1; i >= 0; i -= 1) {
        if (materials.has((mounted[i] as Mounted).material)) {
          mounted.splice(i, 1);
        }
      }
    }
  }

  update(dt: number, input: FleetScreenInput): void {
    this.#elapsed += dt;
    const state = trainSignState(input.service, input.telemetry, input.stations);
    this.shown = state;
    this.#askForFonts();
    const speed = Math.round(input.telemetry.speedKmh);
    for (const s of this.#live) {
      const { screen } = s;
      if (s.mounted.length === 0) {
        continue;
      }
      const frame = frameOf(screen, this.#elapsed, state.next.ja);
      if (screen.rule === 'speed' && (speed !== this.#speedKmh || s.shown !== frame.id)) {
        this.#paint(s, frame, speed);
      }
      if (s.shown !== frame.id || !s.drawn.has(frame.id)) {
        this.#show(s, frame);
      }
    }
    this.#speedKmh = speed;
  }

  #show(s: LiveScreen, frame: FleetScreenFrame): void {
    if (s.shown === frame.id && frame.baked) {
      return;
    }
    s.shown = frame.id;
    const drawn = frame.baked ? null : (s.drawn.get(frame.id) ?? this.#paint(s, frame, 0));
    for (const m of s.mounted) {
      m.material.map = drawn?.texture ?? m.map;
      m.material.emissiveMap = drawn?.texture ?? m.emissiveMap;
    }
  }

  #paint(s: LiveScreen, frame: FleetScreenFrame, speedKmh: number): SignSurface {
    let surface = s.drawn.get(frame.id);
    if (!surface) {
      surface = signSurface(...screenPixels(s.screen), false);
      s.drawn.set(frame.id, surface);
    }
    drawFrame(surface.ctx, this.#spec, s.screen, frame, speedKmh);
    surface.texture.needsUpdate = true;
    return surface;
  }

  #askForFonts(): void {
    if (this.#fontAsked) {
      return;
    }
    this.#fontAsked = true;
    const text = this.#spec.screens
      .flatMap((s) => s.frames)
      .flatMap((f) => f.elements ?? [])
      .map((e) => (e as { s?: string }).s ?? '')
      .join('');
    if (text) {
      whenSignFontReady([...new Set(text)].join(''), () => {
        for (const s of this.#live) {
          for (const f of s.screen.frames) {
            if (s.drawn.has(f.id) && s.screen.rule !== 'speed') {
              this.#paint(s, f, 0);
            }
          }
        }
      });
    }
  }

  dispose(): void {
    for (const s of this.#live) {
      for (const { texture, canvas } of s.drawn.values()) {
        texture.dispose();
        canvas.width = 0;
        canvas.height = 0;
      }
      s.drawn.clear();
      s.mounted.length = 0;
    }
  }
}
