/**
 * Deterministic 2D Sort-Tile-Recursive (STR) bulk-loaded R-tree spatial index.
 * Serializable to plain JSON so `W2-S3` can load and query chunk/feature bboxes
 * in the browser without rebuilding or depending on Node APIs.
 */

export interface Bbox2D {
  readonly minX: number;
  readonly minZ: number;
  readonly maxX: number;
  readonly maxZ: number;
}

export interface RTreeEntry {
  readonly id: string;
  readonly bbox: Bbox2D;
}

export interface RTreeNode {
  readonly bbox: Bbox2D;
  readonly leaf: boolean;
  readonly children?: readonly RTreeNode[];
  readonly entries?: readonly RTreeEntry[];
}

export interface SerializedRTree {
  readonly schemaVersion: '1.0.0';
  readonly maxEntriesPerNode: number;
  readonly entryCount: number;
  readonly root: RTreeNode | null;
}

export function bboxesIntersect(a: Bbox2D, b: Bbox2D): boolean {
  return !(a.maxX < b.minX || a.minX > b.maxX || a.maxZ < b.minZ || a.minZ > b.maxZ);
}

export function mergeBboxes(boxes: readonly Bbox2D[]): Bbox2D {
  let minX = Number.POSITIVE_INFINITY;
  let minZ = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxZ = Number.NEGATIVE_INFINITY;
  for (const box of boxes) {
    if (box.minX < minX) {
      minX = box.minX;
    }
    if (box.minZ < minZ) {
      minZ = box.minZ;
    }
    if (box.maxX > maxX) {
      maxX = box.maxX;
    }
    if (box.maxZ > maxZ) {
      maxZ = box.maxZ;
    }
  }
  return { minX, minZ, maxX, maxZ };
}

function centerX(box: Bbox2D): number {
  return (box.minX + box.maxX) * 0.5;
}

function centerZ(box: Bbox2D): number {
  return (box.minZ + box.maxZ) * 0.5;
}

function packStrLevel(nodes: readonly RTreeNode[], maxEntries: number): readonly RTreeNode[] {
  if (nodes.length <= maxEntries) {
    return [
      {
        bbox: mergeBboxes(nodes.map((n) => n.bbox)),
        leaf: false,
        children: nodes,
      },
    ];
  }

  const leafCount = Math.ceil(nodes.length / maxEntries);
  const sliceCount = Math.ceil(Math.sqrt(leafCount));
  const sliceCapacity = sliceCount * maxEntries;

  const sortedByX = [...nodes].sort((a, b) => {
    const dx = centerX(a.bbox) - centerX(b.bbox);
    if (dx !== 0) {
      return dx;
    }
    return centerZ(a.bbox) - centerZ(b.bbox);
  });

  const parents: RTreeNode[] = [];
  for (let i = 0; i < sortedByX.length; i += sliceCapacity) {
    const slice = sortedByX.slice(i, i + sliceCapacity).sort((a, b) => {
      const dz = centerZ(a.bbox) - centerZ(b.bbox);
      if (dz !== 0) {
        return dz;
      }
      return centerX(a.bbox) - centerX(b.bbox);
    });
    for (let j = 0; j < slice.length; j += maxEntries) {
      const group = slice.slice(j, j + maxEntries);
      parents.push({
        bbox: mergeBboxes(group.map((g) => g.bbox)),
        leaf: false,
        children: group,
      });
    }
  }
  return parents;
}

/**
 * Builds a deterministic STR bulk-loaded 2D R-tree from spatial entries.
 */
export function buildRTree(entries: readonly RTreeEntry[], maxEntriesPerNode = 8): SerializedRTree {
  const maxEntries = Math.max(2, Math.floor(maxEntriesPerNode));
  if (entries.length === 0) {
    return {
      schemaVersion: '1.0.0',
      maxEntriesPerNode: maxEntries,
      entryCount: 0,
      root: null,
    };
  }

  // Deterministic input ordering independent of caller iteration order
  const canonical = [...entries].sort((a, b) => {
    const dx = centerX(a.bbox) - centerX(b.bbox);
    if (dx !== 0) {
      return dx;
    }
    const dz = centerZ(a.bbox) - centerZ(b.bbox);
    if (dz !== 0) {
      return dz;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const leafCount = Math.ceil(canonical.length / maxEntries);
  const sliceCount = Math.ceil(Math.sqrt(leafCount));
  const sliceCapacity = sliceCount * maxEntries;

  let currentLevel: RTreeNode[] = [];
  for (let i = 0; i < canonical.length; i += sliceCapacity) {
    const slice = canonical.slice(i, i + sliceCapacity).sort((a, b) => {
      const dz = centerZ(a.bbox) - centerZ(b.bbox);
      if (dz !== 0) {
        return dz;
      }
      return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
    });
    for (let j = 0; j < slice.length; j += maxEntries) {
      const group = slice.slice(j, j + maxEntries);
      currentLevel.push({
        bbox: mergeBboxes(group.map((g) => g.bbox)),
        leaf: true,
        entries: group,
      });
    }
  }

  while (currentLevel.length > 1) {
    currentLevel = [...packStrLevel(currentLevel, maxEntries)];
  }

  return {
    schemaVersion: '1.0.0',
    maxEntriesPerNode: maxEntries,
    entryCount: canonical.length,
    root: currentLevel[0] ?? null,
  };
}

/**
 * Queries all R-tree entries whose bounding boxes intersect `queryBbox`, returned in deterministic ID order.
 */
export function queryRTreeBbox(tree: SerializedRTree, queryBbox: Bbox2D): readonly RTreeEntry[] {
  if (tree.root === null) {
    return [];
  }
  const hits: RTreeEntry[] = [];
  const stack: RTreeNode[] = [tree.root];

  while (stack.length > 0) {
    const node = stack.pop();
    if (node === undefined || !bboxesIntersect(node.bbox, queryBbox)) {
      continue;
    }
    if (node.leaf) {
      for (const entry of node.entries ?? []) {
        if (bboxesIntersect(entry.bbox, queryBbox)) {
          hits.push(entry);
        }
      }
    } else {
      for (const child of node.children ?? []) {
        stack.push(child);
      }
    }
  }

  hits.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return hits;
}

/**
 * Queries all R-tree entries intersecting a circle of `radiusM` around `(x, z)`.
 */
export function queryRTreeRadius(
  tree: SerializedRTree,
  x: number,
  z: number,
  radiusM: number,
): readonly RTreeEntry[] {
  const candidates = queryRTreeBbox(tree, {
    minX: x - radiusM,
    minZ: z - radiusM,
    maxX: x + radiusM,
    maxZ: z + radiusM,
  });
  const r2 = radiusM * radiusM;
  return candidates.filter((entry) => {
    const clampedX = Math.min(Math.max(x, entry.bbox.minX), entry.bbox.maxX);
    const clampedZ = Math.min(Math.max(z, entry.bbox.minZ), entry.bbox.maxZ);
    const dx = x - clampedX;
    const dz = z - clampedZ;
    return dx * dx + dz * dz <= r2;
  });
}
