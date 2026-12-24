/**
 * Full verification of a compiled pack: manifest schema, every file's size and whole-file CRC-32,
 * strict SENK3D decoding of all three binary kinds, header/tile/EPSG/cityId agreement, JPEG
 * framing, and terrain seams (neighbouring tiles must share bit-identical edge samples).
 */

import {
  crc32,
  type DecodedTerrainGrid,
  decodeGiProbeVolume,
  decodeSenK3dContainer,
  decodeTerrainGrid,
  SENK3D_KIND,
} from '@senkiro/city-3d-core';
import { decodeCompiledCityTile } from './pack-format.ts';
import {
  crc32Hex,
  PACK_MANIFEST_FILE,
  type PackFileRef,
  type PackManifest,
  type PackTile,
  parsePackManifest,
} from './pack-manifest.ts';

export interface PackVerifyReport {
  readonly manifest: PackManifest;
  readonly filesChecked: number;
  readonly bytesChecked: number;
  readonly seamsChecked: number;
  readonly maxSeamDifferenceM: number;
  readonly buildings: number;
}

export class PackVerifyError extends Error {
  override readonly name = 'PackVerifyError';
}

export interface VerifiedTile {
  readonly terrain: DecodedTerrainGrid;
  readonly files: number;
  readonly bytes: number;
}

/** Checks the four files of one tile: size, CRC-32, strict decoding and header agreement. */
export async function verifyTileFiles(
  tile: PackTile,
  pack: { readonly epsg: number; readonly cityId: string },
  read: (relativePath: string) => Promise<Uint8Array>,
): Promise<VerifiedTile> {
  let files = 0;
  let bytes = 0;
  const load = async (ref: PackFileRef): Promise<Uint8Array> => {
    const data = await read(ref.path);
    if (data.length !== ref.bytes) {
      throw new PackVerifyError(`${ref.path}: ${data.length} bytes, manifest says ${ref.bytes}.`);
    }
    const crc = crc32Hex(crc32(data));
    if (crc !== ref.crc32) {
      throw new PackVerifyError(`${ref.path}: CRC-32 ${crc}, manifest says ${ref.crc32}.`);
    }
    files += 1;
    bytes += data.length;
    return data;
  };
  const check = (
    label: string,
    header: { epsg: number; tile: { tx: number; ty: number } },
    cityId: string,
  ): void => {
    if (header.epsg !== pack.epsg || header.tile.tx !== tile.tx || header.tile.ty !== tile.ty) {
      throw new PackVerifyError(
        `${tile.key} ${label}: header names EPSG:${header.epsg} ${header.tile.tx}_${header.tile.ty}.`,
      );
    }
    if (cityId !== pack.cityId) {
      throw new PackVerifyError(`${tile.key} ${label}: META cityId ${cityId} ≠ ${pack.cityId}.`);
    }
  };
  const meshBytes = await load(tile.files.mesh);
  decodeSenK3dContainer(meshBytes, SENK3D_KIND.CITY_TILE);
  const mesh = decodeCompiledCityTile(meshBytes);
  check('tile.senk3d', mesh.header, mesh.meta.cityId);
  if ((mesh.buildings?.records.length ?? 0) !== tile.stats.buildings) {
    throw new PackVerifyError(`${tile.key}: building count differs from the manifest.`);
  }
  const terrainBytes = await load(tile.files.terrain);
  decodeSenK3dContainer(terrainBytes, SENK3D_KIND.TERRAIN_GRID);
  const terrain = decodeTerrainGrid(terrainBytes);
  check('terrain.bin', terrain.header, terrain.meta.cityId);
  const giBytes = await load(tile.files.giProbes);
  decodeSenK3dContainer(giBytes, SENK3D_KIND.GI_PROBE_VOLUME);
  const gi = decodeGiProbeVolume(giBytes);
  check('gi-probes.bin', gi.header, gi.meta.cityId);
  const jpg = await load(tile.files.ortho);
  if (
    jpg[0] !== 0xff ||
    jpg[1] !== 0xd8 ||
    jpg[jpg.length - 2] !== 0xff ||
    jpg[jpg.length - 1] !== 0xd9
  ) {
    throw new PackVerifyError(`${tile.files.ortho.path} is not a complete JPEG.`);
  }
  return { terrain, files, bytes };
}

export async function verifyPack(
  read: (relativePath: string) => Promise<Uint8Array>,
): Promise<PackVerifyReport> {
  const manifest = parsePackManifest(
    JSON.parse(new TextDecoder().decode(await read(PACK_MANIFEST_FILE))),
  );
  let files = 0;
  let bytes = 0;
  let buildings = 0;
  const terrains = new Map<string, DecodedTerrainGrid>();
  for (const tile of manifest.tiles) {
    const checked = await verifyTileFiles(tile, manifest, read);
    files += checked.files;
    bytes += checked.bytes;
    buildings += tile.stats.buildings;
    terrains.set(`${tile.tx}_${tile.ty}`, checked.terrain);
  }
  let seams = 0;
  let maxDiff = 0;
  for (const [key, a] of terrains) {
    const [tx, ty] = key.split('_').map(Number) as [number, number];
    for (const [dx, dy] of [
      [1, 0],
      [0, 1],
    ] as const) {
      const b = terrains.get(`${tx + dx}_${ty + dy}`);
      if (!b) {
        continue;
      }
      seams += 1;
      // Every lattice point present in both grids (their overlap along the shared edge).
      const s = a.spacingM;
      const e0 = Math.max(a.originEasting, b.originEasting);
      const e1 = Math.min(a.originEasting + (a.cols - 1) * s, b.originEasting + (b.cols - 1) * s);
      const n0 = Math.max(a.originNorthing, b.originNorthing);
      const n1 = Math.min(a.originNorthing + (a.rows - 1) * s, b.originNorthing + (b.rows - 1) * s);
      if (e1 < e0 || n1 < n0 || b.spacingM !== s) {
        throw new PackVerifyError(`Seam ${key}: neighbouring terrain lattices do not overlap.`);
      }
      for (let n = n0; n <= n1; n += s) {
        for (let e = e0; e <= e1; e += s) {
          const ha = a.heights[
            Math.round((n - a.originNorthing) / s) * a.cols + Math.round((e - a.originEasting) / s)
          ] as number;
          const hb = b.heights[
            Math.round((n - b.originNorthing) / s) * b.cols + Math.round((e - b.originEasting) / s)
          ] as number;
          if (Number.isNaN(ha) !== Number.isNaN(hb)) {
            throw new PackVerifyError(`Seam ${key}: no-data mismatch at (${e}, ${n}).`);
          }
          if (!Number.isNaN(ha)) {
            maxDiff = Math.max(maxDiff, Math.abs(ha - hb));
          }
        }
      }
    }
  }
  if (maxDiff !== 0) {
    throw new PackVerifyError(`Terrain seams differ by up to ${maxDiff} m.`);
  }
  return {
    manifest,
    filesChecked: files,
    bytesChecked: bytes,
    seamsChecked: seams,
    maxSeamDifferenceM: maxDiff,
    buildings,
  };
}
