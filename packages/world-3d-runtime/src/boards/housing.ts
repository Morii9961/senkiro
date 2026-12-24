import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import type { HousingBox } from './layout.ts';

/** Shares geometry and materials between all copies of one housing. */
export function housingMeshes(
  boxes: readonly HousingBox[],
  registry: GpuResourceRegistry,
  lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
): () => THREE.Object3D[] {
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const parts = boxes.map(({ size, at, colour, metalness = 0.5, roughness = 0.5 }) => {
    const key = `${colour}|${metalness}|${roughness}`;
    const material =
      materials.get(key) ??
      lit(new THREE.MeshStandardMaterial({ color: colour, metalness, roughness }));
    materials.set(key, material);
    return { geometry: registry.trackGeometry(new THREE.BoxGeometry(...size)), material, at };
  });
  return () =>
    parts.map(({ geometry, material, at }) => {
      const mesh = new THREE.Mesh(geometry, material);
      mesh.position.set(...at);
      return mesh;
    });
}
