import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import {
  applyLedDots,
  fitText,
  SIGN_FONT,
  type SignSurface,
  signSurface,
  toDiodes,
  whenSignFontReady,
} from './led-surface.ts';
import type { SignText } from './rail-alignment.ts';
import type { BoardContent, BoardRow } from './signage.ts';

/** The board window of the housing model: 2.68 m wide, from 1.15 m to 0.47 m under its yoke. */
const WIDTH_M = 2.66;
const HEADER_M = 0.25;
const LED_M = 0.42;
const TOP_Y = -0.474;
const FACE_Z = 0.071;
/** Two rows of 24 diodes with gaps around them. */
const DOTS = [352, 56] as const;
const ROW_DOTS = 24;
const HEADER_PX = [2128, 200] as const;
const LANGUAGE_S = 5;
const FIELD_S = 2.5;
const BLINK_S = 0.7;

const ORANGE = '#ff8a14';
const GREEN = '#35ff4e';
const RED = '#ff2a14';
const WHITE = '#ffffff';
/**
 * Real JR East ATOS platform messages:
 * - `approaching`: blinking red `電車がまいります` / `Train Approaching` on row 2 while row 1 stays.
 * - `dwelling`: keeps normal 2 departure rows (real ATOS never prints "Now stopping" or standalone "停車致します。").
 */
export const ATOS_APPROACHING_MESSAGE = {
  text: { ja: '電車がまいります', en: 'Train Approaching' },
  colour: RED,
} as const;

export function atosBoardMessage(
  phase: BoardContent['phase'],
): typeof ATOS_APPROACHING_MESSAGE | null {
  return phase === 'approaching' ? ATOS_APPROACHING_MESSAGE : null;
}

/** One platform's departure board: a printed metal header over two rows of 24-dot LED. */
export class DepartureBoard {
  readonly #registry: GpuResourceRegistry;
  readonly #header: SignSurface;
  readonly #led: SignSurface;
  readonly #headerMaterial: THREE.MeshStandardMaterial;
  readonly #ledMaterial: THREE.MeshStandardMaterial;
  readonly #headerPlane: THREE.PlaneGeometry;
  readonly #ledPlane: THREE.PlaneGeometry;
  #content: BoardContent;
  #elapsed = 0;
  #headerKey = '';
  #ledKey = '';
  #fontRevision = 0;

  constructor(
    registry: GpuResourceRegistry,
    content: BoardContent,
    lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ) {
    this.#registry = registry;
    this.#content = content;
    this.#header = signSurface(HEADER_PX[0], HEADER_PX[1], true);
    this.#led = signSurface(DOTS[0], DOTS[1], true);
    this.#led.texture.magFilter = THREE.NearestFilter;
    registry.trackTexture(this.#header.texture);
    registry.trackTexture(this.#led.texture);
    this.#headerMaterial = lit(
      new THREE.MeshStandardMaterial({
        name: 'senk-board-header',
        map: this.#header.texture,
        emissiveMap: this.#header.texture,
        emissive: 0xffffff,
        emissiveIntensity: 0.2,
        metalness: 0.35,
        roughness: 0.42,
      }),
    );
    const led = new THREE.MeshStandardMaterial({
      name: 'senk-board-led',
      color: 0x030303,
      emissive: 0xffffff,
      emissiveMap: this.#led.texture,
      roughness: 0.3,
    });
    applyLedDots(led, new THREE.Vector2(...DOTS));
    this.#ledMaterial = lit(led);
    this.#headerPlane = registry.trackGeometry(new THREE.PlaneGeometry(WIDTH_M, HEADER_M));
    this.#ledPlane = registry.trackGeometry(new THREE.PlaneGeometry(WIDTH_M, LED_M));
    whenSignFontReady(this.#glyphs(), () => {
      this.#fontRevision += 1;
    });
    this.update(0, content);
  }

  /** Both faces, in the housing's own frame. The header leans out a little, like the real one. */
  faces(): THREE.Object3D {
    const root = new THREE.Group();
    root.name = 'senk-departure-board';
    for (const turn of [0, Math.PI]) {
      const side = new THREE.Group();
      side.rotation.y = turn;
      const header = new THREE.Mesh(this.#headerPlane, this.#headerMaterial);
      header.position.set(0, TOP_Y - HEADER_M / 2, FACE_Z + 0.012);
      header.rotation.x = 0.09;
      const led = new THREE.Mesh(this.#ledPlane, this.#ledMaterial);
      led.position.set(0, TOP_Y - HEADER_M - 0.006 - LED_M / 2, FACE_Z);
      side.add(header, led);
      root.add(side);
    }
    return root;
  }

  get content(): BoardContent {
    return this.#content;
  }

  setGlow(led: number, header: number): void {
    this.#ledMaterial.emissiveIntensity = led;
    this.#headerMaterial.emissiveIntensity = header;
  }

  update(dt: number, content: BoardContent): void {
    this.#elapsed += dt;
    this.#content = content;
    const headerKey = [
      this.#fontRevision,
      content.trackNumber,
      content.line.ja,
      content.header.ja,
    ].join('|');
    if (headerKey !== this.#headerKey) {
      this.#headerKey = headerKey;
      this.#drawHeader(content);
    }
    const language = Math.floor(this.#elapsed / LANGUAGE_S) % 2 === 0 ? 'ja' : 'en';
    const cars = Math.floor(this.#elapsed / FIELD_S) % 2 === 0;
    const message = atosBoardMessage(content.phase) !== null;
    const lit = !message || Math.floor(this.#elapsed / BLINK_S) % 3 !== 2;
    const ledKey = [
      this.#fontRevision,
      language,
      cars,
      lit,
      content.phase,
      content.rows[0].time,
      content.rows[0].direction.ja,
    ].join('|');
    if (ledKey !== this.#ledKey) {
      this.#ledKey = ledKey;
      this.#drawLed(content, language, cars, lit);
    }
  }

  #glyphs(): string {
    const { line, header, lineCode, rows } = this.#content;
    const [row] = rows;
    return [
      line.ja,
      line.en,
      header.ja,
      header.en,
      lineCode,
      row.direction.ja,
      row.cars.ja,
      row.doors.ja,
      '方面0123456789:',
      ATOS_APPROACHING_MESSAGE.text.ja,
    ].join('');
  }

  #drawHeader(content: BoardContent): void {
    const { ctx: c, texture } = this.#header;
    const [w, h] = HEADER_PX;
    const metal = c.createLinearGradient(0, 0, 0, h);
    metal.addColorStop(0, '#4b4f53');
    metal.addColorStop(0.12, '#3b3f43');
    metal.addColorStop(1, '#2c2f32');
    c.fillStyle = metal;
    c.fillRect(0, 0, w, h);
    c.fillStyle = WHITE;
    c.textBaseline = 'alphabetic';
    c.textAlign = 'center';
    c.font = `700 186px ${SIGN_FONT}`;
    fitText(c, content.trackNumber, 140, 166, 230);

    const bar = 910;
    c.fillStyle = content.lineColorHex;
    c.fillRect(bar - 13, 100, 26, h - 100);
    c.fillRect(bar - 52, 12, 104, 96);
    c.fillStyle = WHITE;
    c.fillRect(bar - 43, 20, 86, 80);
    c.fillStyle = '#16191b';
    c.font = `700 60px ${SIGN_FONT}`;
    fitText(c, content.lineCode, bar, 82, 76);

    c.fillStyle = WHITE;
    c.textAlign = 'right';
    c.font = `700 78px ${SIGN_FONT}`;
    fitText(c, content.line.ja, bar - 78, 98, 560);
    c.font = `500 50px ${SIGN_FONT}`;
    fitText(c, content.line.en, bar - 78, 166, 560);
    c.textAlign = 'left';
    c.font = `700 84px ${SIGN_FONT}`;
    const { header } = content;
    fitText(c, header.ja === '—' ? header.ja : `${header.ja}方面`, bar + 78, 98, w - bar - 110);
    c.font = `500 50px ${SIGN_FONT}`;
    fitText(c, header.en === '—' ? '' : `for ${header.en}`, bar + 78, 166, w - bar - 110);
    texture.needsUpdate = true;
  }

  #drawLed(content: BoardContent, language: 'ja' | 'en', cars: boolean, lit: boolean): void {
    const { ctx: c, texture } = this.#led;
    c.fillStyle = '#000000';
    c.fillRect(0, 0, DOTS[0], DOTS[1]);
    const message = atosBoardMessage(content.phase);
    this.#drawRow(c, content.rows[0], 3, language, cars);
    if (!message) {
      this.#drawRow(c, content.rows[1], 30, language, cars);
    } else if (lit) {
      c.fillStyle = message.colour;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.font = `500 ${language === 'ja' ? ROW_DOTS : 22}px ${SIGN_FONT}`;
      fitText(c, message.text[language], DOTS[0] / 2, 30 + ROW_DOTS / 2 + 1, DOTS[0] - 8);
    }
    toDiodes(this.#led);
    texture.needsUpdate = true;
  }

  /** Line name, time, direction and one last field, in columns of whole characters. */
  #drawRow(
    c: CanvasRenderingContext2D,
    row: BoardRow,
    y: number,
    language: 'ja' | 'en',
    cars: boolean,
  ): void {
    c.textBaseline = 'middle';
    c.textAlign = 'left';
    const mid = y + ROW_DOTS / 2 + 1;
    const big = `500 ${ROW_DOTS}px ${SIGN_FONT}`;
    const small = `500 12px ${SIGN_FONT}`;
    const twoLines = (text: string, x: number, width: number) => {
      const at = text.lastIndexOf(' ', text.includes('&') ? text.indexOf('&') + 1 : text.length);
      c.font = small;
      fitText(c, text.slice(0, at), x, y + 6.5, width);
      fitText(c, text.slice(at + 1), x, y + 18.5, width);
    };
    c.fillStyle = ORANGE;
    if (language === 'ja') {
      c.font = big;
      fitText(c, row.line.ja, 4, mid, 72);
    } else {
      twoLines(row.line.en, 4, 72);
    }
    c.fillStyle = GREEN;
    c.font = big;
    fitText(c, row.time, 82, mid, 68);
    c.fillStyle = ORANGE;
    if (row.direction.ja === '—') {
      c.font = big;
      fitText(c, row.direction.ja, 162, mid, 120);
    } else if (language === 'ja') {
      c.font = big;
      const width = fitText(c, row.direction.ja, 162, mid, 110);
      c.font = small;
      fitText(c, '方', 164 + width, y + 6.5, 12);
      fitText(c, '面', 164 + width, y + 18.5, 12);
    } else {
      twoLines(`for ${row.direction.en}`, 162, 126);
    }
    const last: SignText = cars ? row.cars : row.doors;
    c.fillStyle = GREEN;
    if (language === 'ja') {
      c.font = big;
      c.textAlign = 'right';
      fitText(c, last.ja, 349, mid, 48);
    } else {
      twoLines(last.en, 312, 38);
    }
  }

  dispose(): void {
    for (const g of [this.#headerPlane, this.#ledPlane]) {
      this.#registry.untrackAndDisposeGeometry(g);
    }
    for (const s of [this.#header, this.#led]) {
      this.#registry.untrackAndDisposeTexture(s.texture);
    }
  }
}
