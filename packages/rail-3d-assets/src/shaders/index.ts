export {
  CITY_FACADE_FRAGMENT_COLOR,
  CITY_FACADE_FRAGMENT_EMISSIVE,
  CITY_FACADE_FRAGMENT_PARS,
  CITY_FACADE_FRAGMENT_ROUGHNESS,
  CITY_FACADE_VERTEX_BODY,
  CITY_FACADE_VERTEX_PARS,
  type CityFacadeMaterialHandle,
  type CityFacadeMaterialOptions,
  createCityFacadeMaterial,
} from './city-facade-shader.ts';
export {
  CITY_ROOF_FRAGMENT_COLOR,
  CITY_ROOF_FRAGMENT_PARS,
  CITY_ROOF_VERTEX_BODY,
  CITY_ROOF_VERTEX_PARS,
  type CityRoofMaterialHandle,
  type CityRoofMaterialOptions,
  createCityRoofMaterial,
} from './city-roof-shader.ts';
export {
  CITY_SURFACE_FRAGMENT_COLOR,
  CITY_SURFACE_FRAGMENT_EMISSIVE,
  CITY_SURFACE_FRAGMENT_PARS,
  CITY_SURFACE_VERTEX_BODY,
  CITY_SURFACE_VERTEX_PARS,
  type CitySurfaceMaterialHandle,
  type CitySurfaceMaterialOptions,
  createCityCutoutMaterial,
  createCitySurfaceMaterial,
} from './city-surface-shader.ts';
export {
  GLSL_HEIGHT_ENCODED_LAMP_FUNCTION,
  GLSL_HEIGHT_ENCODED_LAMP_UNIFORMS,
  type GlslValidationReport,
  validateGlslChunkSource,
} from './glsl-validation.ts';
export {
  type CityLightingUniformState,
  type CityTimeOfDayLightingPreset,
  computeCityLightingStateFromSolarAltitude,
  createCityLightingStateForPreset,
  evaluateHeightEncodedLampMask,
  getSharedZeroDataTexture,
  type HeightEncodedLampMapConfig,
  SHINJUKU_2026_10_15_PRESETS,
} from './lighting-uniforms.ts';
