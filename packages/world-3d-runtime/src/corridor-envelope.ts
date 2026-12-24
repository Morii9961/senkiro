import type { SmoothTrack } from '@senkiro/world-3d-motion';
import * as THREE from 'three';

/** Free space a track needs above the rail; overhead line equipment ends at about 6.2 m. */
export const CORRIDOR_CLEARANCE_M = 6.6;
/** Half width of plain line: half a car body plus clearance. */
export const PLAIN_HALF_WIDTH_M = 2.9;
const SAMPLE_STEP_M = 2;
const FAR_M = 24;

export interface EnvelopeSpan {
  readonly side: 'left' | 'right';
  readonly fromM: number;
  readonly toM: number;
  /** Distance from the track centre to the outside of the platform. */
  readonly halfWidthM: number;
}

export interface EnvelopeTrack {
  readonly track: SmoothTrack;
  readonly spans: readonly EnvelopeSpan[];
}

interface EnvelopeSample {
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly hx: number;
  readonly hz: number;
  readonly lx: number;
  readonly lz: number;
  readonly left: number;
  readonly right: number;
}

export interface EnvelopeHit {
  /** Negative inside the corridor, positive outside, metres. */
  readonly distanceM: number;
  readonly railY: number;
  /** Unit direction from the nearest track to this side of it. */
  readonly outX: number;
  readonly outZ: number;
}

/**
 * The space the railway really occupies. Building models are closed solids, so a station building
 * over the tracks would otherwise swallow the line; the envelope says where to open it.
 */
export class CorridorEnvelope {
  readonly #cells = new Map<number, EnvelopeSample[]>();
  readonly #cellM = 32;

  constructor(tracks: readonly EnvelopeTrack[]) {
    for (const { track, spans } of tracks) {
      for (let s = 0; s <= track.lengthM; s += SAMPLE_STEP_M) {
        const p = track.sample(s);
        const width = (side: 'left' | 'right') =>
          spans.reduce(
            (w, span) =>
              span.side === side && s >= span.fromM && s <= span.toM
                ? Math.max(w, span.halfWidthM)
                : w,
            PLAIN_HALF_WIDTH_M,
          );
        const sample: EnvelopeSample = {
          x: p.x,
          y: p.y,
          z: p.z,
          hx: p.hx,
          hz: p.hz,
          lx: p.lx,
          lz: p.lz,
          left: width('left'),
          right: width('right'),
        };
        const key = this.#key(Math.floor(p.x / this.#cellM), Math.floor(p.z / this.#cellM));
        const cell = this.#cells.get(key);
        if (cell) {
          cell.push(sample);
        } else {
          this.#cells.set(key, [sample]);
        }
      }
    }
  }

  #key(cx: number, cz: number): number {
    return (cx + 50_000) * 100_000 + (cz + 50_000);
  }

  at(x: number, z: number): EnvelopeHit | null {
    const cx = Math.floor(x / this.#cellM);
    const cz = Math.floor(z / this.#cellM);
    let best = FAR_M;
    let railY = 0;
    let outX = 0;
    let outZ = 0;
    let found = false;
    for (let i = -1; i <= 1; i += 1) {
      for (let j = -1; j <= 1; j += 1) {
        for (const s of this.#cells.get(this.#key(cx + i, cz + j)) ?? []) {
          const dx = x - s.x;
          const dz = z - s.z;
          const along = dx * s.hx + dz * s.hz;
          if (Math.abs(along) > SAMPLE_STEP_M) {
            continue;
          }
          const lateral = dx * s.lx + dz * s.lz;
          const d = lateral >= 0 ? lateral - s.left : -lateral - s.right;
          if (d < best) {
            best = d;
            railY = s.y;
            outX = lateral >= 0 ? s.lx : -s.lx;
            outZ = lateral >= 0 ? s.lz : -s.lz;
            found = true;
          }
        }
      }
    }
    return found ? { distanceM: best, railY, outX, outZ } : null;
  }

  contains(x: number, z: number, marginM = 0): boolean {
    const hit = this.at(x, z);
    return hit !== null && hit.distanceM < -marginM;
  }

  /** Whether any track runs through or beside this square. */
  near(minX: number, minZ: number, sizeM: number): boolean {
    for (let x = minX - this.#cellM; x <= minX + sizeM + this.#cellM; x += this.#cellM) {
      for (let z = minZ - this.#cellM; z <= minZ + sizeM + this.#cellM; z += this.#cellM) {
        if (this.#cells.has(this.#key(Math.floor(x / this.#cellM), Math.floor(z / this.#cellM)))) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * RG half-float map of one tile: signed distance and rail height. `null` when no track is near.
   * Where `opens` says no the map reads "far away", so what stands there is never cut.
   */
  tileMask(
    minX: number,
    minZ: number,
    sizeM: number,
    resolution = 128,
    opens: (x: number, z: number, withinM: number) => boolean = () => true,
  ): THREE.DataTexture | null {
    if (!this.near(minX, minZ, sizeM)) {
      return null;
    }
    const data = new Uint16Array(resolution * resolution * 2);
    let any = false;
    const step = sizeM / resolution;
    for (let j = 0; j < resolution; j += 1) {
      for (let i = 0; i < resolution; i += 1) {
        const x = minX + (i + 0.5) * step;
        const z = minZ + (j + 0.5) * step;
        const hit = this.at(x, z);
        const cut = hit !== null && (hit.distanceM >= 0 || opens(x, z, step));
        const k = (j * resolution + i) * 2;
        any ||= cut && hit.distanceM < 0;
        data[k] = THREE.DataUtils.toHalfFloat(cut ? hit.distanceM : FAR_M);
        data[k + 1] = THREE.DataUtils.toHalfFloat(hit?.railY ?? 0);
      }
    }
    if (!any) {
      return null;
    }
    const texture = new THREE.DataTexture(
      data,
      resolution,
      resolution,
      THREE.RGFormat,
      THREE.HalfFloatType,
    );
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.needsUpdate = true;
    return texture;
  }
}

/** Needs `vWorldPos` and the two corridor uniforms. Every pass that draws a building uses this cut. */
export const CORRIDOR_CUT_GLSL = /* glsl */ `{
  vec2 senkCorridorUv = (vWorldPos.xz - uCorridorBounds.xy) * uCorridorBounds.z;
  vec2 senkCorridor = texture2D(uCorridorMask, clamp(senkCorridorUv, 0.0, 1.0)).rg;
  if (senkCorridor.r < 0.0 && vWorldPos.y < senkCorridor.g + ${CORRIDOR_CLEARANCE_M.toFixed(2)}) {
    discard;
  }
}`;

/**
 * Opens a building material along the corridor. Runs before any shading, so what is cut costs
 * nothing; the hall lining that closes the opening is built by the track layer.
 */
export function applyCorridorOpening(
  material: THREE.Material,
  mask: THREE.Texture,
  minX: number,
  minZ: number,
  sizeM: number,
): void {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  const uniforms = {
    uCorridorMask: { value: mask },
    uCorridorBounds: { value: new THREE.Vector3(minX, minZ, 1 / sizeM) },
  };
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uCorridorMask;\nuniform vec3 uCorridorBounds;',
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>\n${CORRIDOR_CUT_GLSL}`,
      );
  };
  material.customProgramCacheKey = () => `${previousKey}|senk-corridor-opening`;
}
