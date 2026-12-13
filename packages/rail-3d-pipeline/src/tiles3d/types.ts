import type { SpatialCoordinateTransformer } from '../coords.ts';

/** 4x4 column-major Float64 matrix (3D Tiles & glTF convention). */
export type Mat4 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

export type Vec3 = readonly [number, number, number];

export type TileContainerFormat = 'b3dm' | 'glb';
export type TilesetVersion = '1.0' | '1.1';
export type GltfUpAxis = 'Y' | 'Z';

export interface TilesetBoundingVolume {
  /** `[westRad, southRad, eastRad, northRad, minHeightM, maxHeightM]` */
  readonly region?: readonly [number, number, number, number, number, number];
  readonly box?: readonly number[];
  readonly sphere?: readonly [number, number, number, number];
}

export interface TilesetContent {
  readonly uri?: string;
  readonly url?: string;
}

export interface TilesetTileNode {
  readonly boundingVolume: TilesetBoundingVolume;
  readonly geometricError: number;
  readonly refine?: 'ADD' | 'REPLACE';
  readonly transform?: readonly number[];
  readonly content?: TilesetContent;
  readonly contents?: readonly TilesetContent[];
  readonly children?: readonly TilesetTileNode[];
}

export interface TilesetJson {
  readonly asset: {
    readonly version: string;
    readonly tilesetVersion?: string;
    readonly gltfUpAxis?: string;
  };
  readonly geometricError: number;
  readonly root: TilesetTileNode;
  readonly extensionsUsed?: readonly string[];
  readonly extensionsRequired?: readonly string[];
}

export interface TilesetLeafDescriptor {
  readonly uri: string;
  readonly containerFormat: TileContainerFormat;
  readonly tilesetVersion: TilesetVersion;
  readonly gltfUpAxis: GltfUpAxis;
  readonly accumulatedTransform: Mat4;
  readonly boundingRegionRad: readonly [number, number, number, number, number, number] | null;
  readonly geometricError: number;
}

export interface WebpImageInfo {
  readonly imageIndex: number;
  readonly byteLength: number;
  readonly mimeType: string;
  readonly width: number | null;
  readonly height: number | null;
  readonly format: 'VP8' | 'VP8L' | 'VP8X' | 'unknown';
  readonly referencedByExtTextureWebp: boolean;
}

export type TypedAttributeArray =
  | Float32Array
  | Uint32Array
  | Int32Array
  | Uint16Array
  | Int16Array
  | Uint8Array
  | Int8Array;

export interface DecodedDracoAttribute {
  readonly array: TypedAttributeArray;
  readonly itemSize: number;
}

export interface DracoDecodedGeometry {
  readonly indices: Uint32Array;
  readonly attributes: Readonly<Record<string, DecodedDracoAttribute>>;
}

export interface DracoDecoderAdapter {
  decode(
    encodedBytes: Uint8Array,
    attributeIdMap: Readonly<Record<string, number>>,
  ): Promise<DracoDecodedGeometry>;
}

/** Triangle surface classification (`0 = roof`, `1 = wall`, `2 = floor`, `3 = other`). */
export const SURFACE_CLASS_ROOF = 0;
export const SURFACE_CLASS_WALL = 1;
export const SURFACE_CLASS_FLOOR = 2;
export const SURFACE_CLASS_OTHER = 3;

export interface FeatureBoundsEcef {
  readonly min: Vec3;
  readonly max: Vec3;
}

export interface FeatureTextureStats {
  readonly totalTriangles: number;
  readonly texturedTriangles: number;
  readonly untexturedTriangles: number;
  readonly roofTriangles: number;
  readonly wallTriangles: number;
  readonly floorTriangles: number;
  readonly otherTriangles: number;
}

export interface ExtractedFeature {
  readonly featureId: number;
  readonly gmlId: string | null;
  readonly metadataSource: 'b3dm-batch-table' | 'ext-structural-metadata' | 'none';
  readonly metadataClass: string | null;
  readonly properties: Readonly<Record<string, unknown>>;
  /** Flat `[x, y, z, ...]` double-precision ECEF vertex coordinates. */
  readonly positionsEcef: Float64Array;
  /** Flat `[xEast, yTp, zSouth, ...]` when a {@link SpatialCoordinateTransformer} is injected. */
  readonly positionsLocal: Float64Array | null;
  /** Flat triangle indices into `positionsEcef` / `positionsLocal`. */
  readonly indices: Uint32Array;
  /** Per-triangle surface classification (`SURFACE_CLASS_*`). */
  readonly surfaceClasses: Uint8Array;
  /** Triangle indices belonging exclusively to roofs (preserved for W2-S2). */
  readonly roofIndices: Uint32Array;
  /** Outer 2D footprint bounding box in ECEF-projected local or geodetic summary (`[minX, minZ, maxX, maxZ]` when local available, else null). */
  readonly footprintBoundsLocal: readonly [number, number, number, number] | null;
  readonly boundsEcef: FeatureBoundsEcef;
  readonly textureStats: FeatureTextureStats;
  /** Semantic flags retained after wall atlas stripping. */
  readonly wallTexturesStripped: boolean;
}

export interface WallStripSummary {
  readonly wallAtlasesStripped: boolean;
  readonly retainRoofTextures: boolean;
  readonly totalImagesInTile: number;
  readonly webpImageCount: number;
  readonly strippedImageCount: number;
  readonly strippedWallImageBytes: number;
  readonly retainedRoofImageCount: number;
  readonly retainedRoofImageBytes: number;
  readonly totalTriangles: number;
  readonly roofTriangles: number;
  readonly wallTriangles: number;
  readonly floorTriangles: number;
  readonly otherTriangles: number;
  readonly texturedTrianglesBeforeStrip: number;
  readonly untexturedRatioBeforeStrip: number;
}

export type RtcSource = 'feature-table' | 'cesium-rtc-extension' | 'both' | 'none';

export interface ParsedTileResult {
  readonly containerFormat: TileContainerFormat;
  readonly tileVersion: TilesetVersion;
  readonly uri: string | null;
  readonly extensionsUsed: readonly string[];
  readonly extensionsRequired: readonly string[];
  readonly rtcCenter: Vec3 | null;
  readonly rtcSource: RtcSource;
  readonly tilesetTransform: Mat4;
  readonly gltfUpAxis: GltfUpAxis;
  readonly webpImages: readonly WebpImageInfo[];
  readonly features: readonly ExtractedFeature[];
  readonly wallStrip: WallStripSummary;
  readonly dracoPrimitivesDecoded: number;
  readonly structuralMetadataClasses: readonly string[];
}

export interface ParseTileOptions {
  /** Optional leaf URI (used for diagnostics and cross-checking container format). */
  readonly uri?: string;
  /** Accumulated Float64 column-major tileset transform matrix (defaults to identity). */
  readonly tilesetTransform?: Mat4;
  /** Explicit glTF up-axis override (`'Y'` or `'Z'`). */
  readonly gltfUpAxis?: GltfUpAxis;
  /** Optional decoupled coordinate transformer (e.g. `@senkiro/rail-3d-core` in M2). */
  readonly transformer?: SpatialCoordinateTransformer;
  /** Optional Draco decoder adapter (defaults to lazy built-in `three` glTF Draco WASM adapter). */
  readonly dracoDecoder?: DracoDecoderAdapter;
  /**
   * Whether to strip oblique wall texture atlases per Q3 (defaults to `true`).
   * Wall textures are always dropped when `true`; roof textures may optionally be kept.
   */
  readonly stripWallAtlases?: boolean;
  /** Whether to retain roof-only textures when `stripWallAtlases` is `true` (defaults to `false`). */
  readonly retainRoofTextures?: boolean;
  /** Cosine threshold for classifying a triangle normal as roof vs wall (defaults to `0.45`). */
  readonly roofNormalCosThreshold?: number;
}
