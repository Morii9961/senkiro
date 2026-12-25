/**
 * Compatibility wrappers delegating the 4-language backlit nameplate (`駅名標`) and suspended
 * exit / transfer wayfinding board to the data-driven `src/boards/` engine (`jrEastNameSign` /
 * `jrEastGuideSign`).
 */
import * as THREE from 'three';
import {
  contentKey,
  jrEastGuideFields,
  jrEastGuideSign,
  jrEastNameFields,
  jrEastNameSign,
  paintPanel,
  panelInputs,
} from './boards/index.ts';
import { whenSignFontReady } from './led-surface.ts';
import type { StationPlatformSignage } from './rail-alignment.ts';

export interface StationNameSignParams {
  readonly spec: StationPlatformSignage | null;
  readonly lineColorHex: string;
  readonly fallbackName: { readonly ja: string; readonly en: string };
  readonly fallbackCode: string | null;
  readonly fallbackPrev: { readonly ja: string; readonly en: string } | null;
  readonly fallbackNext: { readonly ja: string; readonly en: string } | null;
  /** Whether this track runs opposite to the alignment's forward station order. */
  readonly reverseDirection: boolean;
  /** Which side of this sign face the train advances toward. */
  readonly arrowDirection: 'left' | 'right';
  readonly anisotropy: number;
}

function renderStaticSign(
  panel: typeof jrEastNameSign.panel,
  fields: object,
  anisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = panel.px[0];
  canvas.height = panel.px[1];
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const paint = () =>
    paintPanel(ctx, panel, fields, { language: 'ja', phase: 'idle', elapsedS: 0 });
  paint();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = anisotropy;
  const inputs = panelInputs(panel);
  whenSignFontReady(inputs.literals + contentKey(inputs, fields), () => {
    paint();
    texture.needsUpdate = true;
  });
  return texture;
}

export function drawStationNameSign(params: StationNameSignParams): THREE.CanvasTexture {
  return renderStaticSign(jrEastNameSign.panel, jrEastNameFields(params), params.anisotropy);
}

export function drawExitTransferSign(
  spec: StationPlatformSignage,
  anisotropy: number,
): THREE.CanvasTexture {
  return renderStaticSign(jrEastGuideSign.panel, jrEastGuideFields(spec), anisotropy);
}
