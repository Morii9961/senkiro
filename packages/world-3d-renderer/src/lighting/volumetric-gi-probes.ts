import {
  fromHalfFloat,
  GI_PROBE_DIRECTIONS,
  type GiProbeVolumeData,
  toHalfFloat,
} from '@senkiro/city-3d-core';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';

/**
 * 6-Direction 3D Volumetric GI Probe Sampler (`gi-probes.bin` → 6 × `HalfFloatType Data3DTexture`)
 * + Station Real-Time `CubeCamera → PMREM` Reflection Probe Smooth Blender (`P3.5-3D-V3-W1-S2` M2).
 *
 * - Consumes `SENK3D v1` `GiProbeVolumeData` directly without any city-specific hardcoding.
 * - Packs each ambient-cube direction (`+east`, `-east`, `+north`, `-north`, `+up`, `-up`) into an
 *   `RGBA16F` `THREE.Data3DTexture` where `.rgb` is binary16 irradiance and `.a` is binary16 probe
 *   validity (`1.0` usable, `0.0` geometry-buried). Using `RGBA16F` guarantees WebGL2 hardware
 *   trilinear filtering and prevents buried probes from leaking darkness via validity normalization.
 */

export type GiProbeDirection = (typeof GI_PROBE_DIRECTIONS)[number];

const HALF_ONE = toHalfFloat(1);
const HALF_ZERO = toHalfFloat(0);

/**
 * GLSL ES 3.00 6-direction Valve ambient-cube volumetric GI sampler.
 * World coordinates follow `@senkiro/city-3d-core` `enuToSceneXYZ`: `+X = east`, `+Y = up`, `-Z = north`.
 */
export const VOLUMETRIC_GI_GLSL_CHUNK = /* glsl */ `
precision highp sampler3D;

uniform sampler3D uGiPosEast;
uniform sampler3D uGiNegEast;
uniform sampler3D uGiPosNorth;
uniform sampler3D uGiNegNorth;
uniform sampler3D uGiPosUp;
uniform sampler3D uGiNegUp;
// Scene-space origin of probe (0, 0, 0) in ENU: xyz = (originEastLocal, originNorthLocal, originUpTp)
uniform vec3 uGiOriginEnu;
// Inverse total span across (nx-1, ny-1, nz-1) probes in metres
uniform vec3 uGiInvSpanEnu;
uniform vec3 uGiDims;
uniform float uGiIntensity;

vec3 sampleVolumetricGi(vec3 worldPosScene, vec3 worldNormalScene) {
  if (uGiIntensity <= 0.001) {
    return vec3(0.0);
  }
  // Convert Three.js scene axes (+X East, +Y Up, -Z North) to probe volume ENU
  vec3 posEnu = vec3(worldPosScene.x, -worldPosScene.z, worldPosScene.y);
  vec3 normCoord = (posEnu - uGiOriginEnu) * uGiInvSpanEnu;
  if (
    normCoord.x < -0.05 || normCoord.x > 1.05 ||
    normCoord.y < -0.05 || normCoord.y > 1.05 ||
    normCoord.z < -0.05 || normCoord.z > 1.05
  ) {
    return vec3(0.0);
  }

  // Texel-center remap for exact hardware trilinear interpolation across [0, dims-1]
  vec3 uvw = (clamp(normCoord, 0.0, 1.0) * max(vec3(0.0), uGiDims - 1.0) + 0.5) / max(vec3(1.0), uGiDims);

  // Convert normal to ENU: east = n.x, north = -n.z, up = n.y
  vec3 nEnu = normalize(vec3(worldNormalScene.x, -worldNormalScene.z, worldNormalScene.y));
  vec3 n2 = nEnu * nEnu;

  vec4 sE = nEnu.x >= 0.0 ? texture(uGiPosEast, uvw) : texture(uGiNegEast, uvw);
  vec4 sN = nEnu.y >= 0.0 ? texture(uGiPosNorth, uvw) : texture(uGiNegNorth, uvw);
  vec4 sU = nEnu.z >= 0.0 ? texture(uGiPosUp, uvw) : texture(uGiNegUp, uvw);

  // Normalize each directional sample by its interpolated probe validity so buried probes do not
  // drag canopy/wall irradiance toward black.
  vec3 irrE = sE.rgb / max(0.05, sE.a);
  vec3 irrN = sN.rgb / max(0.05, sN.a);
  vec3 irrU = sU.rgb / max(0.05, sU.a);

  float validWeight = clamp((sE.a + sN.a + sU.a) / 3.0, 0.0, 1.0);
  return (n2.x * irrE + n2.y * irrN + n2.z * irrU) * (validWeight * uGiIntensity);
}
`;

export interface VolumetricGiUniforms {
  uGiPosEast: { value: THREE.Data3DTexture };
  uGiNegEast: { value: THREE.Data3DTexture };
  uGiPosNorth: { value: THREE.Data3DTexture };
  uGiNegNorth: { value: THREE.Data3DTexture };
  uGiPosUp: { value: THREE.Data3DTexture };
  uGiNegUp: { value: THREE.Data3DTexture };
  uGiOriginEnu: { value: THREE.Vector3 };
  uGiInvSpanEnu: { value: THREE.Vector3 };
  uGiDims: { value: THREE.Vector3 };
  uGiIntensity: { value: number };
}

export interface VolumetricGiProbeOptions {
  /** Pack origin JPRCS `(easting, northing)` to convert absolute volume origin into scene-local metres. */
  readonly packOriginJprcs?: { readonly easting: number; readonly northing: number };
  readonly intensity?: number;
  readonly registry?: GpuResourceRegistry;
}

/**
 * Uploads a `SENK3D v1` `GiProbeVolumeData` (`gi-probes.bin`) into 6 `HalfFloatType` `Data3DTexture`s
 * and exposes both GPU uniforms and a matching CPU trilinear reference evaluator.
 */
export class VolumetricGiProbeVolume {
  readonly dims: readonly [number, number, number];
  readonly spacingM: readonly [number, number, number];
  readonly originEnuLocal: readonly [number, number, number];
  readonly textures: Readonly<Record<GiProbeDirection, THREE.Data3DTexture>>;
  readonly uniforms: VolumetricGiUniforms;

  private readonly source: GiProbeVolumeData;
  private readonly registry: GpuResourceRegistry | undefined;
  private disposed = false;

  constructor(volume: GiProbeVolumeData, options: VolumetricGiProbeOptions = {}) {
    this.source = volume;
    this.registry = options.registry;
    this.dims = volume.dims;
    this.spacingM = volume.spacingM;

    const [nx, ny, nz] = volume.dims;
    const probeCount = nx * ny * nz;
    if (volume.irradiance.length !== probeCount * 6 * 3) {
      throw new RangeError(
        `GiProbeVolume irradiance length ${volume.irradiance.length} != ${probeCount * 6 * 3}.`,
      );
    }
    if (volume.validity.length !== probeCount) {
      throw new RangeError(
        `GiProbeVolume validity length ${volume.validity.length} != ${probeCount}.`,
      );
    }

    const originEastLocal = volume.originEasting - (options.packOriginJprcs?.easting ?? 0);
    const originNorthLocal = volume.originNorthing - (options.packOriginJprcs?.northing ?? 0);
    this.originEnuLocal = [originEastLocal, originNorthLocal, volume.originUpTp];

    const texMap = {} as Record<GiProbeDirection, THREE.Data3DTexture>;
    const blockFloats = probeCount * 3;

    for (let dirIdx = 0; dirIdx < GI_PROBE_DIRECTIONS.length; dirIdx += 1) {
      const dirKey = GI_PROBE_DIRECTIONS[dirIdx];
      if (!dirKey) {
        continue;
      }
      const rgba16 = new Uint16Array(probeCount * 4);
      const srcOffset = dirIdx * blockFloats;
      for (let i = 0; i < probeCount; i += 1) {
        const valid = (volume.validity[i] ?? 0) > 0;
        const dst = i * 4;
        if (valid) {
          const src = srcOffset + i * 3;
          rgba16[dst] = volume.irradiance[src] ?? HALF_ZERO;
          rgba16[dst + 1] = volume.irradiance[src + 1] ?? HALF_ZERO;
          rgba16[dst + 2] = volume.irradiance[src + 2] ?? HALF_ZERO;
          rgba16[dst + 3] = HALF_ONE;
        } else {
          rgba16[dst] = HALF_ZERO;
          rgba16[dst + 1] = HALF_ZERO;
          rgba16[dst + 2] = HALF_ZERO;
          rgba16[dst + 3] = HALF_ZERO;
        }
      }

      const tex = new THREE.Data3DTexture(rgba16, nx, ny, nz);
      tex.format = THREE.RGBAFormat;
      tex.type = THREE.HalfFloatType;
      tex.colorSpace = THREE.LinearSRGBColorSpace;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.wrapR = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;

      this.registry?.trackTexture(tex);
      texMap[dirKey] = tex;
    }

    this.textures = texMap;

    const spanE = Math.max(1e-4, (nx - 1) * volume.spacingM[0]);
    const spanN = Math.max(1e-4, (ny - 1) * volume.spacingM[1]);
    const spanU = Math.max(1e-4, (nz - 1) * volume.spacingM[2]);

    this.uniforms = {
      uGiPosEast: { value: texMap['+east'] },
      uGiNegEast: { value: texMap['-east'] },
      uGiPosNorth: { value: texMap['+north'] },
      uGiNegNorth: { value: texMap['-north'] },
      uGiPosUp: { value: texMap['+up'] },
      uGiNegUp: { value: texMap['-up'] },
      uGiOriginEnu: {
        value: new THREE.Vector3(
          this.originEnuLocal[0],
          this.originEnuLocal[1],
          this.originEnuLocal[2],
        ),
      },
      uGiInvSpanEnu: { value: new THREE.Vector3(1 / spanE, 1 / spanN, 1 / spanU) },
      uGiDims: { value: new THREE.Vector3(nx, ny, nz) },
      uGiIntensity: { value: options.intensity ?? 1.0 },
    };
  }

  /**
   * Exact CPU trilinear ambient-cube reference evaluator mirroring `sampleVolumetricGi` GLSL.
   */
  sampleCpu(
    worldPosScene: readonly [number, number, number],
    worldNormalScene: readonly [number, number, number],
  ): [number, number, number] {
    const intensity = this.uniforms.uGiIntensity.value;
    if (intensity <= 0.001) {
      return [0, 0, 0];
    }

    const [nx, ny, nz] = this.dims;
    const [sx, sy, sz] = this.spacingM;
    const [ox, oy, oz] = this.originEnuLocal;

    const east = worldPosScene[0];
    const north = -worldPosScene[2];
    const up = worldPosScene[1];

    const gx = (east - ox) / sx;
    const gy = (north - oy) / sy;
    const gz = (up - oz) / sz;

    if (gx < -0.5 || gx > nx - 0.5 || gy < -0.5 || gy > ny - 0.5 || gz < -0.5 || gz > nz - 0.5) {
      return [0, 0, 0];
    }

    const cx = Math.max(0, Math.min(nx - 1, gx));
    const cy = Math.max(0, Math.min(ny - 1, gy));
    const cz = Math.max(0, Math.min(nz - 1, gz));

    const x0 = Math.floor(cx);
    const y0 = Math.floor(cy);
    const z0 = Math.floor(cz);
    const x1 = Math.min(nx - 1, x0 + 1);
    const y1 = Math.min(ny - 1, y0 + 1);
    const z1 = Math.min(nz - 1, z0 + 1);
    const tx = cx - x0;
    const ty = cy - y0;
    const tz = cz - z0;

    const probeCount = nx * ny * nz;
    const sampleDir = (dirIdx: number): [number, number, number, number] => {
      const base = dirIdx * probeCount * 3;
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let dz = 0; dz <= 1; dz += 1) {
        const wz = dz === 0 ? 1 - tz : tz;
        const zi = dz === 0 ? z0 : z1;
        for (let dy = 0; dy <= 1; dy += 1) {
          const wy = dy === 0 ? 1 - ty : ty;
          const yi = dy === 0 ? y0 : y1;
          for (let dx = 0; dx <= 1; dx += 1) {
            const wx = dx === 0 ? 1 - tx : tx;
            const xi = dx === 0 ? x0 : x1;
            const w = wx * wy * wz;
            const idx = xi + nx * (yi + ny * zi);
            const valid = (this.source.validity[idx] ?? 0) > 0 ? 1 : 0;
            if (valid > 0) {
              const p = base + idx * 3;
              r += fromHalfFloat(this.source.irradiance[p] ?? 0) * w;
              g += fromHalfFloat(this.source.irradiance[p + 1] ?? 0) * w;
              b += fromHalfFloat(this.source.irradiance[p + 2] ?? 0) * w;
              a += w;
            }
          }
        }
      }
      return [r, g, b, a];
    };

    const nLen = Math.hypot(worldNormalScene[0], worldNormalScene[1], worldNormalScene[2]) || 1;
    const ne = worldNormalScene[0] / nLen;
    const nn = -worldNormalScene[2] / nLen;
    const nu = worldNormalScene[1] / nLen;

    const sE = sampleDir(ne >= 0 ? 0 : 1);
    const sN = sampleDir(nn >= 0 ? 2 : 3);
    const sU = sampleDir(nu >= 0 ? 4 : 5);

    const invE = 1 / Math.max(0.05, sE[3]);
    const invN = 1 / Math.max(0.05, sN[3]);
    const invU = 1 / Math.max(0.05, sU[3]);
    const validWeight = Math.min(1, Math.max(0, (sE[3] + sN[3] + sU[3]) / 3));

    const n2e = ne * ne;
    const n2n = nn * nn;
    const n2u = nu * nu;
    const scale = validWeight * intensity;

    return [
      (n2e * sE[0] * invE + n2n * sN[0] * invN + n2u * sU[0] * invU) * scale,
      (n2e * sE[1] * invE + n2n * sN[1] * invN + n2u * sU[1] * invU) * scale,
      (n2e * sE[2] * invE + n2n * sN[2] * invN + n2u * sU[2] * invU) * scale,
    ];
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    for (const tex of Object.values(this.textures)) {
      if (this.registry) {
        this.registry.untrackAndDisposeTexture(tex);
      } else {
        tex.dispose();
      }
    }
  }
}

export interface StationCanopyProbeAnchor {
  readonly id: string;
  /** Station platform canopy center in scene metres `[x, y, z]`. */
  readonly centerScene: readonly [number, number, number];
  /** Inner full-canopy radius (m) where station CubeCamera PMREM weight reaches 1.0. */
  readonly innerRadiusM: number;
  /** Outer transition radius (m) where station PMREM smoothly fades to 0.0 (outdoor HDRI). */
  readonly outerRadiusM: number;
}

export interface StationReflectionBlendState {
  readonly activeAnchorId: string | null;
  /** Smooth 0..1 weight (`0` = outdoor `.hdr` PMREM, `1` = local station canopy CubeCamera PMREM). */
  readonly localProbeWeight: number;
  readonly outdoorHdriWeight: number;
}

/**
 * Evaluates smooth station reflection probe blend weight at any train/camera scene position.
 */
export function evaluateStationReflectionBlend(
  positionScene: readonly [number, number, number],
  anchors: readonly StationCanopyProbeAnchor[],
): StationReflectionBlendState {
  let bestWeight = 0;
  let bestId: string | null = null;

  for (const anchor of anchors) {
    const dx = positionScene[0] - anchor.centerScene[0];
    const dy = positionScene[1] - anchor.centerScene[1];
    const dz = positionScene[2] - anchor.centerScene[2];
    const dist = Math.hypot(dx, dy * 1.5, dz);
    const span = Math.max(0.5, anchor.outerRadiusM - anchor.innerRadiusM);
    const t = Math.max(0, Math.min(1, (anchor.outerRadiusM - dist) / span));
    const smooth = t * t * (3 - 2 * t);
    if (smooth > bestWeight) {
      bestWeight = smooth;
      bestId = anchor.id;
    }
  }

  return {
    activeAnchorId: bestWeight > 0.001 ? bestId : null,
    localProbeWeight: bestWeight,
    outdoorHdriWeight: 1 - bestWeight,
  };
}

export interface StationReflectionProbeRigOptions {
  /** Cube render target edge size in pixels. Default: 128. */
  readonly resolution?: number;
  readonly near?: number;
  readonly far?: number;
  readonly registry?: GpuResourceRegistry;
}

/**
 * Real-time station platform `CubeCamera → PMREM` reflection probe rig with smooth outdoor `.hdr`
 * crossfade uniforms for metallic rolling stock & glazing.
 */
export class StationReflectionProbeRig {
  readonly cubeRenderTarget: THREE.WebGLCubeRenderTarget;
  readonly cubeCamera: THREE.CubeCamera;
  readonly uniforms: {
    uStationLocalPmrem: { value: THREE.Texture };
    uStationLocalProbeWeight: { value: number };
  };

  private readonly registry: GpuResourceRegistry | undefined;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private pmremTarget: THREE.WebGLRenderTarget | null = null;
  private disposed = false;

  constructor(options: StationReflectionProbeRigOptions = {}) {
    this.registry = options.registry;
    const resolution = Math.max(32, Math.floor(options.resolution ?? 128));
    this.cubeRenderTarget = new THREE.WebGLCubeRenderTarget(resolution, {
      type: THREE.HalfFloatType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    this.registry?.trackRenderTarget(this.cubeRenderTarget);

    this.cubeCamera = new THREE.CubeCamera(
      options.near ?? 0.25,
      options.far ?? 350,
      this.cubeRenderTarget,
    );
    this.cubeCamera.name = 'senk-station-reflection-cube-camera';

    this.uniforms = {
      uStationLocalPmrem: { value: this.cubeRenderTarget.texture },
      uStationLocalProbeWeight: { value: 0 },
    };
  }

  /**
   * Captures the station environment around `anchor.centerScene` and prefilters it into a PMREM
   * environment texture for physically rough stainless steel & glass reflections.
   */
  captureAt(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    centerScene: readonly [number, number, number],
  ): THREE.Texture {
    if (this.disposed) {
      return this.cubeRenderTarget.texture;
    }
    this.cubeCamera.position.set(centerScene[0], centerScene[1], centerScene[2]);
    this.cubeCamera.update(renderer, scene);

    if (!this.pmremGenerator) {
      this.pmremGenerator = new THREE.PMREMGenerator(renderer);
      this.pmremGenerator.compileCubemapShader();
      this.registry?.trackDisposable(this.pmremGenerator);
    }

    if (this.pmremTarget) {
      if (this.registry) {
        this.registry.untrackAndDisposeRenderTarget(this.pmremTarget);
      } else {
        this.pmremTarget.dispose();
      }
      this.pmremTarget = null;
    }

    this.pmremTarget = this.pmremGenerator.fromCubemap(this.cubeRenderTarget.texture);
    this.registry?.trackRenderTarget(this.pmremTarget);
    this.uniforms.uStationLocalPmrem.value = this.pmremTarget.texture;
    return this.pmremTarget.texture;
  }

  /**
   * Updates smooth probe blend weight based on current train/camera position relative to station anchors.
   */
  updateBlend(
    positionScene: readonly [number, number, number],
    anchors: readonly StationCanopyProbeAnchor[],
  ): StationReflectionBlendState {
    const state = evaluateStationReflectionBlend(positionScene, anchors);
    this.uniforms.uStationLocalProbeWeight.value = state.localProbeWeight;
    return state;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;

    if (this.pmremTarget) {
      if (this.registry) {
        this.registry.untrackAndDisposeRenderTarget(this.pmremTarget);
      } else {
        this.pmremTarget.dispose();
      }
      this.pmremTarget = null;
    }

    if (this.pmremGenerator) {
      if (this.registry) {
        this.registry.untrackAndDispose(this.pmremGenerator);
      } else {
        this.pmremGenerator.dispose();
      }
      this.pmremGenerator = null;
    }

    if (this.registry) {
      this.registry.untrackAndDisposeRenderTarget(this.cubeRenderTarget);
    } else {
      this.cubeRenderTarget.dispose();
    }
  }
}
