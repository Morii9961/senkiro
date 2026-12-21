import * as THREE from 'three';

/**
 * Multi-spec JR East ATOS LED Dot-Matrix & FPD Stretch LCD Shader + Offscreen Framebuffer Driver
 * (`P3.5-3D-V2-W1-S2` M2 · implements SENKIRO 3D v2 README §1.5).
 *
 * Key visual & hardware fidelity rules:
 * 1. Four distinct real-world hardware generations (`16dot-3color`, `16dot-fullcolor`,
 *    `24dot-fullcolor`, `fpd-stretch-lcd`), each with unique housing proportions, non-emissive
 *    black bezel margins (text NEVER stretches to cabinet edges), and diode geometry.
 * 2. Dedicated Dot-Matrix Fragment Shader rendering discrete circular / rounded-square LED diodes,
 *    physical black inter-diode grid gaps, unlit `off-LED grid` substrate texture, realistic
 *    color-temperature luminance differential (red delay text naturally dimmer than emerald/amber),
 *    and HDR emissive gain (`> 1.0`) for V2 selective HDR Bloom.
 * 3. Deterministic offscreen Canvas / headless DataTexture bilingual (JA <-> EN every 4–6 s) and
 *    approach-flashing (`< 250 m`) / dwelling / departure-rollover state driver with strict
 *    honesty metadata (`mode: 'demo_schedule'` by default).
 */

export const ATOS_HARDWARE_SPEC_IDS = [
  '16dot-3color',
  '16dot-fullcolor',
  '24dot-fullcolor',
  'fpd-stretch-lcd',
] as const;

export type AtosHardwareSpecId = (typeof ATOS_HARDWARE_SPEC_IDS)[number];

export type AtosDiodeShape = 'circle' | 'rounded_square' | 'lcd_subpixel';

export type AtosColorMode = '3color' | 'fullcolor';

export type AtosScheduleMode = 'demo_schedule' | 'live_feed';

export type AtosLanguage = 'ja' | 'en';

export type AtosTrainPhase = 'idle' | 'approaching' | 'dwelling' | 'departed';

export interface AtosBezelMargins {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

export interface AtosActiveViewportRect {
  readonly uMin: number;
  readonly vMin: number;
  readonly uMax: number;
  readonly vMax: number;
  readonly widthRatio: number;
  readonly heightRatio: number;
}

export interface AtosHardwareSpec {
  readonly id: AtosHardwareSpecId;
  readonly labelJa: string;
  readonly labelEn: string;
  readonly typicalUsage: string;
  /** Cabinet outer size [width, height, depth] in metres. */
  readonly housingSizeM: readonly [number, number, number];
  /** Non-emissive black glass bezel margins around the active display window (normalized 0..0.5). */
  readonly bezelRatio: AtosBezelMargins;
  /** Subtle recessed aperture border width around the active LED window. */
  readonly recessBorderRatio: number;
  /** Logical LED matrix resolution (columns x rows). */
  readonly matrixCols: number;
  readonly matrixRows: number;
  readonly visibleRows: number;
  readonly diodeShape: AtosDiodeShape;
  /** Diode emitter radius inside each [0..1] cell (smaller = wider physical black grid gap). */
  readonly diodeRadius: number;
  /** Corner roundness for rounded_square diodes. */
  readonly diodeCornerRoundness: number;
  /** Unlit diode lens reflectance factor for visible off-LED physical grid texture. */
  readonly offLedReflectance: number;
  readonly colorMode: AtosColorMode;
  /** Realistic luminance attenuation for red LEDs vs emerald/amber/white (red naturally dimmer). */
  readonly redLuminanceScale: number;
  /** Base HDR emissive multiplier (> 1.0 triggers V2 selective HDR Bloom on lit diodes only). */
  readonly hdrEmissiveGain: number;
}

export const ATOS_HARDWARE_SPECS: Readonly<Record<AtosHardwareSpecId, AtosHardwareSpec>> =
  Object.freeze({
    '16dot-3color': {
      id: '16dot-3color',
      labelJa: '16ドット 3色LED発車標',
      labelEn: '16-dot 3-Color LED (Red/Green/Amber)',
      typicalUsage: 'Traditional commuter platforms (classic wide black glass bezel)',
      housingSizeM: [2.2, 0.56, 0.16],
      bezelRatio: { left: 0.088, right: 0.088, top: 0.175, bottom: 0.175 },
      recessBorderRatio: 0.014,
      matrixCols: 192,
      matrixRows: 32,
      visibleRows: 2,
      diodeShape: 'circle',
      diodeRadius: 0.35,
      diodeCornerRoundness: 0.5,
      offLedReflectance: 0.048,
      colorMode: '3color',
      redLuminanceScale: 0.72,
      hdrEmissiveGain: 1.55,
    },
    '16dot-fullcolor': {
      id: '16dot-fullcolor',
      labelJa: '16ドット フルカラーLED発車標',
      labelEn: '16-dot Full-Color LED',
      typicalUsage: 'Updated suburban / Yamanote platforms with line-color badges',
      housingSizeM: [2.32, 0.58, 0.16],
      bezelRatio: { left: 0.072, right: 0.072, top: 0.15, bottom: 0.15 },
      recessBorderRatio: 0.012,
      matrixCols: 224,
      matrixRows: 32,
      visibleRows: 2,
      diodeShape: 'rounded_square',
      diodeRadius: 0.385,
      diodeCornerRoundness: 0.24,
      offLedReflectance: 0.04,
      colorMode: 'fullcolor',
      redLuminanceScale: 0.78,
      hdrEmissiveGain: 1.65,
    },
    '24dot-fullcolor': {
      id: '24dot-fullcolor',
      labelJa: '24ドット 高精細フルカラーLED発車標',
      labelEn: '24-dot High-Density Full-Color Multi-Row LED',
      typicalUsage: 'Major hubs (Shinjuku / Shibuya): 種別 | 発車時刻 | 行先 | 両数・備考',
      housingSizeM: [2.78, 0.78, 0.18],
      bezelRatio: { left: 0.058, right: 0.058, top: 0.122, bottom: 0.122 },
      recessBorderRatio: 0.01,
      matrixCols: 384,
      matrixRows: 72,
      visibleRows: 3,
      diodeShape: 'rounded_square',
      diodeRadius: 0.405,
      diodeCornerRoundness: 0.2,
      offLedReflectance: 0.034,
      colorMode: 'fullcolor',
      redLuminanceScale: 0.81,
      hdrEmissiveGain: 1.75,
    },
    'fpd-stretch-lcd': {
      id: 'fpd-stretch-lcd',
      labelJa: '横長ストレッチLCD発車標（FPD）',
      labelEn: 'Wide Stretch LCD Flat-Panel Display',
      typicalUsage: 'Recently renovated concourses & platforms (thin frame, crisp multi-lingual)',
      housingSizeM: [2.42, 0.48, 0.1],
      bezelRatio: { left: 0.036, right: 0.036, top: 0.078, bottom: 0.078 },
      recessBorderRatio: 0.007,
      matrixCols: 768,
      matrixRows: 144,
      visibleRows: 3,
      diodeShape: 'lcd_subpixel',
      diodeRadius: 0.465,
      diodeCornerRoundness: 0.08,
      offLedReflectance: 0.022,
      colorMode: 'fullcolor',
      redLuminanceScale: 0.92,
      hdrEmissiveGain: 1.32,
    },
  });

export function computeAtosActiveViewportRect(spec: AtosHardwareSpec): AtosActiveViewportRect {
  const uMin = spec.bezelRatio.left;
  const uMax = 1.0 - spec.bezelRatio.right;
  const vMin = spec.bezelRatio.bottom;
  const vMax = 1.0 - spec.bezelRatio.top;
  return {
    uMin,
    vMin,
    uMax,
    vMax,
    widthRatio: Math.max(0, uMax - uMin),
    heightRatio: Math.max(0, vMax - vMin),
  };
}

function encodeDiodeShape(shape: AtosDiodeShape): number {
  switch (shape) {
    case 'circle':
      return 0;
    case 'rounded_square':
      return 1;
    case 'lcd_subpixel':
      return 2;
  }
}

/**
 * Vertex shader for the ATOS LED / FPD display face.
 * Computes view-space normal/view vector for subtle anti-glare cover glass Fresnel on bezel & off-LED grid.
 */
export const ATOS_LED_VERTEX_SHADER = /* glsl */ `
varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewDir;

void main() {
  vUv = uv;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  vViewNormal = normalize(normalMatrix * normal);
  vViewDir = normalize(-mvPosition.xyz);
  gl_Position = projectionMatrix * mvPosition;
}
`;

/**
 * Dedicated ATOS LED Dot-Matrix & FPD Stretch LCD Fragment Shader (`README §1.5`).
 *
 * Linear-color safe: zero manual `pow(..., 2.2)` gamma hacks.
 * Outputs linear HDR radiance (`> 1.0` on lit diodes) so V2 selective HDR Bloom adds a soft halo
 * solely around active LED pixels while keeping bezels and unlit matrix cells strictly below 0.1.
 */
export const ATOS_LED_FRAGMENT_SHADER = /* glsl */ `
uniform sampler2D uDisplayMap;
uniform vec4 uActiveRect;
uniform vec2 uMatrixSize;
uniform float uDiodeShape;
uniform float uDiodeRadius;
uniform float uDiodeRoundness;
uniform float uOffLedReflectance;
uniform float uColorMode;
uniform float uRedLuminanceScale;
uniform float uHdrEmissiveGain;
uniform float uBrightnessScale;
uniform float uRecessBorder;
uniform vec3 uBezelColor;
uniform vec3 uOffLedColor;

varying vec2 vUv;
varying vec3 vViewNormal;
varying vec3 vViewDir;

float sdRoundedBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec3 quantizeThreeColorLed(vec3 c) {
  float lum = max(c.r, max(c.g, c.b));
  if (lum < 0.06) {
    return vec3(0.0);
  }
  vec3 greenLed = vec3(0.09, 0.96, 0.34);
  vec3 amberLed = vec3(1.00, 0.62, 0.06);
  vec3 redLed = vec3(0.98, 0.11, 0.06);
  if (c.r > 0.55 && c.g > 0.35 && c.b < 0.35) {
    return amberLed * lum;
  }
  if (c.r > c.g * 1.25 && c.r > c.b * 1.25) {
    return redLed * lum;
  }
  return greenLed * lum;
}

void main() {
  float ndotv = clamp(abs(dot(normalize(vViewNormal), normalize(vViewDir))), 0.0, 1.0);
  float glassFresnel = (1.0 - ndotv) * (1.0 - ndotv) * (1.0 - ndotv);

  // Determine whether fragment lies in the non-emissive black cabinet bezel or active aperture
  bool insideActive =
    vUv.x >= uActiveRect.x &&
    vUv.x <= uActiveRect.z &&
    vUv.y >= uActiveRect.y &&
    vUv.y <= uActiveRect.w;

  if (!insideActive) {
    // Distance to active window edge for recessed metallic/plastic bezel rim catchlight
    float dx = max(uActiveRect.x - vUv.x, vUv.x - uActiveRect.z);
    float dy = max(uActiveRect.y - vUv.y, vUv.y - uActiveRect.w);
    float borderDist = max(dx, dy);
    float rim = 1.0 - smoothstep(0.0, max(uRecessBorder, 0.002), borderDist);
    vec3 bezel = uBezelColor + vec3(0.032, 0.035, 0.04) * rim + vec3(0.025) * glassFresnel;
    gl_FragColor = vec4(bezel, 1.0);
    return;
  }

  // Map UV into [0..1] active display viewport
  vec2 activeSize = max(uActiveRect.zw - uActiveRect.xy, vec2(0.001));
  vec2 localUv = (vUv - uActiveRect.xy) / activeSize;

  // Quantize to discrete LED cell centers so each physical diode emits a uniform color
  vec2 gridPos = localUv * uMatrixSize;
  vec2 cellIndex = floor(gridPos);
  vec2 cellUv = fract(gridPos) - 0.5;
  vec2 sampleUv = (cellIndex + 0.5) / uMatrixSize;

  vec3 sampled = texture2D(uDisplayMap, sampleUv).rgb;
  vec3 ledColor = uColorMode < 0.5 ? quantizeThreeColorLed(sampled) : sampled;

  // Physical LED diodes are binary: a dot is either driven at full drive current or dark.
  // Thresholding the canvas glyph coverage keeps glyph edges crisp instead of smearing
  // anti-aliased half-lit dots into a doubled/ghosted outline (FPD LCD keeps its AA).
  if (uDiodeShape < 1.5) {
    float coverage = max(ledColor.r, max(ledColor.g, ledColor.b));
    ledColor = coverage >= 0.42 ? ledColor / max(coverage, 0.001) : vec3(0.0);
  }

  // Apply realistic spectral luminance differential: red LEDs naturally slightly dimmer than green/amber
  float redDominance = clamp((ledColor.r - max(ledColor.g, ledColor.b)) * 1.4, 0.0, 1.0);
  float spectralScale = mix(1.0, uRedLuminanceScale, redDominance);
  ledColor *= spectralScale;

  // Physical diode silhouette + black inter-diode grid mask
  float diodeMask = 0.0;
  float coreHotspot = 1.0;

  if (uDiodeShape < 0.5) {
    // Classic circular 16-dot LED lamp
    float d = length(cellUv);
    diodeMask = 1.0 - smoothstep(uDiodeRadius - 0.07, uDiodeRadius + 0.03, d);
    coreHotspot = 1.0 + 0.22 * (1.0 - smoothstep(0.0, uDiodeRadius, d));
  } else if (uDiodeShape < 1.5) {
    // Modern SMD rounded-square LED package
    float halfExtent = uDiodeRadius;
    float d = sdRoundedBox(cellUv, vec2(halfExtent), halfExtent * uDiodeRoundness);
    diodeMask = 1.0 - smoothstep(-0.04, 0.035, d);
    coreHotspot = 1.0 + 0.14 * (1.0 - smoothstep(0.0, halfExtent, length(cellUv)));
  } else {
    // High-aperture FPD stretch LCD with subtle dark pixel grid & vertical RGB subpixel modulation
    float halfExtent = uDiodeRadius;
    float d = sdRoundedBox(cellUv, vec2(halfExtent), halfExtent * uDiodeRoundness);
    diodeMask = 1.0 - smoothstep(-0.02, 0.025, d);
    float subX = fract(gridPos.x) * 3.0;
    vec3 subTint = vec3(
      0.92 + 0.12 * (1.0 - smoothstep(0.45, 0.65, abs(subX - 0.5))),
      0.92 + 0.12 * (1.0 - smoothstep(0.45, 0.65, abs(subX - 1.5))),
      0.92 + 0.12 * (1.0 - smoothstep(0.45, 0.65, abs(subX - 2.5)))
    );
    ledColor *= subTint;
    coreHotspot = 1.04;
  }

  // Physical black mask grid between diodes + unlit off-LED diode substrate
  vec3 blackMaskGap = vec3(0.008, 0.009, 0.011);
  vec3 offLedGrid = uOffLedColor * uOffLedReflectance * (0.72 + 0.28 * glassFresnel);

  float litStrength = clamp(max(ledColor.r, max(ledColor.g, ledColor.b)), 0.0, 1.0);
  vec3 litEmission = ledColor * coreHotspot * uHdrEmissiveGain * uBrightnessScale;

  // Combine black physical grid gap, unlit diode domes (off-LED grid), and HDR active diodes
  vec3 diodeSurface = mix(offLedGrid, litEmission, smoothstep(0.02, 0.12, litStrength));
  vec3 finalColor = mix(blackMaskGap, diodeSurface, diodeMask);
  finalColor += vec3(0.016, 0.018, 0.022) * glassFresnel;

  gl_FragColor = vec4(finalColor, 1.0);
}
`;

export interface AtosShaderValidationResult {
  readonly valid: boolean;
  readonly errors: readonly string[];
}

/**
 * Headless static validator for the ATOS LED vertex & fragment GLSL shaders.
 */
export function validateAtosLedShaderSource(
  vertexShader: string = ATOS_LED_VERTEX_SHADER,
  fragmentShader: string = ATOS_LED_FRAGMENT_SHADER,
): AtosShaderValidationResult {
  const errors: string[] = [];

  const checkBalanced = (label: string, source: string) => {
    let braces = 0;
    let parens = 0;
    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (ch === '{') {
        braces += 1;
      } else if (ch === '}') {
        braces -= 1;
        if (braces < 0) {
          errors.push(`${label}: unexpected '}'`);
          break;
        }
      } else if (ch === '(') {
        parens += 1;
      } else if (ch === ')') {
        parens -= 1;
        if (parens < 0) {
          errors.push(`${label}: unexpected ')'`);
          break;
        }
      }
    }
    if (braces !== 0) {
      errors.push(`${label}: unbalanced braces (${braces})`);
    }
    if (parens !== 0) {
      errors.push(`${label}: unbalanced parentheses (${parens})`);
    }
    if (/\bNaN\b|\bInfinity\b/.test(source)) {
      errors.push(`${label}: contains NaN or Infinity`);
    }
    if (!source.includes('void main()')) {
      errors.push(`${label}: missing void main()`);
    }
  };

  checkBalanced('vertex', vertexShader);
  checkBalanced('fragment', fragmentShader);

  if (/pow\s*\([^;]*,\s*(?:vec3\s*\(\s*)?(?:2\.2|0\.4545)/.test(fragmentShader)) {
    errors.push('fragment: prohibited manual gamma pow(2.2 / 0.4545)');
  }

  const requiredUniforms = [
    'uDisplayMap',
    'uActiveRect',
    'uMatrixSize',
    'uDiodeShape',
    'uDiodeRadius',
    'uOffLedReflectance',
    'uColorMode',
    'uRedLuminanceScale',
    'uHdrEmissiveGain',
    'uBrightnessScale',
  ];
  for (const sym of requiredUniforms) {
    if (!fragmentShader.includes(sym)) {
      errors.push(`fragment: missing required uniform ${sym}`);
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export interface CreateAtosLedMaterialOptions {
  /** Ambient / diurnal brightness scalar (e.g. 1.0 at night, 1.15 in bright daylight). */
  readonly brightnessScale?: number;
  readonly hdrEmissiveGainOverride?: number;
  readonly bezelColorHex?: number;
  readonly offLedColorHex?: number;
  /**
   * `true` when the mesh UVs span only the lit aperture (the GLB cabinet/bezel geometry supplies
   * the frame), so the full 0..1 UV range maps onto the LED matrix instead of a second bezel inset.
   */
  readonly apertureOnlyUv?: boolean;
}

export interface AtosLedMaterialUniforms {
  readonly uDisplayMap: THREE.IUniform<THREE.Texture>;
  readonly uActiveRect: THREE.IUniform<THREE.Vector4>;
  readonly uMatrixSize: THREE.IUniform<THREE.Vector2>;
  readonly uDiodeShape: THREE.IUniform<number>;
  readonly uDiodeRadius: THREE.IUniform<number>;
  readonly uDiodeRoundness: THREE.IUniform<number>;
  readonly uOffLedReflectance: THREE.IUniform<number>;
  readonly uColorMode: THREE.IUniform<number>;
  readonly uRedLuminanceScale: THREE.IUniform<number>;
  readonly uHdrEmissiveGain: THREE.IUniform<number>;
  readonly uBrightnessScale: THREE.IUniform<number>;
  readonly uRecessBorder: THREE.IUniform<number>;
  readonly uBezelColor: THREE.IUniform<THREE.Color>;
  readonly uOffLedColor: THREE.IUniform<THREE.Color>;
}

/**
 * Creates a Three.js `ShaderMaterial` implementing the requested ATOS LED / FPD hardware tier.
 */
export function createAtosLedMaterial(
  specId: AtosHardwareSpecId,
  displayTexture: THREE.Texture,
  options: CreateAtosLedMaterialOptions = {},
): THREE.ShaderMaterial {
  const spec = ATOS_HARDWARE_SPECS[specId];
  const rect = options.apertureOnlyUv
    ? { uMin: 0, vMin: 0, uMax: 1, vMax: 1 }
    : computeAtosActiveViewportRect(spec);

  displayTexture.magFilter = THREE.NearestFilter;
  displayTexture.minFilter = THREE.NearestFilter;
  displayTexture.generateMipmaps = false;

  const uniforms: AtosLedMaterialUniforms = {
    uDisplayMap: { value: displayTexture },
    uActiveRect: { value: new THREE.Vector4(rect.uMin, rect.vMin, rect.uMax, rect.vMax) },
    uMatrixSize: { value: new THREE.Vector2(spec.matrixCols, spec.matrixRows) },
    uDiodeShape: { value: encodeDiodeShape(spec.diodeShape) },
    uDiodeRadius: { value: spec.diodeRadius },
    uDiodeRoundness: { value: spec.diodeCornerRoundness },
    uOffLedReflectance: { value: spec.offLedReflectance },
    uColorMode: { value: spec.colorMode === '3color' ? 0.0 : 1.0 },
    uRedLuminanceScale: { value: spec.redLuminanceScale },
    uHdrEmissiveGain: { value: options.hdrEmissiveGainOverride ?? spec.hdrEmissiveGain },
    uBrightnessScale: { value: options.brightnessScale ?? 1.0 },
    uRecessBorder: { value: spec.recessBorderRatio },
    uBezelColor: { value: new THREE.Color(options.bezelColorHex ?? 0x0b0d11) },
    uOffLedColor: { value: new THREE.Color(options.offLedColorHex ?? 0x262a31) },
  };

  const material = new THREE.ShaderMaterial({
    name: `mat_v2_atos_${specId}`,
    vertexShader: ATOS_LED_VERTEX_SHADER,
    fragmentShader: ATOS_LED_FRAGMENT_SHADER,
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    toneMapped: true,
    side: THREE.FrontSide,
  });

  return material;
}

export interface AtosDepartureRow {
  readonly serviceJa: string;
  readonly serviceEn: string;
  readonly departureTimeText: string;
  readonly destinationJa: string;
  readonly destinationEn: string;
  readonly carsTextJa: string;
  readonly carsTextEn: string;
  readonly serviceColorHex?: string;
  readonly delayMinutes?: number;
  readonly noteJa?: string;
  readonly noteEn?: string;
}

export interface AtosPlatformState {
  /** Honesty tag: defaults to `'demo_schedule'`; `'live_feed'` only when bound to authorized live data. */
  readonly mode: AtosScheduleMode;
  readonly stationCode: string;
  readonly trackNumber: number;
  readonly lineNameJa: string;
  readonly lineNameEn: string;
  readonly lineColorHex: string;
  readonly trainPhase: AtosTrainPhase;
  /** Distance of incoming train in metres; `< 250` triggers approaching flash automatically. */
  readonly approachDistanceM: number | null;
  readonly departures: readonly AtosDepartureRow[];
}

export interface AtosDisplaySnapshot {
  readonly specId: AtosHardwareSpecId;
  readonly mode: AtosScheduleMode;
  readonly language: AtosLanguage;
  readonly trainPhase: AtosTrainPhase;
  readonly approachingFlashActive: boolean;
  readonly flashPhaseOn: boolean;
  readonly activeDepartureIndex: number;
  readonly rolloverCount: number;
  readonly headlineText: string;
  readonly visibleRows: readonly string[];
  readonly hasDelayAlert: boolean;
  readonly frameRevision: number;
}

export interface AtosDisplayControllerOptions {
  readonly specId: AtosHardwareSpecId;
  readonly initialState?: AtosPlatformState;
  /** Bilingual JA <-> EN toggle period in seconds (README §1.5 recommends 4–6 s). Default: 5.0 s. */
  readonly bilingualIntervalSec?: number;
  /** Distance threshold in metres to activate approaching flash (README §1.5: < 250 m). Default: 250 m. */
  readonly approachThresholdM?: number;
  /** Approach banner flash frequency in Hz. Default: 1.25 Hz. */
  readonly approachFlashHz?: number;
  readonly materialOptions?: CreateAtosLedMaterialOptions;
  /**
   * UV origin convention of the display mesh. Three.js primitives (`PlaneGeometry`) use
   * `'bottom_left'` (default, canvas uploaded with `flipY = true`); glTF/GLB meshes use
   * `'top_left'` and need `flipY = false`, otherwise every glyph renders upside down.
   */
  readonly uvOrigin?: 'bottom_left' | 'top_left';
}

/**
 * Default demonstration schedule for Shinjuku Track 14 (Yamanote Line Inner Loop).
 * Explicitly tagged `mode: 'demo_schedule'` to preserve strict honesty boundaries.
 */
export function createDemoAtosPlatformState(
  overrides: Partial<AtosPlatformState> = {},
): AtosPlatformState {
  return {
    mode: 'demo_schedule',
    stationCode: 'JY17',
    trackNumber: 14,
    lineNameJa: '山手線（内回り）',
    lineNameEn: 'Yamanote Line (Inner)',
    lineColorHex: '#80C241',
    trainPhase: 'idle',
    approachDistanceM: null,
    departures: [
      {
        serviceJa: '各駅停車',
        serviceEn: 'Local',
        departureTimeText: '12:04',
        destinationJa: '渋谷・品川方面',
        destinationEn: 'For Shibuya / Shinagawa',
        carsTextJa: '11両',
        carsTextEn: '11 cars',
        serviceColorHex: '#80C241',
      },
      {
        serviceJa: '各駅停車',
        serviceEn: 'Local',
        departureTimeText: '12:08',
        destinationJa: '渋谷・品川方面',
        destinationEn: 'For Shibuya / Shinagawa',
        carsTextJa: '11両',
        carsTextEn: '11 cars',
        serviceColorHex: '#80C241',
      },
      {
        serviceJa: '各駅停車',
        serviceEn: 'Local',
        departureTimeText: '12:12',
        destinationJa: '大崎',
        destinationEn: 'For Osaki',
        carsTextJa: '11両',
        carsTextEn: '11 cars',
        serviceColorHex: '#80C241',
      },
    ],
    ...overrides,
  };
}

interface Minimal2dCtx {
  fillStyle: string;
  font: string;
  textAlign: 'left' | 'right' | 'center';
  textBaseline: 'top' | 'middle' | 'bottom' | 'alphabetic';
  fillRect(x: number, y: number, w: number, h: number): void;
  fillText(text: string, x: number, y: number, maxWidth?: number): void;
}

interface MinimalCanvas {
  width: number;
  height: number;
  getContext?: (contextId: '2d') => Minimal2dCtx | null;
}

function parseHexRgb(hex: string): readonly [number, number, number] {
  const cleaned = hex.replace(/^#/, '');
  const val = Number.parseInt(cleaned, 16);
  if (!Number.isFinite(val)) {
    return [240, 180, 40];
  }
  return [(val >> 16) & 0xff, (val >> 8) & 0xff, val & 0xff];
}

function hashTextSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Offscreen Canvas / Headless DataTexture driver for ATOS LED / FPD signage.
 * Manages bilingual JA/EN alternation, `< 250 m` approaching flash, dwelling status,
 * departure queue rollover, and synchronized `ShaderMaterial` updates.
 */
export class AtosDisplayController {
  readonly spec: AtosHardwareSpec;
  readonly texture: THREE.Texture;
  readonly material: THREE.ShaderMaterial;

  private readonly bilingualIntervalSec: number;
  private readonly approachThresholdM: number;
  private readonly approachFlashHz: number;

  private readonly browserCanvas: MinimalCanvas | null;
  private readonly browserCtx: Minimal2dCtx | null;
  private readonly headlessBuffer: Uint8Array | null;

  private state: AtosPlatformState;
  private language: AtosLanguage = 'ja';
  private langElapsedSec = 0;
  private flashElapsedSec = 0;
  private flashPhaseOn = true;
  private activeDepartureIndex = 0;
  private rolloverCount = 0;
  private previousPhase: AtosTrainPhase;
  private frameRevision = 0;
  private disposed = false;

  constructor(options: AtosDisplayControllerOptions) {
    this.spec = ATOS_HARDWARE_SPECS[options.specId];
    this.state = options.initialState ?? createDemoAtosPlatformState();
    this.previousPhase = this.state.trainPhase;
    this.bilingualIntervalSec = Math.max(1.0, options.bilingualIntervalSec ?? 5.0);
    this.approachThresholdM = Math.max(10, options.approachThresholdM ?? 250);
    this.approachFlashHz = Math.max(0.25, options.approachFlashHz ?? 1.25);

    const canvasInit = this.tryInitBrowserCanvas();
    if (canvasInit) {
      this.browserCanvas = canvasInit.canvas;
      this.browserCtx = canvasInit.ctx;
      this.headlessBuffer = null;
      const tex = new THREE.CanvasTexture(
        canvasInit.canvas as unknown as ConstructorParameters<typeof THREE.CanvasTexture>[0],
      );
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.flipY = options.uvOrigin !== 'top_left';
      this.texture = tex;
    } else {
      this.browserCanvas = null;
      this.browserCtx = null;
      const buf = new Uint8Array(this.spec.matrixCols * this.spec.matrixRows * 4);
      this.headlessBuffer = buf;
      const tex = new THREE.DataTexture(
        buf,
        this.spec.matrixCols,
        this.spec.matrixRows,
        THREE.RGBAFormat,
        THREE.UnsignedByteType,
      );
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      this.texture = tex;
    }

    this.texture.name = `tex_v2_atos_${this.spec.id}`;
    this.material = createAtosLedMaterial(this.spec.id, this.texture, options.materialOptions);
    this.redraw();
  }

  private tryInitBrowserCanvas(): {
    readonly canvas: MinimalCanvas;
    readonly ctx: Minimal2dCtx;
  } | null {
    const doc = (globalThis as { document?: { createElement?: (tag: string) => unknown } })
      .document;
    if (!doc || typeof doc.createElement !== 'function') {
      return null;
    }
    const canvas = doc.createElement('canvas') as MinimalCanvas;
    if (!canvas || typeof canvas.getContext !== 'function') {
      return null;
    }
    canvas.width = this.spec.matrixCols;
    canvas.height = this.spec.matrixRows;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return null;
    }
    return { canvas, ctx };
  }

  isApproachingActive(): boolean {
    if (this.state.trainPhase === 'dwelling') {
      return false;
    }
    if (this.state.trainPhase === 'approaching') {
      return true;
    }
    return (
      this.state.approachDistanceM !== null &&
      Number.isFinite(this.state.approachDistanceM) &&
      this.state.approachDistanceM >= 0 &&
      this.state.approachDistanceM < this.approachThresholdM
    );
  }

  setState(next: Partial<AtosPlatformState>): AtosDisplaySnapshot {
    const merged: AtosPlatformState = {
      ...this.state,
      ...next,
    };
    const transitionedToDeparted =
      merged.trainPhase === 'departed' && this.previousPhase !== 'departed';

    this.state = merged;
    this.previousPhase = merged.trainPhase;

    if (transitionedToDeparted && merged.departures.length > 0) {
      this.activeDepartureIndex = (this.activeDepartureIndex + 1) % merged.departures.length;
      this.rolloverCount += 1;
    }

    this.redraw();
    return this.getSnapshot();
  }

  setBrightnessScale(scale: number): void {
    const clamped = Math.max(0.2, Math.min(2.5, Number.isFinite(scale) ? scale : 1.0));
    const uniform = this.material.uniforms.uBrightnessScale as THREE.IUniform<number> | undefined;
    if (uniform) {
      uniform.value = clamped;
    }
  }

  /**
   * Advances bilingual alternation timer and approaching flash oscillator deterministically.
   */
  update(dtSec: number): AtosDisplaySnapshot {
    if (this.disposed) {
      return this.getSnapshot();
    }
    const dt = Math.max(0, Number.isFinite(dtSec) ? dtSec : 0);
    let dirty = false;

    this.langElapsedSec += dt;
    while (this.langElapsedSec >= this.bilingualIntervalSec) {
      this.langElapsedSec -= this.bilingualIntervalSec;
      this.language = this.language === 'ja' ? 'en' : 'ja';
      dirty = true;
    }

    if (this.isApproachingActive()) {
      this.flashElapsedSec += dt;
      const halfPeriod = 0.5 / this.approachFlashHz;
      const nextFlashOn = Math.floor(this.flashElapsedSec / halfPeriod) % 2 === 0;
      if (nextFlashOn !== this.flashPhaseOn) {
        this.flashPhaseOn = nextFlashOn;
        dirty = true;
      }
    } else {
      this.flashElapsedSec = 0;
      if (!this.flashPhaseOn) {
        this.flashPhaseOn = true;
        dirty = true;
      }
    }

    if (dirty) {
      this.redraw();
    }
    return this.getSnapshot();
  }

  private getOrderedVisibleDepartures(): readonly AtosDepartureRow[] {
    const list = this.state.departures;
    if (list.length === 0) {
      return [];
    }
    const count = Math.min(this.spec.visibleRows, list.length);
    const out: AtosDepartureRow[] = [];
    for (let i = 0; i < count; i += 1) {
      const row = list[(this.activeDepartureIndex + i) % list.length];
      if (row) {
        out.push(row);
      }
    }
    return out;
  }

  private formatRowText(row: AtosDepartureRow, lang: AtosLanguage): string {
    const service = lang === 'ja' ? row.serviceJa : row.serviceEn;
    const dest = lang === 'ja' ? row.destinationJa : row.destinationEn;
    const cars = lang === 'ja' ? row.carsTextJa : row.carsTextEn;
    const delaySuffix =
      row.delayMinutes && row.delayMinutes > 0
        ? lang === 'ja'
          ? ` 遅れ${row.delayMinutes}分`
          : ` Delay ${row.delayMinutes}m`
        : '';
    return `${service} ${row.departureTimeText} ${dest} ${cars}${delaySuffix}`;
  }

  private computeHeadline(): string {
    const isJa = this.language === 'ja';
    if (this.isApproachingActive()) {
      return isJa ? 'まもなく電車がまいります' : 'Train Approaching';
    }
    if (this.state.trainPhase === 'dwelling') {
      return isJa ? '停車中 · まもなく発車' : 'Now Boarding';
    }
    return isJa
      ? `${this.state.trackNumber}番線 ${this.state.lineNameJa}`
      : `Track ${this.state.trackNumber} ${this.state.lineNameEn}`;
  }

  getSnapshot(): AtosDisplaySnapshot {
    const ordered = this.getOrderedVisibleDepartures();
    const visibleRows = ordered.map((row) => this.formatRowText(row, this.language));
    const hasDelayAlert = ordered.some((row) => (row.delayMinutes ?? 0) > 0);
    return {
      specId: this.spec.id,
      mode: this.state.mode,
      language: this.language,
      trainPhase: this.state.trainPhase,
      approachingFlashActive: this.isApproachingActive(),
      flashPhaseOn: this.flashPhaseOn,
      activeDepartureIndex: this.activeDepartureIndex,
      rolloverCount: this.rolloverCount,
      headlineText: this.computeHeadline(),
      visibleRows,
      hasDelayAlert,
      frameRevision: this.frameRevision,
    };
  }

  private redraw(): void {
    this.frameRevision += 1;
    const ordered = this.getOrderedVisibleDepartures();
    const approaching = this.isApproachingActive();
    const headline = this.computeHeadline();

    if (this.browserCtx && this.browserCanvas) {
      this.renderToBrowserCanvas(this.browserCtx, ordered, approaching, headline);
    } else if (this.headlessBuffer) {
      this.renderToHeadlessBuffer(this.headlessBuffer, ordered, approaching, headline);
    }
    this.texture.needsUpdate = true;
  }

  private renderToBrowserCanvas(
    ctx: Minimal2dCtx,
    rows: readonly AtosDepartureRow[],
    approaching: boolean,
    headline: string,
  ): void {
    const w = this.spec.matrixCols;
    const h = this.spec.matrixRows;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);

    const rowHeight = Math.floor(h / Math.max(1, this.spec.visibleRows));
    const is3Color = this.spec.colorMode === '3color';

    for (let i = 0; i < this.spec.visibleRows; i += 1) {
      const yTop = i * rowHeight;
      const yMid = yTop + rowHeight * 0.52;

      // Top row shows flashing approach banner or dwelling notice when active
      if (i === 0 && (approaching || this.state.trainPhase === 'dwelling')) {
        if (!approaching || this.flashPhaseOn) {
          ctx.fillStyle = approaching ? '#FFAA14' : '#35F26B';
          ctx.font = `bold ${Math.max(10, Math.floor(rowHeight * 0.86))}px "Noto Sans JP", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(headline, Math.round(w * 0.5), yMid, Math.round(w * 0.94));
        }
        continue;
      }

      const row = rows[i];
      if (!row) {
        // Fewer departures than board rows: show the track/line caption instead of repeating
        // the first departure (a duplicated row reads as a ghosted line on the real board).
        if (rows.length > 0) {
          ctx.fillStyle = is3Color ? '#FFAA14' : '#C9D2DC';
          ctx.font = `bold ${Math.max(10, Math.floor(rowHeight * 0.78))}px "Noto Sans JP", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const lineName = this.language === 'ja' ? this.state.lineNameJa : this.state.lineNameEn;
          const caption = lineName.includes(String(this.state.trackNumber))
            ? lineName
            : this.language === 'ja'
              ? `${this.state.trackNumber}番線 ${lineName}`
              : `Track ${this.state.trackNumber} ${lineName}`;
          ctx.fillText(caption, Math.round(w * 0.5), yMid, Math.round(w * 0.94));
        }
        continue;
      }
      const hasDelay = (row.delayMinutes ?? 0) > 0;
      const serviceText = this.language === 'ja' ? row.serviceJa : row.serviceEn;
      const destText = this.language === 'ja' ? row.destinationJa : row.destinationEn;
      const carsText = this.language === 'ja' ? row.carsTextJa : row.carsTextEn;
      // One glyph per LED row (24-dot boards draw 24-dot-high glyphs), clamped per column so a
      // long English string is condensed instead of overrunning the next column.
      const fontPx = Math.max(10, Math.floor(rowHeight * 0.84));

      ctx.font = `bold ${fontPx}px "Noto Sans JP", monospace`;
      ctx.textBaseline = 'middle';

      // Service badge (emerald green in 3-color or line color in full-color)
      ctx.fillStyle = is3Color ? '#28E858' : (row.serviceColorHex ?? this.state.lineColorHex);
      ctx.textAlign = 'left';
      ctx.fillText(serviceText, Math.round(w * 0.02), yMid, Math.round(w * 0.21));

      // Departure time (amber in 3-color, bright crisp white in full-color)
      ctx.fillStyle = is3Color ? '#FFAA14' : '#F4F7FA';
      ctx.fillText(row.departureTimeText, Math.round(w * 0.25), yMid, Math.round(w * 0.17));

      // Destination
      ctx.fillStyle = is3Color ? '#FFAA14' : '#F2F5F8';
      ctx.fillText(destText, Math.round(w * 0.44), yMid, Math.round(w * 0.35));

      // Cars / Delay alert (signal red when delayed)
      ctx.textAlign = 'right';
      if (hasDelay) {
        ctx.fillStyle = '#FA2418';
        const delayStr =
          this.language === 'ja' ? `遅れ${row.delayMinutes}分` : `Delay ${row.delayMinutes}m`;
        ctx.fillText(delayStr, Math.round(w * 0.98), yMid, Math.round(w * 0.16));
      } else {
        ctx.fillStyle = is3Color ? '#28E858' : '#7EE068';
        ctx.fillText(carsText, Math.round(w * 0.98), yMid, Math.round(w * 0.16));
      }
    }
  }

  /**
   * Deterministic pixel-matrix rasterizer for headless Node/Vitest environments without DOM Canvas.
   * Writes discrete LED-aligned glyph blocks & status colors so pixel assertions can verify
   * bilingual switches, approach flash on/off frames, red delay pixels, and 3-color vs full-color palettes.
   */
  private renderToHeadlessBuffer(
    buf: Uint8Array,
    rows: readonly AtosDepartureRow[],
    approaching: boolean,
    headline: string,
  ): void {
    buf.fill(0);
    const w = this.spec.matrixCols;
    const h = this.spec.matrixRows;
    const is3Color = this.spec.colorMode === '3color';
    const rowHeight = Math.max(4, Math.floor(h / Math.max(1, this.spec.visibleRows)));

    const fillPixel = (x: number, y: number, r: number, g: number, b: number) => {
      if (x < 0 || x >= w || y < 0 || y >= h) {
        return;
      }
      const offset = (y * w + x) * 4;
      buf[offset] = r;
      buf[offset + 1] = g;
      buf[offset + 2] = b;
      buf[offset + 3] = 255;
    };

    const drawGlyphBand = (
      xStart: number,
      xEnd: number,
      yStart: number,
      yEnd: number,
      text: string,
      rgb: readonly [number, number, number],
    ) => {
      const seed = hashTextSeed(text);
      const bandH = Math.max(2, yEnd - yStart);
      for (let x = xStart; x < xEnd; x += 2) {
        const colBits = (seed ^ Math.imul(x + 17, 2654435761)) >>> 0;
        for (let dy = 1; dy < bandH - 1; dy += 1) {
          if (((colBits >>> (dy % 24)) & 1) === 1) {
            fillPixel(x, yStart + dy, rgb[0], rgb[1], rgb[2]);
          }
        }
      }
    };

    for (let i = 0; i < this.spec.visibleRows; i += 1) {
      const y0 = i * rowHeight;
      const y1 = Math.min(h, y0 + rowHeight);

      if (i === 0 && (approaching || this.state.trainPhase === 'dwelling')) {
        if (!approaching || this.flashPhaseOn) {
          const bannerRgb: readonly [number, number, number] = approaching
            ? [255, 170, 20]
            : [48, 240, 102];
          drawGlyphBand(
            Math.floor(w * 0.08),
            Math.floor(w * 0.92),
            y0 + 1,
            y1 - 1,
            `${headline}:${this.language}`,
            bannerRgb,
          );
        }
        continue;
      }

      const row = rows[i] ?? rows[0];
      if (!row) {
        continue;
      }
      const hasDelay = (row.delayMinutes ?? 0) > 0;
      const serviceRgb: readonly [number, number, number] = is3Color
        ? [40, 232, 88]
        : parseHexRgb(row.serviceColorHex ?? this.state.lineColorHex);
      const timeRgb: readonly [number, number, number] = is3Color
        ? [255, 170, 20]
        : [244, 247, 250];
      const destRgb: readonly [number, number, number] = is3Color
        ? [255, 170, 20]
        : [242, 245, 248];
      const tailRgb: readonly [number, number, number] = hasDelay
        ? [250, 36, 24]
        : is3Color
          ? [40, 232, 88]
          : [126, 224, 104];

      const rowKey = this.formatRowText(row, this.language);
      drawGlyphBand(
        Math.floor(w * 0.02),
        Math.floor(w * 0.22),
        y0 + 1,
        y1 - 1,
        `${rowKey}:svc`,
        serviceRgb,
      );
      drawGlyphBand(
        Math.floor(w * 0.25),
        Math.floor(w * 0.41),
        y0 + 1,
        y1 - 1,
        `${rowKey}:time`,
        timeRgb,
      );
      drawGlyphBand(
        Math.floor(w * 0.44),
        Math.floor(w * 0.78),
        y0 + 1,
        y1 - 1,
        `${rowKey}:dest`,
        destRgb,
      );
      drawGlyphBand(
        Math.floor(w * 0.81),
        Math.floor(w * 0.98),
        y0 + 1,
        y1 - 1,
        `${rowKey}:tail`,
        tailRgb,
      );
    }
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.texture.dispose();
    this.material.dispose();
  }
}
