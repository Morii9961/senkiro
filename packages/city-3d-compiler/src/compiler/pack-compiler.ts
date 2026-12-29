/**
 * Pack compiler: one `CityPackConfig` in, one city pack out. The same code compiles every city;
 * all city differences come from the config (zone, bounds, corridors, data sources).
 *
 * Output layout (relative to the pack root):
 *   pack-manifest.json
 *   tiles/{tx}_{ty}/tile.senk3d   SENK3D kind 1 (+ WALK/RAIL extension chunks)
 *   tiles/{tx}_{ty}/terrain.bin   SENK3D kind 2, absolute 5 m lattice
 *   tiles/{tx}_{ty}/gi-probes.bin SENK3D kind 3, 6-direction binary16 RGB
 *   tiles/{tx}_{ty}/r_{tx}_{ty}.jpg  aerial top view
 */

import {
  type CityPackConfig,
  cityTilePaths,
  crc32,
  encodeGiProbeVolume,
  encodeTerrainGrid,
  type GeoidSampler,
  type TileIndex,
  tileIndexForJprcs,
  tileKey,
} from '@senkiro/city-3d-core';
import { encodeCompiledCityTile } from '../pack-format.ts';
import {
  crc32Hex,
  PACK_MANIFEST_FILE,
  PACK_MANIFEST_SCHEMA,
  type PackFileRef,
  type PackManifest,
  type PackTile,
  parsePackManifest,
} from '../pack-manifest.ts';
import { BuildingBuckets } from './building-buckets.ts';
import { compileBuildingTile, isInTile } from './building-compiler.ts';
import { type CheckpointStore, fingerprintOf, saveTile, takeOverTile } from './checkpoint.ts';
import {
  type CompileContext,
  type CompileLogger,
  createCompileContext,
  planeRectToLonLatBox,
  tilePlaneRect,
  unionRects,
} from './context.ts';
import { DRAPE_OFFSETS_M } from './geometry/drape.ts';
import { TerrainField } from './geometry/terrain-field.ts';
import { DEFAULT_GI_OPTIONS, type GiOptions, GiProbeBaker } from './gi-probe-baker.ts';
import { DatasetHeightGuard } from './height-policy.ts';
import { formatJson } from './json-format.ts';
import {
  DEFAULT_ORTHO_OPTIONS,
  OrthoAtlasBaker,
  type OrthoOptions,
  orthoFileName,
} from './ortho-atlas-baker.ts';
import { extractOsmFeatures } from './osm/osm-features.ts';
import { loadOsm } from './osm/osm-source.ts';
import { type ScenePoint, StreetSceneCompiler } from './osm-drape-compiler.ts';
import { classifyFurniture, FURNITURE_VARIANTS } from './plateau/furniture-classes.ts';
import { PlateauSource } from './plateau/plateau-source.ts';
import type { ByteFetcher } from './sources/fetcher.ts';
import { type CompiledTerrainTile, TerrainCompiler } from './terrain-compiler.ts';
import { type PackScope, selectPackTiles } from './tile-selection.ts';

export const COMPILER_NAME = '@senkiro/city-3d-compiler';
export const COMPILER_VERSION = '0.1.0';

export interface PackWriter {
  write(relativePath: string, bytes: Uint8Array): Promise<void>;
}

export class MemoryPackWriter implements PackWriter {
  readonly files = new Map<string, Uint8Array>();

  async write(relativePath: string, bytes: Uint8Array): Promise<void> {
    this.files.set(relativePath, bytes);
  }
}

export interface CompilePackOptions {
  readonly config: CityPackConfig;
  readonly fetcher: ByteFetcher;
  readonly writer: PackWriter;
  readonly scope: PackScope;
  readonly generatedAt: string;
  readonly ortho?: OrthoOptions;
  readonly gi?: GiOptions;
  /** Needed only for ellipsoidal (3D Tiles) building sources. */
  readonly geoid?: GeoidSampler | null;
  readonly log?: CompileLogger;
  readonly concurrency?: number;
  /** Lets an interrupted compile continue with the tiles it had finished. */
  readonly checkpoints?: CheckpointStore;
  readonly scratchDir?: string;
  /** Only enable for a coastal scope whose DEM voids have been checked as water. */
  readonly coastalWater?: boolean;
}

export interface CompilePackResult {
  /** Tiles taken over from an earlier, interrupted run. */
  readonly resumedTiles: number;
  readonly manifest: PackManifest;
  readonly tiles: readonly TileIndex[];
}

function neighbourRing(tiles: readonly TileIndex[]): TileIndex[] {
  const out = new Map<string, TileIndex>();
  for (const t of tiles) {
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const n = { tx: t.tx + dx, ty: t.ty + dy };
        out.set(`${n.tx}_${n.ty}`, n);
      }
    }
  }
  return [...out.values()];
}

/**
 * A tile without any elevation is accepted as open water only if nothing is built there; a pack
 * without any elevation at all means the DEM sources are wrong.
 */
async function assertPlausibleTerrain(
  terrain: readonly CompiledTerrainTile[],
  buckets: BuildingBuckets,
): Promise<void> {
  const empty = terrain.filter((t) => t.stats.noData === t.stats.samples);
  if (empty.length === terrain.length) {
    throw new Error('No GSI DEM source has any data for any tile of the pack.');
  }
  for (const { tile } of empty) {
    const count = (await buckets.read(tile)).filter((b) => isInTile(b, tile)).length;
    if (count > 0) {
      throw new Error(
        `Tile ${tile.tx}_${tile.ty}: no GSI DEM source has any data under its ${count} buildings; refusing to write a flat placeholder terrain.`,
      );
    }
  }
}

export async function compileCityPack(options: CompilePackOptions): Promise<CompilePackResult> {
  const started = performance.now();
  const log = options.log ?? (() => undefined);
  const ctx = createCompileContext(options.config, options.fetcher, {
    log,
    concurrency: options.concurrency ?? 6,
  });
  const tiles = selectPackTiles(ctx, options.scope);
  log(`${options.config.cityId}: ${tiles.length} tiles in EPSG:${ctx.epsg}`);

  const buckets = await BuildingBuckets.create(tiles, options.scratchDir);
  try {
    return await compileTiles(options, ctx, tiles, buckets, started);
  } finally {
    await buckets.close();
  }
}

async function compileTiles(
  options: CompilePackOptions,
  ctx: CompileContext,
  tiles: TileIndex[],
  buckets: BuildingBuckets,
  started: number,
): Promise<CompilePackResult> {
  const log = ctx.log;
  const config = options.config;
  const orthoOpts = options.ortho ?? DEFAULT_ORTHO_OPTIONS;
  const giOpts = options.gi ?? DEFAULT_GI_OPTIONS;
  const guard = new DatasetHeightGuard();
  const area = unionRects(tiles.map((t) => tilePlaneRect(t)));
  const grow = (m: number) => ({
    minE: area.minE - m,
    minN: area.minN - m,
    maxE: area.maxE + m,
    maxN: area.maxN + m,
  });

  // Terrain (pack tiles + one ring, used by skirts, drape edges and the GI apron).
  log('terrain: fetching GSI DEM tiles');
  const terrain = new TerrainCompiler(ctx, guard);
  await terrain.prepare(neighbourRing(tiles));
  const terrainTiles = new Map(tiles.map((t) => [`${t.tx}_${t.ty}`, terrain.compileTile(t)]));
  const field = new TerrainField(
    (t) => terrainTiles.get(`${t.tx}_${t.ty}`)?.grid ?? terrain.compileTile(t).grid,
  );

  // PLATEAU buildings and point features.
  log('PLATEAU: buildings');
  const plateau = new PlateauSource(ctx, guard, options.geoid ?? null);
  const plateauBox = planeRectToLonLatBox(ctx.frame, grow(200));
  let buildingCount = 0;
  for await (const batch of plateau.buildingBatches(plateauBox)) {
    buildingCount += await buckets.add(ctx, batch);
  }
  log(`PLATEAU: ${buildingCount} buildings projected`);
  await assertPlausibleTerrain([...terrainTiles.values()], buckets);
  const scenePoints: ScenePoint[] = [];
  const furnitureNotInstanced: Record<string, number> = {};
  const pointBox = planeRectToLonLatBox(ctx.frame, grow(10));
  for (const kind of ['veg', 'frn'] as const) {
    for (const p of await plateau.loadPointFeatures(kind, pointBox)) {
      const cls =
        kind === 'veg'
          ? ({ kind: 'tree', variant: 0 } as const)
          : classifyFurniture(p.functionLabel);
      if (!cls) {
        const label = p.functionLabel ?? `code ${p.functionCode ?? 'missing'}`;
        furnitureNotInstanced[label] = (furnitureNotInstanced[label] ?? 0) + 1;
        continue;
      }
      const plane = ctx.frame.lonLatToJprcs(p.lonLatH[0], p.lonLatH[1]);
      scenePoints.push({
        id: p.gmlId,
        kind: cls.kind,
        e: plane.easting,
        n: plane.northing,
        heightM: p.heightM,
        variant: cls.variant,
        attributionId: p.attributionId,
      });
    }
  }

  // OSM street scene.
  log('OSM: reading');
  const osm = await loadOsm(ctx, planeRectToLonLatBox(ctx.frame, grow(400)));
  const features = extractOsmFeatures(osm.data, ctx.epsg);
  log(
    `OSM: ${features.roads.length} road runs, ${features.sidewalks.length} footways, ${features.crossings.length} crossings, ${features.railways.length} rail runs, ${features.points.length} points`,
  );
  // Keep DEM, buildings, instances and GI untouched. Only street surfaces can span
  // the void, joining their original land samples to the water datum at missing corners.
  const streetField = options.coastalWater
    ? new TerrainField((tile) => {
        const grid = field.grid(tile);
        return { ...grid, heights: grid.heights.map((h) => (Number.isNaN(h) ? 0 : h)) };
      })
    : field;
  if (options.coastalWater) {
    const bridges = features.overhead.filter(
      (b) => b.roadBridge && crossesWater(b.points, field, terrainTiles),
    );
    log(`OSM: coastal road bridge runs ${bridges.length}`);
    for (const b of bridges) {
      features.roads.push({
        ...b,
        highway: 'bridge',
        tags: { bridge: 'yes' },
        sidewalkLeft: false,
        sidewalkRight: false,
      });
    }
  }
  const scene = new StreetSceneCompiler(features, scenePoints, [
    ...new Set(config.osmSources.map((s) => s.attributionId)),
  ]);

  const ortho = new OrthoAtlasBaker(ctx, orthoOpts);
  const gi = new GiProbeBaker(config, giOpts);
  const manifestTiles: PackTile[] = [];
  const bytesByKind = { mesh: 0, terrain: 0, giProbes: 0, ortho: 0 };
  let totalBuildings = 0;
  let totalBuildingTriangles = 0;
  let totalInstances = 0;
  let resumedTiles = 0;
  let lastRow: number | null = null;

  const writeFile = async (path: string, bytes: Uint8Array): Promise<PackFileRef> => {
    await options.writer.write(path, bytes);
    return { path, bytes: bytes.length, crc32: crc32Hex(crc32(bytes)) };
  };

  const addTile = (entry: PackTile): void => {
    const { files, stats } = entry;
    bytesByKind.mesh += files.mesh.bytes;
    bytesByKind.terrain += files.terrain.bytes;
    bytesByKind.giProbes += files.giProbes.bytes;
    bytesByKind.ortho += files.ortho.bytes;
    totalBuildings += stats.buildings;
    totalBuildingTriangles += stats.buildingTriangles;
    totalInstances += instanceCount(stats);
    manifestTiles.push(entry);
  };
  const store = options.checkpoints;
  const fingerprint = fingerprintOf({
    compiler: COMPILER_VERSION,
    ...(options.coastalWater ? { coastalWater: 'tp-zero-banks' } : {}),
    config,
    tiles,
    ortho: orthoOpts,
    gi: giOpts,
    plateau: plateau.provenance,
    osm: osm.provenance,
  });

  for (const [index, tile] of tiles.entries()) {
    if (lastRow !== null && tile.ty !== lastRow) {
      ortho.releaseCache();
    }
    lastRow = tile.ty;
    const key = tileKey(ctx.epsg, tile);
    const paths = cityTilePaths(tile);
    const t = terrainTiles.get(`${tile.tx}_${tile.ty}`);
    if (!t) {
      throw new Error(`Terrain for ${key} was not compiled.`);
    }
    const terrainBytes = encodeTerrainGrid(t.grid);
    if (store) {
      const earlier = await takeOverTile(store, tile, {
        fingerprint,
        epsg: ctx.epsg,
        cityId: config.cityId,
        terrainCrc32: crc32Hex(crc32(terrainBytes)),
      });
      if (earlier.tile) {
        ortho.countSourceTiles(tile);
        addTile(earlier.tile);
        resumedTiles += 1;
        log(`[${index + 1}/${tiles.length}] ${key}: verified, kept from an earlier run`);
        continue;
      }
      if (earlier.reason !== null) {
        log(`${key}: compiling again (${earlier.reason})`);
      }
    }
    const buildings = await buckets.read(tile);
    const bldg = compileBuildingTile(tile, buildings, field);
    const street = scene.compileTile(tile, field, streetField);
    const attributionIds = [
      ...new Set([
        ...t.attributionIds,
        ...bldg.attributionIds,
        ...street.attributionIds,
        config.gsiOrthoSource.attributionId,
      ]),
    ].sort();
    const meshBytes = encodeCompiledCityTile({
      epsg: ctx.epsg,
      tile,
      meta: { cityId: config.cityId, attributionIds },
      buildings: bldg.mesh,
      roads: street.roads,
      crosswalks: street.crosswalks,
      curbs: street.curbs,
      water: street.water,
      instances: street.instances,
      sidewalks: street.sidewalks,
      railBeds: street.railBeds,
    });
    const giAttributions = [...new Set([...t.attributionIds, ...bldg.attributionIds])].sort();
    const baked = gi.bake(tile, field, buildings, features.overhead, giAttributions);
    const orthoImg = await ortho.bake(tile);
    const files = {
      mesh: await writeFile(paths.mesh, meshBytes),
      terrain: await writeFile(paths.terrain, terrainBytes),
      giProbes: await writeFile(paths.giProbes, encodeGiProbeVolume(baked.volume)),
      ortho: await writeFile(`${paths.dir}/${orthoFileName(tile)}`, orthoImg.jpeg),
    };
    const hasWater = options.coastalWater && t.stats.noData > 0;
    const minZ = Math.min(
      hasWater ? 0 : Infinity,
      t.stats.minHeightM ?? 0,
      ...bldg.buildings.map((b) => b.baseZ),
    );
    const maxZ = Math.max(
      hasWater ? DRAPE_OFFSETS_M.curbTop : -Infinity,
      t.stats.maxHeightM ?? 0,
      bldg.stats.maxTopTpM ?? Number.NEGATIVE_INFINITY,
    );
    const entry: PackTile = {
      key,
      tx: tile.tx,
      ty: tile.ty,
      heightRangeM: [Math.floor(minZ * 100) / 100, Math.ceil(maxZ * 100) / 100],
      files,
      attributionIds,
      stats: {
        buildings: bldg.stats.buildings,
        buildingTriangles: bldg.stats.triangles,
        skirtQuads: bldg.stats.skirtQuads,
        buildingLods: { ...bldg.stats.lodCounts },
        roadTriangles: street.stats.roadTriangles,
        sidewalkTriangles: street.stats.sidewalkTriangles,
        crosswalkTriangles: street.stats.crosswalkTriangles,
        curbTriangles: street.stats.curbTriangles,
        railTriangles: street.stats.railTriangles,
        waterTriangles: street.stats.waterTriangles,
        instances: { ...street.stats.instances },
        terrainSamplesBySource: { ...t.stats.bySource },
        terrainNoData: t.stats.noData,
        drapeNoDataPieces: street.stats.noDataPieces,
        giProbes: baked.stats.probes,
        giValidProbes: baked.stats.validProbes,
        giDims: [...baked.stats.dims] as [number, number, number],
        giMeanSkyVisibility: Math.round(baked.stats.meanSkyVisibility * 1000) / 1000,
      },
    };
    addTile(entry);
    if (store) {
      await saveTile(store, tile, fingerprint, entry);
    }
    log(
      `[${index + 1}/${tiles.length}] ${key}: ${bldg.stats.buildings} bldg / ${bldg.stats.triangles} tri, roads ${street.stats.roadTriangles}, inst ${instanceCount(entry.stats)}, ${(files.mesh.bytes / 1024).toFixed(0)} KiB mesh`,
    );
  }

  const usedAttributions = new Set(manifestTiles.flatMap((t) => t.attributionIds));
  // The geoid model is credited only if a dataset was actually converted with it.
  if (guard.entries().some((e) => e.treatment === 'geoid-subtracted-once')) {
    usedAttributions.add(config.verticalDatum.geoidAttributionId);
  }
  for (const s of config.stationHeroAnchors) {
    usedAttributions.add(s.coordinateAttributionId);
  }
  const scopeCorridors =
    options.scope.kind === 'corridor' ? config.railCorridors.map((c) => c.corridorId) : [];
  const bufferM =
    options.scope.kind === 'corridor' && config.railCorridors.length > 0
      ? (options.scope.bufferOverrideM ?? Math.max(...config.railCorridors.map((c) => c.bufferM)))
      : null;
  const manifest: PackManifest = {
    schema: PACK_MANIFEST_SCHEMA,
    cityId: config.cityId,
    displayName: config.displayName,
    epsg: ctx.epsg,
    tileSizeM: 256,
    generatedAt: options.generatedAt,
    compiler: { name: COMPILER_NAME, version: COMPILER_VERSION },
    scope: { kind: options.scope.kind, bufferM, corridorIds: scopeCorridors },
    origin: {
      lonLat: [config.originLonLat[0], config.originLonLat[1]],
      easting: ctx.frame.originJprcs.easting,
      northing: ctx.frame.originJprcs.northing,
    },
    layout: {
      tileDir: 'tiles/{tx}_{ty}',
      mesh: 'tile.senk3d',
      terrain: 'terrain.bin',
      giProbes: 'gi-probes.bin',
      ortho: 'r_{tx}_{ty}.jpg',
    },
    conventions: {
      axes: 'Tile-local metres (east, north) from the tile south-west corner on the zone plane, up = orthometric T.P. metres; scene axes via enuToSceneXYZ (+X east, +Y up, -Z north).',
      terrainTriangulation: 'sw-ne',
      drapeOffsetsM: { ...DRAPE_OFFSETS_M },
      extensionChunks: {
        WALK: 'sidewalks, footways and pedestrian areas (draped-surface layout of ROAD)',
        RAIL: 'ground-level railway trackbed corridors (draped-surface layout of ROAD)',
      },
      orthoRows: 'north-to-south',
      furnitureVariants: { ...FURNITURE_VARIANTS },
      instanceYaw: 'radians counter-clockwise from grid east; street lights face the nearest road',
      facadeClassNote:
        'aFacade classes are a deterministic inference from PLATEAU bldg:usage and height; PLATEAU does not survey facade materials.',
    },
    ortho: {
      sizePx: orthoOpts.sizePx,
      metersPerPixel: 256 / orthoOpts.sizePx,
      jpegQuality: orthoOpts.jpegQuality,
    },
    gi: {
      horizontalSpacingM: giOpts.horizontalSpacingM,
      raysPerDirection: giOpts.raysPerDirection,
      reference: { ...gi.reference },
    },
    heightLedger: summariseLedger(guard),
    sources: {
      plateau: plateau.provenance.map((p) => ({ ...p })),
      plateauFurnitureNotInstanced: furnitureNotInstanced,
      osm: osm.provenance.map((p) => ({ ...p })),
      gsiDem: config.gsiDemSources.map((s) => ({
        id: s.id,
        product: s.product,
        tileUrlTemplate: s.tileUrlTemplate,
        zoom: s.zoom,
        priority: s.priority,
        ...terrain.fetchSummary().find((f) => f.sourceId === s.id),
      })),
      gsiOrtho: {
        id: config.gsiOrthoSource.id,
        tileUrlTemplate: config.gsiOrthoSource.tileUrlTemplate,
        zoom: config.gsiOrthoSource.zoom,
        fetchedTiles: ortho.fetchedTiles,
      },
    },
    attributions: config.attributions.filter((a) => usedAttributions.has(a.id)),
    tiles: manifestTiles,
    totals: {
      tiles: manifestTiles.length,
      bytes: bytesByKind.mesh + bytesByKind.terrain + bytesByKind.giProbes + bytesByKind.ortho,
      bytesByKind,
      buildings: totalBuildings,
      buildingTriangles: totalBuildingTriangles,
      instances: totalInstances,
      compileSeconds: Math.round((performance.now() - started) / 100) / 10,
    },
  };
  const validated = parsePackManifest(manifest);
  await options.writer.write(PACK_MANIFEST_FILE, new TextEncoder().encode(formatJson(validated)));
  await store?.clear();
  return { manifest: validated, tiles, resumedTiles };
}

function instanceCount({ instances }: PackTile['stats']): number {
  return instances.streetlight + instances.tree + instances.furniture;
}

/** Collapses per-file ledger entries into one line per source file family. */
function summariseLedger(guard: DatasetHeightGuard): PackManifest['heightLedger'] {
  const groups = new Map<string, PackManifest['heightLedger'][number] & { count: number }>();
  for (const e of guard.entries()) {
    // GSI tiles: one entry per product/zoom; PLATEAU: one entry per CityGML file.
    const family =
      e.sourceKind === 'gsi-dem' ? e.datasetKey.split('/').slice(0, 2).join('/') : e.datasetKey;
    const existing = groups.get(family);
    if (existing) {
      existing.count += 1;
    } else {
      groups.set(family, { ...e, datasetKey: family, count: 1 });
    }
  }
  return [...groups.values()].map(({ count, ...e }) => ({
    ...e,
    datasetKey: count > 1 ? `${e.datasetKey} (${count} tiles)` : e.datasetKey,
  }));
}

/** Check the entire mapped bridge once so a tile boundary never truncates its road ribbon. */
function crossesWater(
  points: readonly number[],
  field: TerrainField,
  tiles: ReadonlyMap<string, CompiledTerrainTile>,
): boolean {
  for (let i = 2; i < points.length; i += 2) {
    const x = points[i - 2] as number;
    const y = points[i - 1] as number;
    const dx = (points[i] as number) - x;
    const dy = (points[i + 1] as number) - y;
    const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 2.5));
    for (let j = 0; j <= steps; j++) {
      const e = x + (dx * j) / steps;
      const n = y + (dy * j) / steps;
      const { tx, ty } = tileIndexForJprcs(e, n);
      if (tiles.has(`${tx}_${ty}`) && Number.isNaN(field.tryHeightAt(e, n))) {
        return true;
      }
    }
  }
  return false;
}
