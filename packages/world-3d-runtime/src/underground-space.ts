import type { CameraCollider } from '@senkiro/world-3d-motion';
import type * as THREE from 'three';
import type { SceneryProbe } from './camera-director.ts';
import { PLATFORM_HEIGHT_M } from './platform-plan.ts';
import {
  type CrossSection,
  platformExtent,
  type StationSpan,
  type TunnelSpan,
  type UndergroundPlan,
} from './underground-plan.ts';

const STEP_M = 4;
const FLOOR_V = -0.3;
const BOX_CEILING_V = 4.7;
const STATION_CEILING_V = 5;
/** Between the surface of a platform and the lowest thing on its ceiling. */
const HEADROOM_M = 2.9;
const WALL_M = 2.1;
/** Free width of a bored tube at the height of a train. */
const TUBE_M = 2.1;
/** From here up the eye belongs to the street, whatever runs below it. */
const ABOVE_RAIL_M = 6;
const MARCH_M = 0.3;

interface Place {
  readonly cut: CrossSection;
  readonly u: number;
  readonly v: number;
  /** Metres past the end of the modelled line. */
  readonly beyondM: number;
}

/** The free space of an underground line: what a camera may move through and how it is lit. */
export class UndergroundSpace implements CameraCollider {
  readonly plan: UndergroundPlan;
  readonly #cuts: readonly CrossSection[];
  #hint = 0;

  constructor(plan: UndergroundPlan) {
    this.plan = plan;
    const { fromM, toM } = plan.pair;
    const n = Math.max(1, Math.ceil((toM - fromM) / STEP_M));
    this.#cuts = Array.from({ length: n + 1 }, (_, i) =>
      plan.pair.at(fromM + ((toM - fromM) * i) / n),
    );
  }

  #locate(x: number, y: number, z: number): Place {
    const cuts = this.#cuts;
    const d = (i: number) => {
      const c = cuts[i] as CrossSection;
      return (c.x - x) ** 2 + (c.z - z) ** 2;
    };
    let i = this.#hint;
    let best = d(i);
    if (best > 60 * 60) {
      for (let k = 0; k < cuts.length; k += 1) {
        const dk = d(k);
        if (dk < best) {
          best = dk;
          i = k;
        }
      }
    }
    for (const step of [1, -1]) {
      while (i + step >= 0 && i + step < cuts.length && d(i + step) < best) {
        i += step;
        best = d(i);
      }
    }
    this.#hint = i;
    const near = cuts[i] as CrossSection;
    // Forward is (rz, −rx).
    const along = (x - near.x) * near.rz - (z - near.z) * near.rx;
    const last = i === cuts.length - 1;
    const outside = (i === 0 && along < 0) || (last && along > 0);
    const cut = outside ? near : this.plan.pair.at(near.sM + along);
    return {
      cut,
      u: (x - cut.x) * cut.rx + (z - cut.z) * cut.rz,
      v: y - cut.y,
      beyondM: outside ? Math.abs(along) : 0,
    };
  }

  /** Whether an eye here is under the street, and so in the light of the tunnel. */
  isBelow(eye: THREE.Vector3): boolean {
    return this.#locate(eye.x, eye.y, eye.z).v < ABOVE_RAIL_M;
  }

  /** The station or tunnel this place is in. */
  #span(sM: number): StationSpan | TunnelSpan | null {
    const holds = (s: { readonly fromM: number; readonly toM: number }) =>
      sM >= s.fromM - 0.01 && sM <= s.toM + 0.01;
    return this.plan.stations.find(holds) ?? this.plan.tunnels.find(holds) ?? null;
  }

  isFree(x: number, y: number, z: number): boolean {
    const { cut, u, v, beyondM } = this.#locate(x, y, z);
    const span = beyondM > 0 ? null : this.#span(cut.sM);
    if (!span || v < FLOOR_V) {
      return false;
    }
    if (!('platforms' in span)) {
      if (span.kind === 'box') {
        return v < BOX_CEILING_V && Math.abs(u) < cut.halfM + WALL_M;
      }
      return v < BOX_CEILING_V && Math.abs(Math.abs(u) - cut.halfM) < TUBE_M;
    }
    for (const place of span.platforms) {
      const { nearU, farU } = platformExtent(this.plan.pair, place, cut);
      if (u > Math.min(nearU, farU) && u < Math.max(nearU, farU)) {
        return v > PLATFORM_HEIGHT_M && v < PLATFORM_HEIGHT_M + HEADROOM_M;
      }
    }
    return v < STATION_CEILING_V && Math.abs(u) < cut.halfM + WALL_M;
  }

  raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance: number): number | null {
    const at = (t: number) =>
      this.isFree(
        origin.x + direction.x * t,
        origin.y + direction.y * t,
        origin.z + direction.z * t,
      );
    // A ray that starts in a wall, as on the way from another view, must find its way out.
    let entered = at(0);
    for (let t = MARCH_M; t <= maxDistance; t += MARCH_M) {
      const free = at(t);
      if (!free && entered) {
        let a = t - MARCH_M;
        let b = t;
        for (let i = 0; i < 4; i += 1) {
          const m = (a + b) / 2;
          if (at(m)) {
            a = m;
          } else {
            b = m;
          }
        }
        return a;
      }
      entered ||= free;
    }
    return null;
  }

  /** The same space for the views that look for room around the train. */
  scenery(platformAt: SceneryProbe['platformAt']): SceneryProbe {
    return {
      roofAt: () => Number.POSITIVE_INFINITY,
      solidAt: (x, y, z) => !this.isFree(x, y, z),
      groundAt: () => null,
      platformAt,
    };
  }
}
