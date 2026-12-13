import * as THREE from 'three';

import { mixHash32 } from './seed.ts';
import type { CityQualityTier } from './types.ts';

/**
 * Headless-safe procedural PBR DataTexture generator (`W2-S2` M1).
 *
 * - Zero external URLs, zero DOM/Canvas dependency (runs identically in Node tests,
 *   Web Workers, and WebGL2 browsers).
 * - Strictly separates `THREE.SRGBColorSpace` (albedo color maps) from
 *   `THREE.NoColorSpace` (roughness & tangent-space normal data maps) per `W0-S3` §1.1.
 * - Guarantees zero pure-white pixels (`<= 220` sRGB) and roughness floor `>= 0.76`
 *   on ground surfaces to permanently eliminate Lab A "White Ground".
 */

export type ProceduralSurfaceTextureKind =
  | 'asphalt'
  | 'concrete_tile'
  | 'curb_stone'
  | 'ballast'
  | 'urban_earth'
  | 'plaza_paver'
  | 'roof_membrane'
  | 'water_ripple';

export interface ProceduralPbrTextureSet {
  readonly kind: ProceduralSurfaceTextureKind;
  readonly resolution: number;
  /** `THREE.SRGBColorSpace` RGBA8 albedo texture. */
  readonly albedoMap: THREE.DataTexture;
  /** `THREE.NoColorSpace` RGBA8 roughness data texture (green channel used by Three.js). */
  readonly roughnessMap: THREE.DataTexture;
  /** `THREE.NoColorSpace` RGBA8 tangent-space normal map. */
  readonly normalMap: THREE.DataTexture;
  dispose(): void;
}

export function proceduralTextureResolutionForTier(tier: CityQualityTier): number {
  switch (tier) {
    case 'compat':
      return 64;
    case 'default':
      return 128;
    case 'high':
      return 256;
  }
}

export function anisotropyForTier(tier: CityQualityTier, maxAnisotropy = 8): number {
  const cap = tier === 'compat' ? 4 : 8;
  return Math.max(1, Math.min(cap, Math.floor(maxAnisotropy)));
}

function tileableValueNoise(x: number, y: number, period: number, seed: number): number {
  const xi = ((Math.floor(x) % period) + period) % period;
  const yi = ((Math.floor(y) % period) + period) % period;
  const xf = x - Math.floor(x);
  const yf = y - Math.floor(y);
  const x1 = (xi + 1) % period;
  const y1 = (yi + 1) % period;

  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);

  const sample = (gx: number, gy: number): number => {
    const h = mixHash32(seed, (gy << 16) | gx);
    return (h & 0xffff) / 65535;
  };

  const n00 = sample(xi, yi);
  const n10 = sample(x1, yi);
  const n01 = sample(xi, y1);
  const n11 = sample(x1, y1);
  return (n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v;
}

function tileableFbm(u: number, v: number, basePeriod: number, seed: number): number {
  let sum = 0;
  let amp = 0.55;
  let norm = 0;
  let period = basePeriod;
  for (let oct = 0; oct < 3; oct++) {
    sum += amp * tileableValueNoise(u * period, v * period, period, seed + oct * 97);
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

/**
 * Converts an sRGB `[0..255]` channel to linear `[0..1]` for luminance guardrail verification.
 */
export function srgbByteToLinear(byte: number): number {
  const c = Math.max(0, Math.min(255, byte)) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function configureDataTexture(
  data: Uint8Array,
  size: number,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
): THREE.DataTexture {
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.colorSpace = colorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

interface PixelSample {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly roughness: number;
  readonly height: number;
}

function evaluateSurfacePixel(
  kind: ProceduralSurfaceTextureKind,
  u: number,
  v: number,
): PixelSample {
  switch (kind) {
    case 'asphalt': {
      const fine = tileableFbm(u, v, 16, 101);
      const coarse = tileableFbm(u, v, 4, 211);
      const wear = Math.abs(Math.sin(u * Math.PI * 2)) * 0.08;
      const lum = 36 + fine * 18 + coarse * 10 + wear * 20;
      return {
        r: lum * 0.94,
        g: lum * 1.0,
        b: lum * 1.09,
        roughness: 0.8 + (1 - fine) * 0.14 - wear * 0.05,
        height: fine * 0.7 + coarse * 0.3,
      };
    }
    case 'concrete_tile': {
      // 2m metric tile grid with 4x4 slabs per period (0.5m joints)
      const gx = (u * 4) % 1;
      const gy = (v * 4) % 1;
      const seam = gx < 0.045 || gy < 0.045 ? 1 : 0;
      const n = tileableFbm(u, v, 8, 307);
      const base = seam ? 78 : 102 + n * 24;
      return {
        r: base * 1.0,
        g: base * 1.01,
        b: base * 1.02,
        roughness: seam ? 0.94 : 0.79 + n * 0.11,
        height: seam ? 0.15 : 0.68 + n * 0.25,
      };
    }
    case 'curb_stone': {
      const gx = (u * 6) % 1;
      const seam = gx < 0.06 ? 1 : 0;
      const n = tileableFbm(u, v, 12, 409);
      const base = seam ? 86 : 118 + n * 20;
      return {
        r: base,
        g: base * 1.01,
        b: base * 1.03,
        roughness: seam ? 0.92 : 0.76 + n * 0.12,
        height: seam ? 0.2 : 0.72 + n * 0.22,
      };
    }
    case 'ballast': {
      const gravel = tileableFbm(u, v, 24, 521);
      const macro = tileableFbm(u, v, 6, 613);
      const base = 66 + gravel * 34 + macro * 14;
      return {
        r: base * 1.04,
        g: base * 0.98,
        b: base * 0.93,
        roughness: 0.88 + (1 - gravel) * 0.08,
        height: gravel * 0.85 + macro * 0.15,
      };
    }
    case 'urban_earth': {
      const n = tileableFbm(u, v, 8, 719);
      const patch = tileableFbm(u, v, 4, 823);
      // Blend muted Tokyo embankment vegetation green (#3D5237) and compact urban earth (#5A5D60)
      const greenMix = Math.max(0, Math.min(1, (patch - 0.35) * 1.8));
      const r = (84 + n * 18) * (1 - greenMix) + (58 + n * 16) * greenMix;
      const g = (87 + n * 18) * (1 - greenMix) + (78 + n * 20) * greenMix;
      const b = (90 + n * 18) * (1 - greenMix) + (53 + n * 14) * greenMix;
      return {
        r,
        g,
        b,
        roughness: 0.84 + (1 - n) * 0.1,
        height: n * 0.65 + patch * 0.35,
      };
    }
    case 'plaza_paver': {
      const gx = (u * 8) % 1;
      const gy = (v * 8) % 1;
      const checker = (Math.floor(u * 8) + Math.floor(v * 8)) % 2;
      const seam = gx < 0.05 || gy < 0.05 ? 1 : 0;
      const n = tileableFbm(u, v, 10, 911);
      const base = seam ? 82 : (checker === 0 ? 112 : 122) + n * 16;
      return {
        r: base * 1.01,
        g: base * 1.0,
        b: base * 0.99,
        roughness: seam ? 0.92 : 0.78 + n * 0.1,
        height: seam ? 0.2 : 0.72 + n * 0.2,
      };
    }
    case 'roof_membrane': {
      // Waterproofing membrane sheet seams + rooftop concrete weathering
      const seamX = (u * 2) % 1 < 0.03 ? 1 : 0;
      const seamY = (v * 2) % 1 < 0.03 ? 1 : 0;
      const n = tileableFbm(u, v, 8, 1013);
      const grime = tileableFbm(u, v, 4, 1117);
      const base = (seamX || seamY ? 78 : 96) + n * 24 - grime * 16;
      return {
        r: base * 0.98,
        g: base * 1.0,
        b: base * 1.03,
        roughness: 0.82 + grime * 0.12,
        height: seamX || seamY ? 0.25 : 0.65 + n * 0.25,
      };
    }
    case 'water_ripple': {
      const w1 = Math.sin((u * 6 + v * 2) * Math.PI * 2) * 0.5 + 0.5;
      const w2 = Math.cos((u * 3 - v * 5) * Math.PI * 2) * 0.5 + 0.5;
      const n = tileableFbm(u, v, 8, 1217);
      const h = w1 * 0.4 + w2 * 0.35 + n * 0.25;
      return {
        r: 32 + h * 14,
        g: 56 + h * 18,
        b: 74 + h * 20,
        roughness: 0.14 + n * 0.12,
        height: h,
      };
    }
  }
}

/**
 * Creates a deterministic, tileable linear-PBR texture triplet (albedo sRGB, roughness linear, normal linear).
 */
export function createProceduralPbrTextureSet(
  kind: ProceduralSurfaceTextureKind,
  tier: CityQualityTier = 'default',
  maxAnisotropy = 8,
): ProceduralPbrTextureSet {
  const size = proceduralTextureResolutionForTier(tier);
  const pixelCount = size * size;
  const albedoData = new Uint8Array(pixelCount * 4);
  const roughnessData = new Uint8Array(pixelCount * 4);
  const normalData = new Uint8Array(pixelCount * 4);
  const heightField = new Float32Array(pixelCount);

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const idx = y * size + x;
      const offset = idx * 4;
      const sample = evaluateSurfacePixel(kind, u, v);

      // Physical albedo ceiling guardrail: clamp sRGB <= 220 (never pure white #FFFFFF).
      albedoData[offset] = clampByte(Math.min(220, sample.r));
      albedoData[offset + 1] = clampByte(Math.min(220, sample.g));
      albedoData[offset + 2] = clampByte(Math.min(220, sample.b));
      albedoData[offset + 3] = 255;

      const roughByte = clampByte(Math.max(0.08, Math.min(0.98, sample.roughness)) * 255);
      roughnessData[offset] = roughByte;
      roughnessData[offset + 1] = roughByte;
      roughnessData[offset + 2] = roughByte;
      roughnessData[offset + 3] = 255;

      heightField[idx] = sample.height;
    }
  }

  // Sobel-style periodic tangent-space normal synthesis from heightField
  const normalStrength = kind === 'water_ripple' ? 0.9 : kind === 'ballast' ? 2.4 : 1.6;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const hL = heightField[y * size + xm] ?? 0.5;
      const hR = heightField[y * size + xp] ?? 0.5;
      const hD = heightField[ym * size + x] ?? 0.5;
      const hU = heightField[yp * size + x] ?? 0.5;

      const dx = (hL - hR) * normalStrength;
      const dy = (hD - hU) * normalStrength;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const offset = (y * size + x) * 4;
      normalData[offset] = clampByte((dx * invLen * 0.5 + 0.5) * 255);
      normalData[offset + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      normalData[offset + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      normalData[offset + 3] = 255;
    }
  }

  const anisotropy = anisotropyForTier(tier, maxAnisotropy);
  const albedoMap = configureDataTexture(albedoData, size, THREE.SRGBColorSpace, anisotropy);
  const roughnessMap = configureDataTexture(roughnessData, size, THREE.NoColorSpace, anisotropy);
  const normalMap = configureDataTexture(normalData, size, THREE.NoColorSpace, anisotropy);

  return {
    kind,
    resolution: size,
    albedoMap,
    roughnessMap,
    normalMap,
    dispose() {
      albedoMap.dispose();
      roughnessMap.dispose();
      normalMap.dispose();
    },
  };
}

export interface SharedCityTextureLibrary {
  readonly tier: CityQualityTier;
  readonly sets: Readonly<Record<ProceduralSurfaceTextureKind, ProceduralPbrTextureSet>>;
  dispose(): void;
}

const ALL_KINDS: readonly ProceduralSurfaceTextureKind[] = [
  'asphalt',
  'concrete_tile',
  'curb_stone',
  'ballast',
  'urban_earth',
  'plaza_paver',
  'roof_membrane',
  'water_ripple',
];

/**
 * Builds a shared library of all 8 procedural city PBR texture triplets once per scene/tier.
 * Reused across all 256 m chunks to keep GPU texture VRAM minimal (<< 16 MiB total).
 */
export function createSharedCityTextureLibrary(
  tier: CityQualityTier = 'default',
  maxAnisotropy = 8,
): SharedCityTextureLibrary {
  const entries = {} as Record<ProceduralSurfaceTextureKind, ProceduralPbrTextureSet>;
  for (const kind of ALL_KINDS) {
    entries[kind] = createProceduralPbrTextureSet(kind, tier, maxAnisotropy);
  }
  return {
    tier,
    sets: Object.freeze(entries),
    dispose() {
      for (const kind of ALL_KINDS) {
        entries[kind].dispose();
      }
    },
  };
}
