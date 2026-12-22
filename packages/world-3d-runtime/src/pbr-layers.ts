import type {
  BuildingPbrSetId,
  GpuResourceRegistry,
  RealWorldPbrLibrary,
} from '@senkiro/world-3d-renderer';
import * as THREE from 'three';

/** Turns the photographed river gravel into the grey crushed stone under a railway. */
export const BALLAST_TINT = [0.5, 0.56, 0.64] as const;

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

/**
 * An aerial photo has half a metre per pixel. Near the camera the photographed grit gives the
 * ground its grain; the photo keeps the colour.
 */
export function applyGroundDetail(
  material: THREE.MeshStandardMaterial,
  grit: THREE.Texture,
  gritSizeM: number,
): void {
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uSenkGrit = { value: grit };
    shader.uniforms.uSenkGritScale = { value: 1 / gritSizeM };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vSenkGround;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSenkGround = uv;');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D uSenkGrit;\nuniform float uSenkGritScale;\nvarying vec2 vSenkGround;',
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
{
  float near = 1.0 - smoothstep(25.0, 140.0, length(vViewPosition));
  vec3 fine = texture2D(uSenkGrit, vSenkGround * uSenkGritScale).rgb;
  vec3 broad = texture2D(uSenkGrit, vSenkGround * uSenkGritScale * 0.13).rgb;
  float grain = dot(fine * 0.65 + broad * 0.35, vec3(0.333)) / 0.24;
  diffuseColor.rgb *= mix(1.0, clamp(grain, 0.35, 1.7), 0.8 * near);
  float grey = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb = max(vec3(0.0), mix(vec3(grey), diffuseColor.rgb, 1.35));
}`,
      );
  };
  material.customProgramCacheKey = () => `${previousKey}|senk-ground-detail`;
}
