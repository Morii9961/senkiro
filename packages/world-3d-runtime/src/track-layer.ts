import {
  buildTrackCorridor,
  type SmoothTrack,
  type TrackCorridor,
  type TrackMaterialSlot,
} from '@senkiro/world-3d-motion';
import type { GpuResourceRegistry, RealWorldPbrLibrary } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { CORRIDOR_CLEARANCE_M, type CorridorEnvelope } from './corridor-envelope.ts';
import type { RoofHeightField } from './height-field.ts';
import { BALLAST_TINT, layerMaterial } from './pbr-layers.ts';
import type { AlignmentTrack } from './rail-alignment.ts';
import {
  applyWorldLighting,
  type SwitchableGi,
  type WorldLightingContext,
} from './world-lighting.ts';

const SECTION_M = 500;
const DECK_HALF_WIDTH_M = 2.75;
const DECK_TOP_V = -0.6;

export interface TrackLayerTrack {
  readonly spec: AlignmentTrack;
  readonly track: SmoothTrack;
}

export interface TrackLayerOptions {
  readonly tracks: readonly TrackLayerTrack[];
  readonly library: RealWorldPbrLibrary;
  readonly registry: GpuResourceRegistry;
  readonly lighting: WorldLightingContext;
  readonly gi: SwitchableGi;
  readonly envelope: CorridorEnvelope;
  /** Underground corridors supply their own swept trackway/tunnel geometry. */
  readonly underground?: boolean;
}

export class RibbonBuilder {
  readonly #p: number[] = [];
  readonly #uv: number[] = [];
  readonly #i: number[] = [];

  /** Quad a-b-c-d, clockwise seen from its front. */
  quad(a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3): void {
    const base = this.#p.length / 3;
    const w = a.distanceTo(b);
    const h = a.distanceTo(d);
    for (const [v, x, y] of [
      [a, 0, 0],
      [b, w, 0],
      [c, w, h],
      [d, 0, h],
    ] as const) {
      this.#p.push(v.x, v.y, v.z);
      this.#uv.push(x, y);
    }
    this.#i.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }

  get empty(): boolean {
    return this.#i.length === 0;
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.#p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.#uv, 2));
    g.setIndex(this.#i);
    g.computeVertexNormals();
    return g;
  }
}

/** Interpolates the alignment's ground heights along the smoothed track. */
export function groundAlong(spec: AlignmentTrack, lengthM: number): (s: number) => number {
  const at: number[] = [0];
  for (let i = 1; i < spec.points.length; i += 1) {
    const [ae, an] = spec.points[i - 1] as readonly [number, number, number];
    const [be, bn] = spec.points[i] as readonly [number, number, number];
    at.push((at[i - 1] as number) + Math.hypot(be - ae, bn - an));
  }
  const scale = lengthM / (at.at(-1) as number);
  return (s) => {
    const target = s / scale;
    let hi = 1;
    while (hi < at.length - 1 && (at[hi] as number) < target) {
      hi += 1;
    }
    const a = at[hi - 1] as number;
    const b = at[hi] as number;
    const t = b > a ? Math.min(1, Math.max(0, (target - a) / (b - a))) : 0;
    const ga = spec.groundM[hi - 1] as number;
    return ga + ((spec.groundM[hi] as number) - ga) * t;
  };
}

/** Rails, sleepers, ballast, bridges, overhead line and the structures that carry the line. */
export class TrackLayer {
  readonly group = new THREE.Group();
  readonly corridors: readonly TrackCorridor[];
  readonly #o: TrackLayerOptions;
  readonly #concrete: THREE.MeshStandardMaterial;
  readonly #portalMaterial: THREE.MeshStandardMaterial;
  #hall: THREE.Mesh | null = null;
  #portals: THREE.Mesh | null = null;
  #hallTiles = -1;

  constructor(options: TrackLayerOptions) {
    this.#o = options;
    this.group.name = 'senk-track';
    const { library, registry, lighting, gi } = options;
    const lit = <T extends THREE.Material>(m: T): T => {
      applyWorldLighting(m, lighting, gi.uniforms);
      return registry.trackMaterial(m);
    };
    const ground = library.groundSets;
    this.#concrete = lit(layerMaterial(library, 'wall_concrete', registry));
    const portal = layerMaterial(library, 'wall_concrete', registry);
    portal.color.setRGB(0.72, 0.74, 0.76);
    // Seen from both ends of the opening, so which way a face winds does not matter.
    portal.side = THREE.DoubleSide;
    this.#portalMaterial = lit(portal);
    const brushed = ground.metal_plate_brushed;
    const materials: Record<TrackMaterialSlot, THREE.Material> = {
      rail_steel: lit(
        new THREE.MeshStandardMaterial({
          name: 'senk-rail',
          color: 0x8d8780,
          metalness: 0.92,
          roughness: 0.34,
        }),
      ),
      sleeper_concrete: this.#concrete,
      fastener_steel: lit(
        new THREE.MeshStandardMaterial({ color: 0x4d443c, metalness: 0.7, roughness: 0.6 }),
      ),
      ballast: lit(
        new THREE.MeshStandardMaterial({
          name: 'senk-ballast',
          color: new THREE.Color(...BALLAST_TINT),
          map: ground.gravel_ballast.diffuseMap,
          normalMap: ground.gravel_ballast.normalMap,
          roughnessMap: ground.gravel_ballast.roughnessMap,
          roughness: 0.98,
        }),
      ),
      viaduct_concrete: this.#concrete,
      catenary_wire: lit(
        new THREE.MeshStandardMaterial({ color: 0x3a2f28, metalness: 0.8, roughness: 0.5 }),
      ),
      catenary_steel: lit(
        new THREE.MeshStandardMaterial({
          name: 'senk-mast',
          normalMap: brushed.normalMap,
          normalScale: new THREE.Vector2(0.15, 0.15),
          color: 0x8f9698,
          metalness: 0.35,
          roughness: 0.58,
        }),
      ),
    };

    const corridors: TrackCorridor[] = [];
    if (!options.underground) {
      for (const { spec, track } of options.tracks) {
        const sections = Math.max(1, Math.round(track.lengthM / SECTION_M));
        for (let i = 0; i < sections; i += 1) {
          const from = (track.lengthM * i) / sections;
          const to = (track.lengthM * (i + 1)) / sections;
          const corridor = buildTrackCorridor(track, {
            materials,
            fromM: from,
            toM: to,
            piers: false,
            structures: spec.structures.flatMap((s) => {
              const a = Math.max(from, s.fromM);
              const b = Math.min(to, s.toM);
              return b - a > 1
                ? [{ kind: 'viaduct' as const, fromM: a, toM: b, sourceId: s.sourceId }]
                : [];
            }),
          });
          corridor.group.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              registry.trackGeometry(o.geometry);
              o.receiveShadow = true;
              o.castShadow = o !== corridor.ballast && o !== corridor.fasteners;
            }
            if (o instanceof THREE.InstancedMesh) {
              registry.trackDisposable(o);
            }
          });
          if (corridor.catenary) {
            this.#clearPoles(corridor.catenary.poles, corridor.catenary.beams);
          }
          registry.trackDisposable(corridor);
          corridors.push(corridor);
          this.group.add(corridor.group);
        }
        this.#addSubstructure(spec, track);
      }
    }
    this.corridors = corridors;
  }

  /**
   * Portal masts are placed per track: drop those on a platform or in a neighbouring track. Poles
   * come in pairs, one pair to a beam; a beam that lost both would hang in the air, so it goes too.
   */
  #clearPoles(poles: THREE.InstancedMesh, beams: THREE.InstancedMesh): void {
    const m = new THREE.Matrix4();
    const none = new THREE.Matrix4().makeScale(0, 0, 0);
    const origin = new THREE.Vector3();
    poles.updateWorldMatrix(true, false);
    const standing = new Uint8Array(beams.count);
    for (let i = 0; i < poles.count; i += 1) {
      poles.getMatrixAt(i, m);
      origin.setFromMatrixPosition(m).applyMatrix4(poles.matrixWorld);
      if (this.#o.envelope.contains(origin.x, origin.z)) {
        poles.setMatrixAt(i, none);
      } else {
        standing[i >> 1] = 1;
      }
    }
    for (let i = 0; i < beams.count; i += 1) {
      if (!standing[i]) {
        beams.setMatrixAt(i, none);
      }
    }
    poles.instanceMatrix.needsUpdate = true;
    beams.instanceMatrix.needsUpdate = true;
  }

  /** Retaining walls and deck where the rail runs above the bare-earth terrain. */
  #addSubstructure(spec: AlignmentTrack, track: SmoothTrack): void {
    const groundAt = groundAlong(spec, track.lengthM);
    const open = (s: number) => spec.structures.some((b) => s > b.fromM && s < b.toM);
    const edge = (s: number, side: 1 | -1, y: number): THREE.Vector3 => {
      const p = track.sample(s);
      const k = side * DECK_HALF_WIDTH_M;
      return new THREE.Vector3(p.x + p.lx * k, y, p.z + p.lz * k);
    };
    for (let from = 0; from < track.lengthM; from += SECTION_M) {
      const out = new RibbonBuilder();
      const end = Math.min(track.lengthM, from + SECTION_M);
      for (let s = from; s < end - 0.5; s += 5) {
        const e = Math.min(end, s + 5);
        if (open((s + e) / 2)) {
          continue;
        }
        const y0 = track.sample(s).y + DECK_TOP_V;
        const y1 = track.sample(e).y + DECK_TOP_V;
        const g0 = groundAt(s);
        const g1 = groundAt(e);
        if (y0 - g0 < 0.15 && y1 - g1 < 0.15) {
          continue;
        }
        const b0 = Math.min(y0, g0) - 1.5;
        const b1 = Math.min(y1, g1) - 1.5;
        out.quad(edge(s, 1, b0), edge(e, 1, b1), edge(e, 1, y1), edge(s, 1, y0));
        out.quad(edge(e, -1, b1), edge(s, -1, b0), edge(s, -1, y0), edge(e, -1, y1));
        out.quad(edge(s, 1, y0), edge(e, 1, y1), edge(e, -1, y1), edge(s, -1, y0));
      }
      if (!out.empty) {
        const mesh = new THREE.Mesh(this.#o.registry.trackGeometry(out.build()), this.#concrete);
        mesh.name = `senk-substructure-${spec.trackId}-${from}`;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        this.group.add(mesh);
      }
    }
  }

  /**
   * Ceiling and side walls of the openings cut through buildings above the line. Rebuilt when the
   * set of loaded roofs changes.
   */
  updateHalls(
    roofs: RoofHeightField,
    envelope: CorridorEnvelope,
    halfWidth: (trackId: string, side: 'left' | 'right', s: number) => number,
  ): void {
    if (this.#o.underground || roofs.size === this.#hallTiles) {
      return;
    }
    this.#hallTiles = roofs.size;
    if (this.#hall) {
      this.#hall.removeFromParent();
      this.#o.registry.untrackAndDisposeGeometry(this.#hall.geometry);
      this.#hall = null;
    }
    if (this.#portals) {
      this.#portals.removeFromParent();
      this.#o.registry.untrackAndDisposeGeometry(this.#portals.geometry);
      this.#portals = null;
    }
    const out = new RibbonBuilder();
    const frame = new RibbonBuilder();
    const step = 3;
    for (const { spec, track } of this.#o.tracks) {
      /** Ends of the opening in the section before this one; `null` in the open. */
      let before: { from: number; to: number; ceiling: number } | null = null;
      for (let s = 0; s < track.lengthM - step; s += step) {
        const a = track.sample(s);
        const b = track.sample(s + step);
        const ceiling = Math.min(a.y, b.y) + CORRIDOR_CLEARANCE_M;
        const covered = (k: number) => {
          const x = a.x + a.lx * k;
          const z = a.z + a.lz * k;
          const roof = roofs.roofAt(x, z);
          return roof !== null && roof > ceiling + 0.3 && (roofs.overTrack?.(x, z) ?? true);
        };
        const left = halfWidth(spec.trackId, 'left', s + step / 2);
        const right = -halfWidth(spec.trackId, 'right', s + step / 2);
        const at = (p: typeof a, k: number, y: number) =>
          new THREE.Vector3(p.x + p.lx * k, y, p.z + p.lz * k);
        // Strips about 3 m wide, so a building over half the line covers half the line.
        const strips = Math.max(1, Math.round((left - right) / 3));
        let from = Number.POSITIVE_INFINITY;
        let to = Number.NEGATIVE_INFINITY;
        for (let i = 0; i < strips; i += 1) {
          const k0 = right + ((left - right) * i) / strips;
          const k1 = right + ((left - right) * (i + 1)) / strips;
          if (covered((k0 + k1) / 2)) {
            from = Math.min(from, k0);
            to = Math.max(to, k1);
            out.quad(
              at(a, k0, ceiling),
              at(b, k0, ceiling),
              at(b, k1, ceiling),
              at(a, k1, ceiling),
            );
          }
        }
        const now = to > from ? { from, to, ceiling } : null;
        if ((now === null) !== (before === null)) {
          const mouth = (now ?? before) as { from: number; to: number; ceiling: number };
          this.#addPortal(frame, a, mouth, now ? -1 : 1);
        }
        before = now;
        for (const [k, sign] of [
          [left, 1],
          [right, -1],
        ] as const) {
          const beyond = k + sign * 0.8;
          const x = a.x + a.lx * beyond;
          const z = a.z + a.lz * beyond;
          if (!covered(beyond) || envelope.contains(x, z)) {
            continue;
          }
          const foot = Math.min(a.y, b.y) - 1.4;
          if (sign > 0) {
            out.quad(at(b, k, foot), at(a, k, foot), at(a, k, ceiling), at(b, k, ceiling));
          } else {
            out.quad(at(a, k, foot), at(b, k, foot), at(b, k, ceiling), at(a, k, ceiling));
          }
        }
      }
    }
    if (!out.empty) {
      this.#hall = new THREE.Mesh(this.#o.registry.trackGeometry(out.build()), this.#concrete);
      this.#hall.name = 'senk-over-track-hall';
      this.#hall.receiveShadow = true;
      this.group.add(this.#hall);
    }
    if (!frame.empty) {
      this.#portals = new THREE.Mesh(
        this.#o.registry.trackGeometry(frame.build()),
        this.#portalMaterial,
      );
      this.#portals.name = 'senk-over-track-portals';
      this.#portals.castShadow = true;
      this.#portals.receiveShadow = true;
      this.group.add(this.#portals);
    }
  }

  /**
   * The surround where a building is opened for the line: a deep lintel, two jambs and a steel
   * edge, set just outside the cut so that no ragged wall end shows.
   */
  #addPortal(
    out: RibbonBuilder,
    at: { x: number; y: number; z: number; hx: number; hz: number; lx: number; lz: number },
    mouth: { readonly from: number; readonly to: number; readonly ceiling: number },
    outward: 1 | -1,
  ): void {
    const box = (k0: number, k1: number, y0: number, y1: number, d0: number, d1: number) => {
      const p = (k: number, y: number, d: number) =>
        new THREE.Vector3(
          at.x + at.lx * k + at.hx * d * outward,
          y,
          at.z + at.lz * k + at.hz * d * outward,
        );
      const c = (i: number) => p(i & 1 ? k1 : k0, i & 2 ? y1 : y0, i & 4 ? d1 : d0);
      for (const [q, r, s, t] of [
        [0, 1, 3, 2],
        [5, 4, 6, 7],
        [4, 0, 2, 6],
        [1, 5, 7, 3],
        [2, 3, 7, 6],
        [4, 5, 1, 0],
      ] as const) {
        out.quad(c(q), c(r), c(s), c(t));
      }
    };
    const { from, to, ceiling } = mouth;
    const foot = at.y - 1.4;
    box(from - 0.5, to + 0.5, ceiling - 0.1, ceiling + 1.5, -1.6, 0.35);
    box(from - 0.5, to + 0.5, ceiling - 0.22, ceiling - 0.1, -0.1, 0.42);
    const clear = (k: number) => !this.#o.envelope.contains(at.x + at.lx * k, at.z + at.lz * k);
    if (clear(from - 0.35)) {
      box(from - 0.6, from - 0.05, foot, ceiling, -1.6, 0.35);
    }
    if (clear(to + 0.35)) {
      box(to + 0.05, to + 0.6, foot, ceiling, -1.6, 0.35);
    }
  }

  dispose(): void {
    for (const c of this.corridors) {
      this.#o.registry.untrackAndDispose(c);
    }
    this.group.removeFromParent();
  }
}
