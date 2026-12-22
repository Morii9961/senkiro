/**
 * `pack-manifest.json`: the index of a compiled city pack — tiles, files with byte sizes and
 * whole-file CRC-32, measured statistics, the exact sources used and their attributions. The
 * streaming layer refuses to load a pack whose manifest is missing or fails this schema.
 * No Node dependencies (shared by compiler and worker).
 */

import { isJprcsEpsg, type JprcsEpsg } from '@senkiro/city-3d-core';
import { z } from 'zod';

export const PACK_MANIFEST_FILE = 'pack-manifest.json';
export const PACK_MANIFEST_SCHEMA = 'senkiro.city-3d-pack/1';

const crcHex = z.string().regex(/^[0-9a-f]{8}$/);
const relPath = z.string().regex(/^tiles\/-?\d+_-?\d+\/[A-Za-z0-9_.-]+$/);

export const packFileRefSchema = z.strictObject({
  path: relPath,
  bytes: z.number().int().positive(),
  crc32: crcHex,
});
export type PackFileRef = z.infer<typeof packFileRefSchema>;

const numberRecord = z.record(z.string(), z.number());

export const packTileSchema = z.strictObject({
  key: z.string().regex(/^\d{4}\/-?\d+_-?\d+$/),
  tx: z.number().int(),
  ty: z.number().int(),
  /** Orthometric T.P. range of terrain and buildings in the tile (for frustum culling). */
  heightRangeM: z.tuple([z.number(), z.number()]),
  files: z.strictObject({
    mesh: packFileRefSchema,
    terrain: packFileRefSchema,
    giProbes: packFileRefSchema,
    ortho: packFileRefSchema,
  }),
  attributionIds: z.array(z.string()).min(1),
  stats: z.strictObject({
    buildings: z.number().int().nonnegative(),
    buildingTriangles: z.number().int().nonnegative(),
    skirtQuads: z.number().int().nonnegative(),
    buildingLods: numberRecord,
    roadTriangles: z.number().int().nonnegative(),
    sidewalkTriangles: z.number().int().nonnegative(),
    crosswalkTriangles: z.number().int().nonnegative(),
    curbTriangles: z.number().int().nonnegative(),
    railTriangles: z.number().int().nonnegative(),
    waterTriangles: z.number().int().nonnegative(),
    instances: z.strictObject({
      streetlight: z.number().int().nonnegative(),
      tree: z.number().int().nonnegative(),
      furniture: z.number().int().nonnegative(),
    }),
    terrainSamplesBySource: numberRecord,
    terrainNoData: z.number().int().nonnegative(),
    drapeNoDataPieces: z.number().int().nonnegative(),
    giProbes: z.number().int().nonnegative(),
    giValidProbes: z.number().int().nonnegative(),
    giDims: z.tuple([z.number().int(), z.number().int(), z.number().int()]),
    giMeanSkyVisibility: z.number(),
  }),
});
export type PackTile = z.infer<typeof packTileSchema>;

export const packManifestSchema = z.strictObject({
  schema: z.literal(PACK_MANIFEST_SCHEMA),
  cityId: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  displayName: z.strictObject({ ja: z.string(), en: z.string() }),
  epsg: z.custom<JprcsEpsg>((v) => isJprcsEpsg(v)),
  tileSizeM: z.literal(256),
  generatedAt: z.string(),
  compiler: z.strictObject({ name: z.string(), version: z.string() }),
  scope: z.strictObject({
    kind: z.enum(['bbox', 'corridor', 'tiles']),
    bufferM: z.number().nullable(),
    corridorIds: z.array(z.string()),
  }),
  origin: z.strictObject({
    lonLat: z.tuple([z.number(), z.number()]),
    easting: z.number(),
    northing: z.number(),
  }),
  layout: z.strictObject({
    tileDir: z.literal('tiles/{tx}_{ty}'),
    mesh: z.literal('tile.senk3d'),
    terrain: z.literal('terrain.bin'),
    giProbes: z.literal('gi-probes.bin'),
    ortho: z.literal('r_{tx}_{ty}.jpg'),
  }),
  conventions: z.strictObject({
    axes: z.string(),
    terrainTriangulation: z.literal('sw-ne'),
    drapeOffsetsM: numberRecord,
    extensionChunks: z.record(z.string(), z.string()),
    orthoRows: z.literal('north-to-south'),
    /** `INST.variant` numbering of street furniture. */
    furnitureVariants: numberRecord,
    instanceYaw: z.string(),
    facadeClassNote: z.string(),
  }),
  ortho: z.strictObject({
    sizePx: z.number().int(),
    metersPerPixel: z.number(),
    jpegQuality: z.number(),
  }),
  gi: z.strictObject({
    horizontalSpacingM: z.number(),
    raysPerDirection: z.number().int(),
    reference: z.record(z.string(), z.unknown()),
  }),
  heightLedger: z.array(
    z.strictObject({
      datasetKey: z.string(),
      sourceKind: z.string(),
      treatment: z.enum(['orthometric-pass-through', 'geoid-subtracted-once']),
      geoidModel: z.string().nullable(),
    }),
  ),
  sources: z.strictObject({
    plateau: z.array(z.record(z.string(), z.unknown())),
    /** CityFurniture features that are not free-standing objects, by code-list label. */
    plateauFurnitureNotInstanced: numberRecord,
    osm: z.array(z.record(z.string(), z.unknown())),
    gsiDem: z.array(z.record(z.string(), z.unknown())),
    gsiOrtho: z.record(z.string(), z.unknown()),
  }),
  attributions: z.array(
    z.strictObject({ id: z.string(), text: z.string(), url: z.string(), license: z.string() }),
  ),
  tiles: z.array(packTileSchema).min(1),
  totals: z.strictObject({
    tiles: z.number().int().positive(),
    bytes: z.number().int().positive(),
    bytesByKind: z.strictObject({
      mesh: z.number().int(),
      terrain: z.number().int(),
      giProbes: z.number().int(),
      ortho: z.number().int(),
    }),
    buildings: z.number().int().nonnegative(),
    buildingTriangles: z.number().int().nonnegative(),
    instances: z.number().int().nonnegative(),
    compileSeconds: z.number().nonnegative(),
  }),
});
export type PackManifest = z.infer<typeof packManifestSchema>;

export class PackManifestError extends Error {
  override readonly name = 'PackManifestError';
}

export function parsePackManifest(input: unknown): PackManifest {
  const result = packManifestSchema.safeParse(input);
  if (!result.success) {
    throw new PackManifestError(
      `pack-manifest.json is invalid:\n- ${result.error.issues
        .slice(0, 20)
        .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
        .join('\n- ')}`,
    );
  }
  const keys = new Set<string>();
  for (const tile of result.data.tiles) {
    if (keys.has(tile.key)) {
      throw new PackManifestError(`Tile ${tile.key} is listed twice.`);
    }
    keys.add(tile.key);
    if (tile.key !== `${result.data.epsg}/${tile.tx}_${tile.ty}`) {
      throw new PackManifestError(`Tile key ${tile.key} does not match (${tile.tx}, ${tile.ty}).`);
    }
  }
  return result.data;
}

export function crc32Hex(value: number): string {
  return (value >>> 0).toString(16).padStart(8, '0');
}
