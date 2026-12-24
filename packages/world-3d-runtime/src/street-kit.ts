import type { GpuResourceRegistry } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small deterministic generator, so the same tree model is built on every machine. */
function sequence(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Crown of a 7 m street tree: separate leaf clusters on a set of branch ends, with normals that
 * point out of the crown so it shades as one volume. Positions come from the map; the species does
 * not, so one neutral broadleaf shape stands for all of them.
 */
export function treeCrownGeometry(
  leaves: number,
  leafSizeM: number,
  seed = 7,
): THREE.BufferGeometry {
  const rnd = sequence(seed);
  const lobes = Array.from({ length: 11 }, (_, i) => {
    const a = i * 2.399963;
    const ring = i === 0 ? 0 : 0.55 + 0.75 * rnd();
    return {
      c: new THREE.Vector3(Math.cos(a) * ring * 1.25, 4.3 + 1.9 * rnd(), Math.sin(a) * ring * 1.25),
      r: 0.85 + 0.55 * rnd(),
    };
  });
  const centre = new THREE.Vector3(0, 4.9, 0);
  const position: number[] = [];
  const normal: number[] = [];
  const colour: number[] = [];
  const index: number[] = [];
  const u = new THREE.Vector3();
  const w = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const p = new THREE.Vector3();
  const out = new THREE.Vector3();
  for (let i = 0; i < leaves; i += 1) {
    const lobe = lobes[i % lobes.length] as (typeof lobes)[number];
    const y = 2 * rnd() - 1;
    const a = rnd() * Math.PI * 2;
    const s = Math.sqrt(1 - y * y);
    dir.set(Math.cos(a) * s, y, Math.sin(a) * s);
    p.copy(lobe.c).addScaledVector(dir, lobe.r * (0.72 + 0.32 * rnd()));
    out.copy(p).sub(centre).normalize().lerp(dir, 0.45).normalize();
    u.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5)
      .cross(dir)
      .normalize();
    w.crossVectors(dir, u)
      .addScaledVector(dir, rnd() - 0.5)
      .normalize();
    const size = leafSizeM * (0.7 + 0.6 * rnd());
    const base = position.length / 3;
    for (const [su, sw] of [
      [-0.5, 0],
      [0, -0.32],
      [0.5, 0],
      [0, 0.32],
    ] as const) {
      position.push(
        p.x + (u.x * su + w.x * sw) * size,
        p.y + (u.y * su + w.y * sw) * size,
        p.z + (u.z * su + w.z * sw) * size,
      );
      normal.push(out.x, out.y, out.z);
      const shade =
        0.55 + 0.45 * Math.min(1, Math.max(0, (p.y - 3.4) / 3.2)) + 0.18 * (rnd() - 0.5);
      colour.push(0.075 * shade, 0.135 * shade, 0.034 * shade);
    }
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  return g;
}

export function treeTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const trunk = new THREE.CylinderGeometry(0.09, 0.15, 3.7, 8, 1, true);
  trunk.translate(0, 1.85, 0);
  parts.push(trunk);
  for (let i = 0; i < 5; i += 1) {
    const branch = new THREE.CylinderGeometry(0.025, 0.06, 1.9, 5, 1, true);
    branch.translate(0, 0.95, 0);
    branch.rotateZ(0.55 + 0.08 * i);
    branch.rotateY(i * 2.399963);
    branch.translate(0, 3.1 + 0.12 * i, 0);
    parts.push(branch);
  }
  return mergeAndFree(parts);
}

function mergeAndFree(parts: readonly THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries([...parts]);
  for (const p of parts) {
    p.dispose();
  }
  return merged;
}

const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
};
const tube = (r: number, h: number, x: number, y: number, z: number) => {
  const g = new THREE.CylinderGeometry(r, r, h, 12);
  g.translate(x, y + h / 2, z);
  return g;
};

export interface StreetModel {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.MeshStandardMaterial;
}

/**
 * Plain metal and timber street furniture for the mapped kinds that have no modelled asset. Kinds
 * whose look cannot be known from the map (advertising, notice boards) are left out, not guessed.
 */
export function buildStreetKit(
  registry: GpuResourceRegistry,
): Readonly<Record<string, readonly StreetModel[]>> {
  const metal = registry.trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x6d7275, metalness: 0.75, roughness: 0.46 }),
  );
  const dark = registry.trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x23282b, metalness: 0.5, roughness: 0.55 }),
  );
  const timber = registry.trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0x7c5b3d, metalness: 0, roughness: 0.78 }),
  );
  const red = registry.trackMaterial(
    new THREE.MeshStandardMaterial({ color: 0xb3221c, metalness: 0.1, roughness: 0.38 }),
  );
  const own = (parts: THREE.BufferGeometry[]) => registry.trackGeometry(mergeAndFree(parts));
  return {
    bench: [
      {
        geometry: own([
          box(1.6, 0.04, 0.13, 0, 0.43, -0.15),
          box(1.6, 0.04, 0.13, 0, 0.43, 0),
          box(1.6, 0.04, 0.13, 0, 0.43, 0.15),
          box(1.6, 0.12, 0.03, 0, 0.72, -0.24),
        ]),
        material: timber,
      },
      {
        geometry: own([
          box(0.05, 0.43, 0.42, -0.62, 0.215, 0),
          box(0.05, 0.43, 0.42, 0.62, 0.215, 0),
        ]),
        material: dark,
      },
    ],
    post_box: [
      {
        geometry: own([box(0.48, 0.85, 0.42, 0, 0.98, 0), box(0.52, 0.05, 0.46, 0, 1.43, 0)]),
        material: red,
      },
      {
        geometry: own([box(0.36, 0.55, 0.3, 0, 0.275, 0), box(0.36, 0.03, 0.03, 0, 1.22, 0.22)]),
        material: dark,
      },
    ],
    pole: [{ geometry: own([tube(0.055, 3.2, 0, 0, 0)]), material: metal }],
    bus_stop: [
      { geometry: own([tube(0.03, 2.3, 0, 0, 0), tube(0.2, 0.09, 0, 0, 0)]), material: metal },
      { geometry: own([box(0.46, 0.62, 0.05, 0, 1.55, 0)]), material: dark },
    ],
    bicycle_parking: [
      {
        geometry: own(
          [-1.2, -0.6, 0, 0.6, 1.2].map((x) => {
            const hoop = new THREE.TorusGeometry(0.34, 0.022, 8, 18, Math.PI);
            hoop.rotateY(Math.PI / 2);
            hoop.translate(x, 0.42, 0);
            return hoop;
          }),
        ),
        material: metal,
      },
    ],
    traffic_signal: [
      {
        geometry: own([tube(0.09, 5.6, 0, 0, 0), box(2.1, 0.07, 0.07, 1.05, 5.35, 0)]),
        material: metal,
      },
      { geometry: own([box(1.15, 0.36, 0.14, 1.7, 5.3, 0.06)]), material: dark },
    ],
  };
}
