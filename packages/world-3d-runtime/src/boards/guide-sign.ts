import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { type SignSurface, signSurface, whenSignFontReady } from '../led-surface.ts';
import type { GuideSignFields } from './guide-sign-fields.ts';
import { housingMeshes } from './housing.ts';
import type { GuideSignLayout } from './layout.ts';
import { createSignFaceMaterial, hangerMeshes } from './name-sign.ts';
import { contentKey, paintPanel, panelInputs } from './painter.ts';

/** Suspended exit and transfer guide board: data-driven, drawn once and refreshed on font load. */
export class GuideSign {
  readonly layout: GuideSignLayout;
  readonly #registry: GpuResourceRegistry;
  readonly #surface: SignSurface;
  readonly #plane: THREE.PlaneGeometry;
  readonly #material: THREE.MeshStandardMaterial;
  readonly #housing: () => THREE.Object3D[];
  readonly #hangers: () => THREE.Object3D[];
  #disposed = false;

  constructor(
    registry: GpuResourceRegistry,
    layout: GuideSignLayout,
    fields: GuideSignFields,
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

  /** One hanging guide board with both faces sharing the same texture. */
  body(): THREE.Object3D {
    const sign = new THREE.Group();
    sign.name = `senk-guide-sign-${this.layout.id}`;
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
