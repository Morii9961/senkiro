import * as THREE from 'three';

import { YAMANOTE_SIGN_GREEN_HEX } from '../rail/types.ts';
import type { PlatformTemplateSpec } from './types.ts';

/**
 * Dynamic Canvas / headless DataTexture generator for W1-S4 station sign `*_canvas` slots.
 *
 * Hard requirements (W0-S3 & W2-S1 rulings):
 * - Material slots preserve Astra GLB names: `mat_stn_station_canvas`, `mat_stn_track_canvas`,
 *   `mat_stn_guide_canvas`, `mat_stn_info_canvas`.
 * - `toneMapped: false` strictly isolates sign legibility & Yamanote green (`#80C241`) from
 *   3D scene AgX/ACES tone mapping across noon/sunset/blue_hour/night presets.
 * - `texture.colorSpace = THREE.SRGBColorSpace` for linear-correct display output.
 * - Works seamlessly in browser (Canvas 2D crisp typography) and headless Node/Vitest
 *   (deterministic high-contrast RGBA8 `DataTexture` raster).
 */

export type StationSignSlotName =
  | 'mat_stn_station_canvas'
  | 'mat_stn_track_canvas'
  | 'mat_stn_guide_canvas'
  | 'mat_stn_info_canvas';

export type StationSignKind = 'station' | 'track' | 'wayfinding' | 'information';

export interface SignCanvasDescriptor {
  readonly kind: StationSignKind;
  readonly materialSlot: StationSignSlotName;
  readonly widthPx: number;
  readonly heightPx: number;
  readonly primaryTextJa: string;
  readonly secondaryTextEn: string;
  readonly badgeCode: string;
  readonly trackNumberLabel: string;
  readonly lineColorHex: string;
  readonly backgroundHex: string;
  readonly foregroundHex: string;
  readonly contrastRatio: number;
}

export interface GeneratedSignSurface {
  readonly descriptor: SignCanvasDescriptor;
  readonly texture: THREE.Texture;
  readonly material: THREE.MeshBasicMaterial;
  dispose(): void;
}

export interface StationSignSurfaceSet {
  readonly station: GeneratedSignSurface;
  readonly track: GeneratedSignSurface;
  readonly wayfinding: GeneratedSignSurface;
  readonly information: GeneratedSignSurface;
  readonly bySlot: Readonly<Record<StationSignSlotName, GeneratedSignSurface>>;
  dispose(): void;
}

function hexToRgbBytes(hex: string): readonly [number, number, number] {
  const clean = hex.replace(/^#/, '');
  const value = Number.parseInt(clean, 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function srgbByteToRelativeLuminance(byte: number): number {
  const s = byte / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function computeWcagContrastRatio(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgbBytes(hexA);
  const [r2, g2, b2] = hexToRgbBytes(hexB);
  const l1 =
    0.2126 * srgbByteToRelativeLuminance(r1) +
    0.7152 * srgbByteToRelativeLuminance(g1) +
    0.0722 * srgbByteToRelativeLuminance(b1);
  const l2 =
    0.2126 * srgbByteToRelativeLuminance(r2) +
    0.7152 * srgbByteToRelativeLuminance(g2) +
    0.0722 * srgbByteToRelativeLuminance(b2);
  const hi = Math.max(l1, l2);
  const lo = Math.min(l1, l2);
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

function buildSignDescriptor(
  kind: StationSignKind,
  spec: PlatformTemplateSpec,
): SignCanvasDescriptor {
  const lineColorHex = spec.lineColorHex || YAMANOTE_SIGN_GREEN_HEX;

  if (kind === 'station') {
    const backgroundHex = '#F4F5F2';
    const foregroundHex = '#14181E';
    return {
      kind,
      materialSlot: 'mat_stn_station_canvas',
      widthPx: 1024,
      heightPx: 384,
      primaryTextJa: spec.stationNameJa,
      secondaryTextEn: `${spec.stationNameEn} (${spec.stationCode})`,
      badgeCode: spec.stationCode,
      trackNumberLabel: `${spec.trackNumber} 番線`,
      lineColorHex,
      backgroundHex,
      foregroundHex,
      contrastRatio: computeWcagContrastRatio(backgroundHex, foregroundHex),
    };
  }

  if (kind === 'track') {
    const backgroundHex = '#161B22';
    const foregroundHex = '#F4F5F2';
    return {
      kind,
      materialSlot: 'mat_stn_track_canvas',
      widthPx: 512,
      heightPx: 512,
      primaryTextJa: `${spec.trackNumber}`,
      secondaryTextEn: `${spec.lineNameJa} / Track ${spec.trackNumber}`,
      badgeCode: spec.stationCode,
      trackNumberLabel: `${spec.trackNumber} 番線`,
      lineColorHex,
      backgroundHex,
      foregroundHex,
      contrastRatio: computeWcagContrastRatio(backgroundHex, foregroundHex),
    };
  }

  if (kind === 'wayfinding') {
    const backgroundHex = '#1B2028';
    const foregroundHex = '#F4F5F2';
    const isShinjuku = spec.stationCode === 'JY17';
    return {
      kind,
      materialSlot: 'mat_stn_guide_canvas',
      widthPx: 1024,
      heightPx: 384,
      primaryTextJa: isShinjuku ? '北通路（東・西改札） / 南口・エレベーター L/M' : '改札・出口',
      secondaryTextEn: isShinjuku
        ? 'North Passage (East/West) · South Exit · Elevator L/M'
        : 'Ticket Gate & Exit (North End)',
      badgeCode: spec.stationCode,
      trackNumberLabel: `${spec.trackNumber} 番線`,
      lineColorHex,
      backgroundHex,
      foregroundHex,
      contrastRatio: computeWcagContrastRatio(backgroundHex, foregroundHex),
    };
  }

  const backgroundHex = '#F2F3EE';
  const foregroundHex = '#161B22';
  return {
    kind: 'information',
    materialSlot: 'mat_stn_info_canvas',
    widthPx: 512,
    heightPx: 1024,
    primaryTextJa: `${spec.stationNameJa} ${spec.stationCode} · ${spec.trackNumber}番線`,
    secondaryTextEn: spec.directionSummaryEn ?? `${spec.lineNameEn}`,
    badgeCode: spec.stationCode,
    trackNumberLabel: `${spec.trackNumber} 番線`,
    lineColorHex,
    backgroundHex,
    foregroundHex,
    contrastRatio: computeWcagContrastRatio(backgroundHex, foregroundHex),
  };
}

interface MinimalCanvas2dContext {
  fillStyle: string;
  font: string;
  textAlign: 'left' | 'right' | 'center';
  textBaseline: 'top' | 'middle' | 'bottom' | 'alphabetic';
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number): void;
}

interface MinimalCanvasElement {
  width: number;
  height: number;
  getContext?: (id: '2d') => MinimalCanvas2dContext | null;
}

function tryRenderBrowserCanvas(
  descriptor: SignCanvasDescriptor,
  spec: PlatformTemplateSpec,
): THREE.CanvasTexture | null {
  const doc = (globalThis as { document?: { createElement?: (tag: string) => unknown } }).document;
  if (!doc || typeof doc.createElement !== 'function') {
    return null;
  }
  const canvas = doc.createElement('canvas') as MinimalCanvasElement;
  if (typeof canvas.getContext !== 'function') {
    return null;
  }
  canvas.width = descriptor.widthPx;
  canvas.height = descriptor.heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return null;
  }

  const { widthPx: w, heightPx: h } = descriptor;
  ctx.fillStyle = descriptor.backgroundHex;
  ctx.fillRect(0, 0, w, h);

  if (descriptor.kind === 'station') {
    // Classic JR East Yamanote station board: white panel, green horizontal band, JY badge
    ctx.fillStyle = descriptor.lineColorHex;
    ctx.fillRect(0, Math.round(h * 0.56), w, Math.round(h * 0.14));

    // Station code badge box
    ctx.fillStyle = descriptor.lineColorHex;
    ctx.fillRect(36, 36, 150, 128);
    ctx.fillStyle = '#14181E';
    ctx.fillRect(46, 46, 130, 108);
    ctx.fillStyle = '#F4F5F2';
    ctx.font = 'bold 46px "Noto Sans JP", "Inter", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(descriptor.badgeCode, 111, 100);

    // Primary Japanese station name
    ctx.fillStyle = descriptor.foregroundHex;
    ctx.font = 'bold 104px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(descriptor.primaryTextJa, w * 0.54, h * 0.3);

    // English subtitle + adjacent stations
    ctx.font = 'bold 40px "Inter", sans-serif';
    ctx.fillText(descriptor.secondaryTextEn, w * 0.54, h * 0.83);

    if (spec.prevStationJa) {
      ctx.font = 'bold 30px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`◀ ${spec.prevStationJa}`, 36, h * 0.85);
    }
    if (spec.nextStationJa) {
      ctx.font = 'bold 30px "Noto Sans JP", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${spec.nextStationJa} ▶`, w - 36, h * 0.85);
    }
  } else if (descriptor.kind === 'track') {
    ctx.fillStyle = descriptor.lineColorHex;
    ctx.fillRect(0, 0, w, 72);
    ctx.fillStyle = '#14181E';
    ctx.font = 'bold 34px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${spec.lineNameJa}`, w * 0.5, 36);

    ctx.fillStyle = descriptor.foregroundHex;
    ctx.font = 'bold 240px "Inter", sans-serif';
    ctx.fillText(descriptor.primaryTextJa, w * 0.5, h * 0.54);

    ctx.font = 'bold 34px "Noto Sans JP", sans-serif';
    ctx.fillText(spec.directionSummaryJa ?? `Track ${spec.trackNumber}`, w * 0.5, h * 0.86);
  } else if (descriptor.kind === 'wayfinding') {
    ctx.fillStyle = descriptor.lineColorHex;
    ctx.fillRect(0, 0, 28, h);
    ctx.fillStyle = descriptor.foregroundHex;
    ctx.font = 'bold 48px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(descriptor.primaryTextJa, 56, h * 0.36);
    ctx.font = 'bold 30px "Inter", sans-serif';
    ctx.fillText(descriptor.secondaryTextEn, 56, h * 0.68);
  } else {
    ctx.fillStyle = descriptor.lineColorHex;
    ctx.fillRect(0, 0, w, 120);
    ctx.fillStyle = '#14181E';
    ctx.font = 'bold 44px "Noto Sans JP", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(descriptor.badgeCode, w * 0.5, 60);

    ctx.fillStyle = descriptor.foregroundHex;
    ctx.font = 'bold 42px "Noto Sans JP", sans-serif';
    ctx.fillText(descriptor.primaryTextJa, w * 0.5, 240);
    ctx.font = '32px "Inter", sans-serif';
    ctx.fillText(descriptor.secondaryTextEn, w * 0.5, 340);
  }

  const texture = new THREE.CanvasTexture(
    canvas as unknown as ConstructorParameters<typeof THREE.CanvasTexture>[0],
  );
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Deterministic headless RGBA8 raster fallback for Node/Vitest environments without DOM Canvas.
 * Preserves exact Yamanote `#80C241` green bar, high-contrast background/foreground bands,
 * and `THREE.SRGBColorSpace`.
 */
function createHeadlessSignDataTexture(descriptor: SignCanvasDescriptor): THREE.DataTexture {
  const width = Math.min(256, descriptor.widthPx);
  const height = Math.min(
    128,
    Math.max(64, Math.round((descriptor.heightPx / descriptor.widthPx) * width)),
  );
  const data = new Uint8Array(width * height * 4);

  const bg = hexToRgbBytes(descriptor.backgroundHex);
  const fg = hexToRgbBytes(descriptor.foregroundHex);
  const green = hexToRgbBytes(descriptor.lineColorHex);

  const fillRect = (
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    rgb: readonly [number, number, number],
  ) => {
    const minX = Math.max(0, Math.floor(x0));
    const maxX = Math.min(width, Math.ceil(x1));
    const minY = Math.max(0, Math.floor(y0));
    const maxY = Math.min(height, Math.ceil(y1));
    for (let y = minY; y < maxY; y += 1) {
      for (let x = minX; x < maxX; x += 1) {
        const idx = (y * width + x) * 4;
        data[idx] = rgb[0];
        data[idx + 1] = rgb[1];
        data[idx + 2] = rgb[2];
        data[idx + 3] = 255;
      }
    }
  };

  // Fill background
  fillRect(0, 0, width, height, bg);

  if (descriptor.kind === 'station') {
    // Horizontal Yamanote green stripe
    fillRect(0, height * 0.56, width, height * 0.72, green);
    // Station code badge frame + high-contrast glyph bars
    fillRect(width * 0.04, height * 0.1, width * 0.18, height * 0.44, green);
    fillRect(width * 0.06, height * 0.14, width * 0.16, height * 0.4, fg);
    // Primary station name glyph block
    fillRect(width * 0.28, height * 0.16, width * 0.82, height * 0.42, fg);
    // English & adjacent station footer bars
    fillRect(width * 0.3, height * 0.78, width * 0.74, height * 0.88, fg);
  } else if (descriptor.kind === 'track') {
    fillRect(0, 0, width, height * 0.18, green);
    fillRect(width * 0.25, height * 0.28, width * 0.75, height * 0.76, fg);
    fillRect(width * 0.18, height * 0.84, width * 0.82, height * 0.92, fg);
  } else if (descriptor.kind === 'wayfinding') {
    fillRect(0, 0, width * 0.06, height, green);
    fillRect(width * 0.1, height * 0.22, width * 0.86, height * 0.44, fg);
    fillRect(width * 0.1, height * 0.58, width * 0.72, height * 0.74, fg);
  } else {
    fillRect(0, 0, width, height * 0.16, green);
    fillRect(width * 0.12, height * 0.26, width * 0.88, height * 0.42, fg);
    fillRect(width * 0.18, height * 0.52, width * 0.82, height * 0.66, fg);
  }

  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Creates an un-tone-mapped (`toneMapped: false`) high-contrast sign surface and material
 * ready to bind onto Astra's `*_canvas` GLB material slots.
 */
export function createStationSignSurface(
  kind: StationSignKind,
  spec: PlatformTemplateSpec,
): GeneratedSignSurface {
  const descriptor = buildSignDescriptor(kind, spec);
  const texture =
    tryRenderBrowserCanvas(descriptor, spec) ?? createHeadlessSignDataTexture(descriptor);

  const material = new THREE.MeshBasicMaterial({
    name: descriptor.materialSlot,
    map: texture,
    toneMapped: false,
    side: THREE.FrontSide,
  });
  material.userData = {
    signKind: kind,
    stationCode: descriptor.badgeCode,
    stationNameJa: descriptor.primaryTextJa,
    trackNumberLabel: descriptor.trackNumberLabel,
    lineColorHex: descriptor.lineColorHex,
    toneMappedIsolated: true,
  };

  return {
    descriptor,
    texture,
    material,
    dispose() {
      material.dispose();
      texture.dispose();
    },
  };
}

/**
 * Generates all four dynamic sign surfaces (`station`, `track`, `wayfinding`, `information`)
 * for a given station platform template.
 */
export function createStationSignSurfaceSet(spec: PlatformTemplateSpec): StationSignSurfaceSet {
  const station = createStationSignSurface('station', spec);
  const track = createStationSignSurface('track', spec);
  const wayfinding = createStationSignSurface('wayfinding', spec);
  const information = createStationSignSurface('information', spec);

  const bySlot: Readonly<Record<StationSignSlotName, GeneratedSignSurface>> = Object.freeze({
    mat_stn_station_canvas: station,
    mat_stn_track_canvas: track,
    mat_stn_guide_canvas: wayfinding,
    mat_stn_info_canvas: information,
  });

  return {
    station,
    track,
    wayfinding,
    information,
    bySlot,
    dispose() {
      station.dispose();
      track.dispose();
      wayfinding.dispose();
      information.dispose();
    },
  };
}
