import type { Zone9Position } from '@senkiro/contracts';

import {
  DEPRECATED_SHINJUKU_LEGACY_URLS,
  PLATEAU_CATALOG_RETRIEVED_AT,
  PLATEAU_LICENSE_ATTRIBUTION_TEMPLATE,
  RAW_HERO_CUTOUT_BOXES,
  RAW_TOKYO_CORE_WARDS,
  RAW_TOKYO_HUB_ANCHORS,
} from './registry-data.ts';

export type TokyoWardCode = '13104' | '13113' | '13101' | '13102' | '13103' | '13116' | '13106';

export type PlateauLayerType = 'bldg' | 'brid' | 'tran' | 'ubld';

export type PlateauTilesetVersion = '1.0' | '1.1';

export type PlateauTileContainer = 'b3dm' | 'glb';

export type HeroBoxId = 'shinjuku' | 'shibuya';

export interface PlateauBboxDeg {
  readonly west: number;
  readonly south: number;
  readonly east: number;
  readonly north: number;
  readonly minHeightM: number;
  readonly maxHeightM: number;
}

export interface PlateauLayerEntry {
  readonly wardCode: TokyoWardCode;
  readonly layerId: string;
  readonly catalogDatasetId: string;
  readonly type: PlateauLayerType;
  readonly lod: string;
  readonly hasTexture: boolean;
  readonly datasetYear: number;
  readonly url: string;
  readonly tilesetFormatVersion: PlateauTilesetVersion;
  readonly catalogFormatVersion: string;
  readonly tileContainer: PlateauTileContainer;
  readonly rootBoundingVolume: string;
  readonly bboxDeg: PlateauBboxDeg;
  readonly rootGeometricError: number;
  readonly rootRefine: string;
  readonly rootChildren: number;
  readonly usesDraco: boolean;
  readonly usesWebpTexture: boolean;
  readonly corsAllowOrigin: string;
  readonly gltfExtensionsUsed: readonly string[];
}

export interface TokyoWardCatalog {
  readonly wardCode: TokyoWardCode;
  readonly nameJa: string;
  readonly nameEn: string;
  readonly nameZh: string;
  readonly landmarks: string;
  readonly datasetYear: number;
  readonly bboxBldgLod2Deg: PlateauBboxDeg;
  readonly layers: readonly PlateauLayerEntry[];
}

export interface Zone9Extent {
  readonly eastMin: number;
  readonly eastMax: number;
  readonly northMin: number;
  readonly northMax: number;
}

export interface HeroBoxRegistryEntry {
  readonly id: HeroBoxId;
  readonly labelJa: string;
  readonly labelZh: string;
  readonly widthM: number;
  readonly depthM: number;
  readonly centerLon: number;
  readonly centerLat: number;
  readonly center6677: Zone9Position;
  readonly extent6677: Zone9Extent;
}

export interface TokyoHubFlyToAnchor {
  readonly hub: string;
  readonly stationId: string;
  readonly nameJa: string;
  readonly stationCode: string;
  readonly lon: number;
  readonly lat: number;
  readonly epsg6677: Zone9Position;
  readonly railTopElevationM: number | null;
}

export const PLATEAU_CATALOG_YEAR = 2025 as const;
export const PLATEAU_HOST = 'assets.cms.plateau.reearth.io' as const;

export {
  DEPRECATED_SHINJUKU_LEGACY_URLS,
  PLATEAU_CATALOG_RETRIEVED_AT,
  PLATEAU_LICENSE_ATTRIBUTION_TEMPLATE,
};

export const TOKYO_CORE_WARDS: readonly TokyoWardCatalog[] =
  RAW_TOKYO_CORE_WARDS as unknown as readonly TokyoWardCatalog[];

export const TOKYO_CORE_WARD_CODES: readonly TokyoWardCode[] = Object.freeze(
  TOKYO_CORE_WARDS.map((ward) => ward.wardCode),
);

export const TOKYO_CORE_PLATEAU_LAYERS: readonly PlateauLayerEntry[] = Object.freeze(
  TOKYO_CORE_WARDS.flatMap((ward) => ward.layers),
);

export const DEFAULT_HERO_BOX_SPECS: readonly HeroBoxRegistryEntry[] =
  RAW_HERO_CUTOUT_BOXES as unknown as readonly HeroBoxRegistryEntry[];

export const TOKYO_HUB_FLY_TO_ANCHORS: readonly TokyoHubFlyToAnchor[] =
  RAW_TOKYO_HUB_ANCHORS as unknown as readonly TokyoHubFlyToAnchor[];

const WARD_BY_CODE = new Map<TokyoWardCode, TokyoWardCatalog>(
  TOKYO_CORE_WARDS.map((ward) => [ward.wardCode, ward]),
);

const LAYER_BY_CATALOG_ID = new Map<string, PlateauLayerEntry>(
  TOKYO_CORE_PLATEAU_LAYERS.map((layer) => [layer.catalogDatasetId, layer]),
);

const LAYER_BY_URL = new Map<string, PlateauLayerEntry>(
  TOKYO_CORE_PLATEAU_LAYERS.map((layer) => [layer.url, layer]),
);

const DEPRECATED_URL_SET = new Set<string>(DEPRECATED_SHINJUKU_LEGACY_URLS);

const HERO_BOX_BY_ID = new Map<HeroBoxId, HeroBoxRegistryEntry>(
  DEFAULT_HERO_BOX_SPECS.map((box) => [box.id, box]),
);

export function getPlateauWard(wardCode: TokyoWardCode): TokyoWardCatalog | undefined {
  return WARD_BY_CODE.get(wardCode);
}

export function getPlateauLayersByWard(wardCode: TokyoWardCode): readonly PlateauLayerEntry[] {
  return WARD_BY_CODE.get(wardCode)?.layers ?? [];
}

export function getPlateauLayerByCatalogId(
  catalogDatasetId: string,
): PlateauLayerEntry | undefined {
  return LAYER_BY_CATALOG_ID.get(catalogDatasetId);
}

export function findPlateauLayerByUrl(url: string): PlateauLayerEntry | undefined {
  return LAYER_BY_URL.get(url);
}

export function isDeprecatedLegacyPlateauUrl(url: string): boolean {
  if (DEPRECATED_URL_SET.has(url)) {
    return true;
  }
  for (const deprecated of DEPRECATED_SHINJUKU_LEGACY_URLS) {
    const baseDir = deprecated.replace(/\/tileset\.json$/, '');
    if (url.startsWith(baseDir)) {
      return true;
    }
  }
  return false;
}

export function getPlateauLayersByType(
  type: PlateauLayerType,
  options?: { readonly lod?: string; readonly wardCodes?: readonly TokyoWardCode[] },
): readonly PlateauLayerEntry[] {
  const wardFilter = options?.wardCodes ? new Set<TokyoWardCode>(options.wardCodes) : null;
  return TOKYO_CORE_PLATEAU_LAYERS.filter((layer) => {
    if (layer.type !== type) {
      return false;
    }
    if (options?.lod !== undefined && layer.lod !== options.lod) {
      return false;
    }
    if (wardFilter && !wardFilter.has(layer.wardCode)) {
      return false;
    }
    return true;
  });
}

export function getPlateauV11Layers(): readonly PlateauLayerEntry[] {
  return TOKYO_CORE_PLATEAU_LAYERS.filter((layer) => layer.tilesetFormatVersion === '1.1');
}

export function getPlateauV10Layers(): readonly PlateauLayerEntry[] {
  return TOKYO_CORE_PLATEAU_LAYERS.filter((layer) => layer.tilesetFormatVersion === '1.0');
}

/**
 * Default macro Tokyo Core 7-ward streaming layers:
 * textured LOD2 buildings + LOD2 bridges (falling back to LOD1 if a ward lacks LOD2).
 */
export function getDefaultMacroTokyoLayers(options?: {
  readonly wardCodes?: readonly TokyoWardCode[];
  readonly preferTexturedBldg?: boolean;
  readonly includeBridges?: boolean;
  readonly includeLod1Fallback?: boolean;
}): readonly PlateauLayerEntry[] {
  const wardCodes = options?.wardCodes ?? TOKYO_CORE_WARD_CODES;
  const preferTextured = options?.preferTexturedBldg ?? true;
  const includeBridges = options?.includeBridges ?? true;
  const includeLod1Fallback = options?.includeLod1Fallback ?? false;

  const selected: PlateauLayerEntry[] = [];
  for (const code of wardCodes) {
    const layers = getPlateauLayersByWard(code);
    const bldgPrimary = layers.find(
      (layer) => layer.layerId === (preferTextured ? 'bldg_lod2' : 'bldg_lod2_no_texture'),
    );
    const bldgLod1 = layers.find((layer) => layer.layerId === 'bldg_lod1');
    if (bldgPrimary) {
      selected.push(bldgPrimary);
    } else if (bldgLod1) {
      selected.push(bldgLod1);
    }
    if (includeLod1Fallback && bldgPrimary && bldgLod1) {
      selected.push(bldgLod1);
    }
    if (includeBridges) {
      const bridLod2 = layers.find((layer) => layer.layerId === 'brid_lod2');
      const bridLod1 = layers.find((layer) => layer.layerId === 'brid_lod1');
      if (bridLod2) {
        selected.push(bridLod2);
      } else if (bridLod1) {
        selected.push(bridLod1);
      }
    }
  }
  return selected;
}

export function getHeroBoxSpec(id: HeroBoxId): HeroBoxRegistryEntry {
  const found = HERO_BOX_BY_ID.get(id);
  if (!found) {
    throw new RangeError(`Unknown hero box id: ${id}`);
  }
  return found;
}

export function getPlateauAttributionText(
  wardCodes: readonly TokyoWardCode[] = TOKYO_CORE_WARD_CODES,
): string {
  const names = wardCodes
    .map((code) => WARD_BY_CODE.get(code)?.nameJa)
    .filter((name): name is string => typeof name === 'string');
  const joined = names.length > 0 ? names.join('・') : '東京都心7区';
  return PLATEAU_LICENSE_ATTRIBUTION_TEMPLATE.replaceAll('{区名}', joined);
}
