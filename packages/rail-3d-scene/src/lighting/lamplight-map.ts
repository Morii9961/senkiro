import type { LocalMetricPosition } from '@senkiro/contracts';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';

export interface StreetLampSource {
  readonly position: LocalMetricPosition;
  readonly radiusM: number;
  /** Warm sodium (#FFAA55) or neutral LED (#DCE8FF). */
  readonly colorHex: number;
  readonly intensity: number;
}

export interface LamplightMapConfig {
  readonly resolution: number;
  readonly coverageM?: number;
  readonly updateThresholdM?: number;
  readonly minHeightM?: number;
  readonly maxHeightM?: number;
}

export const LAMPLIGHT_HEIGHT_FADE_START_M = 1.5;
export const LAMPLIGHT_HEIGHT_FADE_END_M = 3.5;

/**
 * GLSL snippet for W2-S2 / W2-S1 shaders sampling the height-encoded lamplight texture.
 * Prevents overpass / ground-road cross-bleed via |y_frag - y_lamp| smoothstep attenuation.
 */
export const LAMPLIGHT_GLSL_CHUNK = /* glsl */ `
uniform sampler2D uLamplightMap;
uniform vec4 uLamplightBounds; // xy = centerXZ, z = coverageM, w = gain
uniform vec2 uLamplightHeightRange; // x = minHeightM, y = maxHeightM

vec3 sampleHeightEncodedLamplight(vec3 worldPos) {
  if (uLamplightBounds.w <= 0.001) {
    return vec3(0.0);
  }
  vec2 uv = (worldPos.xz - uLamplightBounds.xy) / uLamplightBounds.z + 0.5;
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    return vec3(0.0);
  }
  vec4 encoded = texture2D(uLamplightMap, uv);
  if (encoded.r + encoded.g + encoded.b <= 0.001) {
    return vec3(0.0);
  }
  float lampY = mix(uLamplightHeightRange.x, uLamplightHeightRange.y, encoded.a);
  float deltaY = abs(worldPos.y - lampY);
  float mask = 1.0 - smoothstep(1.5, 3.5, deltaY);
  return encoded.rgb * (mask * uLamplightBounds.w);
}
`;

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function computeHeightBleedMask(fragYM: number, lampYM: number): number {
  const deltaY = Math.abs(fragYM - lampYM);
  return 1 - smoothstep(LAMPLIGHT_HEIGHT_FADE_START_M, LAMPLIGHT_HEIGHT_FADE_END_M, deltaY);
}

/**
 * Top-down orthographic height-encoded streetlamp radiance map (512² default, 1024² high).
 * RGB = warm sodium / LED ground radiance, A = normalized reference surface height Y.
 * Incrementally re-rasterizes only when the train moves >= 8 m (or forced in deterministic mode).
 */
export class HeightEncodedLamplightMap {
  readonly coverageM: number;
  readonly updateThresholdM: number;
  readonly minHeightM: number;
  readonly maxHeightM: number;
  private resolution: number;
  private data: Uint8Array;
  private texture: THREE.DataTexture | null = null;
  private centerX = Number.NaN;
  private centerZ = Number.NaN;
  private updateCount = 0;

  constructor(
    config: LamplightMapConfig,
    private readonly registry?: GpuResourceRegistry,
  ) {
    this.resolution = Math.max(0, Math.floor(config.resolution));
    this.coverageM = config.coverageM ?? 256;
    this.updateThresholdM = config.updateThresholdM ?? 8;
    this.minHeightM = config.minHeightM ?? 20;
    this.maxHeightM = config.maxHeightM ?? 60;
    this.data = new Uint8Array(Math.max(1, this.resolution * this.resolution) * 4);
    if (this.resolution > 0) {
      this.createTexture();
    }
  }

  private createTexture(): void {
    const tex = new THREE.DataTexture(
      this.data,
      this.resolution,
      this.resolution,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    tex.colorSpace = THREE.NoColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    this.texture = tex;
    this.registry?.trackTexture(tex);
  }

  get mapTexture(): THREE.DataTexture | null {
    return this.texture;
  }

  get currentResolution(): number {
    return this.resolution;
  }

  get totalUpdates(): number {
    return this.updateCount;
  }

  get centerXZ(): { readonly x: number; readonly z: number } {
    return {
      x: Number.isFinite(this.centerX) ? this.centerX : 0,
      z: Number.isFinite(this.centerZ) ? this.centerZ : 0,
    };
  }

  resize(nextResolution: number): void {
    const clamped = Math.max(0, Math.floor(nextResolution));
    if (clamped === this.resolution) {
      return;
    }
    if (this.texture) {
      if (this.registry) {
        this.registry.untrackAndDisposeTexture(this.texture);
      } else {
        this.texture.dispose();
      }
      this.texture = null;
    }
    this.resolution = clamped;
    this.centerX = Number.NaN;
    this.centerZ = Number.NaN;
    this.data = new Uint8Array(Math.max(1, clamped * clamped) * 4);
    if (clamped > 0) {
      this.createTexture();
    }
  }

  updateForCenter(
    center: LocalMetricPosition,
    lamps: readonly StreetLampSource[],
    force = false,
  ): boolean {
    if (this.resolution <= 0 || !this.texture) {
      return false;
    }
    if (
      !force &&
      Number.isFinite(this.centerX) &&
      Number.isFinite(this.centerZ) &&
      Math.hypot(center.x - this.centerX, center.z - this.centerZ) < this.updateThresholdM
    ) {
      return false;
    }

    this.centerX = center.x;
    this.centerZ = center.z;
    this.data.fill(0);

    const size = this.resolution;
    const halfCov = this.coverageM * 0.5;
    const texelsPerM = size / this.coverageM;
    const heightSpan = Math.max(1e-3, this.maxHeightM - this.minHeightM);

    // Keep track of strongest contributor height per texel so overlapping lamps preserve dominant elevation
    const maxWeight = new Float32Array(size * size);

    for (const lamp of lamps) {
      const lx = lamp.position.x - this.centerX;
      const lz = lamp.position.z - this.centerZ;
      if (Math.abs(lx) > halfCov + lamp.radiusM || Math.abs(lz) > halfCov + lamp.radiusM) {
        continue;
      }

      const rCol = ((lamp.colorHex >> 16) & 0xff) / 255;
      const gCol = ((lamp.colorHex >> 8) & 0xff) / 255;
      const bCol = (lamp.colorHex & 0xff) / 255;
      const normY = Math.max(0, Math.min(1, (lamp.position.y - this.minHeightM) / heightSpan));
      const encodedA = Math.round(normY * 255);

      const minTx = Math.max(0, Math.floor((lx - lamp.radiusM + halfCov) * texelsPerM));
      const maxTx = Math.min(size - 1, Math.ceil((lx + lamp.radiusM + halfCov) * texelsPerM));
      const minTz = Math.max(0, Math.floor((lz - lamp.radiusM + halfCov) * texelsPerM));
      const maxTz = Math.min(size - 1, Math.ceil((lz + lamp.radiusM + halfCov) * texelsPerM));

      for (let tz = minTz; tz <= maxTz; tz += 1) {
        const wz = ((tz + 0.5) / size - 0.5) * this.coverageM + this.centerZ;
        const dz = wz - lamp.position.z;
        for (let tx = minTx; tx <= maxTx; tx += 1) {
          const wx = ((tx + 0.5) / size - 0.5) * this.coverageM + this.centerX;
          const dx = wx - lamp.position.x;
          const dist = Math.hypot(dx, dz);
          if (dist >= lamp.radiusM) {
            continue;
          }
          const falloff = (1 - dist / lamp.radiusM) ** 2 * lamp.intensity;
          const idx = tz * size + tx;
          const base = idx * 4;
          const rByte = Math.min(255, (this.data[base] ?? 0) + Math.round(rCol * falloff * 255));
          const gByte = Math.min(
            255,
            (this.data[base + 1] ?? 0) + Math.round(gCol * falloff * 255),
          );
          const bByte = Math.min(
            255,
            (this.data[base + 2] ?? 0) + Math.round(bCol * falloff * 255),
          );
          this.data[base] = rByte;
          this.data[base + 1] = gByte;
          this.data[base + 2] = bByte;
          if (falloff > (maxWeight[idx] ?? 0)) {
            maxWeight[idx] = falloff;
            this.data[base + 3] = encodedA;
          }
        }
      }
    }

    this.texture.needsUpdate = true;
    this.updateCount += 1;
    return true;
  }

  /** CPU reference sampler mirroring LAMPLIGHT_GLSL_CHUNK for deterministic verification. */
  sampleAt(
    worldPos: LocalMetricPosition,
    gain = 1.0,
  ): {
    readonly r: number;
    readonly g: number;
    readonly b: number;
    readonly heightMask: number;
    readonly encodedLampY: number | null;
  } {
    if (this.resolution <= 0 || gain <= 0.001 || !Number.isFinite(this.centerX)) {
      return { r: 0, g: 0, b: 0, heightMask: 0, encodedLampY: null };
    }
    const u = (worldPos.x - this.centerX) / this.coverageM + 0.5;
    const v = (worldPos.z - this.centerZ) / this.coverageM + 0.5;
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      return { r: 0, g: 0, b: 0, heightMask: 0, encodedLampY: null };
    }
    const tx = Math.min(this.resolution - 1, Math.max(0, Math.floor(u * this.resolution)));
    const tz = Math.min(this.resolution - 1, Math.max(0, Math.floor(v * this.resolution)));
    const base = (tz * this.resolution + tx) * 4;
    const r = (this.data[base] ?? 0) / 255;
    const g = (this.data[base + 1] ?? 0) / 255;
    const b = (this.data[base + 2] ?? 0) / 255;
    if (r + g + b <= 0.001) {
      return { r: 0, g: 0, b: 0, heightMask: 0, encodedLampY: null };
    }
    const a = (this.data[base + 3] ?? 0) / 255;
    const lampY = this.minHeightM + a * (this.maxHeightM - this.minHeightM);
    const heightMask = computeHeightBleedMask(worldPos.y, lampY);
    const factor = heightMask * gain;
    return {
      r: r * factor,
      g: g * factor,
      b: b * factor,
      heightMask,
      encodedLampY: lampY,
    };
  }

  getUniforms(gain: number): {
    readonly uLamplightMap: { value: THREE.DataTexture | null };
    readonly uLamplightBounds: { value: THREE.Vector4 };
    readonly uLamplightHeightRange: { value: THREE.Vector2 };
  } {
    return {
      uLamplightMap: { value: this.texture },
      uLamplightBounds: {
        value: new THREE.Vector4(
          this.centerXZ.x,
          this.centerXZ.z,
          this.coverageM,
          this.resolution > 0 ? gain : 0,
        ),
      },
      uLamplightHeightRange: { value: new THREE.Vector2(this.minHeightM, this.maxHeightM) },
    };
  }

  dispose(): void {
    this.resize(0);
  }
}
