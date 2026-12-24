import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import {
  applyLedDots,
  type SignSurface,
  signSurface,
  toDiodes,
  whenSignFontReady,
} from '../led-surface.ts';
import { forgetDotGlyphs } from './dot-glyphs.ts';
import type { BoardFields } from './fields.ts';
import type { BoardLayout, PanelKind, PlacedPanel, SignLanguage } from './layout.ts';
import {
  contentKey,
  type PanelInputs,
  paintPanel,
  panelInputs,
  type SignState,
  stateKey,
} from './painter.ts';

interface LivePanel {
  readonly layout: PlacedPanel;
  readonly inputs: PanelInputs;
  readonly surface: SignSurface;
  readonly material: THREE.MeshStandardMaterial;
  readonly plane: THREE.PlaneGeometry;
  contentKey: string;
  drawnKey: string;
}

/** Diodes that are off stay visible as a dull grid, with dark bars between the rows. */
function showUnlitDots(
  material: THREE.MeshStandardMaterial,
  px: readonly [number, number],
  { rowDots, gapDots, unlit }: NonNullable<PlacedPanel['matrix']>,
): void {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    shader.uniforms.uSenkUnlit = { value: new THREE.Color(unlit) };
    shader.uniforms.uSenkMatrix = { value: new THREE.Vector4(...px, rowDots, rowDots + gapDots) };
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform vec3 uSenkUnlit;\nuniform vec4 uSenkMatrix;',
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
{
  vec2 cell = vec2(vEmissiveMapUv.x, 1.0 - vEmissiveMapUv.y) * uSenkMatrix.xy;
  float pitch = max(fwidth(cell.x), fwidth(cell.y));
  float dot = 1.0 - smoothstep(0.3, 0.46, length(fract(cell) - 0.5));
  float grid = mix(0.45 + dot * 0.8, 0.8, smoothstep(0.22, 0.6, pitch));
  diffuseColor.rgb = uSenkUnlit * grid * step(mod(cell.y, uSenkMatrix.w), uSenkMatrix.z);
}`,
      );
  };
  material.customProgramCacheKey = () => `${previousKey}|senk-unlit-dots`;
}

function panelMaterial(panel: PlacedPanel, map: THREE.Texture): THREE.MeshStandardMaterial {
  const name = `senk-board-${panel.id}`;
  if (panel.kind === 'print' || panel.kind === 'lightbox') {
    return new THREE.MeshStandardMaterial({
      name,
      map,
      emissiveMap: map,
      emissive: 0xffffff,
      emissiveIntensity: 0.2,
      metalness: 0.35,
      roughness: 0.42,
    });
  }
  const material = new THREE.MeshStandardMaterial({
    name,
    color: 0x030303,
    emissive: 0xffffff,
    emissiveMap: map,
    roughness: panel.kind === 'led' ? 0.3 : 0.18,
  });
  if (panel.kind === 'led') {
    map.magFilter = THREE.NearestFilter;
    applyLedDots(material, new THREE.Vector2(...panel.px));
    if (panel.matrix) {
      showUnlitDots(material, panel.px, panel.matrix);
    }
  }
  return material;
}

/** One platform's departure board: the panels of an operator's layout, redrawn when they change. */
export class StationBoard {
  readonly layout: BoardLayout;
  readonly #registry: GpuResourceRegistry;
  readonly #panels: readonly LivePanel[];
  readonly #cycleS: number;
  #content: BoardFields;
  #elapsed = 0;
  #fontRevision = 0;
  #redraws = 0;

  constructor(
    registry: GpuResourceRegistry,
    layout: BoardLayout,
    content: BoardFields,
    lit: (material: THREE.MeshStandardMaterial) => THREE.MeshStandardMaterial,
  ) {
    this.#registry = registry;
    this.layout = layout;
    this.#content = content;
    this.#cycleS = layout.languages.reduce((sum, [, s]) => sum + s, 0);
    this.#panels = layout.panels.map((panel) => {
      const surface = signSurface(panel.px[0], panel.px[1], true);
      registry.trackTexture(surface.texture);
      const inputs = panelInputs(panel);
      return {
        layout: panel,
        inputs,
        surface,
        material: lit(panelMaterial(panel, surface.texture)),
        plane: registry.trackGeometry(new THREE.PlaneGeometry(...panel.sizeM)),
        contentKey: contentKey(inputs, content),
        drawnKey: '',
      };
    });
    const glyphs = this.#panels.map((p) => p.inputs.literals + p.contentKey).join('');
    whenSignFontReady([...new Set(glyphs)].join(''), () => {
      forgetDotGlyphs();
      this.#fontRevision += 1;
    });
    this.update(0, content);
  }

  /** Both faces, in the housing's own frame. */
  faces(): THREE.Object3D {
    const root = new THREE.Group();
    root.name = 'senk-station-board';
    for (const turn of [0, Math.PI]) {
      const side = new THREE.Group();
      side.rotation.y = turn;
      for (const { layout, plane, material } of this.#panels) {
        const mesh = new THREE.Mesh(plane, material);
        mesh.position.set(...layout.at);
        mesh.rotation.x = layout.tiltRad ?? 0;
        side.add(mesh);
      }
      root.add(side);
    }
    return root;
  }

  get content(): BoardFields {
    return this.#content;
  }

  /** How often a panel has been drawn, for checks and measurements. */
  get redraws(): number {
    return this.#redraws;
  }

  setGlow(glow: Readonly<Record<PanelKind, number>>): void {
    for (const { layout, material } of this.#panels) {
      material.emissiveIntensity = glow[layout.kind];
    }
  }

  #language(): SignLanguage {
    let at = this.#elapsed % this.#cycleS;
    for (const [language, seconds] of this.layout.languages) {
      if (at < seconds) {
        return language;
      }
      at -= seconds;
    }
    return 'ja';
  }

  /** Costs a few comparisons unless something on the board changes. */
  update(dt: number, content: BoardFields): void {
    this.#elapsed += dt;
    const changed = content !== this.#content;
    this.#content = content;
    const state: SignState = {
      language: this.#language(),
      phase: content.phase,
      elapsedS: this.#elapsed,
    };
    for (const panel of this.#panels) {
      if (changed) {
        panel.contentKey = contentKey(panel.inputs, content);
      }
      const key = `${this.#fontRevision}|${stateKey(panel.inputs, state)}|${panel.contentKey}`;
      if (key !== panel.drawnKey) {
        panel.drawnKey = key;
        this.#redraws += 1;
        paintPanel(panel.surface.ctx, panel.layout, content, state);
        if (panel.layout.kind === 'led') {
          toDiodes(panel.surface);
        }
        panel.surface.texture.needsUpdate = true;
      }
    }
  }

  dispose(): void {
    for (const { plane, surface } of this.#panels) {
      this.#registry.untrackAndDisposeGeometry(plane);
      this.#registry.untrackAndDisposeTexture(surface.texture);
    }
  }
}
