import * as THREE from 'three';

export interface ClearcoatPaintOptions {
  /** Strength of the lacquer, 0–1. */
  readonly clearcoat?: number;
  readonly clearcoatRoughness?: number;
}

/**
 * Lacquered (metallic) paint: the same surface under a clear, smooth coat with a reflection of its
 * own. The copy keeps every map and value of the source, which stays untouched.
 */
export function createClearcoatPaint(
  source: THREE.MeshStandardMaterial,
  options: ClearcoatPaintOptions = {},
): THREE.MeshPhysicalMaterial {
  const paint = new THREE.MeshPhysicalMaterial();
  THREE.MeshStandardMaterial.prototype.copy.call(paint, source);
  // Copying a standard material also copies its defines; the coat needs the physical ones.
  paint.defines = { STANDARD: '', PHYSICAL: '' };
  paint.clearcoat = options.clearcoat ?? 0.8;
  paint.clearcoatRoughness = options.clearcoatRoughness ?? 0.08;
  return paint;
}

/** Bare metal carries no lacquer: takes the coat off where a mixed surface is metallic. */
export function keepClearcoatOffMetal(material: THREE.MeshPhysicalMaterial): void {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_physical_fragment>',
      `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
  material.clearcoat *= 1.0 - 0.85 * metalnessFactor;
#endif`,
    );
  };
  material.customProgramCacheKey = () => `${previousKey}|senk-lacquer`;
}
