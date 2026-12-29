import * as THREE from 'three';
import type { FleetPlate, FleetSpec, PixelRect, PlateMark } from './fleet.ts';
import { fitInk, fontOf, screenPixels } from './fleet-screens.ts';
import { signSurface } from './led-surface.ts';

/** Sheet with all lettering of a series, 2048 pixels square. */
export const LETTERING = 'mat_v3_decals';
const SHEET_PX = 2048;
const WIDTH = 1280;
const GAP = 4;
/** Typeface of `artkit.ps1`, and how far its baseline stands below the top of the text cell. */
const LABEL_FONT = 'Meiryo';
const LABEL_ASCENT = 1.06;

/** A field of a texture and the field of the plate sheet shown in its place; both 0 to 1. */
export interface PlateSwap {
  readonly target: THREE.Vector4;
  readonly source: THREE.Vector4;
}

interface PlannedPlate {
  readonly carNumber: number;
  readonly material: string;
  readonly target: PixelRect;
  readonly sheet: readonly [number, number];
  readonly at: readonly [number, number];
  readonly draw: (c: CanvasRenderingContext2D, sheet: CanvasImageSource | null) => void;
}

export interface PlatePlan {
  readonly width: number;
  readonly height: number;
  readonly plates: readonly PlannedPlate[];
}

/** Everything one file shared by several cars cannot show, laid out on one sheet, row by row. */
export function planPlates(spec: FleetSpec): PlatePlan {
  const wanted: Omit<PlannedPlate, 'at'>[] = [];
  spec.cars.forEach((car, i) => {
    for (const plate of car.plates ?? []) {
      wanted.push({
        carNumber: i + 1,
        material: LETTERING,
        target: plate.rect,
        sheet: [SHEET_PX, SHEET_PX],
        draw: (c, sheet) => drawPlate(c, plate, sheet),
      });
    }
    for (const screen of spec.screens) {
      const tile = screen.carNumber;
      if (tile) {
        wanted.push({
          carNumber: i + 1,
          material: screen.material,
          target: tile.rect,
          sheet: screenPixels(screen),
          draw: (c) => {
            const [, , w, h] = tile.rect;
            if (tile.back) {
              c.fillStyle = `#${tile.back}`;
              c.beginPath();
              c.roundRect(0, 0, w, h, tile.radius ?? 0);
              c.fill();
            }
            c.fillStyle = `#${tile.color}`;
            c.font = fontOf(spec, tile.font, 200);
            const text = String(i + 1);
            const [x, y, nw, nh] = tile.number;
            // The box is that of two figures; a single one stands in its middle.
            fitInk(c, text, text.length > 1 ? [x, y, nw, nh] : [x + nw * 0.25, y, nw / 2, nh]);
            c.font = fontOf(spec, tile.unit.font, 200);
            fitInk(c, tile.unit.s, tile.unit.box);
          },
        });
      }
    }
  });
  let [x, y, row] = [0, 0, 0];
  const plates = wanted.map((p) => {
    const [, , w, h] = p.target;
    if (x > 0 && x + w > WIDTH) {
      [x, y, row] = [0, y + row + GAP, 0];
    }
    const at = [x, y] as const;
    x += w + GAP;
    row = Math.max(row, h);
    return { ...p, at };
  });
  return { width: WIDTH, height: y + row, plates };
}

function drawPlate(
  c: CanvasRenderingContext2D,
  plate: FleetPlate,
  sheet: CanvasImageSource | null,
): void {
  for (const m of plate.draw) {
    drawMark(c, m, sheet);
  }
}

function drawMark(
  c: CanvasRenderingContext2D,
  mark: PlateMark,
  sheet: CanvasImageSource | null,
): void {
  switch (mark.t) {
    case 'copy': {
      const [sx, sy, w, h] = mark.from;
      if (sheet) {
        c.save();
        c.translate(mark.at[0] + w / 2, mark.at[1] + h / 2);
        c.rotate(mark.turned ? Math.PI : 0);
        const k = sheetWidth(sheet) / SHEET_PX;
        c.drawImage(sheet, sx * k, sy * k, w * k, h * k, -w / 2, -h / 2, w, h);
        c.restore();
      }
      return;
    }
    case 'round':
      c.fillStyle = `#${mark.color}`;
      c.beginPath();
      c.roundRect(...mark.box, mark.radius);
      c.fill();
      return;
    default: {
      const { at, size, s } = mark;
      c.fillStyle = `#${mark.color}`;
      c.font = `700 ${size}px "${LABEL_FONT}", "Noto Sans JP", sans-serif`;
      c.textAlign = mark.t === 'centered' ? 'center' : 'left';
      // GDI+ leaves a sixth of the em free before a label.
      c.fillText(s, at[0] + (mark.t === 'label' ? size / 6 : 0), at[1] + LABEL_ASCENT * size);
      c.textAlign = 'left';
    }
  }
}

const sheetWidth = (sheet: CanvasImageSource): number =>
  (sheet as { readonly width?: number }).width || SHEET_PX;

/** The sheet of plates of one train, and which of them each car shows where. */
export class FleetPlates {
  readonly texture: THREE.CanvasTexture;
  readonly #plan: PlatePlan;
  readonly #ctx: CanvasRenderingContext2D;
  #drawnFromPx = 0;

  /** `lettering` is the picture of the models' own sheet; digits are taken from it. */
  constructor(spec: FleetSpec, lettering: CanvasImageSource | null) {
    this.#plan = planPlates(spec);
    const { width, height } = this.#plan;
    const { texture, ctx } = signSurface(width, Math.max(1, height), false);
    this.texture = texture;
    this.#ctx = ctx;
    this.#draw(lettering);
  }

  /** Coarser levels carry a smaller sheet: the figures are copied again from the first full one. */
  sharpen(lettering: CanvasImageSource | null): void {
    if (lettering && sheetWidth(lettering) > this.#drawnFromPx) {
      this.#draw(lettering);
    }
  }

  #draw(lettering: CanvasImageSource | null): void {
    const { width, height, plates } = this.#plan;
    const ctx = this.#ctx;
    this.#drawnFromPx = lettering ? sheetWidth(lettering) : 0;
    ctx.clearRect(0, 0, width, height);
    // Nearly invisible white, so that filtering does not draw a dark rim round light figures.
    ctx.fillStyle = 'rgba(255,255,255,0.004)';
    ctx.fillRect(0, 0, width, height);
    ctx.textBaseline = 'alphabetic';
    for (const p of plates) {
      const [, , w, h] = p.target;
      ctx.save();
      ctx.translate(...p.at);
      ctx.beginPath();
      ctx.rect(0, 0, w, h);
      ctx.clip();
      p.draw(ctx, lettering);
      ctx.restore();
    }
    this.texture.needsUpdate = true;
  }

  swaps(carNumber: number, material: string): PlateSwap[] {
    const { width, height, plates } = this.#plan;
    return plates
      .filter((p) => p.carNumber === carNumber && p.material === material)
      .map(({ target: [x, y, w, h], sheet: [sw, sh], at }) => ({
        target: new THREE.Vector4(x / sw, y / sh, w / sw, h / sh),
        source: new THREE.Vector4(at[0] / width, at[1] / height, w / width, h / height),
      }));
  }

  dispose(): void {
    this.texture.dispose();
  }
}

/** Shows plates in place of fields of the material's own textures, without a texture per car. */
export function applyPlateSwaps(
  material: THREE.MeshStandardMaterial,
  texture: THREE.Texture,
  swaps: readonly PlateSwap[],
  /** Lettering cut out of its sheet is replaced; on a lit screen the plate lies on the picture. */
  over = false,
): void {
  const n = swaps.length;
  if (n === 0) {
    return;
  }
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uSenkPlates = { value: texture };
    shader.uniforms.uSenkPlateTarget = { value: swaps.map((s) => s.target) };
    shader.uniforms.uSenkPlateSource = { value: swaps.map((s) => s.source) };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform sampler2D uSenkPlates;
uniform vec4 uSenkPlateTarget[${n}];
uniform vec4 uSenkPlateSource[${n}];
vec4 senkPlate(vec4 own, vec2 uv) {
  for (int i = 0; i < ${n}; i++) {
    vec2 t = (uv - uSenkPlateTarget[i].xy) / uSenkPlateTarget[i].zw;
    vec4 plate = texture2D(uSenkPlates, uSenkPlateSource[i].xy + t * uSenkPlateSource[i].zw);
    vec2 inside = step(vec2(0.0), t) * step(t, vec2(1.0));
    own = mix(own, ${over ? 'vec4(mix(own.rgb, plate.rgb, plate.a), own.a)' : 'plate'}, inside.x * inside.y);
  }
  return own;
}`,
      )
      .replace(
        '#include <map_fragment>',
        THREE.ShaderChunk.map_fragment.replace(
          'texture2D( map, vMapUv )',
          'senkPlate( texture2D( map, vMapUv ), vMapUv )',
        ),
      )
      .replace(
        '#include <emissivemap_fragment>',
        THREE.ShaderChunk.emissivemap_fragment.replace(
          'texture2D( emissiveMap, vEmissiveMapUv )',
          'senkPlate( texture2D( emissiveMap, vEmissiveMapUv ), vEmissiveMapUv )',
        ),
      );
  };
  material.customProgramCacheKey = () => `${previousKey}|senk-plates-${n}${over ? '-over' : ''}`;
}
