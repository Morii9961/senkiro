/**
 * `rail-v4` per-car direct-sun occlusion.
 *
 * Each car casts a small fan of rays from its window band and roof towards the sun against the
 * occluding structures it can pass under or through (platform canopies, viaducts and decks above,
 * underpasses, tunnel mouths, buildings). The blocked fraction becomes a per-car target, smoothed by a
 * critically damped spring, and is written to `uSunOcclusion[carIndex]` (0 = full sun, 1 = no direct
 * sun). The patched material multiplies every directional/sun light by `1 − uSunOcclusion[i]`, so a
 * car never receives sunlight through a roof and brightens smoothly as it leaves the shade.
 */

import { type Material, Matrix4, Quaternion, ShaderChunk, Vector3 } from 'three';
import { BoxCollider, type OrientedBox } from '../camera/collision.ts';
import { clamp } from '../math/scalar.ts';
import { createSpring, type SpringState, stepCriticalSpring } from '../math/spring.ts';
import { createTrackSample, type SmoothTrack } from '../track-dynamics/smooth-track.ts';

export const RAIL_V4_MAX_CARS = 16;

export type SunOccluderKind = 'canopy' | 'viaduct' | 'underpass' | 'tunnel' | 'building' | 'other';

export interface SunOccluder extends OrientedBox {
  readonly id: string;
  readonly kind: SunOccluderKind;
}

export interface SunOcclusionOptions {
  /** Ray origins along each car body. */
  readonly samplesAlongCar: number;
  readonly carHalfLengthM: number;
  readonly carHalfWidthM: number;
  /** Window-band and roof sample heights above rail top. */
  readonly windowHeightM: number;
  readonly roofHeightM: number;
  readonly maxRayM: number;
  /** Critical-spring rate of the darkening/brightening response (rad/s). */
  readonly responseOmega: number;
}

export const DEFAULT_SUN_OCCLUSION: SunOcclusionOptions = {
  samplesAlongCar: 5,
  carHalfLengthM: 9.7,
  carHalfWidthM: 1.45,
  windowHeightM: 2.2,
  roofHeightM: 3.75,
  maxRayM: 400,
  responseOmega: 3.5,
};

export interface CarMatrixSource {
  readonly matrix: Matrix4;
}

export class SunOcclusionTracker {
  readonly options: SunOcclusionOptions;
  /** Smoothed values, ready for `uSunOcclusion` (length `RAIL_V4_MAX_CARS`). */
  readonly values = new Float32Array(RAIL_V4_MAX_CARS);
  private readonly coverage: Float64Array;
  private readonly springs: SpringState[];
  private readonly collider: BoxCollider;
  private readonly localSamples: Vector3[] = [];
  private readonly origin = new Vector3();
  private initialised = false;

  constructor(
    carCount: number,
    occluders: readonly SunOccluder[],
    options: Partial<SunOcclusionOptions> = {},
  ) {
    if (!(Number.isInteger(carCount) && carCount >= 1 && carCount <= RAIL_V4_MAX_CARS)) {
      throw new RangeError(`carCount must be 1…${RAIL_V4_MAX_CARS} (got ${carCount}).`);
    }
    this.options = { ...DEFAULT_SUN_OCCLUSION, ...options };
    this.coverage = new Float64Array(carCount);
    this.springs = Array.from({ length: carCount }, () => createSpring(0));
    this.collider = new BoxCollider(occluders);
    const o = this.options;
    for (let i = 0; i < o.samplesAlongCar; i += 1) {
      const x =
        o.samplesAlongCar === 1
          ? 0
          : -o.carHalfLengthM * 0.85 + (1.7 * o.carHalfLengthM * i) / (o.samplesAlongCar - 1);
      this.localSamples.push(
        new Vector3(x, o.windowHeightM, -o.carHalfWidthM),
        new Vector3(x, o.windowHeightM, o.carHalfWidthM),
        new Vector3(x, o.roofHeightM, 0),
      );
    }
  }

  get carCount(): number {
    return this.coverage.length;
  }

  /** Instantaneous blocked fraction of a car from the last update (before smoothing). */
  rawCoverage(carIndex: number): number {
    return this.coverage[carIndex] ?? 0;
  }

  /**
   * @param sunDirection unit vector pointing from the scene towards the sun.
   */
  update(cars: readonly CarMatrixSource[], sunDirection: Vector3, dt: number): Float32Array {
    const n = this.coverage.length;
    if (cars.length < n) {
      throw new RangeError(`Sun occlusion needs ${n} car matrices (got ${cars.length}).`);
    }
    const sunUp = sunDirection.y > 0;
    for (let i = 0; i < n; i += 1) {
      const matrix = (cars[i] as CarMatrixSource).matrix;
      let blocked = 0;
      if (sunUp) {
        for (const local of this.localSamples) {
          this.origin.copy(local).applyMatrix4(matrix);
          if (this.collider.raycast(this.origin, sunDirection, this.options.maxRayM) !== null) {
            blocked += 1;
          }
        }
      }
      const target = sunUp ? blocked / this.localSamples.length : 1;
      this.coverage[i] = target;
      const spring = this.springs[i] as SpringState;
      if (this.initialised) {
        stepCriticalSpring(spring, target, this.options.responseOmega, dt);
      } else {
        spring.x = target;
        spring.v = 0;
      }
      this.values[i] = clamp(spring.x, 0, 1);
    }
    this.initialised = true;
    return this.values;
  }
}

/**
 * Oriented boxes covering a structure that spans the track between two chainages (a platform canopy,
 * a deck passing overhead, an underpass), split into ≤ `segmentM` pieces that follow the curve.
 */
export function trackSpanOccluders(
  track: SmoothTrack,
  spec: {
    readonly id: string;
    readonly kind: SunOccluderKind;
    readonly fromM: number;
    readonly toM: number;
    /** Underside and top heights above rail top. */
    readonly bottomAboveRailM: number;
    readonly topAboveRailM: number;
    readonly widthM: number;
    /** Lateral centre offset (+ right). */
    readonly offsetM?: number;
    readonly segmentM?: number;
  },
): SunOccluder[] {
  const seg = spec.segmentM ?? 20;
  const pieces = Math.max(1, Math.ceil((spec.toM - spec.fromM) / seg));
  const len = (spec.toM - spec.fromM) / pieces;
  const sample = createTrackSample();
  const out: SunOccluder[] = [];
  const m = new Matrix4();
  for (let i = 0; i < pieces; i += 1) {
    const s = spec.fromM + (i + 0.5) * len;
    track.sample(s, sample);
    const t = new Vector3(sample.hx, 0, sample.hz);
    const up = new Vector3(0, 1, 0);
    const r = new Vector3().crossVectors(t, up);
    m.makeBasis(t, up, r);
    const centre = new Vector3(
      sample.x,
      sample.y + (spec.bottomAboveRailM + spec.topAboveRailM) / 2,
      sample.z,
    ).addScaledVector(r, spec.offsetM ?? 0);
    out.push({
      id: `${spec.id}#${i}`,
      kind: spec.kind,
      center: centre,
      // Slight overlap between pieces so curved spans have no light leaks at the joints.
      halfSize: new Vector3(
        len / 2 + 0.25,
        (spec.topAboveRailM - spec.bottomAboveRailM) / 2,
        spec.widthM / 2,
      ),
      quaternion: new Quaternion().setFromRotationMatrix(m),
    });
  }
  return out;
}

// --- Shader integration -------------------------------------------------------------------------

export interface SunOcclusionUniforms {
  readonly uSunOcclusion: { value: Float32Array };
}

/** Shared uniform block: point every car material at the tracker's `values`. */
export function createSunOcclusionUniforms(tracker?: SunOcclusionTracker): SunOcclusionUniforms {
  return {
    uSunOcclusion: { value: tracker ? tracker.values : new Float32Array(RAIL_V4_MAX_CARS) },
  };
}

export const RAIL_V4_SUN_GLSL = /* glsl */ `
uniform float uSunOcclusion[${RAIL_V4_MAX_CARS}];
uniform int uRailV4CarIndex;
float railV4SunVisibility() {
  return 1.0 - clamp(uSunOcclusion[uRailV4CarIndex], 0.0, 1.0);
}
`;

const DIRECTIONAL_HOOKS = [
  'getDirectionalLightInfo( directionalLight, directLight );',
  'getSunLightInfo( sunLight, directLight );',
] as const;

export class SunOcclusionShaderError extends Error {
  override readonly name = 'SunOcclusionShaderError';
}

/** The lights chunk with every directional/sun light scaled by the car's sun visibility. */
export function patchedLightsFragmentBegin(
  chunk: string = ShaderChunk.lights_fragment_begin,
): string {
  if (!chunk.includes(DIRECTIONAL_HOOKS[0])) {
    throw new SunOcclusionShaderError(
      'three.js lights_fragment_begin no longer contains the directional light hook; update rail-v4.',
    );
  }
  let out = chunk;
  for (const hook of DIRECTIONAL_HOOKS) {
    out = out.split(hook).join(`${hook}\n\t\tdirectLight.color *= railV4SunVisibility();`);
  }
  return out;
}

/**
 * Patches a car material (exterior body, glass, interior) so its direct sun follows
 * `uSunOcclusion[carIndex]`. All cars share one compiled program; only the index uniform differs.
 */
export function applyRailV4SunOcclusion(
  material: Material,
  uniforms: SunOcclusionUniforms,
  carIndex: number,
): void {
  if (!(Number.isInteger(carIndex) && carIndex >= 0 && carIndex < RAIL_V4_MAX_CARS)) {
    throw new RangeError(`carIndex must be 0…${RAIL_V4_MAX_CARS - 1}.`);
  }
  const lights = patchedLightsFragmentBegin();
  const carIndexUniform = { value: carIndex };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSunOcclusion = uniforms.uSunOcclusion;
    shader.uniforms.uRailV4CarIndex = carIndexUniform;
    if (!shader.fragmentShader.includes('#include <lights_fragment_begin>')) {
      throw new SunOcclusionShaderError(`${material.type} has no lit fragment stage to patch.`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${RAIL_V4_SUN_GLSL}`)
      .replace('#include <lights_fragment_begin>', lights);
  };
  material.customProgramCacheKey = () => 'rail-v4-sun-occlusion';
  material.needsUpdate = true;
}
