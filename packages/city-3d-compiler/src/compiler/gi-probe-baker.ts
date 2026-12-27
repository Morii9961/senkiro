/**
 * Offline 6-direction volumetric GI probe baker (SENK3D kind 3, `GIPR`).
 *
 * For each tile a probe lattice (default 16 m horizontally, edges included so neighbouring tiles
 * have probe columns on their common edge) spans the terrain up to above the tallest building within reach.
 * Every probe stores, for each ambient-cube direction (+E, −E, +N, −N, +Up, −Up), the *indirect*
 * irradiance arriving on a surface facing that way: sky light where the sky is visible, plus one
 * bounce of sunlight off terrain, roofs, walls and the undersides of viaducts/canopies, with sun
 * visibility traced at each bounce point. Direct sunlight is left to the renderer's shadow maps.
 *
 * Occluders are rasterised on an absolute 2 m grid around the tile (a 128 m apron, equal to the
 * ray length, so a probe sees the same world whichever tile bakes it): the terrain surface,
 * PLATEAU roof heights (with each building's facade class for wall albedo) and overhead slabs
 * (OSM bridges, viaducts, `building=roof` canopies) that shade what is beneath them.
 *
 * Units: linear RGB irradiance relative to the reference sky documented in `GI_REFERENCE`.
 */

import {
  CITY_TILE_SIZE_M,
  type CityPackConfig,
  type FacadeClassId,
  GI_PROBE_DIRECTIONS,
  type GiProbeVolumeData,
  packIrradianceHalf,
  type TileIndex,
} from '@senkiro/city-3d-core';
import type { ProjectedBuilding } from './building-compiler.ts';
import { inferFacadeClass } from './building-compiler.ts';
import { triangulatePlanar3 } from './geometry/polygon.ts';
import { ribbonTriangles } from './geometry/stroke.ts';
import type { TerrainField } from './geometry/terrain-field.ts';
import type { OverheadFeature } from './osm/osm-features.ts';

const RASTER_M = 2;
export const GI_APRON_M = 128;
const RAY_MAX_M = 128;
const SLAB_ALBEDO = 0.25;
/** Height above the street at which a wall's sky view no longer depends on the street canyon. */
const WALL_SKY_LIFT_M = 30;

export interface GiOptions {
  readonly horizontalSpacingM: number;
  readonly maxLayers: number;
  readonly minVerticalSpacingM: number;
  readonly raysPerDirection: number;
}

export const DEFAULT_GI_OPTIONS: GiOptions = {
  horizontalSpacingM: 16,
  maxLayers: 16,
  minVerticalSpacingM: 6,
  raysPerDirection: 32,
};

/** Reference lighting the probes are baked against (relative units). */
export interface GiReference {
  readonly sunElevationDeg: number;
  readonly sunAzimuthDeg: number;
  readonly sunIrradiance: readonly [number, number, number];
  readonly skyZenithRadiance: readonly [number, number, number];
  readonly skyHorizonRadiance: readonly [number, number, number];
  readonly groundAlbedo: number;
  readonly roofAlbedo: number;
  readonly facadeAlbedo: Readonly<Record<FacadeClassId, number>>;
  readonly note: string;
}

/**
 * Reference sun: equinox, 14:00 local apparent solar time at the pack origin (so the sun position
 * follows the city's latitude). Azimuth is clockwise from grid north.
 */
export function giReferenceFor(config: CityPackConfig): GiReference {
  const lat = (config.originLonLat[1] * Math.PI) / 180;
  const hourAngle = (30 * Math.PI) / 180;
  const sinEl = Math.cos(lat) * Math.cos(hourAngle);
  const el = Math.asin(sinEl);
  const azSouth = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(lat));
  return {
    sunElevationDeg: (el * 180) / Math.PI,
    sunAzimuthDeg: 180 + (azSouth * 180) / Math.PI,
    sunIrradiance: [3.0, 2.88, 2.64],
    skyZenithRadiance: [0.33, 0.5, 0.92],
    skyHorizonRadiance: [0.72, 0.8, 0.93],
    groundAlbedo: 0.2,
    roofAlbedo: 0.3,
    facadeAlbedo: { 1: 0.35, 2: 0.3, 3: 0.55, 4: 0.22, 5: 0.35, 6: 0.3, 7: 0.12 },
    note: 'Indirect light only (sky + one sun bounce); direct sun is left to the renderer. Equinox, 14:00 apparent solar time at the pack origin.',
  };
}

/** Occluder raster around one tile. */
class OccluderRaster {
  readonly originE: number;
  readonly originN: number;
  readonly size: number;
  readonly top: Float32Array;
  readonly albedo: Float32Array;
  /** 1 where the top is a building roof, 0 for bare terrain. */
  readonly building: Uint8Array;
  readonly slabBottom: Float32Array;
  readonly slabTop: Float32Array;
  /** Lazily traced sky visibility of each cell's top surface (NaN = not traced yet). */
  readonly skyView: Float32Array;
  maxZ = Number.NEGATIVE_INFINITY;

  constructor(tile: TileIndex) {
    this.originE = tile.tx * CITY_TILE_SIZE_M - GI_APRON_M;
    this.originN = tile.ty * CITY_TILE_SIZE_M - GI_APRON_M;
    this.size = (CITY_TILE_SIZE_M + 2 * GI_APRON_M) / RASTER_M;
    const n = this.size * this.size;
    this.top = new Float32Array(n).fill(Number.NaN);
    this.albedo = new Float32Array(n);
    this.building = new Uint8Array(n);
    this.slabBottom = new Float32Array(n).fill(Number.POSITIVE_INFINITY);
    this.slabTop = new Float32Array(n).fill(Number.NEGATIVE_INFINITY);
    this.skyView = new Float32Array(n).fill(Number.NaN);
  }

  index(e: number, n: number): number {
    const c = Math.floor((e - this.originE) / RASTER_M);
    const r = Math.floor((n - this.originN) / RASTER_M);
    return c < 0 || r < 0 || c >= this.size || r >= this.size ? -1 : r * this.size + c;
  }

  /** Calls `fn(cellIndex, centreE, centreN)` for every cell centre inside a 2D polygon. */
  fill(
    ring: readonly number[],
    holes: readonly (readonly number[])[],
    fn: (i: number, e: number, n: number) => void,
  ): void {
    let minE = Infinity;
    let maxE = -Infinity;
    let minN = Infinity;
    let maxN = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      minE = Math.min(minE, ring[i] as number);
      maxE = Math.max(maxE, ring[i] as number);
      minN = Math.min(minN, ring[i + 1] as number);
      maxN = Math.max(maxN, ring[i + 1] as number);
    }
    const c0 = Math.max(0, Math.floor((minE - this.originE) / RASTER_M));
    const c1 = Math.min(this.size - 1, Math.floor((maxE - this.originE) / RASTER_M));
    const r0 = Math.max(0, Math.floor((minN - this.originN) / RASTER_M));
    const r1 = Math.min(this.size - 1, Math.floor((maxN - this.originN) / RASTER_M));
    for (let r = r0; r <= r1; r += 1) {
      const n = this.originN + (r + 0.5) * RASTER_M;
      for (let c = c0; c <= c1; c += 1) {
        const e = this.originE + (c + 0.5) * RASTER_M;
        if (insideRing(ring, e, n) && !holes.some((h) => insideRing(h, e, n))) {
          fn(r * this.size + c, e, n);
        }
      }
    }
  }
}

function insideRing(ring: readonly number[], x: number, y: number): boolean {
  let inside = false;
  const n = ring.length / 2;
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const xi = ring[i * 2] as number;
    const yi = ring[i * 2 + 1] as number;
    const xj = ring[j * 2] as number;
    const yj = ring[j * 2 + 1] as number;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

/** Fixed, deterministic cosine-weighted hemisphere samples (Hammersley) around +Z. */
function cosineSamples(count: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (let i = 0; i < count; i += 1) {
    let bits = i;
    bits = ((bits << 16) | (bits >>> 16)) >>> 0;
    bits = (((bits & 0x55555555) << 1) | ((bits & 0xaaaaaaaa) >>> 1)) >>> 0;
    bits = (((bits & 0x33333333) << 2) | ((bits & 0xcccccccc) >>> 2)) >>> 0;
    bits = (((bits & 0x0f0f0f0f) << 4) | ((bits & 0xf0f0f0f0) >>> 4)) >>> 0;
    bits = (((bits & 0x00ff00ff) << 8) | ((bits & 0xff00ff00) >>> 8)) >>> 0;
    const u = (i + 0.5) / count;
    const v = bits / 2 ** 32;
    const r = Math.sqrt(u);
    const phi = 2 * Math.PI * v;
    out.push([r * Math.cos(phi), r * Math.sin(phi), Math.sqrt(Math.max(0, 1 - u))]);
  }
  return out;
}

const SKY_VIEW_SAMPLES = cosineSamples(12);

const AXES: readonly [number, number, number][] = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** Rotates a +Z-hemisphere sample onto `axis`. */
function orient(
  s: readonly [number, number, number],
  axis: readonly [number, number, number],
): [number, number, number] {
  const [ax, ay, az] = axis;
  const polar = Math.abs(az) > 0.9;
  const tx = polar ? 1 : 0;
  const ty = 0;
  const tz = polar ? 0 : 1;
  // b = axis × t, t' = b × axis
  let bx = ay * tz - az * ty;
  let by = az * tx - ax * tz;
  let bz = ax * ty - ay * tx;
  const bl = Math.hypot(bx, by, bz);
  bx /= bl;
  by /= bl;
  bz /= bl;
  const cx = by * az - bz * ay;
  const cy = bz * ax - bx * az;
  const cz = bx * ay - by * ax;
  return [
    s[0] * cx + s[1] * bx + s[2] * ax,
    s[0] * cy + s[1] * by + s[2] * ay,
    s[0] * cz + s[1] * bz + s[2] * az,
  ];
}

type Hit =
  | { kind: 'sky' }
  | {
      kind: 'surface';
      e: number;
      n: number;
      z: number;
      normal: [number, number, number];
      albedo: number;
    };

export interface GiTileStats {
  readonly probes: number;
  readonly validProbes: number;
  readonly dims: readonly [number, number, number];
  readonly spacingM: readonly [number, number, number];
  readonly meanSkyVisibility: number;
}

export interface BakedGi {
  readonly volume: GiProbeVolumeData;
  readonly stats: GiTileStats;
}

export class GiProbeBaker {
  readonly #config: CityPackConfig;
  readonly #opts: GiOptions;
  readonly #ref: GiReference;
  readonly #sun: [number, number, number];
  readonly #samples: [number, number, number][];

  constructor(config: CityPackConfig, opts: GiOptions = DEFAULT_GI_OPTIONS) {
    this.#config = config;
    this.#opts = opts;
    this.#ref = giReferenceFor(config);
    const el = (this.#ref.sunElevationDeg * Math.PI) / 180;
    const az = (this.#ref.sunAzimuthDeg * Math.PI) / 180;
    this.#sun = [Math.cos(el) * Math.sin(az), Math.cos(el) * Math.cos(az), Math.sin(el)];
    this.#samples = cosineSamples(opts.raysPerDirection);
  }

  get reference(): GiReference {
    return this.#ref;
  }

  #raster(
    tile: TileIndex,
    field: TerrainField,
    buildings: readonly ProjectedBuilding[],
    overhead: readonly OverheadFeature[],
  ): OccluderRaster {
    const ras = new OccluderRaster(tile);
    for (let r = 0; r < ras.size; r += 1) {
      for (let c = 0; c < ras.size; c += 1) {
        const i = r * ras.size + c;
        const h = field.tryHeightAt(
          ras.originE + (c + 0.5) * RASTER_M,
          ras.originN + (r + 0.5) * RASTER_M,
        );
        ras.top[i] = h;
        ras.albedo[i] = this.#ref.groundAlbedo;
        if (!Number.isNaN(h)) {
          ras.maxZ = Math.max(ras.maxZ, h);
        }
      }
    }
    const minE = ras.originE;
    const minN = ras.originN;
    const maxE = minE + ras.size * RASTER_M;
    const maxN = minN + ras.size * RASTER_M;
    for (const b of buildings) {
      // A building too long for one tile is judged by its extent, not by its far-away centroid.
      const x = b.cutExtent;
      if (
        (x?.maxE ?? b.centroidE) < minE - 200 ||
        (x?.minE ?? b.centroidE) > maxE + 200 ||
        (x?.maxN ?? b.centroidN) < minN - 200 ||
        (x?.minN ?? b.centroidN) > maxN + 200
      ) {
        continue;
      }
      const facade = inferFacadeClass(
        b.source.gmlId,
        b.source.usage,
        b.source.measuredHeightM ?? b.topZ - b.baseZ,
      );
      const wallAlbedo = this.#ref.facadeAlbedo[facade];
      for (const poly of b.polygons) {
        const tri = triangulatePlanar3(
          [...poly.exterior],
          poly.interiors.map((h) => [...h]),
        );
        if (
          !tri ||
          tri.normal[2] < 0.2 ||
          (poly.surface !== 'roof' && poly.surface !== 'unknown' && poly.surface !== 'floor')
        ) {
          continue;
        }
        const [nx, ny, nz] = tri.normal;
        const x0 = poly.exterior[0] as number;
        const y0 = poly.exterior[1] as number;
        const z0 = poly.exterior[2] as number;
        const ring2 = (ring: Float64Array): number[] => {
          const out: number[] = [];
          for (let i = 0; i < ring.length; i += 3) {
            out.push(ring[i] as number, ring[i + 1] as number);
          }
          return out;
        };
        ras.fill(ring2(poly.exterior), poly.interiors.map(ring2), (i, e, n) => {
          const z = z0 - (nx * (e - x0) + ny * (n - y0)) / nz;
          const prev = ras.top[i] as number;
          if (Number.isNaN(prev) || z > prev) {
            ras.top[i] = z;
            // Roof cells keep the wall albedo for side hits; the top itself uses the roof albedo.
            ras.albedo[i] = wallAlbedo;
            ras.building[i] = 1;
            ras.maxZ = Math.max(ras.maxZ, z);
          }
        });
      }
    }
    for (const o of overhead) {
      let polys: number[][];
      if (o.shape === 'polygon') {
        polys = [o.points];
      } else {
        const tris = ribbonTriangles(o.points, { width: o.width });
        polys = [];
        for (let t = 0; t + 5 < tris.length; t += 6) {
          polys.push(tris.slice(t, t + 6));
        }
      }
      for (const ring of polys) {
        ras.fill(ring, [], (i) => {
          const ground = ras.top[i] as number;
          if (Number.isNaN(ground)) {
            return;
          }
          const bottom = ground + o.clearanceM;
          ras.slabBottom[i] = Math.min(ras.slabBottom[i] as number, bottom);
          ras.slabTop[i] = Math.max(ras.slabTop[i] as number, bottom + o.thicknessM);
          ras.maxZ = Math.max(ras.maxZ, bottom + o.thicknessM);
        });
      }
    }
    return ras;
  }

  /** Marches a ray through the raster. */
  #trace(
    ras: OccluderRaster,
    e: number,
    n: number,
    z: number,
    d: readonly [number, number, number],
  ): Hit {
    let t = 0.75;
    let prevZ = z;
    while (t < RAY_MAX_M) {
      const qe = e + d[0] * t;
      const qn = n + d[1] * t;
      const qz = z + d[2] * t;
      if (d[2] > 0 && qz > ras.maxZ) {
        return { kind: 'sky' };
      }
      const i = ras.index(qe, qn);
      if (i < 0) {
        return { kind: 'sky' };
      }
      const top = ras.top[i] as number;
      if (!Number.isNaN(top) && qz <= top) {
        if (prevZ > top) {
          // Came down onto the top of this cell: ground or roof.
          const roof = ras.building[i] === 1;
          return {
            kind: 'surface',
            e: qe,
            n: qn,
            z: top,
            normal: [0, 0, 1],
            albedo: roof ? this.#ref.roofAlbedo : this.#ref.groundAlbedo,
          };
        }
        const hl = Math.hypot(d[0], d[1]) || 1;
        return {
          kind: 'surface',
          e: qe - (d[0] / hl) * RASTER_M,
          n: qn - (d[1] / hl) * RASTER_M,
          z: qz,
          normal: [-d[0] / hl, -d[1] / hl, 0],
          albedo: ras.albedo[i] as number,
        };
      }
      // Slabs are thinner than a step: test the whole segment since the last sample, not a point.
      const slabBottom = ras.slabBottom[i] as number;
      const slabTop = ras.slabTop[i] as number;
      if (Math.max(prevZ, qz) >= slabBottom && Math.min(prevZ, qz) <= slabTop) {
        const fromAbove = prevZ > slabTop;
        return {
          kind: 'surface',
          e: qe,
          n: qn,
          z: fromAbove ? slabTop : slabBottom,
          normal: [0, 0, fromAbove ? 1 : -1],
          albedo: SLAB_ALBEDO,
        };
      }
      prevZ = qz;
      t += Math.min(4, 0.75 + t * 0.06);
    }
    return { kind: 'sky' };
  }

  #skyRadiance(d: readonly [number, number, number]): [number, number, number] {
    const up = Math.max(0, d[2]);
    const k = Math.sqrt(up);
    const z = this.#ref.skyZenithRadiance;
    const h = this.#ref.skyHorizonRadiance;
    return [h[0] + (z[0] - h[0]) * k, h[1] + (z[1] - h[1]) * k, h[2] + (z[2] - h[2]) * k];
  }

  /**
   * Cosine-weighted sky visibility of the top surface of a raster cell (traced once per cell), so
   * light bounced off a narrow street or a platform under a canopy is dimmer than off a plaza.
   */
  #cellSkyView(ras: OccluderRaster, i: number): number {
    const cached = ras.skyView[i] as number;
    if (!Number.isNaN(cached)) {
      return cached;
    }
    const e = ras.originE + ((i % ras.size) + 0.5) * RASTER_M;
    const n = ras.originN + (Math.floor(i / ras.size) + 0.5) * RASTER_M;
    let open = 0;
    for (const d of SKY_VIEW_SAMPLES) {
      if (this.#trace(ras, e, n, (ras.top[i] as number) + 0.1, d).kind === 'sky') {
        open += 1;
      }
    }
    const view = open / SKY_VIEW_SAMPLES.length;
    ras.skyView[i] = view;
    return view;
  }

  /** Fraction of the unoccluded sky irradiance reaching a hit point. */
  #hitSkyView(ras: OccluderRaster, hit: Extract<Hit, { kind: 'surface' }>): number {
    const i = ras.index(hit.e, hit.n);
    if (i < 0 || Number.isNaN(ras.top[i])) {
      return hit.normal[2] > 0.5 ? 1 : 0.5;
    }
    const floor = this.#cellSkyView(ras, i);
    if (hit.normal[2] > 0.5) {
      return hit.z > (ras.top[i] as number) + 0.5 ? 1 : floor; // slab tops lie open to the sky
    }
    if (hit.normal[2] < -0.5) {
      return 0; // undersides see no sky
    }
    // A wall sees half the sky; the canyon in front matters less the higher the point is.
    const lift = Math.min(1, Math.max(0, hit.z - (ras.top[i] as number)) / WALL_SKY_LIFT_M);
    return 0.5 * (floor + (1 - floor) * lift);
  }

  /** Outgoing radiance of a lit diffuse surface point (sun + approximate sky ambient). */
  #bounce(ras: OccluderRaster, hit: Extract<Hit, { kind: 'surface' }>): [number, number, number] {
    const s = this.#sun;
    const cos = hit.normal[0] * s[0] + hit.normal[1] * s[1] + hit.normal[2] * s[2];
    let sunlit = 0;
    if (cos > 0) {
      const probe = this.#trace(
        ras,
        hit.e + hit.normal[0] * 0.3,
        hit.n + hit.normal[1] * 0.3,
        hit.z + hit.normal[2] * 0.3 + 0.05,
        s,
      );
      sunlit = probe.kind === 'sky' ? cos : 0;
    }
    const skyView = this.#hitSkyView(ras, hit);
    const out: [number, number, number] = [0, 0, 0];
    for (let c = 0; c < 3; c += 1) {
      const skyIrr = Math.PI * 0.6 * (this.#ref.skyHorizonRadiance[c] as number) * skyView;
      out[c] = (hit.albedo / Math.PI) * ((this.#ref.sunIrradiance[c] as number) * sunlit + skyIrr);
    }
    return out;
  }

  bake(
    tile: TileIndex,
    field: TerrainField,
    buildings: readonly ProjectedBuilding[],
    overhead: readonly OverheadFeature[],
    attributionIds: readonly string[],
  ): BakedGi {
    const ras = this.#raster(tile, field, buildings, overhead);
    const hs = this.#opts.horizontalSpacingM;
    const nx = Math.round(CITY_TILE_SIZE_M / hs) + 1;
    const ny = nx;
    const tileE = tile.tx * CITY_TILE_SIZE_M;
    const tileN = tile.ty * CITY_TILE_SIZE_M;
    let minG = Number.POSITIVE_INFINITY;
    for (let iy = 0; iy < ny; iy += 1) {
      for (let ix = 0; ix < nx; ix += 1) {
        const g = field.tryHeightAt(
          tileE + Math.min(ix * hs, CITY_TILE_SIZE_M - 1e-6),
          tileN + Math.min(iy * hs, CITY_TILE_SIZE_M - 1e-6),
        );
        if (!Number.isNaN(g)) {
          minG = Math.min(minG, g);
        }
      }
    }
    // Over open water no probe column has ground: the grid starts at sea level (T.P. 0) and its
    // probes are marked invalid below.
    const originUp = (Number.isFinite(minG) ? Math.floor(minG) : 0) + 1.5;
    const range = Math.max(ras.maxZ + 4 - originUp, this.#opts.minVerticalSpacingM);
    const dz = Math.max(
      this.#opts.minVerticalSpacingM,
      Math.ceil(range / (this.#opts.maxLayers - 1)),
    );
    const nz = Math.min(this.#opts.maxLayers, Math.ceil(range / dz) + 1);
    const count = nx * ny * nz;
    const linear = new Float32Array(count * 6 * 3);
    const validity = new Uint8Array(count);
    let skySum = 0;
    let valid = 0;
    for (let iz = 0; iz < nz; iz += 1) {
      for (let iy = 0; iy < ny; iy += 1) {
        for (let ix = 0; ix < nx; ix += 1) {
          const e = tileE + ix * hs;
          const n = tileN + iy * hs;
          const z = originUp + iz * dz;
          const p = (iz * ny + iy) * nx + ix;
          const cell = ras.index(e, n);
          const top = cell >= 0 ? (ras.top[cell] as number) : Number.NaN;
          const inSlab =
            cell >= 0 &&
            z >= (ras.slabBottom[cell] as number) &&
            z <= (ras.slabTop[cell] as number);
          const buried = Number.isNaN(top) || z <= top || inSlab;
          validity[p] = buried ? 0 : 1;
          if (buried) {
            continue;
          }
          valid += 1;
          let skyHits = 0;
          for (let dir = 0; dir < 6; dir += 1) {
            const axis = AXES[dir] as [number, number, number];
            let r = 0;
            let g = 0;
            let b = 0;
            for (const s of this.#samples) {
              const d = orient(s, axis);
              const hit = this.#trace(ras, e, n, z, d);
              let L: [number, number, number];
              if (hit.kind === 'sky') {
                if (d[2] <= 0) {
                  // Leaving the raster downward: open ground beyond the apron.
                  L = this.#bounce(ras, {
                    kind: 'surface',
                    e,
                    n,
                    z: top,
                    normal: [0, 0, 1],
                    albedo: this.#ref.groundAlbedo,
                  });
                } else {
                  L = this.#skyRadiance(d);
                  skyHits += 1;
                }
              } else {
                L = this.#bounce(ras, hit);
              }
              r += L[0];
              g += L[1];
              b += L[2];
            }
            const k = Math.PI / this.#samples.length;
            const o = (((dir * nz + iz) * ny + iy) * nx + ix) * 3;
            linear[o] = r * k;
            linear[o + 1] = g * k;
            linear[o + 2] = b * k;
          }
          skySum += skyHits / (6 * this.#samples.length);
        }
      }
    }
    return {
      volume: {
        epsg: this.#config.epsgZone,
        tile,
        packScope: false,
        meta: { cityId: this.#config.cityId, attributionIds: [...attributionIds] },
        originEasting: tileE,
        originNorthing: tileN,
        originUpTp: originUp,
        spacingM: [hs, hs, dz],
        dims: [nx, ny, nz],
        irradiance: packIrradianceHalf(linear),
        validity,
      },
      stats: {
        probes: count,
        validProbes: valid,
        dims: [nx, ny, nz],
        spacingM: [hs, hs, dz],
        meanSkyVisibility: valid > 0 ? skySum / valid : 0,
      },
    };
  }
}

export { GI_PROBE_DIRECTIONS };
