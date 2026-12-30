import type { SmoothTrack } from '@senkiro/world-3d-motion';
import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import type { RailAlignment } from './rail-alignment.ts';

/** A stretch the person has really ridden, as counted from their own journeys. */
export interface RiddenSegment {
  readonly fromAnchorId: string;
  readonly toAnchorId: string;
  readonly rides: number;
}

export interface RiddenSpan {
  readonly trackId: string;
  readonly fromM: number;
  readonly toM: number;
  readonly rides: number;
}

/** Places ridden segments on the track that runs in their direction. Unknown stations are dropped. */
export function placeRiddenSegments(
  alignment: RailAlignment,
  segments: readonly RiddenSegment[],
  tracks?: ReadonlyMap<string, SmoothTrack>,
): RiddenSpan[] {
  const spans: RiddenSpan[] = [];
  for (const seg of segments) {
    if (!(seg.rides > 0)) {
      continue;
    }
    for (const track of alignment.tracks) {
      const from = track.stops.find((s) => s.anchorId === seg.fromAnchorId);
      const to = track.stops.find((s) => s.anchorId === seg.toAnchorId);
      const rail = tracks?.get(track.trackId);
      if (rail?.closed && from && to) {
        // A saved hop across the cut must not light the other eighteen stops.
        const next = track.stops[(track.stops.indexOf(from) + 1) % track.stops.length];
        if (next === to) {
          spans.push({
            trackId: track.trackId,
            fromM: from.chainageM,
            toM: to.chainageM + (to.chainageM < from.chainageM ? rail.lengthM : 0),
            rides: seg.rides,
          });
        }
      } else if (from && to && from.chainageM < to.chainageM) {
        spans.push({
          trackId: track.trackId,
          fromM: from.chainageM,
          toM: to.chainageM,
          rides: seg.rides,
        });
      }
    }
  }
  return spans;
}

/** Light ribbon above the ridden track. With no journeys there is no ribbon. */
export class FootprintLayer {
  readonly group = new THREE.Group();
  readonly #registry: GpuResourceRegistry;
  readonly #tracks: ReadonlyMap<string, SmoothTrack>;
  readonly #material: THREE.MeshBasicMaterial;
  #mesh: THREE.Mesh | null = null;
  #spans: readonly RiddenSpan[] = [];

  constructor(tracks: ReadonlyMap<string, SmoothTrack>, registry: GpuResourceRegistry) {
    this.#registry = registry;
    this.#tracks = tracks;
    this.group.name = 'senk-footprints';
    this.group.visible = false;
    this.#material = registry.trackMaterial(
      new THREE.MeshBasicMaterial({
        name: 'senk-footprint',
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
      }),
    );
  }

  get spans(): readonly RiddenSpan[] {
    return this.#spans;
  }

  set(spans: readonly RiddenSpan[]): void {
    this.#spans = spans;
    this.#clear();
    if (spans.length === 0) {
      return;
    }
    const position: number[] = [];
    const colour: number[] = [];
    const index: number[] = [];
    // Cross-section: a bright core 0.7 m wide inside a 5 m glow.
    const profile = [
      [-2.5, 0],
      [-0.6, 0.35],
      [-0.35, 1],
      [0.35, 1],
      [0.6, 0.35],
      [2.5, 0],
    ] as const;
    for (const span of spans) {
      const track = this.#tracks.get(span.trackId);
      if (!track) {
        continue;
      }
      const strength = 1.1 + 0.75 * Math.log2(1 + span.rides);
      const steps = Math.ceil((span.toM - span.fromM) / 6);
      const base = position.length / 3;
      for (let i = 0; i <= steps; i += 1) {
        const p = track.sample(span.fromM + ((span.toM - span.fromM) * i) / steps);
        const end = Math.min(1, i / 6, (steps - i) / 6);
        for (const [k, a] of profile) {
          position.push(p.x + p.lx * k, p.y + 7.6, p.z + p.lz * k);
          const v = a * strength * end;
          colour.push(1.0 * v, 0.62 * v, 0.2 * v);
        }
        if (i > 0) {
          for (let k = 0; k < profile.length - 1; k += 1) {
            const a = base + (i - 1) * profile.length + k;
            const b = a + profile.length;
            index.push(a, a + 1, b, b, a + 1, b + 1);
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
    g.setIndex(index);
    this.#mesh = new THREE.Mesh(this.#registry.trackGeometry(g), this.#material);
    this.#mesh.renderOrder = 20;
    this.group.add(this.#mesh);
  }

  /** Fades in with the night; by day the ribbon stays faint. */
  setNight(night: number): void {
    this.#material.color.setScalar(0.3 + 1.7 * night);
  }

  #clear(): void {
    if (this.#mesh) {
      this.#mesh.removeFromParent();
      this.#registry.untrackAndDisposeGeometry(this.#mesh.geometry);
      this.#mesh = null;
    }
  }

  dispose(): void {
    this.#clear();
    this.group.removeFromParent();
  }
}
