/**
 * The colours of a clear sky over the day, as keyframes over the height of the sun.
 *
 * A single-scattering sky with city turbidity turns grey at noon and brown at dusk once it has gone
 * through a film curve. These keyframes fix what matters to the eye: a deep zenith, a light horizon,
 * and one warm side where the sun is. The dome, the haze in front of far buildings and the
 * reflections in glass all read the same values, so a distant roof fades into exactly the sky
 * behind it. Nothing here depends on a city.
 */
export type LinearRgb = readonly [number, number, number];

export interface SkyPalette {
  readonly zenith: LinearRgb;
  /** Horizon away from the sun. */
  readonly horizon: LinearRgb;
  /** Horizon below the sun. */
  readonly glow: LinearRgb;
  /** Share of `glow` right below the sun, 0–1. */
  readonly glowAmount: number;
  /** How quickly the glow ends upwards; larger keeps it closer to the horizon. */
  readonly glowFalloff: number;
  /** How quickly the horizon colour gives way to the zenith colour. */
  readonly riseFalloff: number;
}

interface SkyKey extends SkyPalette {
  readonly altitudeDeg: number;
}

/** From deep night to a high sun. Values are scene-linear at the exposure of each hour. */
const KEYS: readonly SkyKey[] = [
  {
    altitudeDeg: -14,
    zenith: [0.0016, 0.0045, 0.0118],
    horizon: [0.0095, 0.0115, 0.0225],
    glow: [0.0125, 0.0138, 0.0245],
    glowAmount: 0.4,
    glowFalloff: 5,
    riseFalloff: 4.6,
  },
  {
    altitudeDeg: -9,
    zenith: [0.0042, 0.0085, 0.0285],
    horizon: [0.0165, 0.0205, 0.05],
    glow: [0.062, 0.042, 0.066],
    glowAmount: 0.46,
    glowFalloff: 14,
    riseFalloff: 4.4,
  },
  {
    altitudeDeg: -5.5,
    zenith: [0.0062, 0.0155, 0.0625],
    horizon: [0.035, 0.0425, 0.114],
    glow: [0.36, 0.14, 0.095],
    glowAmount: 0.6,
    glowFalloff: 15,
    riseFalloff: 4.2,
  },
  {
    altitudeDeg: 0,
    zenith: [0.031, 0.056, 0.192],
    horizon: [0.162, 0.17, 0.33],
    glow: [1.02, 0.31, 0.105],
    glowAmount: 0.8,
    glowFalloff: 9,
    riseFalloff: 3.9,
  },
  {
    altitudeDeg: 5,
    zenith: [0.058, 0.128, 0.41],
    horizon: [0.5, 0.56, 0.9],
    glow: [2.35, 0.96, 0.26],
    glowAmount: 0.85,
    glowFalloff: 4.4,
    riseFalloff: 3.6,
  },
  {
    altitudeDeg: 15,
    zenith: [0.054, 0.148, 0.66],
    horizon: [0.72, 1.16, 2.3],
    glow: [2.7, 2.35, 1.75],
    glowAmount: 0.6,
    glowFalloff: 3.4,
    riseFalloff: 3.5,
  },
  {
    altitudeDeg: 35,
    zenith: [0.0435, 0.1334, 0.733],
    horizon: [0.56, 1.14, 2.6],
    glow: [1.6, 2.2, 3.3],
    glowAmount: 0.42,
    glowFalloff: 2.6,
    riseFalloff: 3.5,
  },
];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Between two colours the eye sees equal ratios as equal steps. */
const mixRgb = (a: LinearRgb, b: LinearRgb, t: number): LinearRgb => [
  a[0] ** (1 - t) * b[0] ** t,
  a[1] ** (1 - t) * b[1] ** t,
  a[2] ** (1 - t) * b[2] ** t,
];

export function skyPaletteAt(sunAltitudeDeg: number): SkyPalette {
  const first = KEYS[0] as SkyKey;
  const last = KEYS[KEYS.length - 1] as SkyKey;
  const at = Math.min(last.altitudeDeg, Math.max(first.altitudeDeg, sunAltitudeDeg));
  const upper = KEYS.findIndex((k) => k.altitudeDeg >= at);
  const b = KEYS[upper] as SkyKey;
  const a = KEYS[Math.max(0, upper - 1)] as SkyKey;
  const span = b.altitudeDeg - a.altitudeDeg;
  const t = span > 0 ? (at - a.altitudeDeg) / span : 0;
  return {
    zenith: mixRgb(a.zenith, b.zenith, t),
    horizon: mixRgb(a.horizon, b.horizon, t),
    glow: mixRgb(a.glow, b.glow, t),
    glowAmount: mix(a.glowAmount, b.glowAmount, t),
    glowFalloff: mix(a.glowFalloff, b.glowFalloff, t),
    riseFalloff: mix(a.riseFalloff, b.riseFalloff, t),
  };
}

/** GLSL twin of the palette: `senkSkyGradient(direction, sunDirection)` in linear radiance. */
export const SKY_GRADIENT_GLSL_CHUNK = /* glsl */ `
#ifndef SENK_SKY_GRADIENT
#define SENK_SKY_GRADIENT
uniform vec3 uSkyZenith;
uniform vec3 uSkyHorizon;
uniform vec3 uSkyGlow;
/** glow share, glow falloff, rise falloff */
uniform vec3 uSkyShape;

float senkTowardsSun(vec3 dir, vec3 sunDir) {
  float side = 0.5 + 0.5 * dot(normalize(dir.xz + 1e-5), normalize(sunDir.xz + 1e-5));
  return side * side * side;
}

/** Colour of the horizon in the direction one looks; far things fade into it. */
vec3 senkSkyHorizon(vec3 dir, vec3 sunDir) {
  return mix(uSkyHorizon, uSkyGlow, uSkyShape.x * senkTowardsSun(dir, sunDir));
}

vec3 senkSkyGradient(vec3 dir, vec3 sunDir) {
  float h = clamp(dir.y, 0.0, 1.0);
  vec3 sky = mix(uSkyHorizon, uSkyZenith, 1.0 - exp(-h * uSkyShape.z));
  float glow = uSkyShape.x * senkTowardsSun(dir, sunDir) * exp(-h * uSkyShape.y);
  return mix(sky, uSkyGlow, glow);
}

/**
 * The sky as a mirror shows it. Up to \`skyline\` (sine of the elevation) other buildings stand in
 * front of it; below them lies the street. Both are far darker than the bright horizon.
 */
vec3 senkMirroredSky(vec3 dir, vec3 sunDir, float skyline) {
  float open = smoothstep(skyline - 0.09, skyline + 0.05, dir.y);
  return mix(uSkyHorizon * 0.13 + uSkyZenith * 0.1, senkSkyGradient(dir, sunDir), open);
}
#endif
`;
