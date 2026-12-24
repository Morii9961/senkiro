import { CORRIDOR_CLEARANCE_M, type CorridorEnvelope } from './corridor-envelope.ts';

/** How one building stands to the railway corridor, measured over its whole footprint. */
export interface BuildingClearance {
  /** Part of the footprint inside the corridor and below the clearance height, m². */
  readonly insideM2: number;
  /** How far the footprint reaches into the corridor, metres. */
  readonly depthM: number;
  /** Footprint outside the corridor on the smaller of its two sides, m². */
  readonly farSideM2: number;
  /** Highest point above the rail beside it, metres. */
  readonly topAboveRailM: number;
}

export type BuildingFate =
  /** Clear of the railway: drawn as surveyed. */
  | 'clear'
  /** Touches the edge of the corridor: drawn whole, never cut. */
  | 'whole'
  /** A station building that really stands over the tracks: opened where the trains run. */
  | 'over_track'
  /** Stands in the way: left out as a whole, never as half a shell. */
  | 'removed';

/** Survey and platform outlines agree to about this much; a wall this far in is not in the way. */
const EDGE_TOLERANCE_M = 0.8;
/** An over-track building needs a real leg on each side and storeys above the clearance. */
const LEG_M2 = 24;
const STOREY_M = 3;

export function buildingFate(c: BuildingClearance): BuildingFate {
  if (c.insideM2 === 0) {
    return 'clear';
  }
  if (c.depthM <= EDGE_TOLERANCE_M) {
    return 'whole';
  }
  return c.farSideM2 >= LEG_M2 && c.topAboveRailM >= CORRIDOR_CLEARANCE_M + STOREY_M
    ? 'over_track'
    : 'removed';
}

export interface TileBuildings {
  readonly positions: Float32Array;
  readonly indices: Uint32Array;
  readonly aBldg: ArrayLike<number>;
  readonly records: { readonly length: number };
}

export interface ClearedBuildings {
  /** What is drawn: every triangle of a building, or none of them. */
  readonly indices: Uint32Array;
  /** One entry per building of the tile. */
  readonly fates: readonly BuildingFate[];
  /** Whether a building over the tracks stands within `withinM` of a scene position. */
  readonly opensAt: (x: number, z: number, withinM: number) => boolean;
}

const SPAN = 4096;
const cellKey = (i: number, j: number) => (j + SPAN) * 2 * SPAN + (i + SPAN);
const cellOf = (key: number): readonly [number, number] => [
  (key % (2 * SPAN)) - SPAN,
  Math.floor(key / (2 * SPAN)) - SPAN,
];

/** One-metre plan cells of every building, from its upward faces. Tile-local, east and north. */
function footprints(b: TileBuildings): Set<number>[] {
  const { positions, indices, aBldg } = b;
  const cells = Array.from({ length: b.records.length }, () => new Set<number>());
  const at = (corner: number, axis: number) =>
    positions[(indices[corner] as number) * 3 + axis] as number;
  for (let t = 0; t + 2 < indices.length; t += 3) {
    const [ax, ay] = [at(t, 0), at(t, 1)];
    const [bx, by] = [at(t + 1, 0), at(t + 1, 1)];
    const [cx, cy] = [at(t + 2, 0), at(t + 2, 1)];
    if ((bx - ax) * (cy - ay) - (cx - ax) * (by - ay) <= 1e-4) {
      continue;
    }
    const set = cells[aBldg[indices[t] as number] as number] as Set<number>;
    const i1 = Math.floor(Math.max(ax, bx, cx));
    const j1 = Math.floor(Math.max(ay, by, cy));
    for (let j = Math.floor(Math.min(ay, by, cy)); j <= j1; j += 1) {
      for (let i = Math.floor(Math.min(ax, bx, cx)); i <= i1; i += 1) {
        const x = i + 0.5;
        const y = j + 0.5;
        if (
          (bx - ax) * (y - ay) - (x - ax) * (by - ay) >= 0 &&
          (cx - bx) * (y - by) - (x - bx) * (cy - by) >= 0 &&
          (ax - cx) * (y - cy) - (x - cx) * (ay - cy) >= 0
        ) {
          set.add(cellKey(i, j));
        }
      }
    }
  }
  return cells;
}

function measure(
  cells: ReadonlySet<number>,
  baseY: number,
  topY: number,
  minX: number,
  southZ: number,
  envelope: CorridorEnvelope,
): BuildingClearance {
  // Most buildings of a tile are nowhere near the line: ask once per 4 m block first.
  const blocks = new Set<number>();
  for (const key of cells) {
    const [i, j] = cellOf(key);
    blocks.add(cellKey(i >> 2, j >> 2));
  }
  let near = false;
  for (const key of blocks) {
    const [i, j] = cellOf(key);
    const hit = envelope.at(minX + i * 4 + 2, southZ - j * 4 - 2);
    near ||= hit !== null && hit.distanceM < 3;
  }
  let insideM2 = 0;
  let depthM = 0;
  let topAboveRailM = Number.NEGATIVE_INFINITY;
  const sides: [number, number] = [0, 0];
  let first: readonly [number, number] | null = null;
  for (const key of near ? cells : []) {
    const [i, j] = cellOf(key);
    const hit = envelope.at(minX + i + 0.5, southZ - j - 0.5);
    if (!hit) {
      continue;
    }
    topAboveRailM = Math.max(topAboveRailM, topY - hit.railY);
    if (hit.distanceM >= 0) {
      first ??= [hit.outX, hit.outZ];
      sides[first[0] * hit.outX + first[1] * hit.outZ >= 0 ? 0 : 1] += 1;
    } else if (baseY < hit.railY + CORRIDOR_CLEARANCE_M) {
      insideM2 += 1;
      depthM = Math.max(depthM, -hit.distanceM);
    }
  }
  return { insideM2, depthM, farSideM2: Math.min(...sides), topAboveRailM };
}

/**
 * Decides building by building what a tile may draw beside the railway. Positions are tile-local
 * (east, north, up); `minX`/`southZ` place the tile in the scene.
 */
export function clearCorridor(
  b: TileBuildings,
  minX: number,
  southZ: number,
  envelope: CorridorEnvelope,
): ClearedBuildings {
  const { positions, indices, aBldg } = b;
  const count = b.records.length;
  const top = new Float64Array(count).fill(Number.NEGATIVE_INFINITY);
  const base = new Float64Array(count).fill(Number.POSITIVE_INFINITY);
  for (let i = 0; i < positions.length / 3; i += 1) {
    const k = aBldg[i] as number;
    const y = positions[i * 3 + 2] as number;
    top[k] = Math.max(top[k] as number, y);
    base[k] = Math.min(base[k] as number, y);
  }
  const cells = footprints(b);
  const fates = cells.map((set, k) =>
    buildingFate(measure(set, base[k] as number, top[k] as number, minX, southZ, envelope)),
  );
  const over = new Set<number>();
  for (const [k, fate] of fates.entries()) {
    if (fate === 'over_track') {
      for (const key of cells[k] as Set<number>) {
        over.add(key);
      }
    }
  }
  const kept: number[] = [];
  if (fates.includes('removed')) {
    for (let t = 0; t + 2 < indices.length; t += 3) {
      if (fates[aBldg[indices[t] as number] as number] !== 'removed') {
        kept.push(indices[t] as number, indices[t + 1] as number, indices[t + 2] as number);
      }
    }
  }
  return {
    indices: fates.includes('removed') ? Uint32Array.from(kept) : indices,
    fates,
    opensAt: (x, z, withinM) => {
      if (over.size === 0) {
        return false;
      }
      const r = Math.ceil(withinM);
      const i = Math.floor(x - minX);
      const j = Math.floor(southZ - z);
      for (let dj = -r; dj <= r; dj += 1) {
        for (let di = -r; di <= r; di += 1) {
          if (over.has(cellKey(i + di, j + dj))) {
            return true;
          }
        }
      }
      return false;
    },
  };
}
