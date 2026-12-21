import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { QualityTier } from '../types.ts';

/**
 * 2048² Dual-Layer Height-Encoded Streetlamp Radiance Map (`P3.5-3D-V3-W1-S2` M2).
 *
 * Uses a WebGL2 2-layer `DataArrayTexture` (`resolution × resolution × 2`, RGBA8):
 * - Layer 0: Ground / street-level lamps (RGB = radiance, A = encoded surface elevation Y)
 * - Layer 1: Elevated viaduct / overpass lamps (RGB = radiance, A = encoded surface elevation Y)
 *
 * Isolating elevated and ground lamps into separate texture layers PLUS per-layer vertical
 * smoothstep height attenuation & deck barrier ensures elevated lamps NEVER bleed downward onto
 * street surfaces beneath a viaduct, and ground lamps NEVER bleed upward onto elevated decks.
 */

export type LamplightLayerKind = 'ground' | 'elevated';

export interface DualLayerLampSource {
  /** Scene position [x, y, z] in metres (+X east, +Y up T.P., -Z north). */
  readonly positionScene: readonly [number, number, number];
  /** Illuminated footprint radius in metres (e.g. 9–18 m). */
  readonly radiusM: number;
  /** Linear RGB radiance color (e.g. warm sodium [1.0, 0.56, 0.22] or neutral LED [0.85, 0.92, 1.0]). */
  readonly colorLinear: readonly [number, number, number];
  /** Peak intensity multiplier (0..2). */
  readonly intensity: number;
  /** Explicit layer assignment (`'ground'` or `'elevated'`). */
  readonly layer: LamplightLayerKind;
}

export interface DualHeightLamplightConfig {
  /** Map resolution per layer. Default: 2048 (high), 1024 (default), 512 (compat). */
  readonly resolution?: number;
  readonly qualityTier?: QualityTier;
  /** World-space horizontal square span in metres. Default: 512 m. */
  readonly coverageM?: number;
  /** Re-rasterization hysteresis distance in metres. Default: 12 m. */
  readonly updateThresholdM?: number;
  /** Minimum orthometric scene Y represented in the A-channel height encoding. Default: -20 m. */
  readonly minHeightM?: number;
  /** Maximum orthometric scene Y represented in the A-channel height encoding. Default: 120 m. */
  readonly maxHeightM?: number;
  /** Vertical fade start distance (m) from encoded lamp elevation. Default: 1.2 m. */
  readonly heightFadeStartM?: number;
  /** Vertical fade end distance (m) where bleed reaches exact 0. Default: 3.0 m. */
  readonly heightFadeEndM?: number;
}

export const DUAL_LAMPLIGHT_DEFAULT_RESOLUTION_BY_TIER: Readonly<Record<QualityTier, number>> =
  Object.freeze({
    high: 2048,
    default: 1024,
    compat: 512,
  });

export const DUAL_LAMPLIGHT_HEIGHT_FADE_START_M = 1.2;
export const DUAL_LAMPLIGHT_HEIGHT_FADE_END_M = 3.0;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * GLSL ES 3.00 dual-layer height-encoded lamplight sampler preventing elevated ↔ ground cross-bleed.
 */
export const DUAL_HEIGHT_LAMPLIGHT_GLSL_CHUNK = /* glsl */ `
precision highp sampler2DArray;

uniform sampler2DArray uDualLamplightArray;
uniform vec4 uDualLamplightBounds; // xy = centerXZ, z = coverageM, w = globalGain
uniform vec4 uDualLamplightHeightCfg; // x = minHeightM, y = maxHeightM, z = fadeStartM, w = fadeEndM

vec3 sampleDualLamplightLayer(vec2 uv, float worldY, float layerIndex) {
  vec4 encoded = texture(uDualLamplightArray, vec3(uv, layerIndex));
  if (encoded.r + encoded.g + encoded.b <= 0.002) {
    return vec3(0.0);
  }
  float lampY = mix(uDualLamplightHeightCfg.x, uDualLamplightHeightCfg.y, encoded.a);
  float deltaY = abs(worldY - lampY);
  float verticalMask = 1.0 - smoothstep(uDualLamplightHeightCfg.z, uDualLamplightHeightCfg.w, deltaY);
  return encoded.rgb * verticalMask;
}

vec3 sampleDualHeightLamplight(vec3 worldPos) {
  if (uDualLamplightBounds.w <= 0.001 || uDualLamplightBounds.z <= 1.0) {
    return vec3(0.0);
  }
  vec2 uv = (worldPos.xz - uDualLamplightBounds.xy) / uDualLamplightBounds.z + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec3(0.0);
  }
  vec2 edgeDist = min(uv, vec2(1.0) - uv);
  float edgeFade = smoothstep(0.0, 0.05, min(edgeDist.x, edgeDist.y));

  // Evaluate ground (layer 0) and elevated (layer 1) independently so viaduct decks and street level
  // never contaminate each other even directly vertically aligned.
  vec3 groundLight = sampleDualLamplightLayer(uv, worldPos.y, 0.0);
  vec3 elevatedLight = sampleDualLamplightLayer(uv, worldPos.y, 1.0);
  return (groundLight + elevatedLight) * (edgeFade * uDualLamplightBounds.w);
}
`;

export interface DualHeightLamplightUniforms {
  uDualLamplightArray: { value: THREE.DataArrayTexture };
  uDualLamplightBounds: { value: THREE.Vector4 };
  uDualLamplightHeightCfg: { value: THREE.Vector4 };
}

/**
 * Dual-layer (Layer 0 = ground, Layer 1 = elevated) 2048² height-encoded streetlamp radiance map.
 */
export class DualHeightLamplightMap {
  readonly resolution: number;
  readonly coverageM: number;
  readonly updateThresholdM: number;
  readonly minHeightM: number;
  readonly maxHeightM: number;
  readonly heightFadeStartM: number;
  readonly heightFadeEndM: number;
  readonly texture: THREE.DataArrayTexture;
  readonly uniforms: DualHeightLamplightUniforms;

  private readonly data: Uint8Array;
  private readonly layerStride: number;
  private readonly registry: GpuResourceRegistry | undefined;
  private centerX = Number.NaN;
  private centerZ = Number.NaN;
  private updateCount = 0;
  private disposed = false;

  constructor(config: DualHeightLamplightConfig = {}, registry?: GpuResourceRegistry) {
    this.registry = registry;
    const tier = config.qualityTier ?? 'high';
    this.resolution = Math.max(
      64,
      Math.floor(config.resolution ?? DUAL_LAMPLIGHT_DEFAULT_RESOLUTION_BY_TIER[tier]),
    );
    this.coverageM = Math.max(32, config.coverageM ?? 512);
    this.updateThresholdM = Math.max(0, config.updateThresholdM ?? 12);
    this.minHeightM = config.minHeightM ?? -20;
    this.maxHeightM = config.maxHeightM ?? 120;
    this.heightFadeStartM = config.heightFadeStartM ?? DUAL_LAMPLIGHT_HEIGHT_FADE_START_M;
    this.heightFadeEndM = config.heightFadeEndM ?? DUAL_LAMPLIGHT_HEIGHT_FADE_END_M;

    this.layerStride = this.resolution * this.resolution * 4;
    this.data = new Uint8Array(this.layerStride * 2);

    this.texture = new THREE.DataArrayTexture(this.data, this.resolution, this.resolution, 2);
    this.texture.format = THREE.RGBAFormat;
    this.texture.type = THREE.UnsignedByteType;
    this.texture.colorSpace = THREE.NoColorSpace;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.generateMipmaps = false;
    this.texture.needsUpdate = true;
    this.registry?.trackTexture(this.texture);

    this.uniforms = {
      uDualLamplightArray: { value: this.texture },
      uDualLamplightBounds: { value: new THREE.Vector4(0, 0, this.coverageM, 0) },
      uDualLamplightHeightCfg: {
        value: new THREE.Vector4(
          this.minHeightM,
          this.maxHeightM,
          this.heightFadeStartM,
          this.heightFadeEndM,
        ),
      },
    };
  }

  get totalUpdates(): number {
    return this.updateCount;
  }

  setGain(gain: number): void {
    this.uniforms.uDualLamplightBounds.value.w = Math.max(0, gain);
  }

  /**
   * Re-rasterizes ground & elevated lamp layers around `(focusX, focusZ)` when focus moves at
   * least `updateThresholdM` (or when `force` is true).
   */
  update(
    focusX: number,
    focusZ: number,
    lamps: readonly DualLayerLampSource[],
    force = false,
  ): boolean {
    if (this.disposed) {
      return false;
    }
    const moved =
      !Number.isFinite(this.centerX) ||
      !Number.isFinite(this.centerZ) ||
      Math.hypot(focusX - this.centerX, focusZ - this.centerZ) >= this.updateThresholdM;
    if (!force && !moved) {
      return false;
    }

    this.centerX = focusX;
    this.centerZ = focusZ;
    this.data.fill(0);

    const res = this.resolution;
    const halfCov = this.coverageM * 0.5;
    const invCov = 1 / this.coverageM;
    const heightSpan = Math.max(1e-3, this.maxHeightM - this.minHeightM);

    for (const lamp of lamps) {
      if (lamp.intensity <= 0 || lamp.radiusM <= 0) {
        continue;
      }
      const [lx, ly, lz] = lamp.positionScene;
      const uCenter = (lx - focusX) * invCov + 0.5;
      const vCenter = (lz - focusZ) * invCov + 0.5;
      const radiusPx = Math.ceil(lamp.radiusM * invCov * res);
      if (radiusPx <= 0) {
        continue;
      }

      const cx = Math.floor(uCenter * res);
      const cy = Math.floor(vCenter * res);
      const minX = Math.max(0, cx - radiusPx);
      const maxX = Math.min(res - 1, cx + radiusPx);
      const minY = Math.max(0, cy - radiusPx);
      const maxY = Math.min(res - 1, cy + radiusPx);
      if (minX > maxX || minY > maxY) {
        continue;
      }

      const layerOffset = lamp.layer === 'elevated' ? this.layerStride : 0;
      const encodedH = Math.round(
        Math.max(0, Math.min(1, (ly - this.minHeightM) / heightSpan)) * 255,
      );
      const invR2 = 1 / (lamp.radiusM * lamp.radiusM);

      for (let py = minY; py <= maxY; py += 1) {
        const wz = focusZ - halfCov + ((py + 0.5) / res) * this.coverageM;
        const dz = wz - lz;
        for (let px = minX; px <= maxX; px += 1) {
          const wx = focusX - halfCov + ((px + 0.5) / res) * this.coverageM;
          const dx = wx - lx;
          const d2 = dx * dx + dz * dz;
          if (d2 >= lamp.radiusM * lamp.radiusM) {
            continue;
          }
          const falloff = (1 - d2 * invR2) ** 2 * lamp.intensity;
          const addR = Math.round(lamp.colorLinear[0] * falloff * 255);
          const addG = Math.round(lamp.colorLinear[1] * falloff * 255);
          const addB = Math.round(lamp.colorLinear[2] * falloff * 255);
          const idx = layerOffset + (py * res + px) * 4;

          const prevR = this.data[idx] ?? 0;
          const prevG = this.data[idx + 1] ?? 0;
          const prevB = this.data[idx + 2] ?? 0;
          const prevLum = prevR + prevG + prevB;
          const addLum = addR + addG + addB;

          this.data[idx] = Math.min(255, prevR + addR);
          this.data[idx + 1] = Math.min(255, prevG + addG);
          this.data[idx + 2] = Math.min(255, prevB + addB);

          // Weight height toward the brighter lamp inside the same layer
          if (prevLum === 0) {
            this.data[idx + 3] = encodedH;
          } else if (addLum > 0) {
            const w = addLum / (prevLum + addLum);
            const prevH = this.data[idx + 3] ?? encodedH;
            this.data[idx + 3] = Math.round(prevH * (1 - w) + encodedH * w);
          }
        }
      }
    }

    this.uniforms.uDualLamplightBounds.value.x = focusX;
    this.uniforms.uDualLamplightBounds.value.y = focusZ;
    this.uniforms.uDualLamplightBounds.value.z = this.coverageM;
    this.texture.needsUpdate = true;
    this.updateCount += 1;
    return true;
  }

  /**
   * CPU reference sampler mirroring `sampleDualHeightLamplight` GLSL logic for deterministic tests.
   */
  sampleCpu(worldX: number, worldY: number, worldZ: number): [number, number, number] {
    const gain = this.uniforms.uDualLamplightBounds.value.w;
    if (gain <= 0.001 || !Number.isFinite(this.centerX) || !Number.isFinite(this.centerZ)) {
      return [0, 0, 0];
    }
    const u = (worldX - this.centerX) / this.coverageM + 0.5;
    const v = (worldZ - this.centerZ) / this.coverageM + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      return [0, 0, 0];
    }

    const edgeFade = smoothstep(0, 0.05, Math.min(Math.min(u, 1 - u), Math.min(v, 1 - v)));
    const px = Math.min(this.resolution - 1, Math.max(0, Math.floor(u * this.resolution)));
    const py = Math.min(this.resolution - 1, Math.max(0, Math.floor(v * this.resolution)));
    const pixelIdx = (py * this.resolution + px) * 4;

    const evalLayer = (layer: 0 | 1): [number, number, number] => {
      const idx = layer * this.layerStride + pixelIdx;
      const r = (this.data[idx] ?? 0) / 255;
      const g = (this.data[idx + 1] ?? 0) / 255;
      const b = (this.data[idx + 2] ?? 0) / 255;
      if (r + g + b <= 0.002) {
        return [0, 0, 0];
      }
      const a = (this.data[idx + 3] ?? 0) / 255;
      const lampY = this.minHeightM + (this.maxHeightM - this.minHeightM) * a;
      const deltaY = Math.abs(worldY - lampY);
      const mask = 1 - smoothstep(this.heightFadeStartM, this.heightFadeEndM, deltaY);
      return [r * mask, g * mask, b * mask];
    };

    const g0 = evalLayer(0);
    const g1 = evalLayer(1);
    const scale = edgeFade * gain;
    return [(g0[0] + g1[0]) * scale, (g0[1] + g1[1]) * scale, (g0[2] + g1[2]) * scale];
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    if (this.registry) {
      this.registry.untrackAndDisposeTexture(this.texture);
    } else {
      this.texture.dispose();
    }
  }
}
