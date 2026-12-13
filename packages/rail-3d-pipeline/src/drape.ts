import type { LocalMetricPosition } from '@senkiro/contracts';

/**
 * Clean-room co-triangulated surface draping, building slope skirt, and underpass cutout
 * geometry engine for `@senkiro/rail-3d-pipeline` (M2).
 *
 * Roads, sidewalks, curbs, rail beds, water masks, and plazas are split directly into the
 * shared terrain triangle mesh using exact barycentric elevation interpolation so that no two
 * coplanar surfaces ever overlap (eliminating Z-fighting on slopes and ramps).
 */

export type SurfaceClass =
  | 'terrain'
  | 'road'
  | 'sidewalk'
  | 'curb'
  | 'rail_bed'
  | 'water'
  | 'plaza';

export type OverlayKind = Exclude<SurfaceClass, 'terrain'> | 'cutout';

export interface Vec2XZ {
  readonly x: number;
  readonly z: number;
}

export interface SurfaceTriangle3D {
  readonly a: LocalMetricPosition;
  readonly b: LocalMetricPosition;
  readonly c: LocalMetricPosition;
  readonly surfaceClass: SurfaceClass;
  readonly overlayId: string | null;
}

export interface SurfaceOverlayPolygon {
  readonly id: string;
  readonly kind: OverlayKind;
  /** Higher priority overlays override lower priority ones where polygons overlap. */
  readonly priority: number;
  /** Closed or open simple 2D polygon ring in corridor local `(x, z)` coordinates (meters). */
  readonly ring: readonly Vec2XZ[];
  /** Optional portal floor elevation (TP m) when `kind === 'cutout'` (e.g. O-Guard underpass). */
  readonly cutoutFloorElevationM?: number;
}

export interface CutoutShellEdge {
  readonly startTop: LocalMetricPosition;
  readonly endTop: LocalMetricPosition;
  readonly floorElevationM: number;
}

export interface CutoutShellBoundary {
  readonly overlayId: string;
  readonly floorElevationM: number;
  readonly ring: readonly Vec2XZ[];
  readonly boundaryEdges: readonly CutoutShellEdge[];
}

export interface DrapeResult {
  readonly triangles: readonly SurfaceTriangle3D[];
  readonly cutouts: readonly CutoutShellBoundary[];
  readonly maxBarycentricResidualM: number;
  readonly countsBySurface: Readonly<Record<SurfaceClass, number>>;
}

export interface BuildingSkirtInput {
  readonly id: string;
  /** 2D building footprint ring in corridor local `(x, z)` meters. */
  readonly footprint: readonly Vec2XZ[];
  /** Building roof elevation in TP meters. */
  readonly roofElevationM: number;
  /** Optional original base elevation (TP m); defaults to max sampled ground elevation under footprint. */
  readonly baseElevationM?: number;
  /** Embed depth below minimum slope ground elevation (default `0.5 m`). */
  readonly skirtEmbedM?: number;
}

export interface BuildingSkirtResult {
  readonly buildingId: string;
  /** Isolated elevation column (`spatial-frame-spec.md` §3.2). */
  readonly buildingPadElevationM: number;
  readonly minGroundElevationM: number;
  readonly maxGroundElevationM: number;
  readonly skirtBottomElevationM: number;
  readonly slopeReliefM: number;
  readonly roofElevationM: number;
  /** Vertical skirt wall triangles (flat `[x, y, z]` triples, 3 vertices per triangle). */
  readonly skirtTriangles: readonly (readonly [
    LocalMetricPosition,
    LocalMetricPosition,
    LocalMetricPosition,
  ])[];
}

const EPS = 1e-9;

function signedArea2D(ring: readonly Vec2XZ[]): number {
  let area2 = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i] as Vec2XZ;
    const q = ring[(i + 1) % ring.length] as Vec2XZ;
    area2 += p.x * q.z - q.x * p.z;
  }
  return area2 * 0.5;
}

function normalizeRing(ring: readonly Vec2XZ[]): Vec2XZ[] {
  const cleaned: Vec2XZ[] = [];
  for (const pt of ring) {
    const prev = cleaned.at(-1);
    if (prev !== undefined && Math.hypot(pt.x - prev.x, pt.z - prev.z) < 1e-6) {
      continue;
    }
    cleaned.push({ x: pt.x, z: pt.z });
  }
  const first = cleaned[0];
  const last = cleaned.at(-1);
  if (
    cleaned.length > 2 &&
    first !== undefined &&
    last !== undefined &&
    Math.hypot(first.x - last.x, first.z - last.z) < 1e-6
  ) {
    cleaned.pop();
  }
  // Ensure positive signed area (CCW in XZ plane: cross(e1, e2) = e1.x*e2.z - e1.z*e2.x > 0)
  if (cleaned.length >= 3 && signedArea2D(cleaned) < 0) {
    cleaned.reverse();
  }
  return cleaned;
}

function cross2D(a: Vec2XZ, b: Vec2XZ, c: Vec2XZ): number {
  return (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
}

function pointInTriangle2D(p: Vec2XZ, a: Vec2XZ, b: Vec2XZ, c: Vec2XZ): boolean {
  const c1 = cross2D(a, b, p);
  const c2 = cross2D(b, c, p);
  const c3 = cross2D(c, a, p);
  return c1 >= -EPS && c2 >= -EPS && c3 >= -EPS;
}

/**
 * Deterministic ear-clipping triangulation of a simple 2D polygon into CCW triangles.
 */
export function triangulatePolygon2D(
  rawRing: readonly Vec2XZ[],
): readonly (readonly [Vec2XZ, Vec2XZ, Vec2XZ])[] {
  const poly = normalizeRing(rawRing);
  if (poly.length < 3) {
    return [];
  }
  if (poly.length === 3) {
    return [[poly[0] as Vec2XZ, poly[1] as Vec2XZ, poly[2] as Vec2XZ]];
  }

  const remaining = [...poly];
  const triangles: [Vec2XZ, Vec2XZ, Vec2XZ][] = [];
  let guard = remaining.length * remaining.length + 16;

  while (remaining.length > 3 && guard > 0) {
    guard -= 1;
    let clipped = false;
    const len = remaining.length;

    for (let i = 0; i < len; i += 1) {
      const prev = remaining[(i + len - 1) % len] as Vec2XZ;
      const curr = remaining[i] as Vec2XZ;
      const next = remaining[(i + 1) % len] as Vec2XZ;

      if (cross2D(prev, curr, next) <= EPS) {
        continue;
      }

      let containsOther = false;
      for (let j = 0; j < len; j += 1) {
        if (j === (i + len - 1) % len || j === i || j === (i + 1) % len) {
          continue;
        }
        const candidate = remaining[j] as Vec2XZ;
        if (pointInTriangle2D(candidate, prev, curr, next)) {
          containsOther = true;
          break;
        }
      }

      if (!containsOther) {
        triangles.push([prev, curr, next]);
        remaining.splice(i, 1);
        clipped = true;
        break;
      }
    }

    if (!clipped) {
      // Degenerate/collinear vertex fallback: clip vertex 0 to prevent infinite loop.
      const a = remaining[0] as Vec2XZ;
      const b = remaining[1] as Vec2XZ;
      const c = remaining[2] as Vec2XZ;
      if (Math.abs(cross2D(a, b, c)) > EPS) {
        triangles.push([a, b, c]);
      }
      remaining.splice(1, 1);
    }
  }

  if (remaining.length === 3) {
    const a = remaining[0] as Vec2XZ;
    const b = remaining[1] as Vec2XZ;
    const c = remaining[2] as Vec2XZ;
    if (Math.abs(cross2D(a, b, c)) > EPS) {
      triangles.push([a, b, c]);
    }
  }

  return triangles;
}

/**
 * Exact barycentric elevation evaluation on a 3D triangle projected onto the XZ plane.
 */
export function evaluateTriangleElevationY(
  tri: {
    readonly a: LocalMetricPosition;
    readonly b: LocalMetricPosition;
    readonly c: LocalMetricPosition;
  },
  x: number,
  z: number,
): number {
  const { a, b, c } = tri;
  const det = (b.z - c.z) * (a.x - c.x) + (c.x - b.x) * (a.z - c.z);
  if (Math.abs(det) < 1e-14) {
    return (a.y + b.y + c.y) / 3;
  }
  const w0 = ((b.z - c.z) * (x - c.x) + (c.x - b.x) * (z - c.z)) / det;
  const w1 = ((c.z - a.z) * (x - c.x) + (a.x - c.x) * (z - c.z)) / det;
  const w2 = 1 - w0 - w1;
  return w0 * a.y + w1 * b.y + w2 * c.y;
}

/**
 * Splits a convex 2D polygon against a directed line `(lineA -> lineB)`.
 * `inside` lies on the left side (`cross >= 0`), `outside` lies on the right side (`cross <= 0`).
 */
function splitConvexPolygonByHalfPlane(
  poly: readonly Vec2XZ[],
  lineA: Vec2XZ,
  lineB: Vec2XZ,
): { readonly inside: Vec2XZ[]; readonly outside: Vec2XZ[] } {
  if (poly.length < 3) {
    return { inside: [], outside: [] };
  }

  const inside: Vec2XZ[] = [];
  const outside: Vec2XZ[] = [];

  const pushUnique = (list: Vec2XZ[], pt: Vec2XZ): void => {
    const prev = list.at(-1);
    if (prev !== undefined && Math.hypot(pt.x - prev.x, pt.z - prev.z) < 1e-7) {
      return;
    }
    list.push(pt);
  };

  for (let i = 0; i < poly.length; i += 1) {
    const curr = poly[i] as Vec2XZ;
    const next = poly[(i + 1) % poly.length] as Vec2XZ;
    const dCurr = cross2D(lineA, lineB, curr);
    const dNext = cross2D(lineA, lineB, next);

    const currIn = dCurr >= -EPS;
    const nextIn = dNext >= -EPS;
    const currOut = dCurr <= EPS;
    const nextOut = dNext <= EPS;

    if (currIn) {
      pushUnique(inside, curr);
    }
    if (currOut) {
      pushUnique(outside, curr);
    }

    if ((dCurr > EPS && dNext < -EPS) || (dCurr < -EPS && dNext > EPS)) {
      const t = dCurr / (dCurr - dNext);
      const inter: Vec2XZ = {
        x: curr.x + t * (next.x - curr.x),
        z: curr.z + t * (next.z - curr.z),
      };
      pushUnique(inside, inter);
      pushUnique(outside, inter);
    } else if (nextIn && !currIn && Math.abs(dCurr) <= EPS) {
      pushUnique(inside, curr);
    } else if (nextOut && !currOut && Math.abs(dCurr) <= EPS) {
      pushUnique(outside, curr);
    }
  }

  const cleanClosed = (list: Vec2XZ[]): Vec2XZ[] => {
    const first = list[0];
    const last = list.at(-1);
    if (
      list.length > 2 &&
      first !== undefined &&
      last !== undefined &&
      Math.hypot(first.x - last.x, first.z - last.z) < 1e-7
    ) {
      list.pop();
    }
    return list.length >= 3 && Math.abs(signedArea2D(list)) > 1e-7 ? list : [];
  };

  return {
    inside: cleanClosed(inside),
    outside: cleanClosed(outside),
  };
}

/**
 * Splits a single convex 2D polygon against a CCW convex clipping triangle, returning the
 * exact `inside` convex piece (at most 1) and disjoint `outside` convex pieces.
 */
function splitConvexByClipTriangle(
  subject: readonly Vec2XZ[],
  clipTri: readonly [Vec2XZ, Vec2XZ, Vec2XZ],
): { readonly inside: Vec2XZ[]; readonly outsidePieces: Vec2XZ[][] } {
  let current = [...subject];
  const outsidePieces: Vec2XZ[][] = [];

  const edges: readonly [Vec2XZ, Vec2XZ][] = [
    [clipTri[0], clipTri[1]],
    [clipTri[1], clipTri[2]],
    [clipTri[2], clipTri[0]],
  ];

  for (const [ea, eb] of edges) {
    if (current.length < 3) {
      break;
    }
    const { inside, outside } = splitConvexPolygonByHalfPlane(current, ea, eb);
    if (outside.length >= 3) {
      outsidePieces.push(outside);
    }
    current = inside;
  }

  return { inside: current, outsidePieces };
}

function fanConvexPolygonToTriangles(
  poly: readonly Vec2XZ[],
  parentTri: SurfaceTriangle3D,
  surfaceClass: SurfaceClass,
  overlayId: string | null,
): SurfaceTriangle3D[] {
  if (poly.length < 3) {
    return [];
  }
  const ordered = signedArea2D(poly) >= 0 ? poly : [...poly].reverse();
  const lifted: LocalMetricPosition[] = ordered.map((pt) => ({
    x: pt.x,
    y: evaluateTriangleElevationY(parentTri, pt.x, pt.z),
    z: pt.z,
  }));

  const out: SurfaceTriangle3D[] = [];
  const root = lifted[0] as LocalMetricPosition;
  for (let i = 1; i + 1 < lifted.length; i += 1) {
    const b = lifted[i] as LocalMetricPosition;
    const c = lifted[i + 1] as LocalMetricPosition;
    const area2 = Math.abs((b.x - root.x) * (c.z - root.z) - (b.z - root.z) * (c.x - root.x));
    if (area2 > 1e-8) {
      out.push({ a: root, b, c, surfaceClass, overlayId });
    }
  }
  return out;
}

function triangleBbox(tri: SurfaceTriangle3D): {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
} {
  return {
    minX: Math.min(tri.a.x, tri.b.x, tri.c.x),
    maxX: Math.max(tri.a.x, tri.b.x, tri.c.x),
    minZ: Math.min(tri.a.z, tri.b.z, tri.c.z),
    maxZ: Math.max(tri.a.z, tri.b.z, tri.c.z),
  };
}

function clipTriangleBbox(clip: readonly [Vec2XZ, Vec2XZ, Vec2XZ]): {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
} {
  return {
    minX: Math.min(clip[0].x, clip[1].x, clip[2].x),
    maxX: Math.max(clip[0].x, clip[1].x, clip[2].x),
    minZ: Math.min(clip[0].z, clip[1].z, clip[2].z),
    maxZ: Math.max(clip[0].z, clip[1].z, clip[2].z),
  };
}

/**
 * Samples terrain height `(x, z)` from a triangle mesh using exact barycentric interpolation.
 */
export function sampleTerrainTrianglesY(
  triangles: readonly SurfaceTriangle3D[],
  x: number,
  z: number,
): number | null {
  for (const tri of triangles) {
    const box = triangleBbox(tri);
    if (x < box.minX - 1e-6 || x > box.maxX + 1e-6 || z < box.minZ - 1e-6 || z > box.maxZ + 1e-6) {
      continue;
    }
    const a: Vec2XZ = { x: tri.a.x, z: tri.a.z };
    const b: Vec2XZ = { x: tri.b.x, z: tri.b.z };
    const c: Vec2XZ = { x: tri.c.x, z: tri.c.z };
    const area = cross2D(a, b, c);
    const inside =
      area >= 0 ? pointInTriangle2D({ x, z }, a, b, c) : pointInTriangle2D({ x, z }, a, c, b);
    if (inside) {
      return evaluateTriangleElevationY(tri, x, z);
    }
  }
  return null;
}

/**
 * Splits surface overlay polygons (roads, sidewalks, curbs, rail beds, water, plazas, and
 * underpass/tunnel cutouts) directly into the shared terrain triangle mesh.
 *
 * Guarantees:
 * - Zero double-layered coplanar triangles (eliminating Z-fighting).
 * - Exact barycentric elevation preservation on sloped terrain.
 * - Clean terrain cutouts + occlusion shell boundaries for underpasses / portals.
 */
export function drapeOverlaysOntoTerrain(
  baseTerrain: readonly SurfaceTriangle3D[],
  overlays: readonly SurfaceOverlayPolygon[],
): DrapeResult {
  // Apply lowest priority first so higher priority overlays cleanly override lower ones;
  // cutouts are applied last so portals always punch clean holes.
  const sortedOverlays = [...overlays].sort((a, b) => {
    const aCut = a.kind === 'cutout' ? 1 : 0;
    const bCut = b.kind === 'cutout' ? 1 : 0;
    if (aCut !== bCut) {
      return aCut - bCut;
    }
    if (a.priority !== b.priority) {
      return a.priority - b.priority;
    }
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  let working: SurfaceTriangle3D[] = [...baseTerrain];
  const cutouts: CutoutShellBoundary[] = [];

  for (const overlay of sortedOverlays) {
    const ring = normalizeRing(overlay.ring);
    const clipTriangles = triangulatePolygon2D(ring);
    if (clipTriangles.length === 0) {
      continue;
    }

    if (overlay.kind === 'cutout') {
      const floorElevationM = overlay.cutoutFloorElevationM ?? 31.5;
      const boundaryEdges: CutoutShellEdge[] = [];
      for (let i = 0; i < ring.length; i += 1) {
        const p0 = ring[i] as Vec2XZ;
        const p1 = ring[(i + 1) % ring.length] as Vec2XZ;
        const y0 = sampleTerrainTrianglesY(baseTerrain, p0.x, p0.z) ?? floorElevationM + 5.0;
        const y1 = sampleTerrainTrianglesY(baseTerrain, p1.x, p1.z) ?? floorElevationM + 5.0;
        boundaryEdges.push({
          startTop: { x: p0.x, y: y0, z: p0.z },
          endTop: { x: p1.x, y: y1, z: p1.z },
          floorElevationM,
        });
      }
      cutouts.push({
        overlayId: overlay.id,
        floorElevationM,
        ring,
        boundaryEdges,
      });
    }

    for (const clipTri of clipTriangles) {
      const clipBox = clipTriangleBbox(clipTri);
      const nextWorking: SurfaceTriangle3D[] = [];

      for (const tri of working) {
        const tBox = triangleBbox(tri);
        if (
          tBox.maxX < clipBox.minX - EPS ||
          tBox.minX > clipBox.maxX + EPS ||
          tBox.maxZ < clipBox.minZ - EPS ||
          tBox.minZ > clipBox.maxZ + EPS
        ) {
          nextWorking.push(tri);
          continue;
        }

        const subject2D: Vec2XZ[] = [
          { x: tri.a.x, z: tri.a.z },
          { x: tri.b.x, z: tri.b.z },
          { x: tri.c.x, z: tri.c.z },
        ];
        if (signedArea2D(subject2D) < 0) {
          subject2D.reverse();
        }

        const { inside, outsidePieces } = splitConvexByClipTriangle(subject2D, clipTri);
        if (inside.length < 3) {
          nextWorking.push(tri);
          continue;
        }

        for (const outPoly of outsidePieces) {
          nextWorking.push(
            ...fanConvexPolygonToTriangles(outPoly, tri, tri.surfaceClass, tri.overlayId),
          );
        }

        if (overlay.kind !== 'cutout') {
          nextWorking.push(...fanConvexPolygonToTriangles(inside, tri, overlay.kind, overlay.id));
        }
      }

      working = nextWorking;
    }
  }

  let maxBarycentricResidualM = 0;
  const countsBySurface: Record<SurfaceClass, number> = {
    terrain: 0,
    road: 0,
    sidewalk: 0,
    curb: 0,
    rail_bed: 0,
    water: 0,
    plaza: 0,
  };

  for (const tri of working) {
    countsBySurface[tri.surfaceClass] += 1;
    // Check centroid residual against original base terrain mesh
    const cx = (tri.a.x + tri.b.x + tri.c.x) / 3;
    const cy = (tri.a.y + tri.b.y + tri.c.y) / 3;
    const cz = (tri.a.z + tri.b.z + tri.c.z) / 3;
    const baseY = sampleTerrainTrianglesY(baseTerrain, cx, cz);
    if (baseY !== null) {
      const residual = Math.abs(cy - baseY);
      if (residual > maxBarycentricResidualM) {
        maxBarycentricResidualM = residual;
      }
    }
  }

  return {
    triangles: working,
    cutouts,
    maxBarycentricResidualM,
    countsBySurface,
  };
}

/**
 * Generates a building foundation skirt seated onto sloped terrain WITHOUT flattening terrain.
 */
export function generateBuildingSkirt(
  input: BuildingSkirtInput,
  sampleGroundY: (x: number, z: number) => number | null,
): BuildingSkirtResult {
  const ring = normalizeRing(input.footprint);
  if (ring.length < 3) {
    throw new Error(`Building "${input.id}" footprint must contain at least 3 distinct vertices.`);
  }
  const embedM = input.skirtEmbedM ?? 0.5;

  let minGround = Number.POSITIVE_INFINITY;
  let maxGround = Number.NEGATIVE_INFINITY;
  for (const pt of ring) {
    const y = sampleGroundY(pt.x, pt.z);
    if (y !== null && Number.isFinite(y)) {
      if (y < minGround) {
        minGround = y;
      }
      if (y > maxGround) {
        maxGround = y;
      }
    }
  }

  if (!Number.isFinite(minGround) || !Number.isFinite(maxGround)) {
    const fallback = input.baseElevationM ?? 0;
    minGround = fallback;
    maxGround = fallback;
  }

  const buildingPadElevationM = input.baseElevationM ?? maxGround;
  const skirtBottomElevationM = Math.min(minGround, buildingPadElevationM) - embedM;

  const skirtTriangles: [LocalMetricPosition, LocalMetricPosition, LocalMetricPosition][] = [];
  for (let i = 0; i < ring.length; i += 1) {
    const p0 = ring[i] as Vec2XZ;
    const p1 = ring[(i + 1) % ring.length] as Vec2XZ;
    const top0: LocalMetricPosition = { x: p0.x, y: buildingPadElevationM, z: p0.z };
    const top1: LocalMetricPosition = { x: p1.x, y: buildingPadElevationM, z: p1.z };
    const bot0: LocalMetricPosition = { x: p0.x, y: skirtBottomElevationM, z: p0.z };
    const bot1: LocalMetricPosition = { x: p1.x, y: skirtBottomElevationM, z: p1.z };

    skirtTriangles.push([top0, bot0, bot1], [top0, bot1, top1]);
  }

  return {
    buildingId: input.id,
    buildingPadElevationM,
    minGroundElevationM: minGround,
    maxGroundElevationM: maxGround,
    skirtBottomElevationM,
    slopeReliefM: maxGround - minGround,
    roofElevationM: input.roofElevationM,
    skirtTriangles,
  };
}

/**
 * Clips a single 3D triangle against an axis-aligned 2D chunk rectangle `[minX, maxX] x [minZ, maxZ]`
 * with exact barycentric elevation preservation (enabling exact world-snapped cross-chunk seams).
 */
export function clipTriangleToChunkRect(
  tri: SurfaceTriangle3D,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): readonly SurfaceTriangle3D[] {
  const tBox = triangleBbox(tri);
  if (
    tBox.maxX < minX - EPS ||
    tBox.minX > maxX + EPS ||
    tBox.maxZ < minZ - EPS ||
    tBox.minZ > maxZ + EPS
  ) {
    return [];
  }
  if (
    tBox.minX >= minX - EPS &&
    tBox.maxX <= maxX + EPS &&
    tBox.minZ >= minZ - EPS &&
    tBox.maxZ <= maxZ + EPS
  ) {
    return [tri];
  }

  let poly: Vec2XZ[] = [
    { x: tri.a.x, z: tri.a.z },
    { x: tri.b.x, z: tri.b.z },
    { x: tri.c.x, z: tri.c.z },
  ];
  if (signedArea2D(poly) < 0) {
    poly.reverse();
  }

  // CCW chunk rectangle half-planes (left of each directed edge is inside)
  const rectEdges: readonly [Vec2XZ, Vec2XZ][] = [
    [
      { x: minX, z: minZ },
      { x: maxX, z: minZ },
    ],
    [
      { x: maxX, z: minZ },
      { x: maxX, z: maxZ },
    ],
    [
      { x: maxX, z: maxZ },
      { x: minX, z: maxZ },
    ],
    [
      { x: minX, z: maxZ },
      { x: minX, z: minZ },
    ],
  ];

  for (const [ea, eb] of rectEdges) {
    if (poly.length < 3) {
      return [];
    }
    poly = splitConvexPolygonByHalfPlane(poly, ea, eb).inside;
  }

  if (poly.length < 3) {
    return [];
  }

  // Snap vertices within 1e-6 m of chunk lines to exact Float64 boundary coordinates so both
  // adjacent chunks receive identical seam coordinates before Float32 tile-local quantization.
  const snapped: Vec2XZ[] = poly.map((pt) => ({
    x: Math.abs(pt.x - minX) < 1e-6 ? minX : Math.abs(pt.x - maxX) < 1e-6 ? maxX : pt.x,
    z: Math.abs(pt.z - minZ) < 1e-6 ? minZ : Math.abs(pt.z - maxZ) < 1e-6 ? maxZ : pt.z,
  }));

  return fanConvexPolygonToTriangles(snapped, tri, tri.surfaceClass, tri.overlayId);
}
