/**
 * Generic geographic grids used to address national datasets: JIS X 0410 standard area meshes
 * (PLATEAU file partitioning) and Web Mercator XYZ tiles (GSI 地理院タイル). Nothing here knows
 * about any particular city.
 */

export interface LonLatBox {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
}

/** Third-level (基準地域メッシュ, ~1 km) cell: 30″ of latitude × 45″ of longitude. */
export const MESH3_LAT_DEG = 1 / 120;
export const MESH3_LON_DEG = 1 / 80;

/** JIS X 0410 third-level mesh code (8 digits) of the cell containing (lon, lat). */
export function mesh3Code(lonDeg: number, latDeg: number): string {
  return mesh3CodeFromIndex(Math.floor(latDeg * 120), Math.floor(lonDeg * 80));
}

function mesh3CodeFromIndex(i: number, j: number): string {
  const p = Math.floor(i / 80);
  const q = Math.floor((i % 80) / 10);
  const r = i % 10;
  const jj = j - 100 * 80;
  const u = Math.floor(jj / 80);
  const v = Math.floor((jj % 80) / 10);
  const w = jj % 10;
  if (p < 10 || p > 99 || u < 0 || u > 99) {
    throw new RangeError(`Position is outside the JIS X 0410 mesh domain (p=${p}, u=${u}).`);
  }
  return `${p}${String(u).padStart(2, '0')}${q}${v}${r}${w}`;
}

/** South-west corner and size of a third-level mesh cell. */
export function mesh3Bounds(code: string): LonLatBox {
  if (!/^\d{8}$/.test(code)) {
    throw new RangeError(`${code} is not an 8-digit third-level mesh code.`);
  }
  const p = Number(code.slice(0, 2));
  const u = Number(code.slice(2, 4));
  const q = Number(code[4]);
  const v = Number(code[5]);
  const r = Number(code[6]);
  const w = Number(code[7]);
  const south = (p * 80 + q * 10 + r) / 120;
  const west = 100 + (u * 80 + v * 10 + w) / 80;
  return { west, south, east: west + MESH3_LON_DEG, north: south + MESH3_LAT_DEG };
}

/** Every third-level mesh code intersecting `box`, sorted. */
export function mesh3CodesCovering(box: LonLatBox): string[] {
  const codes: string[] = [];
  const i0 = Math.floor(box.south * 120);
  const i1 = Math.floor(box.north * 120);
  const j0 = Math.floor(box.west * 80);
  const j1 = Math.floor(box.east * 80);
  for (let i = i0; i <= i1; i += 1) {
    for (let j = j0; j <= j1; j += 1) {
      codes.push(mesh3CodeFromIndex(i, j));
    }
  }
  return codes.sort();
}

// --- Web Mercator XYZ -------------------------------------------------------------------------------

export const XYZ_TILE_PX = 256;

/** Global pixel coordinates (tile size 256) at zoom `z`. */
export function lonLatToGlobalPixel(lonDeg: number, latDeg: number, z: number): [number, number] {
  const scale = XYZ_TILE_PX * 2 ** z;
  const x = ((lonDeg + 180) / 360) * scale;
  const phi = (latDeg * Math.PI) / 180;
  const y = ((1 - Math.log(Math.tan(phi) + 1 / Math.cos(phi)) / Math.PI) / 2) * scale;
  return [x, y];
}

export function globalPixelToLonLat(x: number, y: number, z: number): [number, number] {
  const scale = XYZ_TILE_PX * 2 ** z;
  const lon = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(n));
  return [lon, lat];
}

export function xyzTileUrl(template: string, z: number, x: number, y: number): string {
  return template
    .replaceAll('{z}', String(z))
    .replaceAll('{x}', String(x))
    .replaceAll('{y}', String(y));
}

/** Every XYZ tile intersecting `box` at zoom `z`. */
export function xyzTilesCovering(box: LonLatBox, z: number): { x: number; y: number }[] {
  const [x0, y0] = lonLatToGlobalPixel(box.west, box.north, z);
  const [x1, y1] = lonLatToGlobalPixel(box.east, box.south, z);
  const out: { x: number; y: number }[] = [];
  for (let y = Math.floor(y0 / XYZ_TILE_PX); y <= Math.floor(y1 / XYZ_TILE_PX); y += 1) {
    for (let x = Math.floor(x0 / XYZ_TILE_PX); x <= Math.floor(x1 / XYZ_TILE_PX); x += 1) {
      out.push({ x, y });
    }
  }
  return out;
}

export function expandBox(box: LonLatBox, marginDeg: number): LonLatBox {
  return {
    west: box.west - marginDeg,
    south: box.south - marginDeg,
    east: box.east + marginDeg,
    north: box.north + marginDeg,
  };
}
