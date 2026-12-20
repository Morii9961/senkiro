/**
 * V2-W1-S3 · "Ride it and it lights up": the user's ridden Tokyo segments as HDR glow ribbons on
 * the cleaned 3D corridors.
 *
 * Input is plain data shaped like `@senkiro/contracts` `RideSegment` rows (as read from
 * `@senkiro/journey-store`); no SQLite / WASM is imported here. Unridden segments stay dark.
 * Brightness is tiered by ride count and scaled by `uNightGlowGain`, which follows the sun
 * altitude: bright at blue hour / night (above the selective-bloom threshold), subdued at noon.
 */
import type { RideSegment, SkId } from '@senkiro/contracts';
import { type CleanedCorridor, sampleCorridor } from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';

import { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { GpuResourceCounts } from '../types.ts';

/** Structural subset of `RideSegment`; `rideId` lets repeated rows of one ride count once. */
export type FootprintRideInput = Pick<RideSegment, 'segmentId'> &
  Partial<Pick<RideSegment, 'rideId' | 'direction'>>;

export interface VisitedSegmentTally {
  readonly segmentId: SkId<'segment'>;
  readonly rideCount: number;
}

export interface FootprintTier {
  readonly tier: 1 | 2 | 3 | 4;
  readonly minRides: number;
  /** Relative emissive intensity before the night gain. */
  readonly intensity: number;
}

export const FOOTPRINT_TIERS: readonly FootprintTier[] = Object.freeze([
  { tier: 1, minRides: 1, intensity: 0.45 },
  { tier: 2, minRides: 2, intensity: 0.65 },
  { tier: 3, minRides: 5, intensity: 0.85 },
  { tier: 4, minRides: 10, intensity: 1 },
]);

/** Luminance above which the V2 selective HDR bloom picks a pixel up. */
export const FOOTPRINT_BLOOM_THRESHOLD = 1;

export interface NightGlowCurve {
  readonly dayGain: number;
  readonly nightGain: number;
  /** Sun altitude at/above which the ribbons are fully subdued. */
  readonly dayAltitudeDeg: number;
  /** Sun altitude at/below which the ribbons are at full night gain (civil dusk). */
  readonly nightAltitudeDeg: number;
}

export const DEFAULT_NIGHT_GLOW_CURVE: NightGlowCurve = Object.freeze({
  dayGain: 0.12,
  nightGain: 3.2,
  dayAltitudeDeg: 10,
  nightAltitudeDeg: -6,
});

/** Count distinct rides per segment (rows without `rideId` count individually). */
export function tallyRideSegments(
  rides: readonly FootprintRideInput[],
): Map<SkId<'segment'>, number> {
  const ridesBySegment = new Map<SkId<'segment'>, Set<string>>();
  for (const [row, ride] of rides.entries()) {
    const set = ridesBySegment.get(ride.segmentId) ?? new Set<string>();
    set.add(ride.rideId ?? `row:${row}`);
    ridesBySegment.set(ride.segmentId, set);
  }
  return new Map([...ridesBySegment].map(([id, set]) => [id, set.size]));
}

export function footprintTierFor(rideCount: number): FootprintTier | null {
  let found: FootprintTier | null = null;
  for (const tier of FOOTPRINT_TIERS) {
    if (rideCount >= tier.minRides) {
      found = tier;
    }
  }
  return found;
}

export function computeNightGlowGain(
  sunAltitudeDeg: number,
  curve: NightGlowCurve = DEFAULT_NIGHT_GLOW_CURVE,
): number {
  if (!Number.isFinite(sunAltitudeDeg)) {
    throw new RangeError('Invalid sun altitude');
  }
  const span = curve.dayAltitudeDeg - curve.nightAltitudeDeg;
  const u = Math.max(0, Math.min(1, (curve.dayAltitudeDeg - sunAltitudeDeg) / span));
  const t = u * u * (3 - 2 * u);
  return curve.dayGain + (curve.nightGain - curve.dayGain) * t;
}

export interface FootprintLayerOptions {
  readonly widthM?: number;
  readonly liftM?: number;
  readonly sampleStepM?: number;
  /** Linear RGB of the glow (HDR multiplied by intensity × gain). */
  readonly color?: readonly [number, number, number];
  readonly curve?: NightGlowCurve;
}

export interface FootprintUpdateResult {
  readonly added: readonly SkId<'segment'>[];
  readonly removed: readonly SkId<'segment'>[];
  readonly updated: readonly SkId<'segment'>[];
  /** Ridden segments that no cleaned corridor covers: they stay dark (no invented geometry). */
  readonly unmapped: readonly SkId<'segment'>[];
}

interface SegmentRange {
  readonly corridor: CleanedCorridor;
  readonly startArcSM: number;
  readonly endArcSM: number;
}

interface LitSegment {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  rideCount: number;
  tier: FootprintTier;
}

const VERTEX_SHADER = /* glsl */ `
attribute float aEdge;
attribute float aIntensity;
varying float vEdge;
varying float vIntensity;
void main() {
  vEdge = aEdge;
  vIntensity = aIntensity;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FRAGMENT_SHADER = /* glsl */ `
uniform vec3 uColor;
uniform float uNightGlowGain;
varying float vEdge;
varying float vIntensity;
void main() {
  // Bright core with a soft falloff towards the ribbon edges.
  float core = 1.0 - smoothstep(0.15, 1.0, abs(vEdge));
  float glow = pow(core, 1.6);
  gl_FragColor = vec4(uColor * (uNightGlowGain * vIntensity * glow), glow);
}
`;

export class FootprintNightGlowLayer {
  readonly root = new THREE.Group();
  private readonly registry = new GpuResourceRegistry();
  private readonly ranges = new Map<SkId<'segment'>, SegmentRange>();
  private readonly lit = new Map<SkId<'segment'>, LitSegment>();
  private readonly material: THREE.ShaderMaterial;
  private readonly widthM: number;
  private readonly liftM: number;
  private readonly stepM: number;
  private readonly curve: NightGlowCurve;
  private readonly color: readonly [number, number, number];
  private sunAltitudeDeg = 90;
  private disposed = false;

  constructor(corridors: readonly CleanedCorridor[], options: FootprintLayerOptions = {}) {
    this.root.name = 'v2-footprint-night-glow';
    this.widthM = options.widthM ?? 14;
    this.liftM = options.liftM ?? 1.2;
    this.stepM = options.sampleStepM ?? 10;
    this.curve = options.curve ?? DEFAULT_NIGHT_GLOW_CURVE;
    this.color = options.color ?? [1, 0.72, 0.36];
    if (!(this.widthM > 0 && this.stepM > 0 && Number.isFinite(this.liftM))) {
      throw new RangeError('Invalid footprint ribbon dimensions');
    }
    for (const corridor of corridors) {
      for (const leg of corridor.legs) {
        // A segment shared by two corridors (e.g. Yoyogi–Shinjuku) is drawn once.
        if (!this.ranges.has(leg.segmentId)) {
          this.ranges.set(leg.segmentId, {
            corridor,
            startArcSM: leg.startArcSM,
            endArcSM: leg.endArcSM,
          });
        }
      }
    }
    this.material = this.registry.trackMaterial(
      new THREE.ShaderMaterial({
        name: 'footprint-night-glow',
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms: {
          uColor: { value: new THREE.Color(...this.color) },
          uNightGlowGain: { value: computeNightGlowGain(this.sunAltitudeDeg, this.curve) },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
  }

  get mappedSegmentIds(): readonly SkId<'segment'>[] {
    return [...this.ranges.keys()];
  }

  get litSegmentIds(): readonly SkId<'segment'>[] {
    return [...this.lit.keys()];
  }

  get nightGlowGain(): number {
    return this.material.uniforms.uNightGlowGain?.value as number;
  }

  get glowMaterial(): THREE.ShaderMaterial {
    return this.material;
  }

  getSegmentState(segmentId: SkId<'segment'>): { rideCount: number; tier: FootprintTier } | null {
    const entry = this.lit.get(segmentId);
    return entry ? { rideCount: entry.rideCount, tier: entry.tier } : null;
  }

  getSegmentMesh(segmentId: SkId<'segment'>): THREE.Mesh | null {
    return this.lit.get(segmentId)?.mesh ?? null;
  }

  /** Peak emissive luminance of a lit segment at the current sun altitude. */
  peakLuminance(segmentId: SkId<'segment'>): number {
    const entry = this.lit.get(segmentId);
    if (!entry) {
      return 0;
    }
    const [r, g, b] = this.color;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) * entry.tier.intensity * this.nightGlowGain;
  }

  setSunAltitudeDeg(altitudeDeg: number): number {
    this.sunAltitudeDeg = altitudeDeg;
    const gain = computeNightGlowGain(altitudeDeg, this.curve);
    const uniform = this.material.uniforms.uNightGlowGain;
    if (uniform) {
      uniform.value = gain;
    }
    return gain;
  }

  /** Accepts `SolarEphemerisResult` (or anything with `altitudeDeg`). */
  setFromSolar(solar: { readonly altitudeDeg: number }): number {
    return this.setSunAltitudeDeg(solar.altitudeDeg);
  }

  setRides(rides: readonly FootprintRideInput[]): FootprintUpdateResult {
    return this.setTallies(tallyRideSegments(rides));
  }

  /** Diff-update the lit set: add, re-tier in place, or remove and free GPU buffers. */
  setTallies(
    tallies: ReadonlyMap<SkId<'segment'>, number> | readonly VisitedSegmentTally[],
  ): FootprintUpdateResult {
    if (this.disposed) {
      throw new Error('FootprintNightGlowLayer is disposed');
    }
    const next = new Map<SkId<'segment'>, number>(
      tallies instanceof Map
        ? tallies
        : (tallies as readonly VisitedSegmentTally[]).map((t) => [t.segmentId, t.rideCount]),
    );
    const added: SkId<'segment'>[] = [];
    const removed: SkId<'segment'>[] = [];
    const updated: SkId<'segment'>[] = [];
    const unmapped: SkId<'segment'>[] = [];
    for (const [segmentId, entry] of this.lit) {
      const count = next.get(segmentId) ?? 0;
      if (footprintTierFor(count) === null) {
        this.removeSegment(segmentId, entry);
        removed.push(segmentId);
      }
    }
    for (const [segmentId, count] of next) {
      if (!(Number.isInteger(count) && count >= 0)) {
        throw new RangeError(`Invalid ride count for ${segmentId}`);
      }
      const tier = footprintTierFor(count);
      if (tier === null) {
        continue;
      }
      const range = this.ranges.get(segmentId);
      if (!range) {
        unmapped.push(segmentId);
        continue;
      }
      const existing = this.lit.get(segmentId);
      if (existing) {
        if (existing.rideCount !== count) {
          existing.rideCount = count;
          if (existing.tier !== tier) {
            existing.tier = tier;
            const attr = existing.mesh.geometry.getAttribute('aIntensity') as THREE.BufferAttribute;
            (attr.array as Float32Array).fill(tier.intensity);
            attr.needsUpdate = true;
          }
          updated.push(segmentId);
        }
        continue;
      }
      const geometry = this.registry.trackGeometry(this.buildRibbon(range, tier.intensity));
      const mesh = new THREE.Mesh(geometry, this.material);
      mesh.name = `footprint:${segmentId}`;
      mesh.userData.segmentId = segmentId;
      mesh.renderOrder = 10;
      mesh.frustumCulled = true;
      this.root.add(mesh);
      this.lit.set(segmentId, { mesh, rideCount: count, tier });
      added.push(segmentId);
    }
    return { added, removed, updated, unmapped };
  }

  private buildRibbon(range: SegmentRange, intensity: number): THREE.BufferGeometry {
    const length = range.endArcSM - range.startArcSM;
    const steps = Math.max(1, Math.ceil(length / this.stepM));
    const half = this.widthM / 2;
    const vertexCount = (steps + 1) * 2;
    const positions = new Float32Array(vertexCount * 3);
    const edges = new Float32Array(vertexCount);
    const intensities = new Float32Array(vertexCount).fill(intensity);
    const index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const s = sampleCorridor(range.corridor, range.startArcSM + (length * i) / steps);
      // Plan normal pointing to the right of the tangent.
      const nx = -s.tangentZ;
      const nz = s.tangentX;
      for (const [k, side] of [-1, 1].entries()) {
        const v = i * 2 + k;
        positions[v * 3] = s.x + nx * half * side;
        positions[v * 3 + 1] = s.y + this.liftM;
        positions[v * 3 + 2] = s.z + nz * half * side;
        edges[v] = side;
      }
      if (i > 0) {
        const a = (i - 1) * 2;
        index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aEdge', new THREE.BufferAttribute(edges, 1));
    geometry.setAttribute('aIntensity', new THREE.BufferAttribute(intensities, 1));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    return geometry;
  }

  private removeSegment(segmentId: SkId<'segment'>, entry: LitSegment): void {
    entry.mesh.removeFromParent();
    this.registry.untrackAndDisposeGeometry(entry.mesh.geometry);
    this.lit.delete(segmentId);
  }

  getGpuCounts(): GpuResourceCounts {
    return this.registry.getCounts();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    for (const [segmentId, entry] of [...this.lit]) {
      this.removeSegment(segmentId, entry);
    }
    this.root.removeFromParent();
    this.root.clear();
    this.registry.disposeAll();
  }
}
