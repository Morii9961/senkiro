import * as THREE from 'three';

import type { V2PbrMaterialId } from './manifest-catalog.ts';

/**
 * Upgraded procedural micro-texture PBR fallback & proxy enhancement generator (`P3.5-3D-V2-W1-S2` M1).
 *
 * - Provides deterministic, tileable RGBA8 PBR triplets (`albedo` sRGB, `normal` linear OpenGL +Y,
 *   `arm` linear packed R=AO / G=Roughness / B=Metalness) for all 8 v2 catalog materials.
 * - Provides high-detail Japanese railway enhancements for the two W0-S1 proxy materials:
 *   1. `anti_slip_concrete` -> JIS T 9251 tactile yellow paving blocks (`dots` warning / `lines` guiding).
 *   2. `gravel_stones` -> angular crushed-granite railway ballast with crevice AO & iron-brake patina.
 * - Zero DOM/network dependencies; works identically in browsers, workers, and headless Node tests.
 */

export type JisTactilePattern = 'dots' | 'lines';

export interface ProceduralV2TextureOptions {
  /** Texture resolution (power of 2, clamped to [32, 512]). Default: 128. */
  readonly resolution?: number;
  readonly anisotropy?: number;
  /** Only applies to `anti_slip_concrete` JIS tactile paving enhancement. Default: 'dots'. */
  readonly tactilePattern?: JisTactilePattern;
}

export interface ProceduralV2TextureSet {
  readonly materialId: V2PbrMaterialId;
  readonly resolution: number;
  readonly enhancementApplied: 'none' | 'jis_tactile_dots' | 'jis_tactile_lines' | 'rail_ballast';
  /** `THREE.SRGBColorSpace` RGBA8 albedo texture. */
  readonly albedoMap: THREE.DataTexture;
  /** `THREE.NoColorSpace` OpenGL (+Y up) tangent-space normal map. */
  readonly normalMap: THREE.DataTexture;
  /** `THREE.NoColorSpace` packed ARM texture (R = AO, G = Roughness, B = Metalness). */
  readonly armMap: THREE.DataTexture;
  dispose(): void;
}

function hash2i(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function tileableValueNoise(u: number, v: number, period: number, seed: number): number {
  const fx = u * period;
  const fy = v * period;
  const x0 = ((Math.floor(fx) % period) + period) % period;
  const y0 = ((Math.floor(fy) % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const tx = fx - Math.floor(fx);
  const ty = fy - Math.floor(fy);
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const n00 = hash2i(x0, y0, seed);
  const n10 = hash2i(x1, y0, seed);
  const n01 = hash2i(x0, y1, seed);
  const n11 = hash2i(x1, y1, seed);
  return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
}

function tileableFbm(u: number, v: number, basePeriod: number, seed: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.55;
  let norm = 0;
  let period = basePeriod;
  for (let i = 0; i < octaves; i += 1) {
    sum += amp * tileableValueNoise(u, v, period, seed + i * 131);
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

/**
 * Tileable Worley / Voronoi cell query for angular crushed ballast stones and surface micro-cracks.
 */
function tileableVoronoi(
  u: number,
  v: number,
  cells: number,
  seed: number,
): { readonly f1: number; readonly f2: number; readonly cellId: number } {
  const gx = u * cells;
  const gy = v * cells;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = gx - ix;
  const fy = gy - iy;

  let f1 = 10;
  let f2 = 10;
  let bestId = 0;

  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const cx = (((ix + dx) % cells) + cells) % cells;
      const cy = (((iy + dy) % cells) + cells) % cells;
      const ox = hash2i(cx, cy, seed);
      const oy = hash2i(cx, cy, seed + 57);
      const rx = dx + ox - fx;
      const ry = dy + oy - fy;
      const dist = Math.hypot(rx, ry);
      if (dist < f1) {
        f2 = f1;
        f1 = dist;
        bestId = hash2i(cx, cy, seed + 199);
      } else if (dist < f2) {
        f2 = dist;
      }
    }
  }
  return { f1, f2, cellId: bestId };
}

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

interface MicroSample {
  readonly r: number;
  readonly g: number;
  readonly b: number;
  readonly ao: number;
  readonly roughness: number;
  readonly metalness: number;
  readonly height: number;
}

function sampleJisTactilePaving(u: number, v: number, pattern: JisTactilePattern): MicroSample {
  // 2x2 tiles of 300 mm x 300 mm JIS T 9251 tactile yellow blocks in 0.6 m tile span
  const tu = (u * 2) % 1;
  const tv = (v * 2) % 1;
  const grain = tileableFbm(u, v, 16, 701, 3);
  const grime = tileableFbm(u, v, 4, 733, 2);

  // Tile perimeter mortar seam
  const edgeDist = Math.min(tu, 1 - tu, tv, 1 - tv);
  const isSeam = edgeDist < 0.022;
  const seamFactor = smoothstep(0.012, 0.032, edgeDist);

  let bumpHeight = 0;
  let bumpAo = 1.0;

  if (pattern === 'dots') {
    // 5x5 staggered/grid truncated domes (JIS warning block, 点状ブロック)
    const margin = 0.08;
    const innerU = (tu - margin) / (1 - margin * 2);
    const innerV = (tv - margin) / (1 - margin * 2);
    if (innerU >= 0 && innerU <= 1 && innerV >= 0 && innerV <= 1) {
      const cu = ((innerU * 5) % 1) - 0.5;
      const cv = ((innerV * 5) % 1) - 0.5;
      const dist = Math.hypot(cu, cv);
      // Flat-topped dome: flat plateau r<=0.18, bevel 0.18..0.34, ambient crease 0.34..0.44
      bumpHeight = 1.0 - smoothstep(0.18, 0.34, dist);
      const collarShadow = Math.exp(-(((dist - 0.36) / 0.07) ** 2));
      bumpAo = 1.0 - 0.32 * collarShadow;
    }
  } else {
    // 4 parallel raised ribs (JIS guiding block, 線状ブロック)
    const marginU = 0.08;
    const marginV = 0.06;
    const innerU = (tu - marginU) / (1 - marginU * 2);
    const innerV = (tv - marginV) / (1 - marginV * 2);
    if (innerU >= 0 && innerU <= 1 && innerV >= 0 && innerV <= 1) {
      const ribDist = Math.abs(((innerU * 4) % 1) - 0.5);
      const endFade = Math.min(smoothstep(0.0, 0.05, innerV), smoothstep(0.0, 0.05, 1 - innerV));
      bumpHeight = (1.0 - smoothstep(0.14, 0.25, ribDist)) * endFade;
      const flankShadow = Math.exp(-(((ribDist - 0.27) / 0.055) ** 2)) * endFade;
      bumpAo = 1.0 - 0.3 * flankShadow;
    }
  }

  // JIS safety yellow (~#DFB626, kept below pure white luminance ceiling with foot-traffic patina)
  const baseYellowR = 216 - grime * 26 + (grain - 0.5) * 14 + bumpHeight * 12;
  const baseYellowG = 176 - grime * 24 + (grain - 0.5) * 12 + bumpHeight * 10;
  const baseYellowB = 34 - grime * 8 + (grain - 0.5) * 8;

  const seamGrey = 66 + grain * 14;
  const r = seamGrey * (1 - seamFactor) + baseYellowR * seamFactor;
  const g = seamGrey * (1 - seamFactor) + baseYellowG * seamFactor;
  const b = seamGrey * (1 - seamFactor) + baseYellowB * seamFactor;

  return {
    r: isSeam ? seamGrey : r,
    g: isSeam ? seamGrey : g,
    b: isSeam ? seamGrey : b,
    ao: clamp01((isSeam ? 0.42 : 0.78 + 0.22 * seamFactor) * bumpAo),
    roughness: clamp01(isSeam ? 0.94 : 0.72 + grime * 0.14 - bumpHeight * 0.08 + grain * 0.06),
    metalness: 0.0,
    height: clamp01((isSeam ? 0.05 : 0.28 + grain * 0.06) + bumpHeight * 0.64),
  };
}

function sampleRailBallast(u: number, v: number): MicroSample {
  // Multi-scale angular Voronoi stone facets for crushed granite/andesite railway ballast
  const primary = tileableVoronoi(u, v, 14, 901);
  const secondary = tileableVoronoi(u, v, 28, 977);
  const micro = tileableFbm(u, v, 24, 1021, 3);
  const rustStreak = tileableFbm(u, v, 4, 1091, 2);

  // Edge distance (f2 - f1) defines deep inter-stone shadow crevices
  const primaryRidge = smoothstep(0.02, 0.24, primary.f2 - primary.f1);
  const secondaryRidge = smoothstep(0.02, 0.2, secondary.f2 - secondary.f1);
  const stoneHeight = clamp01(primaryRidge * 0.7 + secondaryRidge * 0.2 + micro * 0.1);

  // Per-stone mineral variation (cool grey basalt vs warm granite vs iron brake dust patina)
  const shade = 64 + primary.cellId * 52 + (micro - 0.5) * 18;
  const rustTint = Math.max(0, rustStreak - 0.48) * 1.1;
  const creviceDarken = 0.46 + 0.54 * primaryRidge;

  return {
    r: (shade * 1.03 + rustTint * 36) * creviceDarken,
    g: (shade * 0.99 + rustTint * 14) * creviceDarken,
    b: (shade * 0.95 - rustTint * 8) * creviceDarken,
    ao: clamp01(0.28 + 0.72 * primaryRidge * (0.75 + 0.25 * secondaryRidge)),
    roughness: clamp01(0.86 + (1 - primaryRidge) * 0.1 + (1 - micro) * 0.04),
    metalness: 0.0,
    height: stoneHeight,
  };
}

function sampleCatalogFallbackPixel(
  id: V2PbrMaterialId,
  u: number,
  v: number,
  tactilePattern: JisTactilePattern,
): MicroSample {
  switch (id) {
    case 'anti_slip_concrete':
      return sampleJisTactilePaving(u, v, tactilePattern);
    case 'gravel_stones':
      return sampleRailBallast(u, v);
    case 'asphalt_02': {
      const aggregate = tileableFbm(u, v, 24, 101, 4);
      const patches = tileableFbm(u, v, 4, 151, 3);
      const cracks = tileableVoronoi(u, v, 6, 193);
      const crackMask = 1.0 - smoothstep(0.0, 0.032, cracks.f2 - cracks.f1);
      const base = (40 + aggregate * 22 + patches * 14) * (1 - crackMask * 0.42);
      return {
        r: base * 0.96,
        g: base * 1.0,
        b: base * 1.06,
        ao: clamp01(0.82 + aggregate * 0.18 - crackMask * 0.45),
        roughness: clamp01(0.76 + (1 - aggregate) * 0.16 + crackMask * 0.1),
        metalness: 0.0,
        height: clamp01(0.55 + aggregate * 0.35 - crackMask * 0.45),
      };
    }
    case 'concrete_pavement': {
      const gx = (u * 4) % 1;
      const gy = (v * 4) % 1;
      const seam = gx < 0.032 || gy < 0.032 ? 1 : 0;
      const n = tileableFbm(u, v, 12, 211, 4);
      const wear = tileableFbm(u, v, 4, 257, 2);
      const base = seam ? 74 : 108 + n * 24 - wear * 14;
      return {
        r: base * 1.01,
        g: base * 1.0,
        b: base * 0.98,
        ao: clamp01(seam ? 0.5 : 0.8 + n * 0.2),
        roughness: clamp01(seam ? 0.94 : 0.78 + (1 - n) * 0.14),
        metalness: 0.0,
        height: clamp01(seam ? 0.18 : 0.65 + n * 0.28),
      };
    }
    case 'concrete_floor_worn_001': {
      const micro = tileableFbm(u, v, 16, 307, 4);
      const stain = tileableFbm(u, v, 4, 349, 3);
      const joint = (u * 2) % 1 < 0.018 || (v * 2) % 1 < 0.018 ? 1 : 0;
      const base = (joint ? 72 : 104) + micro * 22 - stain * 18;
      return {
        r: base * 1.0,
        g: base * 1.01,
        b: base * 1.02,
        ao: clamp01(joint ? 0.55 : 0.78 + micro * 0.22 - stain * 0.12),
        roughness: clamp01(joint ? 0.93 : 0.68 + stain * 0.22 + (1 - micro) * 0.06),
        metalness: 0.0,
        height: clamp01(joint ? 0.2 : 0.62 + micro * 0.3),
      };
    }
    case 'concrete_wall_007': {
      // Elevated viaduct pier weathered formwork concrete + vertical rain streaks
      const formworkH = (v * 3) % 1 < 0.025 ? 1 : 0;
      const rainStreak = tileableFbm(u * 2.5, v * 0.5, 8, 409, 3);
      const spall = tileableFbm(u, v, 16, 443, 4);
      const base = (formworkH ? 68 : 96) + spall * 24 - rainStreak * 20;
      return {
        r: base * 1.0,
        g: base * 0.99,
        b: base * 0.97,
        ao: clamp01(formworkH ? 0.48 : 0.72 + spall * 0.26 - rainStreak * 0.14),
        roughness: clamp01(0.82 + rainStreak * 0.12 + (1 - spall) * 0.05),
        metalness: 0.0,
        height: clamp01(formworkH ? 0.15 : 0.58 + spall * 0.35),
      };
    }
    case 'rusty_metal_02': {
      // Painted steel girder with flaking oxidation: rust = high roughness & non-metallic, steel = metallic
      const rustMask = smoothstep(0.42, 0.68, tileableFbm(u, v, 6, 521, 4));
      const detail = tileableFbm(u, v, 24, 563, 3);
      const paintR = 62 + detail * 18;
      const paintG = 72 + detail * 20;
      const paintB = 78 + detail * 20;
      const rustR = 112 + detail * 38;
      const rustG = 56 + detail * 20;
      const rustB = 34 + detail * 12;
      return {
        r: paintR * (1 - rustMask) + rustR * rustMask,
        g: paintG * (1 - rustMask) + rustG * rustMask,
        b: paintB * (1 - rustMask) + rustB * rustMask,
        ao: clamp01(0.86 - rustMask * 0.2 + detail * 0.14),
        roughness: clamp01(0.36 + rustMask * 0.52 + detail * 0.08),
        metalness: clamp01(0.82 * (1 - rustMask)),
        height: clamp01(0.65 - rustMask * 0.25 + detail * 0.2),
      };
    }
    case 'granite_tile': {
      const gx = (u * 4) % 1;
      const gy = (v * 4) % 1;
      const grout = gx < 0.028 || gy < 0.028 ? 1 : 0;
      const tileId = hash2i(Math.floor(u * 4), Math.floor(v * 4), 613);
      const crystal = tileableFbm(u, v, 32, 641, 3);
      const fleck = tileableValueNoise(u, v, 48, 677);
      const base = grout ? 52 : 76 + tileId * 14 + crystal * 18 + (fleck > 0.76 ? 16 : 0);
      return {
        r: base * 0.98,
        g: base * 0.99,
        b: base * 1.03,
        ao: clamp01(grout ? 0.45 : 0.88 + crystal * 0.12),
        roughness: clamp01(grout ? 0.92 : 0.44 + (1 - crystal) * 0.18),
        metalness: 0.0,
        height: clamp01(grout ? 0.16 : 0.72 + crystal * 0.18),
      };
    }
  }
}

function buildDataTexture(
  data: Uint8Array,
  size: number,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, Math.floor(anisotropy));
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a tileable procedural PBR texture triplet (`albedo`, `normal`, packed `arm`)
 * for any of the 8 v2 catalog materials, including dedicated JIS tactile paving and ballast enhancements.
 */
export function createV2ProceduralFallbackTextureSet(
  materialId: V2PbrMaterialId,
  options: ProceduralV2TextureOptions = {},
): ProceduralV2TextureSet {
  const size = Math.max(32, Math.min(512, Math.floor(options.resolution ?? 128)));
  const anisotropy = options.anisotropy ?? 4;
  const tactilePattern = options.tactilePattern ?? 'dots';

  const pixelCount = size * size;
  const albedoData = new Uint8Array(pixelCount * 4);
  const armData = new Uint8Array(pixelCount * 4);
  const normalData = new Uint8Array(pixelCount * 4);
  const heightField = new Float32Array(pixelCount);

  for (let y = 0; y < size; y += 1) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size;
      const idx = y * size + x;
      const offset = idx * 4;
      const sample = sampleCatalogFallbackPixel(materialId, u, v, tactilePattern);

      // Guardrail: keep albedo <= 232 sRGB to prevent blown-out linear highlights
      albedoData[offset] = clampByte(Math.min(232, sample.r));
      albedoData[offset + 1] = clampByte(Math.min(232, sample.g));
      albedoData[offset + 2] = clampByte(Math.min(232, sample.b));
      albedoData[offset + 3] = 255;

      // Packed ARM: R = AO, G = Roughness, B = Metalness (linear NoColorSpace)
      armData[offset] = clampByte(sample.ao * 255);
      armData[offset + 1] = clampByte(sample.roughness * 255);
      armData[offset + 2] = clampByte(sample.metalness * 255);
      armData[offset + 3] = 255;

      heightField[idx] = sample.height;
    }
  }

  // Tangent-space OpenGL (+Y up) normal synthesis via periodic central differences
  const normalStrength =
    materialId === 'gravel_stones'
      ? 3.2
      : materialId === 'anti_slip_concrete'
        ? 3.0
        : materialId === 'concrete_wall_007'
          ? 2.0
          : 1.6;

  for (let y = 0; y < size; y += 1) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const hL = heightField[y * size + xm] ?? 0.5;
      const hR = heightField[y * size + xp] ?? 0.5;
      const hD = heightField[ym * size + x] ?? 0.5;
      const hU = heightField[yp * size + x] ?? 0.5;

      const dx = (hL - hR) * normalStrength;
      const dy = (hD - hU) * normalStrength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const offset = (y * size + x) * 4;
      normalData[offset] = clampByte((dx * invLen * 0.5 + 0.5) * 255);
      normalData[offset + 1] = clampByte((dy * invLen * 0.5 + 0.5) * 255);
      normalData[offset + 2] = clampByte((dz * invLen * 0.5 + 0.5) * 255);
      normalData[offset + 3] = 255;
    }
  }

  const albedoMap = buildDataTexture(albedoData, size, THREE.SRGBColorSpace, anisotropy);
  const normalMap = buildDataTexture(normalData, size, THREE.NoColorSpace, anisotropy);
  const armMap = buildDataTexture(armData, size, THREE.NoColorSpace, anisotropy);

  albedoMap.name = `v2_proc_${materialId}_albedo`;
  normalMap.name = `v2_proc_${materialId}_normal`;
  armMap.name = `v2_proc_${materialId}_arm`;

  const enhancementApplied: ProceduralV2TextureSet['enhancementApplied'] =
    materialId === 'anti_slip_concrete'
      ? tactilePattern === 'lines'
        ? 'jis_tactile_lines'
        : 'jis_tactile_dots'
      : materialId === 'gravel_stones'
        ? 'rail_ballast'
        : 'none';

  let disposed = false;
  return {
    materialId,
    resolution: size,
    enhancementApplied,
    albedoMap,
    normalMap,
    armMap,
    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      albedoMap.dispose();
      normalMap.dispose();
      armMap.dispose();
    },
  };
}

export function createJisTactilePavingTextureSet(
  pattern: JisTactilePattern = 'dots',
  options: Omit<ProceduralV2TextureOptions, 'tactilePattern'> = {},
): ProceduralV2TextureSet {
  return createV2ProceduralFallbackTextureSet('anti_slip_concrete', {
    ...options,
    tactilePattern: pattern,
  });
}

export function createRailBallastTextureSet(
  options: Omit<ProceduralV2TextureOptions, 'tactilePattern'> = {},
): ProceduralV2TextureSet {
  return createV2ProceduralFallbackTextureSet('gravel_stones', options);
}
