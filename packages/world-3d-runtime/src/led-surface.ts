import * as THREE from 'three';

export const SIGN_FONT = '"Noto Sans JP", "Yu Gothic", "Hiragino Sans", Arial, sans-serif';

/** Canvas text does not wait for web fonts: asks for the glyphs and redraws once they are there. */
export function whenSignFontReady(text: string, redraw: () => void): void {
  const fonts = typeof document === 'undefined' ? undefined : document.fonts;
  void fonts?.load?.('500 48px "Noto Sans JP"', text).then(redraw, () => undefined);
}

export interface SignSurface {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  readonly texture: THREE.CanvasTexture;
}

/** `flipY` false matches the texture coordinates of glTF models. */
export function signSurface(width: number, height: number, flipY: boolean): SignSurface {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D;
  const texture = new THREE.CanvasTexture(canvas);
  texture.flipY = flipY;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return { canvas, ctx, texture };
}

/** Text squeezed into `maxWidth` like the narrow type of a real sign, never cut off. */
export function fitText(
  c: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
): number {
  const width = Math.min(maxWidth, c.measureText(text).width);
  c.fillText(text, x, y, maxWidth);
  return width;
}

/** Turns anti-aliased text into diodes that are either lit in full colour or dark. */
export function toDiodes({ canvas, ctx }: SignSurface): void {
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const peak = Math.max(data[i] as number, data[i + 1] as number, data[i + 2] as number);
    const gain = peak < 104 ? 0 : 255 / peak;
    for (let k = 0; k < 3; k += 1) {
      data[i + k] = Math.round((data[i + k] as number) * gain);
    }
    data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
}

/**
 * Shows single diodes up close and an even glow of the same brightness once they are smaller than
 * a pixel, so the panel neither shimmers nor dims with distance.
 */
export function applyLedDots(material: THREE.MeshStandardMaterial, dots: THREE.Vector2): void {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uSenkLedDots = { value: dots };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec2 uSenkLedDots;')
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
{
  vec2 senkCell = vEmissiveMapUv * uSenkLedDots;
  float senkPitch = max(fwidth(senkCell.x), fwidth(senkCell.y));
  float senkDiode = 1.0 - smoothstep(0.3, 0.46, length(fract(senkCell) - 0.5));
  totalEmissiveRadiance *= mix(senkDiode * 2.1, 1.0, smoothstep(0.22, 0.6, senkPitch));
}`,
      );
  };
  material.customProgramCacheKey = () => `${previousKey}|senk-led-dots`;
}
