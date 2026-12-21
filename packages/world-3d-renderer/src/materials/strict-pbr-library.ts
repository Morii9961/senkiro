import {
  BUILDING_PBR_SET_IDS,
  GROUND_PBR_SET_IDS,
  HDRI_IDS,
  type HdriId,
  MissingRealWorldAssetError,
  openStrictAssetLibrary,
  PBR_TEXTURE_SIZE,
  type PbrHdriManifest,
  type PbrSetEntry,
  type StrictAssetLibrary,
  type StrictAssetLoaderOptions,
  type VerifiedPbrSet,
} from '@senkiro/world-3d-assets';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import { BUILDING_DIFFUSE_TARGET_LINEAR_MEAN } from './built-surface-shader.ts';
import { decodeRadianceHdrToDataTexture } from './radiance-hdr-decoder.ts';

export type BuildingPbrSetId = (typeof BUILDING_PBR_SET_IDS)[number];
export type GroundPbrSetId = (typeof GROUND_PBR_SET_IDS)[number];

/**
 * Decodes verified JPEG bytes into tightly packed RGBA8 pixel data (`width * height * 4`).
 * Must be a genuine JPEG decoder — never synthesize procedural pixels.
 */
export type JpegPixelDecoder = (
  bytes: Uint8Array,
  expectedWidth: number,
  expectedHeight: number,
  assetPath: string,
) => Promise<Uint8Array>;

/**
 * Browser-native JPEG decoder using `createImageBitmap` + `OffscreenCanvas` (or `HTMLCanvasElement`).
 * Throws an explicit error when run in a headless environment without image decoding APIs; callers
 * in Node tests must pass a real JPEG decoder (e.g. `jpeg-js`).
 */
export const browserJpegPixelDecoder: JpegPixelDecoder = async (
  bytes,
  expectedWidth,
  expectedHeight,
  assetPath,
) => {
  if (typeof createImageBitmap !== 'function' || typeof Blob !== 'function') {
    throw new MissingRealWorldAssetError(
      'UNREADABLE',
      assetPath,
      'Runtime lacks createImageBitmap/Blob; provide an explicit real JPEG pixel decoder.',
    );
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: 'image/jpeg' });
  const bitmap = await createImageBitmap(blob);
  try {
    if (bitmap.width !== expectedWidth || bitmap.height !== expectedHeight) {
      throw new MissingRealWorldAssetError(
        'DIMENSION_MISMATCH',
        assetPath,
        `Decoded JPEG is ${bitmap.width}×${bitmap.height}, expected ${expectedWidth}×${expectedHeight}.`,
      );
    }

    if (typeof OffscreenCanvas === 'function') {
      const canvas = new OffscreenCanvas(expectedWidth, expectedHeight);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new MissingRealWorldAssetError(
          'UNREADABLE',
          assetPath,
          'OffscreenCanvas 2D context unavailable for JPEG pixel extraction.',
        );
      }
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, expectedWidth, expectedHeight);
      return new Uint8Array(
        imageData.data.buffer,
        imageData.data.byteOffset,
        imageData.data.byteLength,
      );
    }

    if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
      const canvas = document.createElement('canvas');
      canvas.width = expectedWidth;
      canvas.height = expectedHeight;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new MissingRealWorldAssetError(
          'UNREADABLE',
          assetPath,
          'HTMLCanvasElement 2D context unavailable for JPEG pixel extraction.',
        );
      }
      ctx.drawImage(bitmap, 0, 0);
      const imageData = ctx.getImageData(0, 0, expectedWidth, expectedHeight);
      return new Uint8Array(
        imageData.data.buffer,
        imageData.data.byteOffset,
        imageData.data.byteLength,
      );
    }

    throw new MissingRealWorldAssetError(
      'UNREADABLE',
      assetPath,
      'Neither OffscreenCanvas nor HTMLCanvasElement is available for JPEG pixel extraction.',
    );
  } finally {
    bitmap.close();
  }
};

export interface GroundPbrTextureTriplet {
  readonly id: GroundPbrSetId;
  readonly entry: PbrSetEntry;
  readonly physicalSizeM: readonly [number, number];
  /** Original-color sRGB diffuse map (ground sets are NOT mean-normalized). */
  readonly diffuseMap: THREE.DataTexture;
  /** OpenGL (+Y up) linear normal map. */
  readonly normalMap: THREE.DataTexture;
  /** Linear roughness map. */
  readonly roughnessMap: THREE.DataTexture;
}

export interface RealHdriEntryTexture {
  readonly id: HdriId;
  readonly timeOfDay: 'day' | 'dusk' | 'night';
  readonly width: number;
  readonly height: number;
  readonly maxLuminance: number;
  readonly texture: THREE.DataTexture;
}

/**
 * Complete GPU-ready real-photo Poly Haven PBR + HDRI asset bundle loaded strictly through
 * `@senkiro/world-3d-assets`. Zero procedural or solid-color fallback paths exist.
 */
export interface RealWorldPbrLibrary {
  readonly manifest: PbrHdriManifest;
  /** Target linear mean (0.2158605) for building diffuse direct-tint: `buildingColorLinear * texLinear / 0.2158605`. */
  readonly buildingDiffuseTargetLinearMean: number;
  /** Ordered 6 building PBR slot ids corresponding to DataArrayTexture layers 0..5 (SENK3D aFacade 1..6). */
  readonly buildingLayerIds: readonly BuildingPbrSetId[];
  /** Physical tile dimensions [widthM, heightM] per building layer 0..5. */
  readonly buildingLayerPhysicalSizesM: readonly (readonly [number, number])[];
  /** 1024×1024×6 sRGB DataArrayTexture of neutral-gray mean-normalized building diffuse maps. */
  readonly buildingAlbedoArray: THREE.DataArrayTexture;
  /** 1024×1024×6 linear OpenGL (+Y) DataArrayTexture of building normal maps. */
  readonly buildingNormalArray: THREE.DataArrayTexture;
  /** 1024×1024×6 linear DataArrayTexture of building roughness maps. */
  readonly buildingRoughnessArray: THREE.DataArrayTexture;
  /**
   * 4 real-photo ground/rail PBR sets:
   * - `asphalt_worn`: roadway asphalt
   * - `pavers_tactile`: real interlocking concrete pavers (tactile blocks must be real geometry, never synthesized)
   * - `gravel_ballast`: track ballast stones
   * - `metal_plate_brushed`: real treaded steel plate
   */
  readonly groundSets: Readonly<Record<GroundPbrSetId, GroundPbrTextureTriplet>>;
  /** 3 verified real-photo Poly Haven 1k `.hdr` equirectangular radiance maps. */
  readonly hdris: Readonly<Record<HdriId, RealHdriEntryTexture>>;
  dispose(): void;
}

export interface LoadRealWorldPbrLibraryOptions extends StrictAssetLoaderOptions {
  readonly registry?: GpuResourceRegistry;
  readonly decodeJpeg?: JpegPixelDecoder;
  readonly maxAnisotropy?: number;
  readonly hdriDataType?: typeof THREE.HalfFloatType | typeof THREE.FloatType;
  /** Optional already-opened strict library (useful when sharing verification across callers). */
  readonly library?: StrictAssetLibrary;
}

function configurePbrArrayTexture(
  data: Uint8Array,
  width: number,
  height: number,
  layers: number,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
): THREE.DataArrayTexture {
  const tex = new THREE.DataArrayTexture(data, width, height, layers);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function configureGroundTexture(
  rgba: Uint8Array,
  width: number,
  height: number,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(rgba, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.colorSpace = colorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, anisotropy);
  tex.needsUpdate = true;
  return tex;
}

function assertRgbaBufferLength(
  rgba: Uint8Array,
  width: number,
  height: number,
  assetPath: string,
): void {
  const expected = width * height * 4;
  if (rgba.byteLength !== expected) {
    throw new MissingRealWorldAssetError(
      'SIZE_MISMATCH',
      assetPath,
      `Decoded RGBA buffer has ${rgba.byteLength} bytes, expected ${expected}.`,
    );
  }
}

/**
 * Loads all 10 real Poly Haven PBR sets + 3 real `.hdr` files strictly through
 * `@senkiro/world-3d-assets` `openStrictAssetLibrary()`.
 *
 * Any missing, unreadable, truncated, dimension-mismatched, or hash-mismatched file immediately
 * throws `MissingRealWorldAssetError`. Zero procedural noise or flat-color fallback exists.
 */
export async function loadRealWorldPbrLibrary(
  options: LoadRealWorldPbrLibraryOptions,
): Promise<RealWorldPbrLibrary> {
  const library = options.library ?? (await openStrictAssetLibrary(options));
  const { manifest } = library;
  const decodeJpeg = options.decodeJpeg ?? browserJpegPixelDecoder;
  const anisotropy = Math.max(1, Math.min(16, Math.floor(options.maxAnisotropy ?? 8)));
  const registry = options.registry;

  const targetLinearMean = manifest.processing.meanNormalization.targetLinearMean;
  if (Math.abs(targetLinearMean - BUILDING_DIFFUSE_TARGET_LINEAR_MEAN) > 1e-6) {
    throw new MissingRealWorldAssetError(
      'MANIFEST_INVALID',
      'pbr-hdri-manifest.json',
      `meanNormalization.targetLinearMean ${targetLinearMean} differs from shader constant ${BUILDING_DIFFUSE_TARGET_LINEAR_MEAN}.`,
    );
  }

  const texSize = PBR_TEXTURE_SIZE;
  const layerBytes = texSize * texSize * 4;
  const layerCount = BUILDING_PBR_SET_IDS.length;

  const albedoLayers = new Uint8Array(layerBytes * layerCount);
  const normalLayers = new Uint8Array(layerBytes * layerCount);
  const roughnessLayers = new Uint8Array(layerBytes * layerCount);
  const buildingLayerPhysicalSizesM: Array<readonly [number, number]> = [];

  const createdTextures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(tex: T): T => {
    createdTextures.push(tex);
    registry?.trackTexture(tex);
    return tex;
  };

  try {
    // 1. Load & pack 6 building PBR sets into 1024×1024×6 DataArrayTextures (aFacade 1..6)
    const buildingVerified: VerifiedPbrSet[] = [];
    for (const setId of BUILDING_PBR_SET_IDS) {
      buildingVerified.push(await library.loadPbrSet(setId));
    }

    for (let layerIdx = 0; layerIdx < buildingVerified.length; layerIdx += 1) {
      const verified = buildingVerified[layerIdx];
      if (!verified) {
        continue;
      }
      const offset = layerIdx * layerBytes;
      const [diffRgba, norRgba, roughRgba] = await Promise.all([
        decodeJpeg(verified.maps.diff.bytes, texSize, texSize, verified.maps.diff.path),
        decodeJpeg(verified.maps.nor.bytes, texSize, texSize, verified.maps.nor.path),
        decodeJpeg(verified.maps.rough.bytes, texSize, texSize, verified.maps.rough.path),
      ]);
      assertRgbaBufferLength(diffRgba, texSize, texSize, verified.maps.diff.path);
      assertRgbaBufferLength(norRgba, texSize, texSize, verified.maps.nor.path);
      assertRgbaBufferLength(roughRgba, texSize, texSize, verified.maps.rough.path);

      albedoLayers.set(diffRgba, offset);
      normalLayers.set(norRgba, offset);
      roughnessLayers.set(roughRgba, offset);

      const phys = verified.entry.physicalSizeM;
      buildingLayerPhysicalSizesM.push(phys ? [phys[0] ?? 2, phys[1] ?? 2] : [2, 2]);
    }

    const buildingAlbedoArray = track(
      configurePbrArrayTexture(
        albedoLayers,
        texSize,
        texSize,
        layerCount,
        THREE.SRGBColorSpace,
        anisotropy,
      ),
    );
    const buildingNormalArray = track(
      configurePbrArrayTexture(
        normalLayers,
        texSize,
        texSize,
        layerCount,
        THREE.NoColorSpace,
        anisotropy,
      ),
    );
    const buildingRoughnessArray = track(
      configurePbrArrayTexture(
        roughnessLayers,
        texSize,
        texSize,
        layerCount,
        THREE.NoColorSpace,
        anisotropy,
      ),
    );

    // 2. Load 4 ground/rail PBR sets as dedicated DataTexture triplets (original sRGB albedo)
    const groundSetsMutable = {} as Record<GroundPbrSetId, GroundPbrTextureTriplet>;
    for (const groundId of GROUND_PBR_SET_IDS) {
      const verified = await library.loadPbrSet(groundId);
      const [diffRgba, norRgba, roughRgba] = await Promise.all([
        decodeJpeg(verified.maps.diff.bytes, texSize, texSize, verified.maps.diff.path),
        decodeJpeg(verified.maps.nor.bytes, texSize, texSize, verified.maps.nor.path),
        decodeJpeg(verified.maps.rough.bytes, texSize, texSize, verified.maps.rough.path),
      ]);
      assertRgbaBufferLength(diffRgba, texSize, texSize, verified.maps.diff.path);
      assertRgbaBufferLength(norRgba, texSize, texSize, verified.maps.nor.path);
      assertRgbaBufferLength(roughRgba, texSize, texSize, verified.maps.rough.path);

      const phys = verified.entry.physicalSizeM;
      groundSetsMutable[groundId] = {
        id: groundId,
        entry: verified.entry,
        physicalSizeM: phys ? [phys[0] ?? 2, phys[1] ?? 2] : [2, 2],
        diffuseMap: track(
          configureGroundTexture(diffRgba, texSize, texSize, THREE.SRGBColorSpace, anisotropy),
        ),
        normalMap: track(
          configureGroundTexture(norRgba, texSize, texSize, THREE.NoColorSpace, anisotropy),
        ),
        roughnessMap: track(
          configureGroundTexture(roughRgba, texSize, texSize, THREE.NoColorSpace, anisotropy),
        ),
      };
    }

    // 3. Load 3 real-photo Poly Haven 1k Radiance `.hdr` environment maps
    const hdrisMutable = {} as Record<HdriId, RealHdriEntryTexture>;
    for (const hdriId of HDRI_IDS) {
      const verified = await library.loadHdri(hdriId);
      const { texture, decoded } = decodeRadianceHdrToDataTexture(verified.bytes, verified.path, {
        ...(options.hdriDataType !== undefined ? { dataType: options.hdriDataType } : {}),
      });
      hdrisMutable[hdriId] = {
        id: hdriId,
        timeOfDay: verified.entry.timeOfDay,
        width: decoded.width,
        height: decoded.height,
        maxLuminance: decoded.maxLuminance,
        texture: track(texture),
      };
    }

    let disposed = false;
    return {
      manifest,
      buildingDiffuseTargetLinearMean: targetLinearMean,
      buildingLayerIds: BUILDING_PBR_SET_IDS,
      buildingLayerPhysicalSizesM,
      buildingAlbedoArray,
      buildingNormalArray,
      buildingRoughnessArray,
      groundSets: groundSetsMutable,
      hdris: hdrisMutable,
      dispose() {
        if (disposed) {
          return;
        }
        disposed = true;
        for (const tex of createdTextures) {
          if (registry) {
            registry.untrackAndDisposeTexture(tex);
          } else {
            tex.dispose();
          }
        }
        createdTextures.length = 0;
      },
    };
  } catch (error) {
    // Roll back any GPU textures already allocated if a later asset fails strict verification.
    for (const tex of createdTextures) {
      if (registry) {
        registry.untrackAndDisposeTexture(tex);
      } else {
        tex.dispose();
      }
    }
    createdTextures.length = 0;
    throw error;
  }
}
