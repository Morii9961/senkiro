import { MeshoptSimplifier } from 'meshoptimizer/simplifier';

export type Floats = Float32Array<ArrayBuffer>;
export type Indices = Uint32Array<ArrayBuffer>;

/** Triangles of one material in the axes of one node. */
export interface Soup {
  readonly position: Floats;
  readonly normal: Floats;
  /** Only where the material has a picture. */
  readonly uv: Floats | null;
  readonly index: Indices;
}

export async function ready(): Promise<void> {
  await MeshoptSimplifier.ready;
}

export function triangles(s: Soup): number {
  return s.index.length / 3;
}

export function join(parts: readonly Soup[]): Soup {
  const sum = (f: (s: Soup) => number) => parts.reduce((n, p) => n + f(p), 0);
  const vertices = sum((p) => p.position.length / 3);
  const position = new Float32Array(vertices * 3);
  const normal = new Float32Array(vertices * 3);
  const uv = parts.every((p) => p.uv) ? new Float32Array(vertices * 2) : null;
  const index = new Uint32Array(sum((p) => p.index.length));
  let [v, i] = [0, 0];
  for (const p of parts) {
    position.set(p.position, v * 3);
    normal.set(p.normal, v * 3);
    if (uv && p.uv) {
      uv.set(p.uv, v * 2);
    }
    for (let k = 0; k < p.index.length; k += 1) {
      index[i + k] = (p.index[k] as number) + v;
    }
    v += p.position.length / 3;
    i += p.index.length;
  }
  return { position, normal, uv, index };
}

/** Column-major 4x4 without scale or shear. */
export function move(s: Soup, m: readonly number[]): Soup {
  const at = (k: number) => m[k] as number;
  const turn = (from: Float32Array, shift: number) => {
    const out = new Float32Array(from.length);
    for (let i = 0; i < from.length; i += 3) {
      const [x, y, z] = [from[i] as number, from[i + 1] as number, from[i + 2] as number];
      for (let k = 0; k < 3; k += 1) {
        out[i + k] = at(k) * x + at(4 + k) * y + at(8 + k) * z + shift * at(12 + k);
      }
    }
    return out;
  };
  return { ...s, position: turn(s.position, 1), normal: turn(s.normal, 0) };
}

/**
 * Moves a surface towards the long axis of the car, 2 m above the rails. Normals would not do:
 * two-sided sheets of the originals may point inwards. `at` is where the node stands.
 */
export function sink(s: Soup, m: number, at: readonly number[]): Soup {
  const position = Float32Array.from(s.position);
  for (let i = 0; i < position.length; i += 3) {
    const y = (position[i + 1] as number) + (at[1] as number) - 2;
    const z = (position[i + 2] as number) + (at[2] as number);
    const k = m / Math.max(Math.hypot(y, z), m);
    position[i + 1] = (position[i + 1] as number) - y * k;
    position[i + 2] = (position[i + 2] as number) - z * k;
  }
  return { ...s, position };
}

/** Drops vertices no triangle uses. */
export function compact(s: Soup): Soup {
  const [map, count] = MeshoptSimplifier.compactMesh(s.index);
  const take = (from: Float32Array, size: number) => {
    const out = new Float32Array(count * size);
    map.forEach((to, i) => {
      if (to < count) {
        out.set(from.subarray(i * size, (i + 1) * size), to * size);
      }
    });
    return out;
  };
  // compactMesh rewrites the indices it is given.
  return {
    position: take(s.position, 3),
    normal: take(s.normal, 3),
    uv: s.uv && take(s.uv, 2),
    index: s.index,
  };
}

export interface SimplifyOptions {
  readonly errorM: number;
  /** Loose parts smaller than this disappear; 0 keeps them all. */
  readonly pruneM: number;
  /** Metres of error a full turn of the normal, or one tile of the picture, stands for. */
  readonly normalWeightM: number;
  readonly uvWeightM: number;
}

export function simplify(s: Soup, o: SimplifyOptions): Soup {
  if (s.index.length === 0) {
    return s;
  }
  const sharp = o.normalWeightM > 0;
  let welded = weld(o.pruneM > 0 ? prune(s, o.pruneM) : s, sharp);
  if (welded.index.length === 0) {
    return welded;
  }
  welded = compact(welded);
  const size = 3 + (welded.uv ? 2 : 0);
  const count = welded.position.length / 3;
  const attributes = new Float32Array(count * size);
  for (let i = 0; i < count; i += 1) {
    attributes.set(welded.normal.subarray(i * 3, i * 3 + 3), i * size);
    if (welded.uv) {
      attributes.set(welded.uv.subarray(i * 2, i * 2 + 2), i * size + 3);
    }
  }
  const weights = [o.normalWeightM, o.normalWeightM, o.normalWeightM];
  if (welded.uv) {
    weights.push(o.uvWeightM, o.uvWeightM);
  }
  const [index] = MeshoptSimplifier.simplifyWithAttributes(
    welded.index,
    welded.position,
    3,
    attributes,
    size,
    weights,
    null,
    0,
    o.errorM,
    ['ErrorAbsolute', 'Permissive', ...(o.pruneM > 0 ? (['Prune'] as const) : [])],
  );
  const out = compact({ ...welded, index: index.slice() });
  return sharp ? out : crease(out, 40);
}

/** Drops loose parts whose box is shorter than `sizeM`; parts that share a corner are one. */
function prune(s: Soup, sizeM: number): Soup {
  const { map, kept } = number({ ...s, uv: null }, false);
  const parent = Uint32Array.from(kept, (_, i) => i);
  const find = (i: number): number => {
    let at = i;
    while (parent[at] !== at) {
      parent[at] = parent[parent[at] as number] as number;
      at = parent[at] as number;
    }
    return at;
  };
  const corner = (i: number) => map[s.index[i] as number] as number;
  for (let i = 0; i < s.index.length; i += 3) {
    const a = find(corner(i));
    parent[find(corner(i + 1))] = a;
    parent[find(corner(i + 2))] = a;
  }
  const low = new Float32Array(kept.length * 3).fill(Number.POSITIVE_INFINITY);
  const high = new Float32Array(kept.length * 3).fill(Number.NEGATIVE_INFINITY);
  kept.forEach((vertex, i) => {
    const root = find(i) * 3;
    for (let k = 0; k < 3; k += 1) {
      const v = s.position[vertex * 3 + k] as number;
      low[root + k] = Math.min(low[root + k] as number, v);
      high[root + k] = Math.max(high[root + k] as number, v);
    }
  });
  const large = (i: number) => {
    const root = find(corner(i - (i % 3))) * 3;
    const [x, y, z] = [0, 1, 2].map((k) => (high[root + k] as number) - (low[root + k] as number));
    return Math.hypot(x as number, y as number, z as number) >= sizeM;
  };
  return { ...s, index: s.index.filter((_, i) => large(i)) };
}

/** Numbers equal vertices alike; without `sharp` the normals do not count. */
function number(s: Soup, sharp: boolean): { map: Uint32Array; kept: number[] } {
  const count = s.position.length / 3;
  const width = 3 + (sharp ? 3 : 0) + (s.uv ? 2 : 0);
  const keys = new Int32Array(count * width);
  for (let i = 0; i < count; i += 1) {
    let k = i * width;
    for (let j = 0; j < 3; j += 1) {
      keys[k++] = Math.round((s.position[i * 3 + j] as number) * 2e4);
    }
    for (let j = 0; sharp && j < 3; j += 1) {
      keys[k++] = Math.round((s.normal[i * 3 + j] as number) * 60);
    }
    for (let j = 0; s.uv && j < 2; j += 1) {
      keys[k++] = Math.round((s.uv[i * 2 + j] as number) * 8192);
    }
  }
  // Open addressing; a slot holds the new number of a vertex plus one.
  let slots = 16;
  while (slots < count * 2) {
    slots *= 2;
  }
  const table = new Uint32Array(slots);
  const map = new Uint32Array(count);
  const kept: number[] = [];
  for (let i = 0; i < count; i += 1) {
    let hash = 0;
    for (let k = 0; k < width; k += 1) {
      hash = Math.imul(hash ^ (keys[i * width + k] as number), 0x9e3779b1);
      hash ^= hash >>> 15;
    }
    let slot = (hash >>> 0) & (slots - 1);
    for (;;) {
      const found = table[slot] as number;
      if (found === 0) {
        kept.push(i);
        table[slot] = kept.length;
        map[i] = kept.length - 1;
        break;
      }
      const other = kept[found - 1] as number;
      let k = 0;
      while (k < width && keys[i * width + k] === keys[other * width + k]) {
        k += 1;
      }
      if (k === width) {
        map[i] = found - 1;
        break;
      }
      slot = (slot + 1) & (slots - 1);
    }
  }
  return { map, kept };
}

/** Joins equal vertices; without `sharp` the normals are made anew later. */
function weld(s: Soup, sharp: boolean): Soup {
  const { map, kept } = number(s, sharp);
  const take = (from: Float32Array, size: number) => {
    const out = new Float32Array(kept.length * size);
    kept.forEach((i, to) => {
      out.set(from.subarray(i * size, (i + 1) * size), to * size);
    });
    return out;
  };
  const index: number[] = [];
  for (let i = 0; i < s.index.length; i += 3) {
    const a = map[s.index[i] as number] as number;
    const b = map[s.index[i + 1] as number] as number;
    const c = map[s.index[i + 2] as number] as number;
    if (a !== b && b !== c && c !== a) {
      index.push(a, b, c);
    }
  }
  return {
    position: take(s.position, 3),
    normal: take(s.normal, 3),
    uv: s.uv && take(s.uv, 2),
    index: Uint32Array.from(index),
  };
}

/** New normals: smooth across edges flatter than `degrees`, hard across the others. */
export function crease(s: Soup, degrees: number): Soup {
  const n = s.index.length / 3;
  const face = new Float32Array(n * 3);
  const around = new Map<number, number[]>();
  for (let t = 0; t < n; t += 1) {
    face.set(cross(s, t), t * 3);
    for (let k = 0; k < 3; k += 1) {
      const v = s.index[t * 3 + k] as number;
      const list = around.get(v);
      if (list) {
        list.push(t);
      } else {
        around.set(v, [t]);
      }
    }
  }
  const limit = Math.cos((degrees * Math.PI) / 180);
  const position = new Float32Array(n * 9);
  const normal = new Float32Array(n * 9);
  const uv = s.uv && new Float32Array(n * 6);
  for (let t = 0; t < n; t += 1) {
    const own = face.subarray(t * 3, t * 3 + 3);
    const ownLength = Math.hypot(...own) || 1;
    for (let k = 0; k < 3; k += 1) {
      const v = s.index[t * 3 + k] as number;
      const sum = [0, 0, 0];
      for (const other of around.get(v) ?? []) {
        const f = face.subarray(other * 3, other * 3 + 3);
        const dot =
          (own[0] as number) * (f[0] as number) +
          (own[1] as number) * (f[1] as number) +
          (own[2] as number) * (f[2] as number);
        if (other === t || dot >= limit * ownLength * Math.hypot(...f)) {
          sum.forEach((_, j) => {
            sum[j] = (sum[j] as number) + (f[j] as number);
          });
        }
      }
      const length = Math.hypot(...sum) || 1;
      const to = t * 9 + k * 3;
      position.set(s.position.subarray(v * 3, v * 3 + 3), to);
      normal.set(
        sum.map((x) => x / length),
        to,
      );
      if (uv && s.uv) {
        uv.set(s.uv.subarray(v * 2, v * 2 + 2), t * 6 + k * 2);
      }
    }
  }
  return weld(
    { position, normal, uv, index: Uint32Array.from({ length: n * 3 }, (_, i) => i) },
    true,
  );
}

/** Normal of a triangle, as long as twice its area. */
function cross(s: Soup, t: number): [number, number, number] {
  const p = (k: number, j: number) => s.position[(s.index[t * 3 + k] as number) * 3 + j] as number;
  const [ax, ay, az] = [p(1, 0) - p(0, 0), p(1, 1) - p(0, 1), p(1, 2) - p(0, 2)];
  const [bx, by, bz] = [p(2, 0) - p(0, 0), p(2, 1) - p(0, 1), p(2, 2) - p(0, 2)];
  return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
}

export function areaM2(s: Soup): number {
  let sum = 0;
  for (let t = 0; t < s.index.length / 3; t += 1) {
    sum += Math.hypot(...cross(s, t)) / 2;
  }
  return sum;
}

export interface Seen extends Soup {
  /** Hides what is behind it. */
  readonly solid: boolean;
}

/**
 * Marks the triangles an eye outside the car can see. Every direction gets one depth picture;
 * a triangle counts when any of its cells, or its middle, lies in front in any of them.
 */
export function visible(parts: readonly Seen[], cellM: number): Uint8Array[] {
  const flags = parts.map((p) => new Uint8Array(p.index.length / 3));
  for (const elevation of [-25, 0, 12, 35, 90]) {
    const steps = elevation === 90 ? 1 : 12;
    for (let a = 0; a < steps; a += 1) {
      look(parts, flags, ((a + 0.5) / steps) * 2 * Math.PI, (elevation * Math.PI) / 180, cellM);
    }
  }
  return flags;
}

export function keepOnly(s: Soup, flags: Uint8Array): Soup {
  return compact({ ...s, index: s.index.filter((_, k) => flags[Math.floor(k / 3)] === 1) });
}

function look(
  parts: readonly Seen[],
  flags: readonly Uint8Array[],
  azimuth: number,
  elevation: number,
  cellM: number,
): void {
  const [ca, sa] = [Math.cos(azimuth), Math.sin(azimuth)];
  const [ce, se] = [Math.cos(elevation), Math.sin(elevation)];
  // Towards the eye, to its right, and up.
  const d = [ce * ca, se, ce * sa] as const;
  const r = [-sa, 0, ca] as const;
  const u = [-se * ca, ce, -se * sa] as const;
  const bounds = [Infinity, Infinity, -Infinity, -Infinity] as [number, number, number, number];
  const flat = parts.map(({ position }) => {
    const out = new Float32Array(position.length);
    for (let i = 0; i < position.length; i += 3) {
      const [x, y, z] = [
        position[i] as number,
        position[i + 1] as number,
        position[i + 2] as number,
      ];
      const px = (x * r[0] + y * r[1] + z * r[2]) / cellM;
      const py = (x * u[0] + y * u[1] + z * u[2]) / cellM;
      out[i] = px;
      out[i + 1] = py;
      out[i + 2] = x * d[0] + y * d[1] + z * d[2];
      bounds[0] = Math.min(bounds[0], px);
      bounds[1] = Math.min(bounds[1], py);
      bounds[2] = Math.max(bounds[2], px);
      bounds[3] = Math.max(bounds[3], py);
    }
    return out;
  });
  const [x0, y0] = [Math.floor(bounds[0]) - 1, Math.floor(bounds[1]) - 1];
  const width = Math.ceil(bounds[2]) - x0 + 2;
  const height = Math.ceil(bounds[3]) - y0 + 2;
  const depth = new Float32Array(width * height).fill(-Infinity);
  parts.forEach((p, i) => {
    if (p.solid) {
      eachCell(p, flat[i] as Float32Array, x0, y0, width, (_, cell, z) => {
        if (z > (depth[cell] as number)) {
          depth[cell] = z;
        }
        return false;
      });
    }
  });
  parts.forEach((p, i) => {
    const flag = flags[i] as Uint8Array;
    const f = flat[i] as Float32Array;
    eachCell(
      p,
      f,
      x0,
      y0,
      width,
      (t, cell, z, slack) => {
        if (z + slack >= (depth[cell] as number)) {
          flag[t] = 1;
        }
        return flag[t] === 1;
      },
      flag,
    );
  });
}

/** Cells whose middle a triangle covers, then its own middle for the ones that slip between. */
function eachCell(
  p: Soup,
  f: Float32Array,
  x0: number,
  y0: number,
  width: number,
  visit: (triangle: number, cell: number, depth: number, slack: number) => boolean,
  done?: Uint8Array,
): void {
  const { index } = p;
  for (let t = 0; t < index.length / 3; t += 1) {
    if (done?.[t] === 1) {
      continue;
    }
    const a = (index[t * 3] as number) * 3;
    const b = (index[t * 3 + 1] as number) * 3;
    const c = (index[t * 3 + 2] as number) * 3;
    const ax = (f[a] as number) - x0;
    const ay = (f[a + 1] as number) - y0;
    const az = f[a + 2] as number;
    const bx = (f[b] as number) - x0;
    const by = (f[b + 1] as number) - y0;
    const bz = f[b + 2] as number;
    const cx = (f[c] as number) - x0;
    const cy = (f[c + 1] as number) - y0;
    const cz = f[c + 2] as number;
    if (done) {
      const cell = Math.floor((ay + by + cy) / 3) * width + Math.floor((ax + bx + cx) / 3);
      if (visit(t, cell, (az + bz + cz) / 3, 0.02)) {
        continue;
      }
    }
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-9) {
      continue;
    }
    // Depth from cell to cell; a slanted triangle needs more slack.
    const dzx = ((bz - az) * (cy - ay) - (cz - az) * (by - ay)) / area;
    const dzy = ((cz - az) * (bx - ax) - (bz - az) * (cx - ax)) / area;
    const slack = 0.004 + Math.min(0.03, Math.abs(dzx) + Math.abs(dzy));
    const bottom = Math.floor(Math.max(ay, by, cy) - 0.5);
    let seen = false;
    for (let y = Math.ceil(Math.min(ay, by, cy) - 0.5); y <= bottom && !seen; y += 1) {
      const py = y + 0.5;
      let left = Number.POSITIVE_INFINITY;
      let right = Number.NEGATIVE_INFINITY;
      for (let e = 0; e < 3; e += 1) {
        const ex = e === 0 ? ax : e === 1 ? bx : cx;
        const ey = e === 0 ? ay : e === 1 ? by : cy;
        const gx = e === 0 ? bx : e === 1 ? cx : ax;
        const gy = e === 0 ? by : e === 1 ? cy : ay;
        if (ey !== gy && py >= Math.min(ey, gy) && py <= Math.max(ey, gy)) {
          const x = ex + ((py - ey) / (gy - ey)) * (gx - ex);
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      }
      const last = Math.floor(right - 0.5);
      for (let x = Math.ceil(left - 0.5); x <= last; x += 1) {
        if (visit(t, y * width + x, az + (x + 0.5 - ax) * dzx + (py - ay) * dzy, slack)) {
          seen = true;
          break;
        }
      }
    }
  }
}
