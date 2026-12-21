/**
 * `built-surface` realistic architectural surface shader primitives (`P3.5-3D-V3-W1-S2` M1):
 * - Exact W0 mean-normalized neutral-gray building diffuse direct-tint:
 *     `albedo = buildingColorLinear * texLinear / 0.2158605`
 * - 12 cm world-space plinth / wall-foot / column-base contact ambient occlusion
 * - 2.9 mm screen-space derivative micro-bevel normal perturbation (eliminates plastic razor edges)
 * - Restrained architectural weathering patina (parapet drip + splash-zone roughness shift)
 * - Roof GSI aerial ortho atlas blending while keeping concrete micro-normal/roughness response
 */

/** Exact Rec.709 linear mean of sRGB 128 baked into W0 building diffuse detail maps. */
export const BUILDING_DIFFUSE_TARGET_LINEAR_MEAN = 0.2158605;

/** World-space wall-base / plinth / column-foot contact AO band height (12 cm). */
export const BUILT_SURFACE_CONTACT_AO_HEIGHT_M = 0.12;

/** Physical micro-bevel radius (2.9 mm) approximated via screen-space derivatives on sharp corners. */
export const BUILT_SURFACE_MICRO_BEVEL_M = 0.0029;

export interface BuiltSurfaceConfig {
  /** World-space height (m) for wall-foot / plinth contact AO. Default: 0.12 m (12 cm). */
  readonly contactAoHeightM: number;
  /** Maximum contact AO darkening at height 0 (0..1, e.g. 0.34 darkens base to 66%). */
  readonly contactAoStrength: number;
  /** Micro-bevel radius in metres. Default: 0.0029 m (2.9 mm). */
  readonly microBevelRadiusM: number;
  /** Micro-bevel normal perturbation intensity (0..1). */
  readonly microBevelStrength: number;
  /** Restrained architectural patina intensity (0..0.35). */
  readonly patinaStrength: number;
  /** Roof GSI aerial ortho blend weight when ortho atlas is bound (0..1). */
  readonly roofOrthoBlend: number;
}

export const DEFAULT_BUILT_SURFACE_CONFIG: BuiltSurfaceConfig = Object.freeze({
  contactAoHeightM: BUILT_SURFACE_CONTACT_AO_HEIGHT_M,
  contactAoStrength: 0.34,
  microBevelRadiusM: BUILT_SURFACE_MICRO_BEVEL_M,
  microBevelStrength: 0.42,
  patinaStrength: 0.14,
  roofOrthoBlend: 0.72,
});

/**
 * CPU reference mirror of the W0 mean-normalized direct-tint formula:
 * `albedo = buildingColorLinear * texLinear / 0.2158605`.
 */
export function computeBuildingDirectTintLinear(
  buildingColorLinear: readonly [number, number, number],
  texLinear: readonly [number, number, number],
  targetLinearMean: number = BUILDING_DIFFUSE_TARGET_LINEAR_MEAN,
): [number, number, number] {
  const invMean = 1 / targetLinearMean;
  return [
    Math.min(1, Math.max(0, buildingColorLinear[0] * texLinear[0] * invMean)),
    Math.min(1, Math.max(0, buildingColorLinear[1] * texLinear[1] * invMean)),
    Math.min(1, Math.max(0, buildingColorLinear[2] * texLinear[2] * invMean)),
  ];
}

/**
 * CPU reference mirror of the 12 cm world-space wall-foot contact AO multiplier.
 * Returns a value in `[1 - contactAoStrength, 1]`.
 */
export function computeBuiltSurfaceContactAo(
  heightAboveBaseM: number,
  config: Pick<
    BuiltSurfaceConfig,
    'contactAoHeightM' | 'contactAoStrength'
  > = DEFAULT_BUILT_SURFACE_CONFIG,
): number {
  const h = Math.max(0, heightAboveBaseM);
  const t = Math.min(1, h / Math.max(1e-4, config.contactAoHeightM));
  const smooth = t * t * (3 - 2 * t);
  return 1 - config.contactAoStrength * (1 - smooth);
}

/**
 * GLSL ES 3.00 helper functions for `built-surface` direct tinting, 12 cm contact AO,
 * 2.9 mm micro-bevel normal softening, restrained patina, and roof GSI aerial ortho blending.
 */
export const BUILT_SURFACE_GLSL_CHUNK = /* glsl */ `
const float SENK_BUILDING_TARGET_LINEAR_MEAN = 0.2158605;
const float SENK_CONTACT_AO_HEIGHT_M = 0.12;
const float SENK_MICRO_BEVEL_M = 0.0029;

uniform float uBuiltContactAoHeightM;
uniform float uBuiltContactAoStrength;
uniform float uBuiltMicroBevelRadiusM;
uniform float uBuiltMicroBevelStrength;
uniform float uBuiltPatinaStrength;
uniform sampler2D uRoofOrthoAtlas;
uniform vec4 uRoofOrthoBounds; // xy = minXZ, zw = invSpanXZ (0 when unbound)
uniform float uRoofOrthoBlend;

vec3 applyMeanNormalizedBuildingTint(vec3 buildingColorLinear, vec3 texLinear) {
  vec3 tinted = buildingColorLinear * texLinear / SENK_BUILDING_TARGET_LINEAR_MEAN;
  return clamp(tinted, vec3(0.015), vec3(0.92));
}

float computeBuiltSurfaceContactAo(float worldY, float baseGroundY) {
  float heightAboveBase = max(0.0, worldY - baseGroundY);
  float band = max(0.005, uBuiltContactAoHeightM);
  float t = clamp(heightAboveBase / band, 0.0, 1.0);
  float smoothT = t * t * (3.0 - 2.0 * t);
  return 1.0 - clamp(uBuiltContactAoStrength, 0.0, 0.75) * (1.0 - smoothT);
}

/**
 * Approximates a 2.9 mm micro-bevel along sharp architectural arrises using screen-space
 * derivatives of geometric position and surface normal, softening specular catch-lights without
 * tessellating extra edge chamfers.
 */
vec3 applyBuiltSurfaceMicroBevelNormal(vec3 worldPos, vec3 worldNormal) {
  vec3 dNdx = dFdx(worldNormal);
  vec3 dNdy = dFdy(worldNormal);
  vec3 dPdx = dFdx(worldPos);
  vec3 dPdy = dFdy(worldPos);

  float pxSizeM = max(length(dPdx), length(dPdy));
  float bevelCoverage = clamp(uBuiltMicroBevelRadiusM / max(pxSizeM, 0.0005), 0.0, 1.0);
  float normalCurvature = clamp((length(dNdx) + length(dNdy)) * 3.5, 0.0, 1.0);
  float edgeMask = smoothstep(0.04, 0.35, normalCurvature) * bevelCoverage;

  vec3 tangentDrift = (dNdx + dNdy) * (0.45 * uBuiltMicroBevelStrength * edgeMask);
  return normalize(worldNormal + tangentDrift);
}

/**
 * Restrained weathering patina: subtle rain-wash darkening near ground splash zone (0..0.9 m)
 * and eaves/parapet drip modulation, plus gentle roughness lift in weathered bands.
 */
void applyBuiltSurfacePatina(
  vec3 worldPos,
  float baseGroundY,
  float buildingSeed,
  float isRoof,
  inout vec3 albedo,
  inout float roughness
) {
  float patina = clamp(uBuiltPatinaStrength, 0.0, 0.35);
  if (patina <= 0.001) {
    return;
  }
  float h = max(0.0, worldPos.y - baseGroundY);
  float splashMask = (1.0 - smoothstep(0.0, 0.95, h)) * (1.0 - isRoof);
  float columnStreak = 0.5 + 0.5 * sin(worldPos.x * 1.37 + worldPos.z * 1.13 + buildingSeed * 19.7);
  float streakMod = mix(0.65, 1.0, columnStreak);
  float roofWeather = isRoof * (0.35 + 0.65 * sin(worldPos.x * 0.21 + buildingSeed * 7.3) * 0.5 + 0.5);

  float darken = patina * (splashMask * 0.65 * streakMod + roofWeather * 0.35);
  albedo *= (1.0 - clamp(darken, 0.0, 0.26));
  roughness = clamp(roughness + patina * (splashMask * 0.14 + roofWeather * 0.08), 0.06, 0.98);
}

/**
 * Blends roof concrete detail with GSI aerial ortho photo atlas when available for the active tile.
 */
vec3 blendRoofWithGsiOrtho(vec3 baseRoofAlbedo, vec3 worldPos, float isRoof) {
  if (isRoof <= 0.05 || uRoofOrthoBlend <= 0.001 || uRoofOrthoBounds.z <= 0.0 || uRoofOrthoBounds.w <= 0.0) {
    return baseRoofAlbedo;
  }
  vec2 orthoUv = (worldPos.xz - uRoofOrthoBounds.xy) * uRoofOrthoBounds.zw;
  if (orthoUv.x < 0.0 || orthoUv.x > 1.0 || orthoUv.y < 0.0 || orthoUv.y > 1.0) {
    return baseRoofAlbedo;
  }
  vec3 orthoSample = texture(uRoofOrthoAtlas, orthoUv).rgb;
  // Preserve subtle concrete micro-contrast while adopting real aerial roof color
  float detailMod = clamp(dot(baseRoofAlbedo, vec3(0.2126, 0.7152, 0.0722)) * 2.4, 0.75, 1.25);
  vec3 blended = mix(baseRoofAlbedo, orthoSample * detailMod, clamp(uRoofOrthoBlend, 0.0, 0.92));
  return mix(baseRoofAlbedo, blended, smoothstep(0.05, 0.7, isRoof));
}
`;
