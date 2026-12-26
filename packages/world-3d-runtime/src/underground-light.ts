import type { CityPackConfig } from '@senkiro/city-3d-core';
import { GI_PROBE_DIRECTIONS, toHalfFloat } from '@senkiro/city-3d-core';
import { type GpuResourceRegistry, VolumetricGiProbeVolume } from '@senkiro/world-3d-renderer';
import * as THREE from 'three';
import type { CrossSection, UndergroundPlan } from './underground-plan.ts';

/** Probe spacing: fine enough for the light of a platform to fade within the first metres of tunnel. */
const PITCH_M = 8;
const MARGIN_M = 24;
/**
 * What reaches floor, walls and ceiling between the lamps, measured against open daylight. Lamps
 * hang from the ceiling, so floors are brightest and ceilings live from what the floor sends back.
 */
const PLATFORM = { up: 0.95, side: 0.72, down: 0.62 } as const;
const TUNNEL = { up: 0.17, side: 0.16, down: 0.16 } as const;
const WARMTH = [1, 0.985, 0.955] as const;

/**
 * Light volume of an underground line. The world's materials already take their diffuse light from
 * such volumes; this one is laid out by rule instead of baked, since an underground station has the
 * same light at every hour.
 */
export function createUndergroundGi(
  plan: UndergroundPlan,
  epsg: CityPackConfig['epsgZone'],
  registry: GpuResourceRegistry,
): VolumetricGiProbeVolume {
  const { pair, stations } = plan;
  const cuts: { readonly at: CrossSection; readonly light: number }[] = [];
  for (let m = pair.fromM; m <= pair.toM; m += PITCH_M) {
    // Full light under the platform ceiling, none a carriage length into the tunnel.
    const outside = Math.min(
      ...stations.map((s) => Math.max(s.fromM - m, m - s.toM, 0)),
      Number.POSITIVE_INFINITY,
    );
    cuts.push({ at: pair.at(m), light: Math.max(0, 1 - outside / 16) });
  }
  const xs = cuts.map((c) => c.at.x);
  const zs = cuts.map((c) => c.at.z);
  const ys = cuts.map((c) => c.at.y);
  const west = Math.min(...xs) - MARGIN_M;
  const south = Math.min(...zs.map((z) => -z)) - MARGIN_M;
  const nx = Math.max(2, Math.ceil((Math.max(...xs) + MARGIN_M - west) / PITCH_M) + 1);
  const ny = Math.max(
    2,
    Math.ceil((Math.max(...zs.map((z) => -z)) + MARGIN_M - south) / PITCH_M) + 1,
  );
  const low = Math.min(...ys) - 4;
  const height = Math.max(...ys) + 12 - low;
  const count = nx * ny * 2;
  const irradiance = new Uint16Array(count * GI_PROBE_DIRECTIONS.length * 3);
  for (let j = 0; j < ny; j += 1) {
    for (let i = 0; i < nx; i += 1) {
      const x = west + i * PITCH_M;
      const z = -(south + j * PITCH_M);
      let best = Number.POSITIVE_INFINITY;
      let light = 0;
      for (const c of cuts) {
        const d = (c.at.x - x) ** 2 + (c.at.z - z) ** 2;
        if (d < best) {
          best = d;
          light = c.light;
        }
      }
      GI_PROBE_DIRECTIONS.forEach((direction, k) => {
        const face = direction === '+up' ? 'up' : direction === '-up' ? 'down' : 'side';
        const e = TUNNEL[face] + (PLATFORM[face] - TUNNEL[face]) * light;
        for (const layer of [0, 1]) {
          const at = (k * count + (layer * ny + j) * nx + i) * 3;
          WARMTH.forEach((w, channel) => {
            irradiance[at + channel] = toHalfFloat(e * w);
          });
        }
      });
    }
  }
  return new VolumetricGiProbeVolume(
    {
      epsg,
      tile: { tx: 0, ty: 0 },
      packScope: false,
      meta: { cityId: 'underground', attributionIds: [] },
      originEasting: west,
      originNorthing: south,
      originUpTp: low,
      spacingM: [PITCH_M, PITCH_M, height],
      dims: [nx, ny, 2],
      irradiance,
      validity: new Uint8Array(count).fill(1),
    },
    { intensity: 1, registry },
  );
}

/** What polished surfaces mirror under ground: rows of tubes in a pale ceiling, dark below. */
export function createUndergroundEnvironment(
  renderer: THREE.WebGLRenderer,
  registry: GpuResourceRegistry,
): THREE.Texture {
  const room = new THREE.Scene();
  const own: { dispose(): void }[] = [];
  const box = (
    size: readonly [number, number, number],
    at: readonly [number, number, number],
    light: number,
    side: THREE.Side = THREE.FrontSide,
  ) => {
    const geometry = new THREE.BoxGeometry(...size);
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(light, light * 0.985, light * 0.955),
      side,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(...at);
    room.add(mesh);
    own.push(geometry, material);
  };
  box([24, 6, 24], [0, 1, 0], 0.34, THREE.BackSide);
  box([24, 0.1, 24], [0, 3.6, 0], 0.55);
  box([24, 0.1, 24], [0, -1.6, 0], 0.22);
  // Tubes in both directions: which way the line runs is not known to a reflection map.
  for (const k of [-7.5, -2.5, 2.5, 7.5]) {
    box([22, 0.06, 0.3], [0, 3.5, k], 6);
    box([0.3, 0.06, 22], [k, 3.5, 0], 6);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const target = generator.fromScene(room, 0.02);
  generator.dispose();
  for (const o of own) {
    o.dispose();
  }
  registry.trackRenderTarget(target);
  return target.texture;
}
