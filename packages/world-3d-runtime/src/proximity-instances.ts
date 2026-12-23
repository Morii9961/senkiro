import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';

export interface InstancePart {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material;
  readonly castShadow?: boolean;
  /** Render layer; 0 when absent. */
  readonly layer?: number;
  /** Drawn only this close to the eye. */
  readonly maxDistanceM: number;
  /** Drawn only beyond this distance (far level of detail). */
  readonly minDistanceM?: number;
}

/**
 * One model placed many times. Each part is a single instanced draw whose instance list is refilled
 * from what is near the eye, so detail costs nothing where nobody can see it.
 */
export class ProximityInstances {
  readonly group = new THREE.Group();
  readonly #parts: readonly InstancePart[];
  readonly #registry: GpuResourceRegistry;
  readonly #sets = new Map<string, readonly THREE.Matrix4[]>();
  #meshes: THREE.InstancedMesh[] = [];
  #capacity = 0;
  readonly #lastEye = new THREE.Vector3(Number.POSITIVE_INFINITY, 0, 0);
  #dirty = true;
  readonly #refreshM: number;

  constructor(
    name: string,
    parts: readonly InstancePart[],
    registry: GpuResourceRegistry,
    refreshM = 6,
  ) {
    this.group.name = name;
    this.#parts = parts;
    this.#registry = registry;
    this.#refreshM = refreshM;
  }

  get count(): number {
    let n = 0;
    for (const set of this.#sets.values()) {
      n += set.length;
    }
    return n;
  }

  set(key: string, matrices: readonly THREE.Matrix4[]): void {
    this.#sets.set(key, matrices);
    this.#dirty = true;
  }

  delete(key: string): void {
    this.#dirty = this.#sets.delete(key) || this.#dirty;
  }

  *matrices(): IterableIterator<THREE.Matrix4> {
    for (const set of this.#sets.values()) {
      yield* set;
    }
  }

  update(eye: THREE.Vector3): void {
    if (!this.#dirty && eye.distanceTo(this.#lastEye) < this.#refreshM) {
      return;
    }
    this.#dirty = false;
    this.#lastEye.copy(eye);
    const total = this.count;
    if (total > this.#capacity) {
      this.#release();
      this.#capacity = Math.ceil(total * 1.25);
      this.#meshes = this.#parts.map((part) => {
        const mesh = new THREE.InstancedMesh(part.geometry, part.material, this.#capacity);
        mesh.frustumCulled = false;
        mesh.castShadow = part.castShadow ?? false;
        mesh.receiveShadow = true;
        mesh.count = 0;
        mesh.layers.set(part.layer ?? 0);
        this.group.add(mesh);
        this.#registry.trackDisposable(mesh);
        return mesh;
      });
    }
    this.#meshes.forEach((mesh, i) => {
      const part = this.#parts[i] as InstancePart;
      const min = part.minDistanceM ?? 0;
      let n = 0;
      for (const m of this.matrices()) {
        const e = m.elements;
        const d = Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z);
        if (d >= min && d < part.maxDistanceM) {
          mesh.setMatrixAt(n, m);
          n += 1;
        }
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  #release(): void {
    for (const mesh of this.#meshes) {
      mesh.removeFromParent();
      this.#registry.untrackAndDispose(mesh);
    }
    this.#meshes = [];
    this.#capacity = 0;
  }

  dispose(): void {
    this.#release();
    this.#sets.clear();
  }
}
