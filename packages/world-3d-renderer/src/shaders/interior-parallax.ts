/**
 * GPU Ray-Boxed Interior Room Parallax + Curtain/Blinds Shader (`P3.5-3D-V3-W1-S2` M1):
 * - Applied to `aFacade === 7` (glass curtain walls) and upper-storey architectural window bays.
 * - Deterministic per-building (`aBldg`) + per-room hash varies:
 *   - Room depth (2.2 m – 5.8 m)
 *   - Curtain / venetian blind occlusion ratio (0.0 – 0.85) and drop style
 *   - Correlated color temperature: 2700K (warm), 4200K (neutral office), 6500K (cool daylight)
 *   - Gradual sunset-to-night lighting activation with lower-floor retail vs upper-floor office
 *     occupancy differentiation — eliminates flat uniform window sticker grids.
 */

export type InteriorColorTemperatureK = 2700 | 4200 | 6500;

export const INTERIOR_COLOR_TEMP_LINEAR_RGB: Readonly<
  Record<InteriorColorTemperatureK, readonly [number, number, number]>
> = Object.freeze({
  2700: [1.0, 0.54, 0.22],
  4200: [1.0, 0.86, 0.68],
  6500: [0.82, 0.91, 1.0],
});

export interface InteriorRoomParams {
  readonly depthM: number;
  readonly blindOcclusion: number;
  readonly blindStyle: 'roller' | 'curtain';
  readonly colorTempK: InteriorColorTemperatureK;
  readonly colorLinear: readonly [number, number, number];
  readonly activationThreshold: number;
  readonly isRetailZone: boolean;
}

function fract(x: number): number {
  return x - Math.floor(x);
}

/** Deterministic scalar hash matching the GLSL `senkInteriorHash` function. */
export function interiorHash21(x: number, y: number): number {
  let px = fract(x * 0.1031);
  let py = fract(y * 0.1031);
  let pz = fract(x * 0.1031);
  const d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33);
  px += d;
  py += d;
  pz += d;
  return fract((px + py) * pz);
}

/**
 * Deterministic CPU mirror of per-room parallax parameters keyed by `(buildingId, floorIndex, bayIndex)`.
 */
export function evaluateInteriorRoomParams(
  buildingId: number,
  floorIndex: number,
  bayIndex: number,
): InteriorRoomParams {
  const bKey = Math.floor(Math.max(0, buildingId));
  const fKey = Math.floor(Math.max(0, floorIndex));
  const bayKey = Math.floor(bayIndex);

  const hDepth = interiorHash21(bKey * 0.731 + bayKey * 13.7, fKey * 19.3 + bKey * 0.197);
  const hBlind = interiorHash21(bKey * 1.117 + bayKey * 7.13, fKey * 23.1 + 5.71);
  const hTemp = interiorHash21(bKey * 0.419 + Math.floor(bayKey * 0.5) * 11.3, fKey * 3.7 + 1.9);
  const hOccLocal = interiorHash21(bKey * 0.371 + bayKey * 17.9, fKey * 29.3 + 2.3);
  const hOccCluster = interiorHash21(
    bKey * 0.521 + Math.floor(bayKey * 0.25) * 5.9,
    Math.floor(fKey * 0.5) * 13.1,
  );

  const depthM = 2.2 + hDepth * 3.6;
  const blindOcclusion = hBlind * 0.85;
  const blindStyle: 'roller' | 'curtain' = hBlind > 0.55 ? 'curtain' : 'roller';
  const isRetailZone = fKey <= 1;

  let colorTempK: InteriorColorTemperatureK;
  if (isRetailZone) {
    colorTempK = hTemp < 0.65 ? 2700 : 4200;
  } else if (hTemp < 0.36) {
    colorTempK = 2700;
  } else if (hTemp < 0.78) {
    colorTempK = 4200;
  } else {
    colorTempK = 6500;
  }

  // Office floors correlate in horizontal clusters so lit suites look like real occupied rooms.
  const clusterMix = isRetailZone ? 0.25 : 0.48;
  const rawThreshold = hOccLocal * (1 - clusterMix) + hOccCluster * clusterMix;
  const activationThreshold = isRetailZone ? rawThreshold * 0.72 : rawThreshold;

  return {
    depthM,
    blindOcclusion,
    blindStyle,
    colorTempK,
    colorLinear: INTERIOR_COLOR_TEMP_LINEAR_RGB[colorTempK],
    activationThreshold,
    isRetailZone,
  };
}

/**
 * Computes gradual sunset-to-night lighting progress (`0` bright day → `1` deep night) from
 * astronomical solar altitude in degrees, plus per-room lit factor (`0..1`).
 */
export function evaluateNightRoomLitFactor(
  sunAltitudeDeg: number,
  activationThreshold: number,
): { readonly nightProgress: number; readonly roomLit: number } {
  // Lights begin turning on gradually as sun drops below +6° and reach steady evening at -10°.
  const t = Math.max(0, Math.min(1, (6 - sunAltitudeDeg) / 16));
  const nightProgress = t * t * (3 - 2 * t);
  const maxOccupancy = 0.76;
  const effectiveSupply = nightProgress * maxOccupancy;
  const edge = Math.max(0, Math.min(1, (effectiveSupply - activationThreshold + 0.08) / 0.14));
  const roomLit = edge * edge * (3 - 2 * edge) * nightProgress;
  return { nightProgress, roomLit };
}

/**
 * GLSL ES 3.00 Ray-Boxed interior room parallax + curtain/blinds + night lighting chunk.
 * Expects wall-aligned metric UV (`wallUvM.x` horizontal metres, `wallUvM.y` vertical metres),
 * tangent-space view direction (`viewDirTS`, pointing from fragment toward camera with `+z` outward
 * normal), building id (`buildingId`), and astronomical `uSunAltitudeDeg`.
 */
export const INTERIOR_PARALLAX_GLSL_CHUNK = /* glsl */ `
uniform float uSunAltitudeDeg;
uniform float uInteriorEmissiveGain;
uniform float uInteriorFloorHeightM;
uniform float uInteriorBayWidthM;
uniform vec3 uInteriorSkyTopColor;
uniform vec3 uInteriorSkyHorizonColor;

float senkInteriorHash21(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec3 senkInteriorColorTempRgb(float hTemp, float isRetail) {
  if (isRetail > 0.5) {
    return hTemp < 0.65 ? vec3(1.0, 0.54, 0.22) : vec3(1.0, 0.86, 0.68);
  }
  if (hTemp < 0.36) {
    return vec3(1.0, 0.54, 0.22); // 2700K warm
  }
  if (hTemp < 0.78) {
    return vec3(1.0, 0.86, 0.68); // 4200K neutral office
  }
  return vec3(0.82, 0.91, 1.0); // 6500K cool daylight
}

struct InteriorParallaxResult {
  vec3 interiorRadiance;
  vec3 glassReflection;
  float windowMask;
  float glassRoughness;
};

/**
 * Evaluates a ray-boxed virtual room behind each window pane.
 * - isCurtainWall: 1.0 for aFacade == 7 (full glass curtain wall), 0.0 for punched upper windows.
 */
InteriorParallaxResult evaluateRayBoxedInterior(
  vec2 wallUvM,
  vec3 viewDirTS,
  vec3 worldNormal,
  vec3 worldViewDir,
  float buildingId,
  float isCurtainWall
) {
  InteriorParallaxResult res;
  res.interiorRadiance = vec3(0.0);
  res.glassReflection = vec3(0.0);
  res.windowMask = 0.0;
  res.glassRoughness = 0.08;

  float floorH = max(2.6, uInteriorFloorHeightM);
  float bayW = max(1.8, uInteriorBayWidthM);

  vec2 roomGrid = vec2(wallUvM.x / bayW, wallUvM.y / floorH);
  vec2 roomId = floor(roomGrid);
  vec2 cellUv = fract(roomGrid); // 0..1 across one bay × one storey

  // Mullions / spandrel framing: slim mullions on glass curtain wall, deeper piers on punched walls
  vec2 frameX = isCurtainWall > 0.5 ? vec2(0.035, 0.965) : vec2(0.14, 0.86);
  vec2 frameY = isCurtainWall > 0.5 ? vec2(0.12, 0.94) : vec2(0.24, 0.82);

  float insideX = step(frameX.x, cellUv.x) * step(cellUv.x, frameX.y);
  float insideY = step(frameY.x, cellUv.y) * step(cellUv.y, frameY.y);
  float windowMask = insideX * insideY;
  res.windowMask = windowMask;
  if (windowMask <= 0.01) {
    return res;
  }

  float bKey = floor(max(0.0, buildingId) + 0.5);
  float fKey = max(0.0, roomId.y);
  float bayKey = roomId.x;

  float hDepth = senkInteriorHash21(vec2(bKey * 0.731 + bayKey * 13.7, fKey * 19.3 + bKey * 0.197));
  float hBlind = senkInteriorHash21(vec2(bKey * 1.117 + bayKey * 7.13, fKey * 23.1 + 5.71));
  float hTemp = senkInteriorHash21(vec2(bKey * 0.419 + floor(bayKey * 0.5) * 11.3, fKey * 3.7 + 1.9));
  float hOccLocal = senkInteriorHash21(vec2(bKey * 0.371 + bayKey * 17.9, fKey * 29.3 + 2.3));
  float hOccCluster = senkInteriorHash21(
    vec2(bKey * 0.521 + floor(bayKey * 0.25) * 5.9, floor(fKey * 0.5) * 13.1)
  );

  float isRetail = step(fKey, 1.5);
  float roomDepthNorm = mix(0.65, 1.75, hDepth); // normalized room box depth (2.2 m – 5.8 m)
  float blindOcc = hBlind * 0.85;
  float isSideCurtain = step(0.55, hBlind);

  // Tangent-space ray pointing INTO the room (-z)
  vec3 rayDir = normalize(vec3(-viewDirTS.x, -viewDirTS.y, -max(0.12, abs(viewDirTS.z))));
  vec3 rayOrigin = vec3(cellUv.x * 2.0 - 1.0, cellUv.y * 2.0 - 1.0, 0.0);
  vec3 boxMin = vec3(-1.0, -1.0, -roomDepthNorm);
  vec3 boxMax = vec3(1.0, 1.0, 0.0);

  vec3 invDir = 1.0 / (rayDir + vec3(1e-5));
  vec3 t0 = (boxMin - rayOrigin) * invDir;
  vec3 t1 = (boxMax - rayOrigin) * invDir;
  vec3 tFar = max(t0, t1);
  float tHit = min(min(tFar.x, tFar.y), tFar.z);
  vec3 hitPos = rayOrigin + rayDir * max(0.0, tHit);

  // Identify hit plane (back wall, ceiling, floor, or side wall)
  float isBackWall = step(abs(hitPos.z - boxMin.z), 0.025);
  float isCeiling = step(abs(hitPos.y - boxMax.y), 0.025) * (1.0 - isBackWall);
  float isFloor = step(abs(hitPos.y - boxMin.y), 0.025) * (1.0 - isBackWall);
  float depthAtten = clamp(1.0 - (-hitPos.z) / (roomDepthNorm * 1.35), 0.25, 1.0);

  // Subtle architectural interior detail: ceiling light troffers & mid-room furniture band
  vec2 ceilUv = vec2(hitPos.x * 0.5 + 0.5, -hitPos.z / roomDepthNorm);
  float troffer = isCeiling * step(0.22, fract(ceilUv.x * 2.0)) * step(fract(ceilUv.x * 2.0), 0.78)
    * step(0.18, fract(ceilUv.y * 2.0)) * step(fract(ceilUv.y * 2.0), 0.82);

  float deskBand = isBackWall * (1.0 - smoothstep(-0.35, -0.15, hitPos.y)) * 0.42;
  vec3 roomAlbedo = vec3(0.28, 0.27, 0.25);
  roomAlbedo = mix(roomAlbedo, vec3(0.42, 0.41, 0.39), isCeiling);
  roomAlbedo = mix(roomAlbedo, vec3(0.16, 0.15, 0.14), isFloor);
  roomAlbedo *= (1.0 - deskBand);

  // Gradual sunset-to-night lighting activation
  float nightT = clamp((6.0 - uSunAltitudeDeg) / 16.0, 0.0, 1.0);
  float nightProgress = nightT * nightT * (3.0 - 2.0 * nightT);
  float clusterMix = mix(0.48, 0.25, isRetail);
  float occThreshold = mix(hOccLocal, hOccCluster, clusterMix) * mix(1.0, 0.72, isRetail);
  float roomLit = smoothstep(occThreshold - 0.08, occThreshold + 0.06, nightProgress * 0.76) * nightProgress;

  vec3 lightTempRgb = senkInteriorColorTempRgb(hTemp, isRetail);
  float ambientDay = mix(0.07, 0.16, clamp((uSunAltitudeDeg + 4.0) / 35.0, 0.0, 1.0));
  vec3 litRoom = roomAlbedo * (ambientDay + roomLit * lightTempRgb * (1.45 * depthAtten));
  litRoom += troffer * roomLit * lightTempRgb * 2.15;

  // Curtain / venetian blind occlusion right behind the glass pane
  float paneY = clamp((cellUv.y - frameY.x) / max(0.01, frameY.y - frameY.x), 0.0, 1.0);
  float paneX = clamp((cellUv.x - frameX.x) / max(0.01, frameX.y - frameX.x), 0.0, 1.0);
  float rollerCover = step(1.0 - blindOcc, paneY);
  float slatPattern = 0.86 + 0.14 * sin(paneY * 58.0);
  float sideCover = step(abs(paneX - 0.5) * 2.0, 1.0) * (1.0 - step(blindOcc * 0.48, min(paneX, 1.0 - paneX)));
  float curtainMask = mix(rollerCover, sideCover, isSideCurtain);
  vec3 curtainColor = mix(vec3(0.24, 0.24, 0.23) * slatPattern, vec3(0.32, 0.29, 0.26), isSideCurtain);
  vec3 backlitCurtain = curtainColor * (ambientDay * 0.9 + roomLit * lightTempRgb * 0.52);

  vec3 finalInterior = mix(litRoom, backlitCurtain, curtainMask * 0.88);
  res.interiorRadiance = finalInterior * max(0.0, uInteriorEmissiveGain);

  // Exterior glazing Fresnel sky reflection (SSR pass blends on top for near reflections)
  float nDotV = clamp(dot(normalize(worldNormal), normalize(worldViewDir)), 0.0, 1.0);
  float fresnel = 0.04 + 0.96 * pow(1.0 - nDotV, 5.0);
  vec3 reflDir = reflect(-normalize(worldViewDir), normalize(worldNormal));
  vec3 skyRefl = mix(uInteriorSkyHorizonColor, uInteriorSkyTopColor, clamp(reflDir.y * 0.65 + 0.25, 0.0, 1.0));
  res.glassReflection = skyRefl * fresnel;
  res.glassRoughness = mix(0.06, 0.14, isCurtainWall * 0.4);
  return res;
}
`;
