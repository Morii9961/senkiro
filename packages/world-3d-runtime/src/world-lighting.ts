import {
  AERIAL_PERSPECTIVE_GLSL_CHUNK,
  DUAL_HEIGHT_LAMPLIGHT_GLSL_CHUNK,
  type DualHeightLamplightUniforms,
  type GpuResourceRegistry,
  type PhysicalAtmosphereAndHdriRig,
  VOLUMETRIC_GI_GLSL_CHUNK,
  VolumetricGiProbeVolume,
  type VolumetricGiUniforms,
} from '@senkiro/world-3d-renderer';
import type * as THREE from 'three';
import { WorldRuntimeError } from './errors.ts';

/**
 * Texture units per shader stage are scarce (16 in WebGL2), so one patch adds all shared world
 * light to a lit material: street lamps, the tile's six-direction GI volume and aerial haze.
 *
 * GI replaces the sky dome's diffuse light where a probe volume covers the surface; adding both
 * would count the sky twice. Probe values were baked for one reference sun, so `uSenkGiTint`
 * carries the ratio between the present sky and that reference.
 */
const VERTEX_PARS = 'varying vec3 vSenkLightWorldPos;';
const VERTEX_BODY = /* glsl */ `
vec4 senkLightWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  senkLightWorld = instanceMatrix * senkLightWorld;
#endif
vSenkLightWorldPos = (modelMatrix * senkLightWorld).xyz;
`;

/**
 * The light map stores lamp colour and lamp height per layer. Lamps shine down: nothing above the
 * lamp is lit directly, walls take a grazing share, and the light ends a pole's length below. The lit
 * floor sends a little back up to walls and canopies. Station lamps (layer 1) are long tubes under
 * a pale canopy, so they light upright surfaces nearly as well as the floor.
 */
const LAMP_PARS = /* glsl */ `
vec3 senkLampLayer(vec2 uv, vec3 p, vec3 n, float layer) {
  vec4 lamp = texture(uDualLamplightArray, vec3(uv, layer));
  float drop = mix(uDualLamplightHeightCfg.x, uDualLamplightHeightCfg.y, lamp.a) - p.y;
  float reach = smoothstep(-0.4, 0.5, drop) * (1.0 - smoothstep(9.0, 14.0, drop));
  float bounce = mix(0.13, 0.85, layer) * (1.0 - max(n.y, 0.0)) * smoothstep(-5.0, -0.5, drop)
    * (1.0 - smoothstep(9.0, 14.0, drop));
  return lamp.rgb * (reach * mix(mix(0.3, 1.6, layer), 1.0, max(n.y, 0.0)) + bounce);
}
vec3 senkLamplight(vec3 p, vec3 n) {
  vec2 uv = (p.xz - uDualLamplightBounds.xy) / uDualLamplightBounds.z + 0.5;
  vec2 edge = min(uv, vec2(1.0) - uv);
  float fade = smoothstep(0.0, 0.05, min(edge.x, edge.y)) * uDualLamplightBounds.w;
  if (fade <= 0.001) {
    return vec3(0.0);
  }
  return (senkLampLayer(uv, p, n, 0.0) + senkLampLayer(uv, p, n, 1.0)) * fade;
}
`;

/** Points of the centre line a train is described by, head to tail. */
export const TRAIN_LINE_POINTS = 6;

/** Lit windows of a passing train on what stands beside it: walls, platform edges, ballast. */
const TRAIN_PARS = /* glsl */ `
uniform vec3 uSenkTrainLine[${TRAIN_LINE_POINTS}];
vec3 senkTrainSpill(vec3 p, vec3 n) {
  vec3 near = vec3(1e4);
  for (int i = 0; i < ${TRAIN_LINE_POINTS - 1}; i++) {
    vec3 a = uSenkTrainLine[i];
    vec3 ab = uSenkTrainLine[i + 1] - a;
    float t = clamp(dot(p - a, ab) / max(1e-3, dot(ab, ab)), 0.0, 1.0);
    vec3 v = a + ab * t - p;
    near = dot(v.xz, v.xz) < dot(near.xz, near.xz) ? v : near;
  }
  float d = length(near.xz);
  if (d > 26.0) {
    return vec3(0.0);
  }
  // Windows start two metres above the rail; the light spreads up and down from that band.
  float off = max(0.0, abs(near.y + 2.4) - 0.6);
  float band = 1.0 / (1.0 + pow(off / (0.7 + 0.55 * d), 2.0));
  float facing = 0.2 + 0.8 * max(0.0, dot(n, normalize(near + vec3(0.0, 2.4, 0.0))));
  // The body stands in the way right above and below the windows, the wider the farther off.
  float clear = smoothstep(1.3, 1.3 + max(0.6, 0.9 * off), d);
  float reach = clear * (1.0 - smoothstep(16.0, 26.0, d)) / (1.0 + d * d / 12.0);
  return vec3(1.0, 0.95, 0.85) * (reach * band * facing);
}
`;

const LIGHT_BODY = /* glsl */ `
#if defined( STANDARD )
{
  vec3 senkWorldN = inverseTransformDirection(normal, viewMatrix);
  vec3 senkLamp = senkLamplight(vSenkLightWorldPos, senkWorldN);
  #ifndef SENK_STATION_PROBE
    if (uSenkNight > 0.01) {
      senkLamp += senkTrainSpill(vSenkLightWorldPos, senkWorldN) * uSenkNight;
    }
  #endif
  reflectedLight.indirectDiffuse += senkLamp * BRDF_Lambert(material.diffuseContribution);
  // Polished metal has no diffuse colour; it shows the lamps as a broad sheen.
  reflectedLight.indirectSpecular += senkLamp * material.specularColorBlended *
    (0.1 + 0.16 * material.roughness);
  #if defined( USE_ENVMAP ) && defined( RE_IndirectDiffuse )
    // Without probes a surface takes the open night sky, not the lamp-lit hall in the night photo.
    vec3 senkNightSky = uSenkGiTint * (1.0 + 0.4 * senkWorldN.y);
    iblIrradiance = mix(iblIrradiance, senkNightSky, uSenkNight);
  #endif
  #ifdef SENK_GI
    vec3 senkGi = sampleVolumetricGi(vSenkLightWorldPos, senkWorldN);
    // Whether there are probes here is a matter of place, not of value: probes buried in a building
    // read nothing, and taking the open sky for them paints bright columns on its walls.
    vec3 senkGiAt = (vec3(vSenkLightWorldPos.x, -vSenkLightWorldPos.z, vSenkLightWorldPos.y)
      - uGiOriginEnu) * uGiInvSpanEnu;
    vec3 senkGiIn = smoothstep(vec3(-0.05), vec3(0.0), senkGiAt)
      * (1.0 - smoothstep(vec3(1.0), vec3(1.05), senkGiAt));
    float senkGiWeight = min(senkGiIn.x, min(senkGiIn.y, senkGiIn.z)) * step(0.001, uGiIntensity);
    senkGi = max(senkGi, vec3(0.16)) * uSenkGiTint;
    #if defined( RE_IndirectDiffuse ) && defined( USE_ENVMAP )
      iblIrradiance = mix(iblIrradiance, senkGi, senkGiWeight);
      // A city sky is never black; the same floor on both sides also hides where the probes end.
      iblIrradiance = max(iblIrradiance, senkNightSky * uSenkNight);
    #endif
  #endif
  #if defined( SENK_SKY_MIRROR ) && defined( RE_IndirectSpecular )
    radiance = senkMirroredSky(
      reflect(normalize(vSenkLightWorldPos - cameraPosition), senkWorldN), normalize(uAerialSunDir), 0.05);
  #endif
  #if defined( SENK_STATION_PROBE ) && defined( RE_IndirectSpecular )
    if (uSenkStationWeight > 0.001) {
      vec3 senkView = normalize(cameraPosition - vSenkLightWorldPos);
      vec3 senkMirror = reflect(-senkView, senkWorldN);
      vec3 senkLocal = textureLod(uSenkStationCube, senkMirror, material.roughness * 6.0).rgb;
      // The cube was taken on the platform: a wall turned away from it would mirror its yellow line.
      vec2 senkToProbe = normalize(uSenkStationCentre.xz - vSenkLightWorldPos.xz + 1e-3);
      float senkFacing = mix(
        smoothstep(-0.1, 0.35, dot(senkWorldN.xz, senkToProbe)), 1.0, senkWorldN.y * senkWorldN.y);
      radiance = mix(radiance, senkLocal, uSenkStationWeight * senkFacing);
      #ifdef USE_CLEARCOAT
        clearcoatRadiance = mix(clearcoatRadiance,
          textureLod(uSenkStationCube, senkMirror, material.clearcoatRoughness * 6.0).rgb,
          uSenkStationWeight * senkFacing);
      #endif
    }
  #endif
}
#endif
#include <lights_fragment_end>
`;

const OUTPUT_BODY = /* glsl */ `
#include <opaque_fragment>
gl_FragColor.rgb = applyPhysicalAerialPerspective(gl_FragColor.rgb, vSenkLightWorldPos, cameraPosition);
`;

export interface WorldLightingContext {
  readonly lamplight: DualHeightLamplightUniforms;
  readonly aerial: PhysicalAtmosphereAndHdriRig['aerialUniforms'];
  /** Present sky and sun bounce relative to the probes' reference sky (linear RGB). */
  readonly giTint: { value: THREE.Color };
  /** Reflection cube captured under the nearest station canopy, and how much of it to use. */
  readonly stationCube: { value: THREE.CubeTexture | THREE.Texture };
  readonly stationWeight: { value: number };
  /** 0 by day, 1 when it is dark. */
  readonly night: { value: number };
  /** Where the station cube was taken. */
  readonly stationCentre: { value: THREE.Vector3 };
  /** Centre line of the train at rail height, `TRAIN_LINE_POINTS` scene points. */
  readonly trainLine: { value: THREE.Vector3[] };
}

export interface WorldLightingOptions {
  /** Blend specular reflections towards the station cube (rolling stock). Never set it on
   * anything the cube itself sees: that would read a texture while it is being written. */
  readonly stationProbe?: boolean;
  /** The surface mirrors the scene's sky: open water. */
  readonly skyMirror?: boolean;
}

export type GiUniformSource = Readonly<Record<keyof VolumetricGiUniforms, { value: unknown }>>;

const lit = new WeakSet<THREE.Material>();

/**
 * Patches a standard material; an earlier `onBeforeCompile` (building shader, rail-v4) runs first.
 * `gi` may be shared by many materials: its `value`s are read every frame, so moving objects follow
 * the volume of the tile they are in.
 */
export function applyWorldLighting(
  material: THREE.Material,
  context: WorldLightingContext,
  gi: GiUniformSource | null,
  options: WorldLightingOptions = {},
): void {
  // One material may be reached through several meshes; its shader takes the patch once.
  if (lit.has(material)) {
    return;
  }
  lit.add(material);
  const probe = options.stationProbe === true;
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    for (const chunk of ['#include <lights_fragment_end>', '#include <opaque_fragment>']) {
      if (!shader.fragmentShader.includes(chunk)) {
        throw new WorldRuntimeError('GLB_CONTRACT', `${material.type} has no ${chunk} to patch.`);
      }
    }
    Object.assign(shader.uniforms, context.lamplight, context.aerial, gi ?? {}, {
      uSenkGiTint: context.giTint,
      uSenkNight: context.night,
      uSenkTrainLine: context.trainLine,
    });
    if (probe) {
      shader.uniforms.uSenkStationCube = context.stationCube;
      shader.uniforms.uSenkStationWeight = context.stationWeight;
      shader.uniforms.uSenkStationCentre = context.stationCentre;
    }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_BODY}`);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        [
          '#include <common>',
          VERTEX_PARS,
          DUAL_HEIGHT_LAMPLIGHT_GLSL_CHUNK,
          LAMP_PARS,
          probe ? '' : TRAIN_PARS,
          AERIAL_PERSPECTIVE_GLSL_CHUNK,
          probe
            ? '#define SENK_STATION_PROBE\nuniform samplerCube uSenkStationCube;\nuniform float uSenkStationWeight;\nuniform vec3 uSenkStationCentre;'
            : '',
          options.skyMirror ? '#define SENK_SKY_MIRROR' : '',
          'uniform vec3 uSenkGiTint;\nuniform float uSenkNight;',
          gi ? `#define SENK_GI\n${VOLUMETRIC_GI_GLSL_CHUNK}` : '',
        ].join('\n'),
      )
      .replace('#include <lights_fragment_end>', LIGHT_BODY)
      .replace('#include <opaque_fragment>', OUTPUT_BODY);
  };
  material.customProgramCacheKey = () =>
    `${previousKey}|senk-world-light-${gi ? 'gi' : 'nogi'}${probe ? '-probe' : ''}${options.skyMirror ? '-water' : ''}`;
  material.needsUpdate = true;
}

export interface SwitchableGi {
  readonly uniforms: VolumetricGiUniforms;
  use(source: VolumetricGiUniforms): void;
}

/** Probe volume that lights nothing: a surface bound to it keeps its sky light. */
export function createEmptyGi(
  epsg: ConstructorParameters<typeof VolumetricGiProbeVolume>[0]['epsg'],
  registry: GpuResourceRegistry,
): VolumetricGiProbeVolume {
  return new VolumetricGiProbeVolume(
    {
      epsg,
      tile: { tx: 0, ty: 0 },
      packScope: false,
      meta: { cityId: 'none', attributionIds: [] },
      originEasting: 0,
      originNorthing: 0,
      originUpTp: 0,
      spacingM: [1, 1, 1],
      dims: [2, 2, 2],
      irradiance: new Uint16Array(2 * 2 * 2 * 6 * 3),
      validity: new Uint8Array(8),
    },
    { intensity: 0, registry },
  );
}

/** A uniform set whose values can be pointed at whichever probe volume is relevant now. */
export function createSwitchableGi(initial: VolumetricGiUniforms): SwitchableGi {
  const keys = Object.keys(initial) as (keyof VolumetricGiUniforms)[];
  const uniforms = Object.fromEntries(
    keys.map((k) => [k, { value: initial[k].value }]),
  ) as unknown as VolumetricGiUniforms;
  return {
    uniforms,
    use(source) {
      for (const k of keys) {
        (uniforms[k] as { value: unknown }).value = source[k].value;
      }
    },
  };
}

/**
 * Sky brightness against the probes' reference (equinox afternoon, sun at 45°). Uses the same HDRI
 * weights as the atmosphere, so GI, sky and reflections change together.
 */
export function giTintForSky(
  weights: {
    readonly day_puresky: number;
    readonly dusk_puresky: number;
    readonly night_station: number;
  },
  sunIntensity: number,
  out: THREE.Color,
): THREE.Color {
  const { day_puresky: day, dusk_puresky: dusk, night_station: night } = weights;
  const sun = Math.min(1, sunIntensity / 3.8);
  // The low sun warms every wall; once it is down, the light of the sky is indigo.
  const low = Math.min(1, sunIntensity / 0.8);
  const warm = (gold: number, blue: number) => dusk * (blue + (gold - blue) * low);
  out.setRGB(
    day * (0.55 + 0.45 * sun) + warm(0.62, 0.17) + night * 0.1,
    day * (0.55 + 0.45 * sun) + warm(0.45, 0.23) + night * 0.112,
    day * (0.6 + 0.4 * sun) + warm(0.36, 0.44) + night * 0.15,
  );
  return out;
}
