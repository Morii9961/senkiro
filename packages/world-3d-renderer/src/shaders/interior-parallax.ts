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

  // Two window bays share one room: light, depth and lamp colour belong to the room.
  const roomKey = Math.floor(bayKey * 0.5);

  const hDepth = interiorHash21(bKey * 0.731 + roomKey * 13.7, fKey * 19.3 + bKey * 0.197);
  const hBlind = interiorHash21(bKey * 1.117 + bayKey * 7.13, fKey * 23.1 + 5.71);
  const hTemp = interiorHash21(bKey * 0.419 + roomKey * 11.3, fKey * 3.7 + 1.9);
  const hOccLocal = interiorHash21(bKey * 0.371 + roomKey * 17.9, fKey * 29.3 + 2.3);
  const hOccCluster = interiorHash21(
    bKey * 0.521 + Math.floor(roomKey * 0.5) * 5.9,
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
  float frameMask; // dark sashes, mullions and reveals inside the opening
  float glassRoughness;
};

/** Metres of façade under one pixel; the caller sets it before branching. */
float senkInteriorPixelM = 0.01;

float senkSpan(float x, float lo, float hi) {
  return clamp((x - lo) / senkInteriorPixelM + 0.5, 0.0, 1.0)
    * clamp((hi - x) / senkInteriorPixelM + 0.5, 0.0, 1.0);
}

float senkBar(float x, float at, float halfWidth) {
  // Thinner than a pixel, a bar keeps its share of the pixel instead of flickering.
  float w = max(halfWidth, senkInteriorPixelM * 0.5);
  return senkSpan(x, at - w, at + w) * halfWidth / w;
}

/**
 * Evaluates a ray-boxed virtual room behind each window pane. All lengths are metres.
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
  res.frameMask = 0.0;
  res.glassRoughness = 0.08;

  float floorH = max(2.6, uInteriorFloorHeightM);
  float bayW = max(1.8, uInteriorBayWidthM);

  vec2 roomGrid = vec2(wallUvM.x / bayW, wallUvM.y / floorH);
  vec2 roomId = floor(roomGrid);
  vec2 q = fract(roomGrid) * vec2(bayW, floorH);
  float bKey = floor(max(0.0, buildingId) + 0.5);
  float fKey = max(0.0, roomId.y);
  float bayKey = roomId.x;
  float roomKey = floor(bayKey * 0.5);

  // Opening: the curtain wall runs from mullion to mullion between spandrels, a punched window
  // leaves a pier on either side, a sill below and a lintel above.
  vec2 openX = isCurtainWall > 0.5 ? vec2(0.03, bayW - 0.03) : vec2(0.24, bayW - 0.24);
  vec2 openY = isCurtainWall > 0.5 ? vec2(0.5, floorH - 0.12) : vec2(0.92, floorH - 0.72);
  float opening = senkSpan(q.x, openX.x, openX.y) * senkSpan(q.y, openY.x, openY.y);
  if (opening <= 0.01) {
    return res;
  }

  // The glass sits back in the wall, so at an angle the reveal covers part of it.
  vec2 slope = viewDirTS.xy / max(0.2, abs(viewDirTS.z));
  vec2 g = q - slope * mix(0.13, 0.04, isCurtainWall);
  float sash = mix(0.055, 0.03, isCurtainWall);
  float glass = senkSpan(g.x, openX.x + sash, openX.y - sash) * senkSpan(g.y, openY.x + sash, openY.y - sash);
  // Sliding sashes meet in the middle; curtain walls carry a transom at door height.
  float bars = isCurtainWall > 0.5
    ? senkBar(g.y, 2.72, 0.022)
    : max(senkBar(g.x, bayW * 0.5, 0.032), senkBar(g.y, openY.y - 0.5, 0.018));
  glass *= 1.0 - bars;
  res.windowMask = opening * glass;
  res.frameMask = opening * (1.0 - glass);

  float hDepth = senkInteriorHash21(vec2(bKey * 0.731 + roomKey * 13.7, fKey * 19.3 + bKey * 0.197));
  float hBlind = senkInteriorHash21(vec2(bKey * 1.117 + bayKey * 7.13, fKey * 23.1 + 5.71));
  float hTemp = senkInteriorHash21(vec2(bKey * 0.419 + roomKey * 11.3, fKey * 3.7 + 1.9));
  float hOccLocal = senkInteriorHash21(vec2(bKey * 0.371 + roomKey * 17.9, fKey * 29.3 + 2.3));
  float hOccCluster = senkInteriorHash21(
    vec2(bKey * 0.521 + floor(roomKey * 0.5) * 5.9, floor(fKey * 0.5) * 13.1)
  );

  float isRetail = step(fKey, 1.5);
  float depthM = 2.2 + hDepth * 3.6;
  float blindOcc = hBlind * 0.85;
  float isSideCurtain = step(0.55, hBlind);

  // Room box: two bays wide, from the floor slab to a suspended ceiling, depthM deep.
  float roomW = bayW * 2.0;
  float ceilingM = floorH - 0.55;
  vec3 origin = vec3(q.x + (bayKey - roomKey * 2.0) * bayW, min(q.y, ceilingM - 0.01), 0.0);
  vec3 ray = normalize(vec3(-viewDirTS.xy, -max(0.12, abs(viewDirTS.z))));
  ray += vec3(1e-5);
  vec3 far = mix(vec3(0.0, 0.0, -depthM), vec3(roomW, ceilingM, 0.0), step(0.0, ray));
  vec3 t = (far - origin) / ray;
  float tHit = min(min(t.x, t.y), t.z);
  vec3 hit = origin + ray * max(0.0, tHit);
  float deep = clamp(-hit.z / depthM, 0.0, 1.0);

  float isBackWall = step(t.z, min(t.x, t.y));
  float isCeiling = (1.0 - isBackWall) * step(t.y, t.x) * step(0.0, ray.y);
  float isFloor = (1.0 - isBackWall) * step(t.y, t.x) * (1.0 - step(0.0, ray.y));
  float isSide = 1.0 - max(isBackWall, max(isCeiling, isFloor));

  // Ceiling panels in rows, a dado of cabinets and shelves along the back, a desk line in front.
  float panel = isCeiling * step(0.3, fract(hit.x / 1.4)) * step(fract(hit.x / 1.4), 0.62)
    * step(0.25, fract(-hit.z / 1.8)) * step(fract(-hit.z / 1.8), 0.85);
  float unit = floor(hit.x / 0.9);
  float hUnit = senkInteriorHash21(vec2(unit + roomKey * 5.3, fKey * 7.7 + bKey * 0.61));
  float cabinet = isBackWall * step(hit.y, 0.7 + 1.4 * hUnit * step(0.35, hUnit));
  float shelf = cabinet * step(0.86, fract(hit.y / 0.38));
  float door = isBackWall * step(0.82, hUnit) * step(hit.y, 2.05);
  float desk = (isFloor + isSide) * step(hit.y, 0.72) * step(0.25, deep);

  vec3 roomAlbedo = vec3(0.36, 0.35, 0.33);
  roomAlbedo = mix(roomAlbedo, vec3(0.44, 0.44, 0.43), isCeiling);
  roomAlbedo = mix(roomAlbedo, vec3(0.13, 0.12, 0.11), isFloor);
  roomAlbedo = mix(roomAlbedo, vec3(0.27, 0.26, 0.25), isSide);
  roomAlbedo = mix(roomAlbedo, mix(vec3(0.09, 0.085, 0.08), vec3(0.2, 0.16, 0.12), hUnit), cabinet);
  roomAlbedo = mix(roomAlbedo, vec3(0.05), shelf);
  roomAlbedo = mix(roomAlbedo, vec3(0.16, 0.11, 0.075), door);
  roomAlbedo *= 1.0 - 0.3 * desk;

  // Gradual sunset-to-night lighting activation
  float nightT = clamp((6.0 - uSunAltitudeDeg) / 16.0, 0.0, 1.0);
  float nightProgress = nightT * nightT * (3.0 - 2.0 * nightT);
  float clusterMix = mix(0.48, 0.25, isRetail);
  float occThreshold = mix(hOccLocal, hOccCluster, clusterMix) * mix(1.0, 0.72, isRetail);
  float roomLit = smoothstep(occThreshold - 0.08, occThreshold + 0.06, nightProgress * 0.76) * nightProgress;

  // Lamps fill a room with less colour than they have themselves.
  vec3 lightTempRgb = senkInteriorColorTempRgb(hTemp, isRetail);
  vec3 fill = mix(lightTempRgb, vec3(dot(lightTempRgb, vec3(0.2126, 0.7152, 0.0722))), 0.3);
  float brightness = mix(0.62, 1.25, senkInteriorHash21(vec2(hTemp * 91.7, hDepth * 47.3)));
  float ambientDay = mix(0.05, 0.16, clamp((uSunAltitudeDeg + 4.0) / 35.0, 0.0, 1.0));
  // Light comes from the ceiling and dies away towards the back corner and the floor.
  float fall = mix(1.0, 0.42, deep) * mix(0.45, 1.0, clamp(hit.y / ceilingM, 0.0, 1.0));
  float corner = mix(0.6, 1.0, smoothstep(0.0, 0.5, min(hit.x, roomW - hit.x)));
  vec3 litRoom = roomAlbedo * (ambientDay * mix(1.0, 0.25, deep) + roomLit * brightness * fill * (1.7 * fall * corner));
  litRoom += panel * roomLit * brightness * lightTempRgb * 2.4;

  // Blinds and curtains hang just behind the glass and only let a little of the room through.
  float paneY = clamp((g.y - openY.x) / (openY.y - openY.x), 0.0, 1.0);
  float edgeX = min(g.x - openX.x, openX.y - g.x);
  float fine = 1.0 - smoothstep(0.012, 0.05, senkInteriorPixelM);
  float roller = clamp((paneY - (1.0 - blindOcc)) * 60.0, 0.0, 1.0);
  float slats = 1.0 - 0.42 * fine * smoothstep(0.55, 0.95, fract(g.y / 0.05));
  float drape = senkSpan(edgeX, -1.0, 0.1 + blindOcc * 0.42);
  float folds = 1.0 - 0.38 * fine * (0.5 + 0.5 * sin(g.x * 62.0 + 2.0 * sin(g.y * 1.7)));
  float curtainMask = mix(roller, drape, isSideCurtain);
  vec3 cloth = mix(vec3(0.17, 0.17, 0.165) * slats, vec3(0.22, 0.2, 0.18) * folds, isSideCurtain);
  vec3 curtain = cloth * (ambientDay + roomLit * brightness * fill * mix(0.5, 1.15, paneY));

  vec3 finalInterior = mix(litRoom, curtain, curtainMask * 0.94);
  // The head and one jamb of the opening shade the edge of the glass.
  float reveal = smoothstep(0.0, 0.22, openY.y - g.y) * smoothstep(0.0, 0.1, edgeX);
  res.interiorRadiance = finalInterior * mix(0.45, 1.0, reveal) * max(0.0, uInteriorEmissiveGain);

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
