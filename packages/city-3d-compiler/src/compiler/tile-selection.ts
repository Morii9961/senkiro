/**
 * Which 256 m tiles a pack contains. `bbox` takes every tile touched by `bboxWgs84`; `corridor`
 * keeps tiles within each rail corridor's `bufferM` of the polyline through its anchors, plus the
 * tiles within each hub's radius. Both read only the `CityPackConfig`.
 */

import { CITY_TILE_SIZE_M, type CityPackConfig, type TileIndex } from '@senkiro/city-3d-core';
import type { CompileContext } from './context.ts';

export type PackScope =
  | { readonly kind: 'bbox' }
  | { readonly kind: 'corridor'; readonly bufferOverrideM?: number }
  | { readonly kind: 'tiles'; readonly tiles: readonly TileIndex[] };

function pointSegmentDistance(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** Distance from a tile's rectangle to a segment (0 when they intersect). */
function rectSegmentDistance(
  tile: TileIndex,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number {
  const minE = tile.tx * CITY_TILE_SIZE_M;
  const minN = tile.ty * CITY_TILE_SIZE_M;
  const maxE = minE + CITY_TILE_SIZE_M;
  const maxN = minN + CITY_TILE_SIZE_M;
  const inside = (x: number, y: number): boolean =>
    x >= minE && x <= maxE && y >= minN && y <= maxN;
  if (inside(ax, ay) || inside(bx, by)) {
    return 0;
  }
  const corners: [number, number][] = [
    [minE, minN],
    [maxE, minN],
    [maxE, maxN],
    [minE, maxN],
  ];
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 4; i += 1) {
    const [cx, cy] = corners[i] as [number, number];
    const [dx, dy] = corners[(i + 1) % 4] as [number, number];
    if (segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy)) {
      return 0;
    }
    best = Math.min(
      best,
      pointSegmentDistance(cx, cy, ax, ay, bx, by),
      pointSegmentDistance(ax, ay, cx, cy, dx, dy),
      pointSegmentDistance(bx, by, cx, cy, dx, dy),
    );
  }
  return best;
}

function segmentsIntersect(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const o = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): number =>
    Math.sign((qx - px) * (ry - py) - (qy - py) * (rx - px));
  return (
    o(ax, ay, bx, by, cx, cy) !== o(ax, ay, bx, by, dx, dy) &&
    o(cx, cy, dx, dy, ax, ay) !== o(cx, cy, dx, dy, bx, by)
  );
}

function corridorTiles(ctx: CompileContext, bufferOverrideM: number | undefined): TileIndex[] {
  const config: CityPackConfig = ctx.config;
  const anchors = new Map(config.stationHeroAnchors.map((a) => [a.anchorId, a]));
  const selected = new Map<string, TileIndex>();
  const candidates = ctx.frame.coveringTiles();
  const consider = (keep: (tile: TileIndex) => boolean): void => {
    for (const tile of candidates) {
      if (keep(tile)) {
        selected.set(`${tile.tx}_${tile.ty}`, tile);
      }
    }
  };
  for (const corridor of config.railCorridors) {
    const buffer = bufferOverrideM ?? corridor.bufferM;
    const pts = corridor.anchorSequence.map((id) => {
      const anchor = anchors.get(id);
      if (!anchor) {
        throw new Error(`Corridor ${corridor.corridorId} references unknown anchor ${id}.`);
      }
      return ctx.frame.lonLatToJprcs(anchor.lonLat[0], anchor.lonLat[1]);
    });
    consider((tile) =>
      pts.some((p, i) => {
        const q = pts[i + 1];
        return (
          q !== undefined &&
          rectSegmentDistance(tile, p.easting, p.northing, q.easting, q.northing) <= buffer
        );
      }),
    );
  }
  for (const hub of config.hubs) {
    const c = ctx.frame.lonLatToJprcs(hub.lonLat[0], hub.lonLat[1]);
    const radius =
      bufferOverrideM === undefined ? hub.radiusM : Math.min(hub.radiusM, bufferOverrideM);
    consider(
      (tile) => rectSegmentDistance(tile, c.easting, c.northing, c.easting, c.northing) <= radius,
    );
  }
  if (selected.size === 0) {
    throw new Error(
      `City pack ${config.cityId} declares no rail corridors or hubs, so the corridor scope selects no tiles; use the bbox scope.`,
    );
  }
  return sortTiles([...selected.values()]);
}

export function sortTiles(tiles: readonly TileIndex[]): TileIndex[] {
  return [...tiles].sort((a, b) => a.ty - b.ty || a.tx - b.tx);
}

export function selectPackTiles(ctx: CompileContext, scope: PackScope): TileIndex[] {
  switch (scope.kind) {
    case 'bbox':
      return sortTiles(ctx.frame.coveringTiles());
    case 'corridor':
      return corridorTiles(ctx, scope.bufferOverrideM);
    case 'tiles': {
      if (scope.tiles.length === 0) {
        throw new Error('The tiles scope needs at least one tile.');
      }
      const unique = new Map(scope.tiles.map((t) => [`${t.tx}_${t.ty}`, t]));
      return sortTiles([...unique.values()]);
    }
  }
}
