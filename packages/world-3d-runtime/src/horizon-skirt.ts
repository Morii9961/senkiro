import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { SKY_LAYER } from './reflection-buffers.ts';
import { applyWorldLighting, type WorldLightingContext } from './world-lighting.ts';

/** A tile of the pack in scene metres; `groundM` is its lowest ground. */
export interface SkirtTile {
  readonly minX: number;
  readonly minZ: number;
  readonly sizeM: number;
  readonly groundM: number;
}

export interface SkirtRing {
  /** Reach outside the pack, in metres. */
  readonly toM: number;
  readonly cellM: number;
  readonly heightM: number;
}

/** Where the skirt has become the colour of the horizon. It ends inside the sky dome. */
const FADE_FROM_M = 3200;
const FADE_TO_M = 7600;
const REACH_M = 8200;
/** The skirt's ground lies a little lower, so it never shows through the surveyed one. */
const BELOW_GROUND_M = 1.2;
const RINGS: readonly SkirtRing[] = [
  { toM: 420, cellM: 34, heightM: 13 },
  { toM: 1700, cellM: 62, heightM: 17 },
  { toM: 5600, cellM: 210, heightM: 21 },
];

const hash = (x: number, y: number, k: number): number => {
  const s = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Ground outside the pack follows its nearest tiles and levels out with distance. */
export function skirtGround(tiles: readonly SkirtTile[]): (x: number, z: number) => number {
  const mean = tiles.reduce((s, t) => s + t.groundM, 0) / Math.max(1, tiles.length);
  return (x, z) => {
    let sum = 0;
    let weight = 0;
    let nearest = Number.POSITIVE_INFINITY;
    for (const t of tiles) {
      const dx = x - (t.minX + t.sizeM / 2);
      const dz = z - (t.minZ + t.sizeM / 2);
      const d2 = dx * dx + dz * dz;
      const w = 1 / (d2 * d2 + 1e8);
      sum += w * t.groundM;
      weight += w;
      nearest = Math.min(nearest, d2);
    }
    const level = Math.min(1, Math.sqrt(nearest) / 2500);
    return (weight > 0 ? sum / weight : mean) * (1 - level) + mean * level - BELOW_GROUND_M;
  };
}

/** Metres from a point to the closest tile; 0 inside the pack. */
export function distanceToPack(tiles: readonly SkirtTile[], x: number, z: number): number {
  let best = Number.POSITIVE_INFINITY;
  for (const t of tiles) {
    const dx = Math.max(t.minX - x, 0, x - (t.minX + t.sizeM));
    const dz = Math.max(t.minZ - z, 0, z - (t.minZ + t.sizeM));
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

export interface SkirtBlock {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly depth: number;
  readonly height: number;
  readonly yaw: number;
  readonly shade: number;
}

/**
 * Plain blocks standing in for the city beyond the pack. They are not real buildings and carry no
 * data: only the grain of a built-up horizon, the same on every visit.
 */
export function planSkirtBlocks(tiles: readonly SkirtTile[]): SkirtBlock[] {
  const minX = Math.min(...tiles.map((t) => t.minX));
  const minZ = Math.min(...tiles.map((t) => t.minZ));
  const maxX = Math.max(...tiles.map((t) => t.minX + t.sizeM));
  const maxZ = Math.max(...tiles.map((t) => t.minZ + t.sizeM));
  const blocks: SkirtBlock[] = [];
  let fromM = 0;
  RINGS.forEach((ring, k) => {
    const { cellM, toM } = ring;
    for (let i = Math.floor((minX - toM) / cellM); i * cellM < maxX + toM; i += 1) {
      for (let j = Math.floor((minZ - toM) / cellM); j * cellM < maxZ + toM; j += 1) {
        const x = (i + 0.5 + (hash(i, j, k) - 0.5) * 0.24) * cellM;
        const z = (j + 0.5 + (hash(i, j, k + 10) - 0.5) * 0.24) * cellM;
        const d = distanceToPack(tiles, x, z);
        // Streets, yards and parks stay open.
        if (d <= Math.max(fromM, cellM * 0.62) || d > toM || hash(i, j, k + 20) < 0.2) {
          continue;
        }
        const tall = hash(i, j, k + 30);
        const cluster = hash(Math.floor((i * cellM) / 900), Math.floor((j * cellM) / 900), 5);
        blocks.push({
          x,
          z,
          width: cellM * (0.42 + 0.3 * hash(i, j, k + 40)),
          depth: cellM * (0.42 + 0.3 * hash(i, j, k + 50)),
          height: ring.heightM * (0.45 + 0.9 * tall + (tall > 0.93 ? 2.6 * cluster : 0)),
          yaw: (hash(Math.floor((i * cellM) / 300), Math.floor((j * cellM) / 300), 7) - 0.5) * 0.9,
          shade: 0.55 + 0.6 * hash(i, j, k + 60),
        });
      }
    }
    fromM = toM;
  });
  return blocks;
}

function groundGeometry(tiles: readonly SkirtTile[]): THREE.BufferGeometry {
  const size = tiles[0]?.sizeM ?? 256;
  const lines = (from: number, to: number): number[] => {
    const at: number[] = [];
    for (let v = from; v <= to + 1; v += size) {
      at.push(v);
    }
    let step = size;
    let lo = from;
    let hi = to;
    while (hi - to < REACH_M) {
      step *= 1.3;
      lo -= step;
      hi += step;
      at.unshift(lo);
      at.push(hi);
    }
    return at;
  };
  const xs = lines(
    Math.min(...tiles.map((t) => t.minX)),
    Math.max(...tiles.map((t) => t.minX + t.sizeM)),
  );
  const zs = lines(
    Math.min(...tiles.map((t) => t.minZ)),
    Math.max(...tiles.map((t) => t.minZ + t.sizeM)),
  );
  const height = skirtGround(tiles);
  const position: number[] = [];
  const index: number[] = [];
  for (const z of zs) {
    for (const x of xs) {
      position.push(x, height(x, z), z);
    }
  }
  for (let j = 0; j + 1 < zs.length; j += 1) {
    for (let i = 0; i + 1 < xs.length; i += 1) {
      const cx = ((xs[i] as number) + (xs[i + 1] as number)) / 2;
      const cz = ((zs[j] as number) + (zs[j + 1] as number)) / 2;
      if (distanceToPack(tiles, cx, cz) > 0) {
        const a = j * xs.length + i;
        index.push(a, a + xs.length, a + 1, a + 1, a + xs.length, a + xs.length + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Fades into the horizon with distance; walls show a share of lit windows after dark. */
function skirtMaterial(name: string, color: number, windows: boolean): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ name, color, roughness: 0.95, metalness: 0 });
  material.customProgramCacheKey = () => `senk-skirt-${windows}`;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <emissivemap_fragment>',
        windows
          ? `#include <emissivemap_fragment>
{
  vec3 skirtN = inverseTransformDirection(normal, viewMatrix);
  if (abs(skirtN.y) < 0.5) {
    float along = dot(vSenkLightWorldPos.xz, vec2(-skirtN.z, skirtN.x));
    vec2 metres = vec2(along, vSenkLightWorldPos.y);
    float pixel = max(length(dFdx(metres)), length(dFdy(metres)));
    vec2 cell = floor(metres / vec2(3.2, 3.4));
    vec2 q = fract(metres / vec2(3.2, 3.4));
    float r = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
    float pane = step(0.2, q.x) * step(q.x, 0.8) * step(0.3, q.y) * step(q.y, 0.75);
    float near = 1.0 - smoothstep(0.8, 2.6, pixel);
    diffuseColor.rgb *= mix(0.86, mix(1.0, 0.35, pane), near);
    vec3 lamp = mix(vec3(1.0, 0.54, 0.22), vec3(1.0, 0.7, 0.41), step(0.5, fract(r * 7.0)));
    // From afar single windows melt into the mean of the wall, too faint to colour the night air.
    totalEmissiveRadiance += mix(vec3(0.0052, 0.0044, 0.0046), lamp * (step(r, 0.3) * pane * 0.27), near)
      * uSenkNight;
  }
}`
          : '#include <emissivemap_fragment>',
      )
      .replace(
        '#include <tonemapping_fragment>',
        `{
  vec3 skirtTo = vSenkLightWorldPos - cameraPosition;
  float skirtFade = smoothstep(${FADE_FROM_M.toFixed(1)}, ${FADE_TO_M.toFixed(1)}, length(skirtTo.xz));
  vec3 skirtSun = normalize(uAerialSunDir);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, senkSkyHorizon(normalize(skirtTo), skirtSun), skirtFade);
}
#include <tonemapping_fragment>`,
      );
  };
  return material;
}

/** Low, plain surroundings that carry the ground on to the horizon where the pack ends. */
export class HorizonSkirt {
  readonly group = new THREE.Group();
  readonly #registry: GpuResourceRegistry;
  readonly #blocks: THREE.InstancedMesh;

  constructor(
    tiles: readonly SkirtTile[],
    registry: GpuResourceRegistry,
    lighting: WorldLightingContext,
  ) {
    this.#registry = registry;
    this.group.name = 'senk-horizon-skirt';
    const ground = skirtMaterial('senk-skirt-ground', 0x57564f, false);
    const walls = skirtMaterial('senk-skirt-blocks', 0xa29d94, true);
    for (const m of [ground, walls]) {
      applyWorldLighting(m, lighting, null);
      registry.trackMaterial(m);
    }
    const floor = new THREE.Mesh(registry.trackGeometry(groundGeometry(tiles)), ground);
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    // Nobody sees the underside.
    box.setIndex(Array.from(box.getIndex()?.array ?? []).filter((_, i) => i < 18 || i >= 24));
    const plan = planSkirtBlocks(tiles);
    const height = skirtGround(tiles);
    const blocks = new THREE.InstancedMesh(registry.trackGeometry(box), walls, plan.length);
    const m = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const color = new THREE.Color();
    plan.forEach((b, i) => {
      m.compose(
        new THREE.Vector3(b.x, height(b.x, b.z) - 1, b.z),
        turn.setFromAxisAngle(up, b.yaw),
        new THREE.Vector3(b.width, b.height + 1, b.depth),
      );
      blocks.setMatrixAt(i, m);
      blocks.setColorAt(i, color.setScalar(b.shade));
    });
    this.#blocks = blocks;
    for (const mesh of [floor, blocks]) {
      mesh.frustumCulled = false;
      // Out of the reflection buffers: nothing near enough to mirror stands out here.
      mesh.layers.set(SKY_LAYER);
      this.group.add(mesh);
    }
  }

  dispose(): void {
    this.group.removeFromParent();
    this.#blocks.dispose();
    for (const o of this.group.children) {
      const mesh = o as THREE.Mesh;
      this.#registry.untrackAndDisposeGeometry(mesh.geometry);
      this.#registry.untrackAndDisposeMaterial(mesh.material as THREE.Material);
    }
  }
}
