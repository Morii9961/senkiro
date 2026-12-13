import type { SurfaceClass } from '@senkiro/data-tokyo-3d';

/**
 * Quality tiers locked by `W0-S3` (`visual-lighting-camera-spec.md` §1.2) and `Q5`.
 * - `compat`: <= 512px procedural maps only, zero BPTC/RGTC dependency, no lamp ground RT.
 * - `default`: balanced PBR + height-encoded 512px lamp ground RT + distance-gated aerial roof blend.
 * - `high`: higher procedural map resolution + 900 m near-corridor aerial roof threshold.
 */
export type CityQualityTier = 'compat' | 'default' | 'high';

/**
 * Discrete building geometry LOD levels:
 * - `0`: near corridor (< 300 m) with balconies, awnings, parapet rims, rooftop HVAC/tanks/helipad.
 * - `1`: midground (300–650 m) clean massing, parapet rim, primary rooftop penthouse.
 * - `2`: far skyline (>= 650 m) simplified extruded volume & skyscraper crown silhouette.
 */
export type CityLodLevel = 0 | 1 | 2;

/** Four astronomical time-of-day presets (`2026-10-15` Shinjuku, `Asia/Tokyo`). */
export type CityTimeOfDayPreset = 'noon' | 'sunset' | 'blue_hour' | 'night';

/**
 * District-aware Tokyo urban building archetypes along Shin-Okubo (JY16) -> Shinjuku (JY17).
 * Replaces monotonous repeated curtain-wall boxes (Lab A Symptom #2).
 */
export type BuildingDistrictArchetype =
  | 'okubo_mixed'
  | 'kabukicho_commercial'
  | 'nishi_shinjuku_skyscraper'
  | 'station_complex'
  | 'urban_bridge';

export const BUILDING_ARCHETYPE_INDEX: Readonly<Record<BuildingDistrictArchetype, number>> =
  Object.freeze({
    okubo_mixed: 0,
    kabukicho_commercial: 1,
    nishi_shinjuku_skyscraper: 2,
    station_complex: 3,
    urban_bridge: 4,
  });

/**
 * Material slot names strictly prefixed with `mat_city_*` per `W0-S3` §7.2.4
 * (zero collision with `mat_e235_*`, `mat_cabin_*`, `mat_stn_*`, `mat_bridge_*`, `mat_rail_*`).
 */
export const CITY_MATERIAL_SLOTS = Object.freeze({
  surfaceTerrain: 'mat_city_surface_terrain',
  surfaceRoad: 'mat_city_surface_road',
  surfaceSidewalk: 'mat_city_surface_sidewalk',
  surfaceCurb: 'mat_city_surface_curb',
  surfaceRailBed: 'mat_city_surface_rail_bed',
  surfaceWater: 'mat_city_surface_water',
  surfacePlaza: 'mat_city_surface_plaza',
  cutoutWall: 'mat_city_cutout_wall',
  facadeOkuboMixed: 'mat_city_facade_okubo_mixed',
  facadeKabukichoCommercial: 'mat_city_facade_kabukicho_commercial',
  facadeNishiShinjukuSkyscraper: 'mat_city_facade_nishi_shinjuku_skyscraper',
  facadeStationComplex: 'mat_city_facade_station_complex',
  bridgeDeck: 'mat_city_bridge_deck',
  roofProcedural: 'mat_city_roof_procedural',
  roofEquipment: 'mat_city_roof_equipment',
  buildingSkirt: 'mat_city_building_skirt',
  balconyDetail: 'mat_city_balcony_detail',
  treeTrunk: 'mat_city_tree_trunk',
  treeCanopy: 'mat_city_tree_canopy',
  streetLampPole: 'mat_city_street_lamp_pole',
  streetLampHead: 'mat_city_street_lamp_head',
  railFence: 'mat_city_rail_fence',
} as const);

export type CityMaterialSlotName = (typeof CITY_MATERIAL_SLOTS)[keyof typeof CITY_MATERIAL_SLOTS];

export const SURFACE_CLASS_TO_MATERIAL_SLOT: Readonly<Record<SurfaceClass, CityMaterialSlotName>> =
  Object.freeze({
    terrain: CITY_MATERIAL_SLOTS.surfaceTerrain,
    road: CITY_MATERIAL_SLOTS.surfaceRoad,
    sidewalk: CITY_MATERIAL_SLOTS.surfaceSidewalk,
    curb: CITY_MATERIAL_SLOTS.surfaceCurb,
    rail_bed: CITY_MATERIAL_SLOTS.surfaceRailBed,
    water: CITY_MATERIAL_SLOTS.surfaceWater,
    plaza: CITY_MATERIAL_SLOTS.surfacePlaza,
  });

export const ARCHETYPE_TO_FACADE_SLOT: Readonly<
  Record<BuildingDistrictArchetype, CityMaterialSlotName>
> = Object.freeze({
  okubo_mixed: CITY_MATERIAL_SLOTS.facadeOkuboMixed,
  kabukicho_commercial: CITY_MATERIAL_SLOTS.facadeKabukichoCommercial,
  nishi_shinjuku_skyscraper: CITY_MATERIAL_SLOTS.facadeNishiShinjukuSkyscraper,
  station_complex: CITY_MATERIAL_SLOTS.facadeStationComplex,
  urban_bridge: CITY_MATERIAL_SLOTS.bridgeDeck,
});

/**
 * Physical PBR metric parameters for each Tokyo building district archetype.
 * Albedo values are calibrated strictly within linear luminance [0.03, 0.82] (`W0-S3` §1.1).
 */
export interface DistrictFacadeSpec {
  readonly archetype: BuildingDistrictArchetype;
  readonly materialSlot: CityMaterialSlotName;
  /** Floor-to-floor vertical module in metres (metric UV denominator, prevents stretching). */
  readonly floorHeightM: number;
  /** Horizontal window bay module in metres. */
  readonly bayWidthM: number;
  /** Ratio of window opening width to bay width (0..1). */
  readonly windowWidthRatio: number;
  /** Ratio of window opening height to floor height (0..1). */
  readonly windowHeightRatio: number;
  /** Wall primary sRGB hex color (never pure white #FFFFFF). */
  readonly wallColorHex: number;
  /** Secondary wall accent / mullion sRGB hex color. */
  readonly mullionColorHex: number;
  /** Base roughness for non-glass facade masonry/metal. */
  readonly wallRoughness: number;
  /** Base metalness for facade structural cladding. */
  readonly wallMetalness: number;
  /** Glass pane roughness (low for Fresnel sky reflection). */
  readonly glassRoughness: number;
  /** Night window turn-on bias (higher lights up earlier at sunset/blue hour). */
  readonly nightActivityBias: number;
  /** Whether LOD0 adds horizontal balcony slabs. */
  readonly hasBalconies: boolean;
  /** Whether LOD0 adds ground-level awnings and trademark-free vertical sign-slot fins. */
  readonly hasCommercialFins: boolean;
  /** Whether LOD0 adds horizontal spandrel curtain-wall ribs. */
  readonly hasSpandrelRibs: boolean;
}

export const DISTRICT_FACADE_SPECS: Readonly<
  Record<BuildingDistrictArchetype, DistrictFacadeSpec>
> = Object.freeze({
  okubo_mixed: {
    archetype: 'okubo_mixed',
    materialSlot: CITY_MATERIAL_SLOTS.facadeOkuboMixed,
    floorHeightM: 3.0,
    bayWidthM: 2.4,
    windowWidthRatio: 0.54,
    windowHeightRatio: 0.56,
    wallColorHex: 0xa89f94,
    mullionColorHex: 0x5c5852,
    wallRoughness: 0.86,
    wallMetalness: 0.04,
    glassRoughness: 0.14,
    nightActivityBias: 0.42,
    hasBalconies: true,
    hasCommercialFins: false,
    hasSpandrelRibs: false,
  },
  kabukicho_commercial: {
    archetype: 'kabukicho_commercial',
    materialSlot: CITY_MATERIAL_SLOTS.facadeKabukichoCommercial,
    floorHeightM: 3.6,
    bayWidthM: 2.4,
    windowWidthRatio: 0.68,
    windowHeightRatio: 0.58,
    wallColorHex: 0x6f7278,
    mullionColorHex: 0x383c44,
    wallRoughness: 0.72,
    wallMetalness: 0.14,
    glassRoughness: 0.11,
    nightActivityBias: 0.85,
    hasBalconies: false,
    hasCommercialFins: true,
    hasSpandrelRibs: false,
  },
  nishi_shinjuku_skyscraper: {
    archetype: 'nishi_shinjuku_skyscraper',
    materialSlot: CITY_MATERIAL_SLOTS.facadeNishiShinjukuSkyscraper,
    floorHeightM: 4.2,
    bayWidthM: 3.2,
    windowWidthRatio: 0.78,
    windowHeightRatio: 0.66,
    wallColorHex: 0x7c8694,
    mullionColorHex: 0x9aa4b0,
    wallRoughness: 0.44,
    wallMetalness: 0.42,
    glassRoughness: 0.08,
    nightActivityBias: 0.72,
    hasBalconies: false,
    hasCommercialFins: false,
    hasSpandrelRibs: true,
  },
  station_complex: {
    archetype: 'station_complex',
    materialSlot: CITY_MATERIAL_SLOTS.facadeStationComplex,
    floorHeightM: 4.0,
    bayWidthM: 3.0,
    windowWidthRatio: 0.64,
    windowHeightRatio: 0.6,
    wallColorHex: 0x9c9890,
    mullionColorHex: 0x4d5159,
    wallRoughness: 0.68,
    wallMetalness: 0.18,
    glassRoughness: 0.12,
    nightActivityBias: 0.88,
    hasBalconies: false,
    hasCommercialFins: true,
    hasSpandrelRibs: false,
  },
  urban_bridge: {
    archetype: 'urban_bridge',
    materialSlot: CITY_MATERIAL_SLOTS.bridgeDeck,
    floorHeightM: 4.0,
    bayWidthM: 4.0,
    windowWidthRatio: 0.0,
    windowHeightRatio: 0.0,
    wallColorHex: 0x565c63,
    mullionColorHex: 0x3b4047,
    wallRoughness: 0.78,
    wallMetalness: 0.32,
    glassRoughness: 0.78,
    nightActivityBias: 0.0,
    hasBalconies: false,
    hasCommercialFins: false,
    hasSpandrelRibs: false,
  },
});

/**
 * Low-saturation realistic ground surface material parameters (`W0-S3` §1.1 & §3 Symptom #1).
 * Strictly prohibits white/pale-grey sandbox surfaces and constant additive lift.
 */
export interface SurfaceMaterialSpec {
  readonly surface: SurfaceClass;
  readonly materialSlot: CityMaterialSlotName;
  readonly baseColorHex: number;
  readonly roughness: number;
  readonly metalness: number;
  /** Metric repeat tile period in metres for seamless cross-chunk UVs. */
  readonly tilePeriodM: number;
}

export const SURFACE_MATERIAL_SPECS: Readonly<Record<SurfaceClass, SurfaceMaterialSpec>> =
  Object.freeze({
    terrain: {
      surface: 'terrain',
      materialSlot: CITY_MATERIAL_SLOTS.surfaceTerrain,
      baseColorHex: 0x5a5d60,
      roughness: 0.9,
      metalness: 0.0,
      tilePeriodM: 8.0,
    },
    road: {
      surface: 'road',
      materialSlot: CITY_MATERIAL_SLOTS.surfaceRoad,
      baseColorHex: 0x2b3038,
      roughness: 0.86,
      metalness: 0.02,
      tilePeriodM: 6.0,
    },
    sidewalk: {
      surface: 'sidewalk',
      materialSlot: CITY_MATERIAL_SLOTS.surfaceSidewalk,
      baseColorHex: 0x6b6e70,
      roughness: 0.84,
      metalness: 0.0,
      tilePeriodM: 2.0,
    },
    curb: {
      surface: 'curb',
      materialSlot: CITY_MATERIAL_SLOTS.surfaceCurb,
      baseColorHex: 0x7b7e82,
      roughness: 0.8,
      metalness: 0.0,
      tilePeriodM: 2.0,
    },
    rail_bed: {
      surface: 'rail_bed',
      materialSlot: CITY_MATERIAL_SLOTS.surfaceRailBed,
      baseColorHex: 0x544f4b,
      roughness: 0.94,
      metalness: 0.0,
      tilePeriodM: 3.0,
    },
    water: {
      surface: 'water',
      materialSlot: CITY_MATERIAL_SLOTS.surfaceWater,
      baseColorHex: 0x233b4d,
      roughness: 0.18,
      metalness: 0.08,
      tilePeriodM: 12.0,
    },
    plaza: {
      surface: 'plaza',
      materialSlot: CITY_MATERIAL_SLOTS.surfacePlaza,
      baseColorHex: 0x75777a,
      roughness: 0.82,
      metalness: 0.02,
      tilePeriodM: 4.0,
    },
  });

/** Street lamp emitter descriptor passed to `W2-S3`'s height-encoded overhead lamp RT. */
export interface StreetLampLightRecord {
  readonly id: string;
  /** World-local East coordinate (m). */
  readonly worldX: number;
  /** Ground surface elevation TP (m) for height-encoded anti-bleed mask. */
  readonly groundElevationM: number;
  /** Luminaire head elevation TP (m). */
  readonly headElevationM: number;
  /** World-local South coordinate (m). */
  readonly worldZ: number;
  /** Lamp color temperature family. */
  readonly lampKind: 'warm_sodium' | 'neutral_led';
  /** sRGB hex color (`#FFAA55` sodium / `#DCE8FF` LED per `W0-S3` §2.3). */
  readonly colorHex: number;
  /** Effective ground pool radius in metres. */
  readonly radiusM: number;
}
