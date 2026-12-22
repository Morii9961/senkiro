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
 * floor sends a little back up to walls and canopies.
 */
const LAMP_PARS = /* glsl */ `
vec3 senkLampLayer(vec2 uv, vec3 p, vec3 n, float layer) {
  vec4 lamp = texture(uDualLamplightArray, vec3(uv, layer));
  float drop = mix(uDualLamplightHeightCfg.x, uDualLamplightHeightCfg.y, lamp.a) - p.y;
  float reach = smoothstep(-0.4, 0.5, drop) * (1.0 - smoothstep(9.0, 14.0, drop));
  float bounce = 0.13 * (1.0 - max(n.y, 0.0)) * smoothstep(-5.0, -0.5, drop)
    * (1.0 - smoothstep(9.0, 14.0, drop));
  return lamp.rgb * (reach * (0.3 + 0.7 * max(n.y, 0.0)) + bounce);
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

const LIGHT_BODY = /* glsl */ `
#if defined( STANDARD )
{
  vec3 senkWorldN = inverseTransformDirection(normal, viewMatrix);
  vec3 senkLamp = senkLamplight(vSenkLightWorldPos, senkWorldN);
  reflectedLight.indirectDiffuse += senkLamp * BRDF_Lambert(material.diffuseContribution);
  #ifdef SENK_GI
    vec3 senkGi = sampleVolumetricGi(vSenkLightWorldPos, senkWorldN);
    float senkGiWeight = smoothstep(0.0, 0.02, max(senkGi.r, max(senkGi.g, senkGi.b)));
    senkGi *= uSenkGiTint;
    #if defined( RE_IndirectDiffuse ) && defined( USE_ENVMAP )
      iblIrradiance = mix(iblIrradiance, senkGi, senkGiWeight);
    #endif
  #endif
  #if defined( SENK_STATION_PROBE ) && defined( RE_IndirectSpecular )
    if (uSenkStationWeight > 0.001) {
      vec3 senkView = normalize(cameraPosition - vSenkLightWorldPos);
      vec3 senkMirror = reflect(-senkView, senkWorldN);
      vec3 senkLocal = textureLod(uSenkStationCube, senkMirror, material.roughness * 6.0).rgb;
      radiance = mix(radiance, senkLocal, uSenkStationWeight);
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
}

export interface WorldLightingOptions {
  /** Blend specular reflections towards the station cube (rolling stock). Never set it on
   * anything the cube itself sees: that would read a texture while it is being written. */
  readonly stationProbe?: boolean;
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
    });
    if (probe) {
      shader.uniforms.uSenkStationCube = context.stationCube;
      shader.uniforms.uSenkStationWeight = context.stationWeight;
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
          AERIAL_PERSPECTIVE_GLSL_CHUNK,
          probe
            ? '#define SENK_STATION_PROBE\nuniform samplerCube uSenkStationCube;\nuniform float uSenkStationWeight;'
            : '',
          gi ? `#define SENK_GI\nuniform vec3 uSenkGiTint;\n${VOLUMETRIC_GI_GLSL_CHUNK}` : '',
        ].join('\n'),
      )
      .replace('#include <lights_fragment_end>', LIGHT_BODY)
      .replace('#include <opaque_fragment>', OUTPUT_BODY);
  };
  material.customProgramCacheKey = () =>
    `${previousKey}|senk-world-light-${gi ? 'gi' : 'nogi'}${probe ? '-probe' : ''}`;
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
  out.setRGB(
    day * (0.55 + 0.45 * sun) + dusk * 0.42 + night * 0.05,
    day * (0.55 + 0.45 * sun) + dusk * 0.3 + night * 0.052,
    day * (0.6 + 0.4 * sun) + dusk * 0.3 + night * 0.066,
  );
  return out;
}
