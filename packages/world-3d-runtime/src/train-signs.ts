import type { CabTelemetry } from '@senkiro/world-3d-motion';
import type * as THREE from 'three';
import {
  fitText,
  SIGN_FONT,
  type SignSurface,
  signSurface,
  whenSignFontReady,
} from './led-surface.ts';
import { drawMonthFlower, FLOWER_GRID } from './month-flowers.ts';
import type { AlignmentService, SignText } from './rail-alignment.ts';
import { type TrainSignState, trainSignState } from './signage.ts';
import type { DisplayStation } from './train-displays.ts';

/** Every frame of every sign stays this long. */
export const SIGN_FRAME_S = 3;
export type TrainSignRole = 'front' | 'rear' | 'side';

const WHITE = '#f6f8ff';
const YELLOW = '#ffd21f';
const AMBER = '#ffb01f';
/** Calibrated E235-000 front/rear LED light yellow-green for stacked `Bound for` / `方面`. */
export const FRONT_DIRECTION_LABEL_COLOR = '#c0ec62';
const FRONT = { width: 1536, height: 256 } as const;
const SIDE = { width: 1024, height: 256 } as const;

export interface TrainSignInput {
  readonly telemetry: CabTelemetry;
  readonly stations: readonly DisplayStation[];
  readonly service: AlignmentService;
  readonly month: number;
}

/** The front, rear and side destination signs: one canvas each, redrawn only when a frame changes. */
export class TrainSigns {
  readonly #surfaces: Readonly<Record<TrainSignRole, SignSurface>> = {
    front: signSurface(FRONT.width, FRONT.height, false),
    rear: signSurface(FRONT.width, FRONT.height, false),
    side: signSurface(SIDE.width, SIDE.height, false),
  };
  readonly #keys: Record<TrainSignRole, string> = { front: '', rear: '', side: '' };
  #flower: HTMLCanvasElement | null = null;
  #elapsed = 0;
  #fontRevision = 0;
  #fontAsked = false;
  /** What the signs say now, for checks. */
  shown: TrainSignState | null = null;

  texture(role: TrainSignRole): THREE.Texture {
    return this.#surfaces[role].texture;
  }

  update(dt: number, input: TrainSignInput): void {
    this.#elapsed += dt;
    const { service, month } = input;
    const state = trainSignState(service, input.telemetry, input.stations);
    this.shown = state;
    if (!this.#fontAsked) {
      this.#fontAsked = true;
      const texts = Object.values(service.signage?.stations ?? {});
      whenSignFontReady(
        `${service.lineNameJa}方面次は${texts.map((t) => t.train.ja + t.next.ja).join('')}`,
        () => {
          this.#fontRevision += 1;
        },
      );
    }
    const frame = Math.floor(this.#elapsed / SIGN_FRAME_S);
    const common = `${this.#fontRevision}|${state.direction.ja}|${state.next.ja}`;
    this.#redraw('front', `${common}|${frame % 2}`, (s) =>
      drawFront(s, service, state.direction, frame % 2),
    );
    this.#redraw('rear', `${common}|${frame % 2}|${state.flowers}|${month}`, (s) => {
      if (state.flowers) {
        this.#drawFlower(s, month, (frame % 2) as 0 | 1);
      } else {
        drawFront(s, service, state.direction, frame % 2);
      }
    });
    this.#redraw('side', `${common}|${frame % 3}`, (s) => drawSide(s, service, state, frame % 3));
  }

  #redraw(role: TrainSignRole, key: string, draw: (s: SignSurface) => void): void {
    if (this.#keys[role] !== key) {
      this.#keys[role] = key;
      const s = this.#surfaces[role];
      s.ctx.fillStyle = '#000000';
      s.ctx.fillRect(0, 0, s.canvas.width, s.canvas.height);
      draw(s);
      s.texture.needsUpdate = true;
    }
  }

  #drawFlower({ ctx, canvas }: SignSurface, month: number, frame: 0 | 1): void {
    const { width, height } = FLOWER_GRID;
    this.#flower ??= document.createElement('canvas');
    this.#flower.width = width;
    this.#flower.height = height;
    const small = this.#flower.getContext('2d') as CanvasRenderingContext2D;
    const image = small.createImageData(width, height);
    image.data.set(drawMonthFlower(month, frame));
    small.putImageData(image, 0, 0);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.#flower, 0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingEnabled = true;
  }

  dispose(): void {
    for (const s of Object.values(this.#surfaces)) {
      s.texture.dispose();
      s.canvas.width = 0;
      s.canvas.height = 0;
    }
  }
}

/** The line colour rises from the bottom edge, where it is brightest. */
function glow({ ctx: c, canvas }: SignSurface, colour: string, share: number): void {
  const top = canvas.height * (1 - share);
  const g = c.createLinearGradient(0, top, 0, canvas.height);
  g.addColorStop(0, `${colour}00`);
  g.addColorStop(1, colour);
  c.fillStyle = g;
  c.fillRect(0, top, canvas.width, canvas.height - top);
}

function drawFront(
  s: SignSurface,
  service: AlignmentService,
  direction: SignText,
  frame: number,
): void {
  const { ctx: c } = s;
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  if (frame === 0) {
    glow(s, service.lineColorHex, 0.3);
    c.fillStyle = WHITE;
    c.font = `500 196px ${SIGN_FONT}`;
    const ja = c.measureText(service.lineNameJa).width;
    c.font = `500 112px ${SIGN_FONT}`;
    const en = c.measureText(service.lineNameEn).width;
    const x = (FRONT.width - ja - en - 44) / 2;
    c.fillText(service.lineNameEn, x + ja + 44, 188);
    c.font = `500 196px ${SIGN_FONT}`;
    c.fillText(service.lineNameJa, x, 188);
    return;
  }
  glow(s, service.lineColorHex, 0.27);
  c.fillStyle = WHITE;
  c.font = `500 176px ${SIGN_FONT}`;
  // The dot between two names is set narrow, so both names stay large.
  let end = 20;
  direction.ja.split('・').forEach((name, i) => {
    if (i > 0) {
      c.fillText('・', end - 52, 194);
      end += 72;
    }
    end += fitText(c, name, end, 194, 420);
  });
  if (direction.ja === '—') {
    return;
  }
  c.fillStyle = FRONT_DIRECTION_LABEL_COLOR;
  c.font = `500 56px ${SIGN_FONT}`;
  fitText(c, 'Bound for', end + 22, 92, 214);
  c.font = `500 88px ${SIGN_FONT}`;
  c.fillText('方面', end + 20, 192);
  const at = direction.en.lastIndexOf(' ') + 1;
  c.fillStyle = WHITE;
  c.font = `500 96px ${SIGN_FONT}`;
  c.textAlign = 'right';
  const right = FRONT.width - 20;
  const room = right - end - 250;
  fitText(c, direction.en.slice(0, at).trim(), right, 98, room);
  fitText(c, direction.en.slice(at), right, 194, room);
}

function drawSide(
  s: SignSurface,
  service: AlignmentService,
  { direction, next }: TrainSignState,
  frame: number,
): void {
  const { ctx: c } = s;
  glow(s, service.lineColorHex, 0.35);
  c.textBaseline = 'alphabetic';
  c.textAlign = 'left';
  c.fillStyle = WHITE;
  if (frame === 0) {
    c.font = `500 200px ${SIGN_FONT}`;
    const width = fitText(c, service.lineNameJa, 28, 194, 610);
    const at = service.lineNameEn.lastIndexOf(' ');
    c.font = `500 84px ${SIGN_FONT}`;
    const room = SIDE.width - width - 80;
    fitText(c, service.lineNameEn.slice(0, at), width + 56, 104, room);
    fitText(c, service.lineNameEn.slice(at + 1), width + 56, 194, room);
    return;
  }
  if (frame === 1) {
    c.font = `500 130px ${SIGN_FONT}`;
    const width = fitText(c, direction.ja, 24, 122, 720);
    c.fillStyle = YELLOW;
    c.font = `500 82px ${SIGN_FONT}`;
    if (direction.ja !== '—') {
      c.fillText('方面', width + 48, 120);
    }
    c.fillStyle = AMBER;
    c.fillText('次は', 24, 232);
    c.fillStyle = WHITE;
    c.font = `500 100px ${SIGN_FONT}`;
    // Short names are set wide, as on the real sign.
    fitText(c, [...next.ja].join(next.ja.length < 4 ? ' ' : ''), 236, 236, 760);
    return;
  }
  c.fillStyle = YELLOW;
  c.font = `500 54px ${SIGN_FONT}`;
  c.fillText('Bound for', 24, 52);
  c.fillStyle = WHITE;
  c.font = `500 86px ${SIGN_FONT}`;
  fitText(c, direction.en, 24, 136, SIDE.width - 48);
  c.fillStyle = YELLOW;
  c.font = `500 66px ${SIGN_FONT}`;
  c.fillText('Next', 24, 228);
  c.fillStyle = WHITE;
  c.font = `500 86px ${SIGN_FONT}`;
  fitText(c, next.en, 212, 230, SIDE.width - 236);
}
