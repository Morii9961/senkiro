import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { type SignSurface, signSurface, whenSignFontReady } from '../led-surface.ts';
import { housingMeshes } from './housing.ts';
import type { NameSignLayout } from './layout.ts';
import type { NameSignFields } from './name-sign-fields.ts';
import { contentKey, paintPanel, panelInputs } from './painter.ts';

/** The name board of one platform: drawn once, and again when the web font arrives. */
export class NameSign {
  readonly layout: NameSignLayout;
  readonly #registry: GpuResourceRegistry;
  readonly #surface: SignSurface;
  readonly #plane: THREE.PlaneGeometry;
  readonly #material: THREE.MeshStandardMaterial;
  readonly #housing: () => THREE.Object3D[];
  #disposed = false;

  constructor(
    registry: GpuResourceRegistry,
    layout: NameSignLayout,
    fields: NameSignFields,
    lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ) {
    this.layout = layout;
    this.#registry = registry;
    const { panel } = layout;
    this.#surface = signSurface(panel.px[0], panel.px[1], true);
    const { texture, ctx } = this.#surface;
    registry.trackTexture(texture);
    this.#plane = registry.trackGeometry(new THREE.PlaneGeometry(...layout.sizeM));
    this.#material = lit(
      new THREE.MeshStandardMaterial({
        map: texture,
        emissiveMap: texture,
        emissive: 0xffffff,
        emissiveIntensity: layout.glow,
        roughness: 0.4,
      }),
    );
    this.#housing = housingMeshes(layout.housing, registry, lit);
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

  /** One hanging board with both faces; all copies share the same texture. */
  body(): THREE.Object3D {
    const sign = new THREE.Group();
    sign.name = 'senk-name-sign';
    sign.add(...this.#housing());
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
