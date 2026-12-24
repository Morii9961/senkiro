import type { CabTelemetry } from '@senkiro/world-3d-motion';
import * as THREE from 'three';

export interface DisplayStation {
  readonly anchorId: string;
  readonly ja: string;
  readonly en: string;
  readonly code: string | null;
}

export interface DisplayInput {
  readonly telemetry: CabTelemetry;
  readonly stations: readonly DisplayStation[];
  readonly lineColorHex: string;
  readonly lineNameJa: string;
  readonly directionJa: string;
  readonly clock: string;
}

const FONT = '"Noto Sans JP", "Yu Gothic", "Hiragino Sans", sans-serif';

interface Surface {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
}

function surface(width: number, height: number): Surface {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = false;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { canvas, ctx, texture };
}

export const SPEED_DIAL = { minDeg: 144, maxDeg: 396, maxKmh: 120 } as const;

export function dialAngleRad(kmh: number): number {
  const t = Math.min(1, Math.max(0, kmh / SPEED_DIAL.maxKmh));
  return ((SPEED_DIAL.minDeg + (SPEED_DIAL.maxDeg - SPEED_DIAL.minDeg) * t) * Math.PI) / 180;
}

/** Live canvases for both cab displays and both saloon displays. All of them say they are a demo. */
export class TrainDisplays {
  readonly #speed = surface(1024, 768);
  readonly #monitor = surface(1024, 768);
  readonly #saloonLeft = surface(1024, 512);
  readonly #saloonRight = surface(1024, 512);
  #elapsed = 1;
  #revision = 0;

  get textures(): Readonly<
    Record<'cab_mfd_left' | 'cab_mfd_right' | 'saloon_lcd_left' | 'saloon_lcd_right', THREE.Texture>
  > {
    return {
      cab_mfd_left: this.#speed.texture,
      cab_mfd_right: this.#monitor.texture,
      saloon_lcd_left: this.#saloonLeft.texture,
      saloon_lcd_right: this.#saloonRight.texture,
    };
  }

  get revision(): number {
    return this.#revision;
  }

  update(dt: number, input: DisplayInput): void {
    this.#elapsed += dt;
    if (this.#elapsed < 0.12) {
      return;
    }
    this.#elapsed = 0;
    this.#revision += 1;
    this.#drawSpeed(input);
    this.#drawMonitor(input);
    if (this.#revision % 4 === 1) {
      this.#drawNext(input);
      this.#drawRoute(input);
    }
  }

  #header(s: Surface, title: string, clock: string): void {
    const c = s.ctx;
    c.fillStyle = '#0f1a21';
    c.fillRect(0, 0, 1024, 768);
    c.fillStyle = '#344654';
    c.fillRect(0, 0, 1024, 80);
    c.fillStyle = '#f2f6f8';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.font = `700 38px ${FONT}`;
    c.fillText(title, 26, 42);
    c.textAlign = 'right';
    c.fillText(clock, 780, 42);
    c.fillStyle = '#ffb53d';
    c.fillText('DEMO', 998, 42);
  }

  #drawSpeed({ telemetry: t, clock }: DisplayInput): void {
    const c = this.#speed.ctx;
    this.#header(this.#speed, '運転情報', clock);
    const [cx, cy, r] = [345, 420, 280];
    c.lineCap = 'butt';
    c.lineWidth = 18;
    c.strokeStyle = '#26343e';
    c.beginPath();
    c.arc(cx, cy, r, dialAngleRad(0), dialAngleRad(120));
    c.stroke();
    c.strokeStyle = '#58dfd0';
    c.beginPath();
    c.arc(cx, cy, r, dialAngleRad(0), dialAngleRad(Math.max(0.2, t.speedKmh)));
    c.stroke();
    c.textAlign = 'center';
    c.fillStyle = '#d6ecf5';
    c.font = `600 34px ${FONT}`;
    for (let k = 0; k <= 120; k += 20) {
      const a = dialAngleRad(k);
      c.fillText(String(k), cx + Math.cos(a) * (r - 52), cy + Math.sin(a) * (r - 52));
    }
    c.fillStyle = '#ffffff';
    c.font = `700 168px ${FONT}`;
    c.fillText(String(Math.round(t.speedKmh)), cx, cy - 6);
    c.fillStyle = '#7ddcf0';
    c.font = `600 36px ${FONT}`;
    c.fillText('km/h', cx, cy + 112);
    const notch =
      t.brakeNotch > 0 ? `B${t.brakeNotch}` : t.powerNotch > 0 ? `P${t.powerNotch}` : 'N';
    c.fillStyle = t.brakeNotch > 0 ? '#ffa245' : '#8df0a8';
    c.font = `700 56px ${FONT}`;
    c.fillText(notch, cx, cy + 214);
    const bars = [
      ['力行', t.powerNotch / 4, '#8df0a8'],
      ['制動', t.brakeNotch / 7, '#ffa245'],
      ['減速', Math.min(1, t.brakeDecelMps2 / 1.2), '#58dfd0'],
    ] as const;
    bars.forEach(([label, value, colour], i) => {
      const x = 724 + i * 104;
      c.fillStyle = '#d6ecf5';
      c.font = `600 30px ${FONT}`;
      c.fillText(label, x, 148);
      for (let k = 0; k < 19; k += 1) {
        c.fillStyle = (18 - k) / 19 < value ? colour : '#3a4954';
        c.fillRect(x - 25, 196 + k * 24, 50, 18);
      }
    });
    this.#speed.texture.needsUpdate = true;
  }

  #drawMonitor(input: DisplayInput): void {
    const { telemetry: t, stations, clock, lineColorHex } = input;
    const c = this.#monitor.ctx;
    this.#header(this.#monitor, `${input.lineNameJa}　${input.directionJa}`, clock);
    c.textAlign = 'left';
    const here = t.currentStationId ?? t.nextStationId;
    stations.forEach((s, i) => {
      const y = 156 + i * 84;
      const active = s.anchorId === here;
      c.fillStyle = active ? '#1d4b57' : '#17242d';
      c.fillRect(26, y - 36, 600, 72);
      c.fillStyle = lineColorHex;
      c.fillRect(26, y - 36, 10, 72);
      c.fillStyle = active ? '#ffffff' : '#b9cad3';
      c.font = `700 42px ${FONT}`;
      c.fillText(s.ja, 60, y + 2);
      c.font = `500 28px ${FONT}`;
      c.textAlign = 'right';
      c.fillText(active ? (t.phase === 'dwell' ? '停車中' : '次駅') : (s.code ?? ''), 604, y + 2);
      c.textAlign = 'left';
    });
    const rows: readonly (readonly [string, string])[] = [
      ['次駅まで', t.distanceToNextStopM === null ? '—' : `${Math.round(t.distanceToNextStopM)} m`],
      ['停車残り', t.dwellRemainingS === null ? '—' : `${Math.ceil(t.dwellRemainingS)} s`],
      ['左ドア', doorText(t.doorsLeft)],
      ['右ドア', doorText(t.doorsRight)],
      ['ホームドア連動', 'なし'],
    ];
    rows.forEach(([label, value], i) => {
      const y = 156 + i * 84;
      c.fillStyle = '#17242d';
      c.fillRect(652, y - 36, 346, 72);
      c.fillStyle = '#8fa8b5';
      c.font = `500 26px ${FONT}`;
      c.fillText(label, 668, y + 2);
      c.fillStyle = value === '開' ? '#ffd24a' : '#f2f6f8';
      c.textAlign = 'right';
      c.font = `700 32px ${FONT}`;
      c.fillText(value, 984, y + 2);
      c.textAlign = 'left';
    });
    c.fillStyle = '#8fa8b5';
    c.font = `500 26px ${FONT}`;
    c.fillText('実演運転・営業列車の情報ではありません', 26, 724);
    this.#monitor.texture.needsUpdate = true;
  }

  #drawNext({ telemetry: t, stations, lineColorHex, lineNameJa, directionJa }: DisplayInput): void {
    const c = this.#saloonLeft.ctx;
    const stopped = t.phase === 'dwell' || t.phase === 'terminated';
    const id = t.currentStationId ?? t.nextStationId;
    const s = stations.find((x) => x.anchorId === id) ?? stations.at(-1);
    c.fillStyle = '#f6f7f1';
    c.fillRect(0, 0, 1024, 512);
    c.fillStyle = '#1b2b35';
    c.fillRect(0, 0, 1024, 96);
    c.fillStyle = '#ffffff';
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.font = `600 42px ${FONT}`;
    c.fillText(`${lineNameJa}  ${directionJa}`, 36, 50);
    c.fillStyle = lineColorHex;
    c.fillRect(0, 96, 1024, 16);
    c.fillStyle = '#1b2b35';
    c.font = `600 48px ${FONT}`;
    c.fillText(stopped ? 'ただいま' : '次は', 40, 176);
    c.textAlign = 'center';
    c.font = `800 178px ${FONT}`;
    c.fillText(s?.ja ?? '', 540, 292);
    c.font = `600 54px ${FONT}`;
    c.fillText(s?.en ?? '', 540, 432);
    if (s?.code) {
      c.strokeStyle = lineColorHex;
      c.lineWidth = 12;
      c.strokeRect(44, 238, 150, 150);
      c.font = `800 52px ${FONT}`;
      c.fillText(s.code.slice(0, 2), 119, 286);
      c.fillText(s.code.slice(2), 119, 346);
    }
    this.#saloonLeft.texture.needsUpdate = true;
  }

  #drawRoute({ telemetry: t, stations, lineColorHex }: DisplayInput): void {
    const c = this.#saloonRight.ctx;
    const id = t.currentStationId ?? t.nextStationId;
    const at = stations.findIndex((x) => x.anchorId === id);
    c.fillStyle = '#f6f7f1';
    c.fillRect(0, 0, 1024, 512);
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    c.fillStyle = '#1b2b35';
    c.font = `700 44px ${FONT}`;
    c.fillText('停車駅のご案内', 40, 62);
    c.font = `500 30px ${FONT}`;
    c.textAlign = 'right';
    c.fillText('実演表示 / Demonstration', 984, 62);
    const x = (i: number) => 130 + (i * 764) / Math.max(1, stations.length - 1);
    c.fillStyle = lineColorHex;
    c.fillRect(70, 246, 884, 26);
    c.textAlign = 'center';
    stations.forEach((s, i) => {
      c.beginPath();
      c.arc(x(i), 259, i === at ? 30 : 20, 0, Math.PI * 2);
      c.fillStyle = i === at ? '#d8322a' : '#ffffff';
      c.fill();
      c.lineWidth = 8;
      c.strokeStyle = '#1b2b35';
      c.stroke();
      c.fillStyle = i < at ? '#8b979d' : '#1b2b35';
      c.font = `700 50px ${FONT}`;
      c.fillText(s.ja, x(i), 172);
      c.font = `600 30px ${FONT}`;
      c.fillText(s.en, x(i), 340);
      c.fillText(s.code ?? '', x(i), 384);
    });
    this.#saloonRight.texture.needsUpdate = true;
  }

  dispose(): void {
    for (const s of [this.#speed, this.#monitor, this.#saloonLeft, this.#saloonRight]) {
      s.texture.dispose();
      s.canvas.width = 0;
      s.canvas.height = 0;
    }
  }
}

const doorText = (state: CabTelemetry['doorsLeft']): string =>
  ({ closed: '閉', opening: '開動作', open: '開', closing: '閉動作' })[state];
