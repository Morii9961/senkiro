/**
 * Deterministic 32-bit FNV-1a hash and Mulberry32 PRNG for procedural Tokyo city assets.
 *
 * Strictly zero `Math.random()` usage: building silhouettes, rooftop equipment,
 * window lighting seeds, and prop placements remain bit-identical across rebuilds
 * and camera preset switches (`W2-S2` M2 & M3 invariant).
 */

const FNV_OFFSET_BASIS = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

export function hashString32(input: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME) >>> 0;
  }
  return hash >>> 0;
}

export function mixHash32(a: number, b: number): number {
  let h = (a ^ Math.imul(b >>> 0, 0x9e3779b1)) >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

export interface SeededRng {
  /** Next deterministic float in `[0, 1)`. */
  next(): number;
  /** Deterministic float in `[min, max)`. */
  range(min: number, max: number): number;
  /** Deterministic integer in `[min, max]` inclusive. */
  int(min: number, max: number): number;
  /** Deterministic boolean with probability `p`. */
  chance(p: number): boolean;
}

export function createSeededRng(seed: number): SeededRng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range(min: number, max: number): number {
      return min + (max - min) * next();
    },
    int(min: number, max: number): number {
      return Math.floor(min + (max - min + 1) * next());
    },
    chance(p: number): boolean {
      return next() < p;
    },
  };
}

export interface BuildingSeedIdentity {
  readonly seedInt: number;
  /** Stable normalized float in `[0, 1)` passed to shaders as `aBuildingMeta.x`. */
  readonly seed01: number;
}

/**
 * Computes a globally stable building seed from immutable geographic identifiers.
 * Independent of chunk iteration order, camera preset, or frame time.
 */
export function computeBuildingSeed(
  buildingId: string,
  gmlId: string | null,
  chunkId: string,
): BuildingSeedIdentity {
  const canonicalKey =
    gmlId && gmlId.length > 0 ? `${gmlId}|${buildingId}` : `${chunkId}|${buildingId}`;
  const seedInt = hashString32(canonicalKey);
  // Quantize to 16-bit fraction so float32 attribute transport stays exact across CPU/GPU.
  const seed01 = ((seedInt & 0xffff) + 0.5) / 65536;
  return { seedInt, seed01 };
}

/**
 * Mirrors the GLSL per-window deterministic hash on CPU for verification tests
 * and lighting previews.
 */
export function computeWindowCellHash(
  buildingSeed01: number,
  floorIndex: number,
  bayIndex: number,
): number {
  const bKey = Math.round(buildingSeed01 * 65536);
  const h1 = mixHash32(bKey, floorIndex + 1024);
  const h2 = mixHash32(h1, bayIndex + 8192);
  return (h2 >>> 0) / 4294967296;
}
