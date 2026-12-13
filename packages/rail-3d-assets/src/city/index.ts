export {
  type BuildingClassificationRecord,
  type BuiltChunkBuildings,
  type BuiltFacadeBatch,
  type BuiltStaticGeometryPart,
  buildChunkBuildings,
  classifyBuildingArchetype,
} from './building-builder.ts';
export {
  anisotropyForTier,
  createProceduralPbrTextureSet,
  createSharedCityTextureLibrary,
  type ProceduralPbrTextureSet,
  type ProceduralSurfaceTextureKind,
  proceduralTextureResolutionForTier,
  type SharedCityTextureLibrary,
  srgbByteToLinear,
} from './procedural-textures.ts';
export {
  type BuiltChunkProps,
  buildChunkProps,
  type ClearanceViolation,
  createRailClearanceGuard,
  type InstancedPropSpec,
  type RailClearanceGuard,
  verifyPropsClearanceCompliance,
} from './props-builder.ts';
export {
  type BuildingSeedIdentity,
  computeBuildingSeed,
  computeWindowCellHash,
  createSeededRng,
  hashString32,
  mixHash32,
  type SeededRng,
} from './seed.ts';
export {
  type BuiltChunkSurfaces,
  type BuiltCutoutShellGeometry,
  type BuiltSurfaceBucket,
  buildChunkSurfaces,
} from './surface-builder.ts';
export {
  ARCHETYPE_TO_FACADE_SLOT,
  BUILDING_ARCHETYPE_INDEX,
  type BuildingDistrictArchetype,
  CITY_MATERIAL_SLOTS,
  type CityLodLevel,
  type CityMaterialSlotName,
  type CityQualityTier,
  type CityTimeOfDayPreset,
  DISTRICT_FACADE_SPECS,
  type DistrictFacadeSpec,
  type StreetLampLightRecord,
  SURFACE_CLASS_TO_MATERIAL_SLOT,
  SURFACE_MATERIAL_SPECS,
  type SurfaceMaterialSpec,
} from './types.ts';
