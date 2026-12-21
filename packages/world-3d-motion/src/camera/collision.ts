/**
 * Camera collision queries. The camera system only needs "distance to the first surface along a
 * ray"; anything that can answer that (analytic boxes for platforms/viaducts/buildings, a three.js
 * raycast over loaded tiles, a BVH from the renderer) plugs in through `CameraCollider`.
 *
 * Rays that start inside a solid are ignored for that solid, so a follow target sitting inside a
 * station box or tunnel volume never collapses the chase camera onto itself.
 */

import { type Object3D, Quaternion, Raycaster, Vector3 } from 'three';

export interface CameraCollider {
  /** Distance along the unit `direction` to the first entry hit within `maxDistance`, else null. */
  raycast(origin: Vector3, direction: Vector3, maxDistance: number): number | null;
}

export interface OrientedBox {
  readonly center: Vector3;
  readonly halfSize: Vector3;
  /** Box orientation in the scene; identity (axis-aligned) when omitted. */
  readonly quaternion?: Quaternion;
}

interface PreparedBox {
  readonly center: Vector3;
  readonly halfSize: Vector3;
  readonly inverse: Quaternion;
  readonly radius: number;
}

/** Analytic ray–OBB slab collider; cheap enough for per-frame camera sweeps over hundreds of boxes. */
export class BoxCollider implements CameraCollider {
  private readonly boxes: PreparedBox[] = [];
  private readonly o = new Vector3();
  private readonly d = new Vector3();

  constructor(boxes: readonly OrientedBox[] = []) {
    for (const b of boxes) {
      this.add(b);
    }
  }

  add(box: OrientedBox): void {
    this.boxes.push({
      center: box.center.clone(),
      halfSize: box.halfSize.clone(),
      inverse: (box.quaternion ?? new Quaternion()).clone().invert(),
      radius: box.halfSize.length(),
    });
  }

  get size(): number {
    return this.boxes.length;
  }

  raycast(origin: Vector3, direction: Vector3, maxDistance: number): number | null {
    let best: number | null = null;
    for (const box of this.boxes) {
      // Broad phase: skip boxes whose bounding sphere the segment cannot reach.
      const cx = box.center.x - origin.x;
      const cy = box.center.y - origin.y;
      const cz = box.center.z - origin.z;
      const along = cx * direction.x + cy * direction.y + cz * direction.z;
      const perp2 = cx * cx + cy * cy + cz * cz - along * along;
      if (perp2 > box.radius * box.radius || along < -box.radius) {
        continue;
      }
      if (along - box.radius > maxDistance) {
        continue;
      }
      const o = this.o.copy(origin).sub(box.center).applyQuaternion(box.inverse);
      const d = this.d.copy(direction).applyQuaternion(box.inverse);
      let tmin = Number.NEGATIVE_INFINITY;
      let tmax = Number.POSITIVE_INFINITY;
      let miss = false;
      for (const axis of ['x', 'y', 'z'] as const) {
        const h = box.halfSize[axis];
        const oa = o[axis];
        const da = d[axis];
        if (Math.abs(da) < 1e-15) {
          if (oa < -h || oa > h) {
            miss = true;
            break;
          }
          continue;
        }
        let t1 = (-h - oa) / da;
        let t2 = (h - oa) / da;
        if (t1 > t2) {
          const t = t1;
          t1 = t2;
          t2 = t;
        }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) {
          miss = true;
          break;
        }
      }
      // Only entry hits in front of the origin count (origins inside a box ignore that box).
      if (miss || tmin < 0 || tmin > maxDistance) {
        continue;
      }
      if (best === null || tmin < best) {
        best = tmin;
      }
    }
    return best;
  }
}

/** Raycasts loaded scene geometry (tiles, station kit GLBs) through three.js. */
export class Object3DCollider implements CameraCollider {
  private readonly raycaster = new Raycaster();
  constructor(private readonly objects: readonly Object3D[]) {}

  raycast(origin: Vector3, direction: Vector3, maxDistance: number): number | null {
    this.raycaster.set(origin, direction);
    this.raycaster.near = 0;
    this.raycaster.far = maxDistance;
    const hits = this.raycaster.intersectObjects([...this.objects], true);
    const first = hits[0];
    return first ? first.distance : null;
  }
}

/** Combines several colliders (nearest hit wins). */
export class CompositeCollider implements CameraCollider {
  constructor(private readonly parts: readonly CameraCollider[]) {}
  raycast(origin: Vector3, direction: Vector3, maxDistance: number): number | null {
    let best: number | null = null;
    for (const p of this.parts) {
      const hit = p.raycast(origin, direction, maxDistance);
      if (hit !== null && (best === null || hit < best)) {
        best = hit;
      }
    }
    return best;
  }
}

const sweepScratch = {
  side: new Vector3(),
  up: new Vector3(),
  origin: new Vector3(),
  worldUp: new Vector3(0, 1, 0),
  worldX: new Vector3(1, 0, 0),
};

/**
 * Capsule-style sweep: the centre ray plus four rays offset by `radius` perpendicular to the
 * direction. Returns the nearest hit distance or null.
 */
export function sweepCast(
  collider: CameraCollider,
  origin: Vector3,
  direction: Vector3,
  maxDistance: number,
  radius: number,
): number | null {
  const { side, up, worldUp, worldX } = sweepScratch;
  side.crossVectors(direction, worldUp);
  if (side.lengthSq() < 1e-12) {
    side.crossVectors(direction, worldX);
  }
  side.normalize();
  up.crossVectors(side, direction).normalize();
  let best = collider.raycast(origin, direction, maxDistance);
  for (const [sx, sy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ] as const) {
    const o = sweepScratch.origin
      .copy(origin)
      .addScaledVector(side, sx * radius)
      .addScaledVector(up, sy * radius);
    const hit = collider.raycast(o, direction, maxDistance);
    if (hit !== null && (best === null || hit < best)) {
      best = hit;
    }
  }
  return best;
}
