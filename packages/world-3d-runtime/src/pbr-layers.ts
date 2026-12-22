import type {
  BuildingPbrSetId,
  GpuResourceRegistry,
  RealWorldPbrLibrary,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';

/** One layer of the building texture arrays as an ordinary material (for walls, slabs, curbs). */
export function layerMaterial(
  library: RealWorldPbrLibrary,
  setId: BuildingPbrSetId,
  registry: GpuResourceRegistry,
  options: { readonly metresPerUv?: number; readonly roughness?: number } = {},
): THREE.MeshStandardMaterial {
  const layer = library.buildingLayerIds.indexOf(setId);
  const size = library.buildingLayerPhysicalSizesM[layer];
  if (layer < 0 || !size) {
    throw new RangeError(`The PBR library has no building set ${setId}.`);
  }
  const cut = (array: THREE.DataArrayTexture): THREE.DataTexture => {
    const image = array.image as { data: Uint8Array; width: number; height: number };
    const bytes = image.width * image.height * 4;
    const t = new THREE.DataTexture(
      image.data.subarray(layer * bytes, (layer + 1) * bytes) as Uint8Array<ArrayBuffer>,
      image.width,
      image.height,
      THREE.RGBAFormat,
      THREE.UnsignedByteType,
    );
    t.colorSpace = array.colorSpace;
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = array.anisotropy;
    const scale = options.metresPerUv ?? 1;
    t.repeat.set(scale / size[0], scale / size[1]);
    t.needsUpdate = true;
    return registry.trackTexture(t);
  };
  const material = new THREE.MeshStandardMaterial({
    name: `senk-layer-${setId}`,
    map: cut(library.buildingAlbedoArray),
    normalMap: cut(library.buildingNormalArray),
    roughnessMap: cut(library.buildingRoughnessArray),
    roughness: options.roughness ?? 1,
    metalness: 0,
  });
  return registry.trackMaterial(material);
}

/** Sets the texture scale of the ground sets once; the pack's drape UVs are metres. */
export function scaleGroundSets(library: RealWorldPbrLibrary, anisotropy: number): void {
  for (const set of Object.values(library.groundSets)) {
    for (const t of [set.diffuseMap, set.normalMap, set.roughnessMap]) {
      t.repeat.set(1 / set.physicalSizeM[0], 1 / set.physicalSizeM[1]);
      t.anisotropy = anisotropy;
    }
  }
}
