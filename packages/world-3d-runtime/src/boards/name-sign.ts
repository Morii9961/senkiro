import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { type SignSurface, signSurface, whenSignFontReady } from '../led-surface.ts';
import { housingMeshes } from './housing.ts';
import type { NameSignLayout, SignHanger } from './layout.ts';
import type { NameSignFields } from './name-sign-fields.ts';
import { contentKey, paintPanel, panelInputs } from './painter.ts';

export function createSignFaceMaterial(
  registry: GpuResourceRegistry,
  layout: Pick<NameSignLayout, 'glow' | 'materialMode'>,
  texture: THREE.CanvasTexture,
  lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
): THREE.MeshStandardMaterial {
  if (layout.materialMode === 'backlit-acrylic') {
    return registry.trackMaterial(
      new THREE.MeshStandardMaterial({
        color: 0x000000,
        emissiveMap: texture,
        emissive: 0xffffff,
        emissiveIntensity: layout.glow,
        roughness: 1.0,
        metalness: 0.0,
        envMapIntensity: 0.0,
      }),
    );
  }
  return lit(
    new THREE.MeshStandardMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: 0xffffff,
      emissiveIntensity: layout.glow,
      roughness: 0.4,
    }),
  );
}

export function hangerMeshes(
  hangers: readonly SignHanger[] | undefined,
  registry: GpuResourceRegistry,
  lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
): () => THREE.Object3D[] {
  if (!hangers?.length) {
    return () => [];
  }
  const materials = new Map<string, THREE.MeshStandardMaterial>();
  const parts = hangers.map(
    ({ x, y, radius, height, colour, metalness = 0.72, roughness = 0.35 }) => {
      const key = `${colour}|${metalness}|${roughness}`;
      const material =
        materials.get(key) ??
        lit(new THREE.MeshStandardMaterial({ color: colour, metalness, roughness }));
      materials.set(key, material);
      return {
        geometry: registry.trackGeometry(new THREE.CylinderGeometry(radius, radius, height, 8)),
        material,
        x,
        y,
      };
    },
  );
  return () =>
    parts.map(({ geometry, material, x, y }) => {
      const rod = new THREE.Mesh(geometry, material);
      rod.position.set(x, y, 0);
      return rod;
    });
}

/** The name board of one platform: drawn once, and again when the web font arrives. */
export class NameSign {
  readonly layout: NameSignLayout;
  readonly #registry: GpuResourceRegistry;
  readonly #surface: SignSurface;
  readonly #plane: THREE.PlaneGeometry;
  readonly #material: THREE.MeshStandardMaterial;
  readonly #housing: () => THREE.Object3D[];
  readonly #hangers: () => THREE.Object3D[];
  #disposed = false;

  constructor(
    registry: GpuResourceRegistry,
    layout: NameSignLayout,
    fields: NameSignFields,
    lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
    anisotropy?: number,
  ) {
    this.layout = layout;
    this.#registry = registry;
    const { panel } = layout;
    this.#surface = signSurface(panel.px[0], panel.px[1], true);
    const { texture, ctx } = this.#surface;
    if (anisotropy !== undefined) {
      texture.anisotropy = anisotropy;
    }
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.magFilter = THREE.LinearFilter;
    registry.trackTexture(texture);
    this.#plane = registry.trackGeometry(new THREE.PlaneGeometry(...layout.sizeM));
    this.#material = createSignFaceMaterial(registry, layout, texture, lit);
    this.#housing = housingMeshes(layout.housing, registry, lit);
    this.#hangers = hangerMeshes(layout.hangers, registry, lit);
    const draw = () => {
      if (!this.#disposed) {
        paintPanel(ctx, panel, fields, { language: 'ja', phase: 'idle', elapsedS: 0 });
        texture.needsUpdate = true;
      }
    };
    draw();
    const inputs = panelInputs(panel);
    whenSignFontReady(inputs.literals + contentKey(inputs, fields), draw);
  }

  get faceMaterial(): THREE.MeshStandardMaterial {
    return this.#material;
  }

  setGlow(intensity: number): void {
    this.#material.emissiveIntensity = intensity;
  }

  /** One hanging board with both faces; all copies share the same texture. */
  body(): THREE.Object3D {
    const sign = new THREE.Group();
    sign.name = 'senk-name-sign';
    sign.add(...this.#housing(), ...this.#hangers());
    for (const side of [1, -1]) {
      const face = new THREE.Mesh(this.#plane, this.#material);
      face.rotation.y = side === 1 ? 0 : Math.PI;
      face.position.z = side * this.layout.faceZ;
      sign.add(face);
    }
    return sign;
  }

  dispose(): void {
    this.#disposed = true;
    this.#registry.untrackAndDisposeGeometry(this.#plane);
    this.#registry.untrackAndDisposeTexture(this.#surface.texture);
  }
}
