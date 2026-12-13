import type { CorridorBboxWgs84 } from '../license-gate.ts';
import { IDENTITY_MAT4, isValidMat4, multiplyMat4Float64 } from './math.ts';
import type {
  GltfUpAxis,
  Mat4,
  TileContainerFormat,
  TilesetJson,
  TilesetLeafDescriptor,
  TilesetTileNode,
  TilesetVersion,
} from './types.ts';

const DEG_TO_RAD = Math.PI / 180.0;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Determines tile container format purely from the leaf URI extension (never catalog metadata).
 */
export function detectContainerFormatFromUri(
  uri: string,
): TileContainerFormat | 'tileset' | 'unknown' {
  const cleaned = uri.split(/[?#]/)[0]?.toLowerCase() ?? '';
  if (cleaned.endsWith('.b3dm')) {
    return 'b3dm';
  }
  if (cleaned.endsWith('.glb')) {
    return 'glb';
  }
  if (cleaned.endsWith('.json')) {
    return 'tileset';
  }
  return 'unknown';
}

/**
 * Parses and validates a 3D Tiles `tileset.json` manifest (supporting both 1.0 and 1.1).
 * Per W0-S1 Q2, `asset.version` inside `tileset.json` is authoritative, not catalog `format_version`.
 */
export function parseTilesetJson(raw: unknown): TilesetJson {
  if (!isRecord(raw)) {
    throw new Error('tileset.json root must be a JSON object.');
  }
  const asset = raw.asset;
  if (!isRecord(asset) || typeof asset.version !== 'string') {
    throw new Error('tileset.json missing required "asset.version".');
  }
  const version = asset.version;
  if (version !== '1.0' && version !== '1.1') {
    throw new Error(`Unsupported 3D Tiles asset.version="${version}". Expected "1.0" or "1.1".`);
  }
  const root = raw.root;
  if (!isRecord(root) || !isRecord(root.boundingVolume)) {
    throw new Error('tileset.json missing required "root.boundingVolume".');
  }
  return raw as unknown as TilesetJson;
}

/**
 * Tests whether a 3D Tiles `boundingVolume.region` (in radians) intersects a WGS84 degree bbox.
 */
export function regionIntersectsWgs84Bbox(
  regionRad: readonly [number, number, number, number, number, number],
  bboxDeg: CorridorBboxWgs84,
): boolean {
  const [westRad, southRad, eastRad, northRad] = regionRad;
  const bboxWest = bboxDeg.west * DEG_TO_RAD;
  const bboxSouth = bboxDeg.south * DEG_TO_RAD;
  const bboxEast = bboxDeg.east * DEG_TO_RAD;
  const bboxNorth = bboxDeg.north * DEG_TO_RAD;
  return !(
    eastRad < bboxWest ||
    westRad > bboxEast ||
    northRad < bboxSouth ||
    southRad > bboxNorth
  );
}

function isBoundingRegion(
  region: readonly number[] | undefined,
): region is readonly [number, number, number, number, number, number] {
  return (
    Array.isArray(region) &&
    region.length === 6 &&
    region.every((v) => typeof v === 'number' && Number.isFinite(v))
  );
}

/**
 * Traverses a 3D Tiles 1.0 or 1.1 `tileset.json` tree, accumulating Float64 transforms and
 * extracting all `.b3dm` / `.glb` leaves intersecting an optional WGS84 corridor bounding box.
 */
export function extractCorridorTilesetLeaves(
  tileset: TilesetJson,
  bboxWgs84?: CorridorBboxWgs84,
): readonly TilesetLeafDescriptor[] {
  const tilesetVersion: TilesetVersion = tileset.asset.version === '1.1' ? '1.1' : '1.0';
  const gltfUpAxis: GltfUpAxis = tileset.asset.gltfUpAxis?.toUpperCase() === 'Z' ? 'Z' : 'Y';
  const leaves: TilesetLeafDescriptor[] = [];

  const visit = (node: TilesetTileNode, parentTransform: Mat4): void => {
    const region = isBoundingRegion(node.boundingVolume.region) ? node.boundingVolume.region : null;

    if (
      bboxWgs84 !== undefined &&
      region !== null &&
      !regionIntersectsWgs84Bbox(region, bboxWgs84)
    ) {
      return;
    }

    const accumulatedTransform = isValidMat4(node.transform)
      ? multiplyMat4Float64(parentTransform, node.transform)
      : parentTransform;

    const contentList = [
      ...(node.content !== undefined ? [node.content] : []),
      ...(node.contents ?? []),
    ];

    for (const content of contentList) {
      const uri = content.uri ?? content.url;
      if (!uri) {
        continue;
      }
      const format = detectContainerFormatFromUri(uri);
      if (format === 'b3dm' || format === 'glb') {
        leaves.push({
          uri,
          containerFormat: format,
          tilesetVersion,
          gltfUpAxis,
          accumulatedTransform,
          boundingRegionRad: region,
          geometricError: node.geometricError,
        });
      }
    }

    if (node.children) {
      for (const child of node.children) {
        visit(child, accumulatedTransform);
      }
    }
  };

  visit(tileset.root, IDENTITY_MAT4);
  return leaves;
}
