/**
 * P3.5-3D-V2-W3-S2 · Generic loader + anchor aligner for the Wave 2 hero dioramas.
 *
 * Frozen production paths and anchors (identical to the W2-S1 / W2-S2 dispatch contracts):
 * - `'shinjuku'` → `assets/glb/v2-hero-shinjuku/shinjuku-hero.glb`, origin `SJ-08`
 *   (`EPSG:6677 eastM = -12078.538, northM = -33985.805`, GSI ground `31.4 m TP`)
 * - `'shibuya'`  → `assets/glb/v2-hero-shibuya/shibuya-hero.glb`, origin `SB-01`
 *   (`EPSG:6677 eastM = -12027.085, northM = -37766.120`, GSI ground `15.2 m TP`)
 *
 * Both GLBs share the frozen local frame: origin = anchor on the ground, right-handed Y-up,
 * `+X` east, `+Y` up, `+Z` south, 1 unit = 1 m. That is exactly `TOKYO_CORRIDOR_FRAME` local axes
 * (`x = eastM - origin.eastM`, `z = origin.northM - northM`), so placement is a pure translation.
 *
 * When a GLB is not in the asset graph yet, `supports()` answers `false` and the engine stays
 * honestly on `plateau_base_only` without fetching. A runtime 404 resolves `null` (clean degrade).
 */
import type { V2SharedFleetKey } from '@senkiro/rail-3d-assets/v2-shared';
import { TOKYO_CORRIDOR_FRAME } from '@senkiro/rail-3d-core';
import {
  SHIBUYA_YAMANOTE_INNER_PLATFORM,
  SHINJUKU_TRACK_14_PLATFORM,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';

import {
  createDioramaShots,
  type DioramaShot,
  type DioramaShotId,
} from '../camera/free-camera-rig.ts';
import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import {
  type CollectedGlbResources,
  collectGlbResources,
  disposeGlbResources,
} from '../sim/multi-train-scene-driver.ts';
import { type HeroPbrUpgradeSummary, upgradeHeroDioramaMaterials } from './hero-pbr-upgrader.ts';
import {
  bindV2DynamicSlots,
  matchesSlotName,
  mountLuminairesOnSockets,
  type V2DynamicSlotBinding,
  type V2DynamicSlotCounts,
  type V2GlbLoadFn,
  V2SharedFixtureLibrary,
} from './shared-fixture-provider.ts';
import type {
  GroundElevationSampler,
  HeroDioramaLoadContext,
  HeroDioramaLoader,
  MountedHeroDiorama,
  TokyoV2DioramaId,
} from './types.ts';

export interface V2HeroDioramaSpec {
  readonly dioramaId: TokyoV2DioramaId;
  /** Package-relative production GLB path (`@senkiro/rail-3d-assets/assets/...`). */
  readonly glbPath: `assets/glb/v2-hero-${TokyoV2DioramaId}/${TokyoV2DioramaId}-hero.glb`;
  readonly anchorId: 'SJ-08' | 'SB-01';
  readonly eastM: number;
  readonly northM: number;
  /** Frozen GSI ground elevation, used when no DEM tile covers the anchor. */
  readonly groundElevationTpM: number;
  /** PLATEAU 300 m hero cutout id activated by the engine on mount. */
  readonly cutoutId: TokyoV2DioramaId;
  readonly boardPlatformId: string;
  /** Track heading handed to `createDioramaShots` (same as the engine's hub shots). */
  readonly shotHeadingDeg: number;
  readonly labelZh: string;
}

export const V2_HERO_DIORAMA_SPECS: Readonly<Record<TokyoV2DioramaId, V2HeroDioramaSpec>> =
  Object.freeze({
    shinjuku: Object.freeze({
      dioramaId: 'shinjuku',
      glbPath: 'assets/glb/v2-hero-shinjuku/shinjuku-hero.glb',
      anchorId: 'SJ-08',
      eastM: -12078.538,
      northM: -33985.805,
      groundElevationTpM: 31.4,
      cutoutId: 'shinjuku',
      boardPlatformId: SHINJUKU_TRACK_14_PLATFORM.platformId,
      shotHeadingDeg: 175,
      labelZh: '新宿 · Wave 2 英雄景箱（SJ-08 原点）+ PLATEAU 2025 实景底座',
    }),
    shibuya: Object.freeze({
      dioramaId: 'shibuya',
      glbPath: 'assets/glb/v2-hero-shibuya/shibuya-hero.glb',
      anchorId: 'SB-01',
      eastM: -12027.085,
      northM: -37766.12,
      groundElevationTpM: 15.2,
      cutoutId: 'shibuya',
      boardPlatformId: SHIBUYA_YAMANOTE_INNER_PLATFORM.platformId,
      shotHeadingDeg: 162,
      labelZh: '渋谷 · Wave 2 英雄景箱（SB-01 原点）+ PLATEAU 2025 实景底座',
    }),
  });

export type HeroGroundSource = 'gsi_dem' | 'frozen_fallback';

export interface ResolvedHeroGround {
  readonly elevationTpM: number;
  readonly source: HeroGroundSource;
}

/** Prefer the live GSI DEM sample at the anchor; fall back to the frozen ground elevation. */
export function resolveHeroGroundElevation(
  spec: V2HeroDioramaSpec,
  sampler?: GroundElevationSampler,
): ResolvedHeroGround {
  const sampled = sampler?.(spec.eastM, spec.northM);
  if (typeof sampled === 'number' && Number.isFinite(sampled)) {
    return { elevationTpM: sampled, source: 'gsi_dem' };
  }
  return { elevationTpM: spec.groundElevationTpM, source: 'frozen_fallback' };
}

/**
 * Landmark-aligned camera shots for the real Shinjuku (SJ-08) & Shibuya (SB-01) hero GLBs.
 * Coordinates are offsets from each diorama's ground anchor so Platform 14, Omoide Yokocho,
 * O-Guard, Scramble Crossing, QFRONT, Shibuya 109 and Hachiko are framed without roof clipping.
 */
function createAuthoredHeroShots(
  dioramaId: TokyoV2DioramaId,
  anchor: { readonly x: number; readonly y: number; readonly z: number },
  fallbackHeadingDeg: number,
): Record<DioramaShotId, DioramaShot> {
  const pt = (dx: number, dy: number, dz: number) => ({
    x: anchor.x + dx,
    y: anchor.y + dy,
    z: anchor.z + dz,
  });
  if (dioramaId === 'shinjuku') {
    return {
      // Unobstructed aerial directly over open Ome-kaido east approach framing O-Guard & Yokocho
      aerial: { position: pt(56, 40, -4), target: pt(-14, 5, 16), control: 'orbit', fovDeg: 48 },
      // Street-corner view framing O-Guard elevation signs + Omoide Yokocho warm lantern entrance
      street_corner: {
        position: pt(-44, 3.6, 12.5),
        target: pt(-14, 4.2, 26),
        control: 'orbit',
        fovDeg: 54,
      },
      // Eye height on Platform 14 facing straight-on at the live ATOS board, station clock & 14番線 sign
      platform: {
        position: pt(13.6, 8.85, 228.0),
        target: pt(13.4, 9.45, 223.8),
        control: 'look',
        fovDeg: 54,
      },
      // Street-level approach along Ome-kaido toward O-Guard riveted steel spans & concrete piers
      forward: {
        position: pt(44, 7.2, 9.5),
        target: pt(-24, 5.2, 12),
        control: 'orbit',
        fovDeg: 50,
      },
      // Eye-level look straight down Omoide Yokocho lantern alley
      side_window: {
        position: pt(-25.2, 2.2, 21.5),
        target: pt(-25.2, 2.6, 48),
        control: 'look',
        fovDeg: 54,
      },
    };
  }
  if (dioramaId === 'shibuya') {
    return {
      // Clear south-southwest aerial framing Scramble Crossing, QFRONT & Shibuya 109 west cylinder
      aerial: { position: pt(24, 62, 102), target: pt(-48, 12, -8), control: 'orbit', fovDeg: 50 },
      // Iconic Scramble Crossing street corner framing diagonal crosswalk, QFRONT & 109 down Dogenzaka
      street_corner: {
        position: pt(30, 3.4, 34),
        target: pt(-30, 13, -16),
        control: 'orbit',
        fovDeg: 56,
      },
      // Hachiko Square close-up framing bronze Hachiko statue, granite plinth & Hachiko Gate
      platform: {
        position: pt(18.5, 2.2, 56.8),
        target: pt(11.8, 1.8, 51.3),
        control: 'look',
        fovDeg: 50,
      },
      // Unobstructed Dogenzaka avenue vista clearly framing Shibuya 109 cylinder from street to crown
      forward: {
        position: pt(-62, 22, -4),
        target: pt(-136, 20, -6),
        control: 'orbit',
        fovDeg: 50,
      },
      // Eye-level view facing Shibuya Hachiko Gate & concourse ATOS display
      side_window: {
        position: pt(35, 4.0, 56),
        target: pt(68, 3.5, 57.5),
        control: 'look',
        fovDeg: 54,
      },
    };
  }
  return createDioramaShots(anchor, fallbackHeadingDeg, 1.6);
}

/** Local `TOKYO_CORRIDOR_FRAME` position of the hero GLB origin. */
export function heroAnchorLocalPosition(
  spec: V2HeroDioramaSpec,
  groundElevationTpM: number,
): { readonly x: number; readonly y: number; readonly z: number } {
  return {
    x: spec.eastM - TOKYO_CORRIDOR_FRAME.origin.eastM,
    y: groundElevationTpM,
    z: TOKYO_CORRIDOR_FRAME.origin.northM - spec.northM,
  };
}

/**
 * Empty-hook names → W2-S3 asset. Built from the W2-S1/S2 hook contract (`Service_yoke`,
 * `Timing_bracket`, `rack_end`, `luminaire`, `lamp_socket`, `street_mast_*`, `gate_lamp`,
 * `Yamanote`, `Ginza`) and every non-material `replacementKeys` entry of the W2-S3 manifest.
 */
export const V2_HERO_HOOK_TABLE: readonly {
  readonly hook: string;
  readonly key: V2SharedFleetKey;
  readonly prefix?: true;
}[] = Object.freeze([
  { hook: 'atos_24_full', key: 'atos24Full' },
  { hook: 'atos_16_full', key: 'atos16Full' },
  { hook: 'atos_16_3color', key: 'atos16ThreeColor' },
  { hook: 'atos_fpd_lcd', key: 'atosFpdLcd' },
  { hook: 'Service_yoke', key: 'atos24Full', prefix: true },
  { hook: 'Timing_bracket', key: 'timingDisplay' },
  { hook: 'timing_display', key: 'timingDisplay' },
  { hook: 'station_clock', key: 'stationClock' },
  { hook: 'signal_mast', key: 'signalMast' },
  { hook: 'conductor_repeater', key: 'conductorRepeater' },
  { hook: 'rack_end', key: 'cableRack' },
  { hook: 'cable_rack', key: 'cableRack' },
  { hook: 'telespi_box', key: 'telespiBox' },
  { hook: 'column_intercom', key: 'telespiBox' },
  { hook: 'stop_button', key: 'stopButton' },
  { hook: 'emergency_stop', key: 'stopButton' },
  { hook: 'vending_machine', key: 'vendingMachine' },
  { hook: 'trash_bins', key: 'trashBins' },
  { hook: 'street_mast', key: 'streetMast', prefix: true },
  { hook: 'gate_lamp', key: 'streetMast' },
  { hook: 'luminaire', key: 'luminaire' },
  { hook: 'lamp_socket', key: 'luminaire' },
  { hook: 'Yamanote', key: 'viaductYamanote' },
  { hook: 'viaduct_yamanote', key: 'viaductYamanote' },
  { hook: 'Ginza', key: 'viaductGinza' },
  { hook: 'viaduct_ginza', key: 'viaductGinza' },
  { hook: 'e235_bogie_detail', key: 'e235BogieDetail' },
  { hook: 'bogie_front', key: 'e235BogieDetail' },
  { hook: 'bogie_rear', key: 'e235BogieDetail' },
  { hook: 'e235_cabin_bay_v2', key: 'e235CabinBayV2' },
  { hook: 'e233_0_consist', key: 'e2330Consist' },
  { hook: 'chuo_rapid_consist', key: 'e2330Consist' },
  { hook: 'n700s_sandbox_consist', key: 'n700sSandboxConsist' },
  { hook: 'tokaido_shinkansen_consist', key: 'n700sSandboxConsist' },
]);

const SERVICE_YOKE_VARIANTS: readonly (readonly [RegExp, V2SharedFleetKey])[] = [
  [/16[_-]?3color/i, 'atos16ThreeColor'],
  [/16[_-]?full/i, 'atos16Full'],
  [/fpd|lcd/i, 'atosFpdLcd'],
];

/** Which W2-S3 asset an empty hook node should receive, or `null`. */
export function resolveHeroHookFixture(nodeName: string): V2SharedFleetKey | null {
  for (const entry of V2_HERO_HOOK_TABLE) {
    const hit = entry.prefix
      ? nodeName === entry.hook || nodeName.startsWith(`${entry.hook}_`)
      : matchesSlotName(nodeName, entry.hook);
    if (!hit) {
      continue;
    }
    if (entry.hook === 'Service_yoke') {
      for (const [pattern, key] of SERVICE_YOKE_VARIANTS) {
        if (pattern.test(nodeName)) {
          return key;
        }
      }
    }
    return entry.key;
  }
  return null;
}

/** Empty (mesh-less, child-less) nodes below `root` that match a hook. */
export function findHeroHooks(
  root: THREE.Object3D,
): { readonly node: THREE.Object3D; readonly key: V2SharedFleetKey }[] {
  // Detect native hero cabinets (`atos_housing` / `timing_housing`) so co-located `Service_yoke` /
  // `Timing_bracket` empties do not spawn a duplicate overlapping cabinet causing Z-fighting.
  const nativeCabinets: {
    readonly kind: 'atos' | 'timing';
    readonly x: number;
    readonly y: number;
    readonly z: number;
  }[] = [];
  root.traverse((obj) => {
    const lower = obj.name.toLowerCase();
    if (lower === 'atos_housing') {
      nativeCabinets.push({
        kind: 'atos',
        x: obj.position.x,
        y: obj.position.y,
        z: obj.position.z,
      });
    } else if (lower === 'timing_housing') {
      nativeCabinets.push({
        kind: 'timing',
        x: obj.position.x,
        y: obj.position.y,
        z: obj.position.z,
      });
    }
  });

  const isCoLocatedNative = (node: THREE.Object3D, key: V2SharedFleetKey): boolean => {
    const kind =
      key === 'atos24Full' ||
      key === 'atos16Full' ||
      key === 'atos16ThreeColor' ||
      key === 'atosFpdLcd'
        ? 'atos'
        : key === 'timingDisplay'
          ? 'timing'
          : null;
    if (!kind) {
      return false;
    }
    return nativeCabinets.some((entry) => {
      if (entry.kind !== kind) {
        return false;
      }
      const dx = entry.x - node.position.x;
      const dy = entry.y - node.position.y;
      const dz = entry.z - node.position.z;
      return dx * dx + dy * dy + dz * dz < 0.25;
    });
  };

  const out: { node: THREE.Object3D; key: V2SharedFleetKey }[] = [];
  root.traverse((obj) => {
    if (obj === root || obj.children.length > 0 || (obj as THREE.Mesh).isMesh) {
      return;
    }
    const key = resolveHeroHookFixture(obj.name);
    if (key && !isCoLocatedNative(obj, key)) {
      out.push({ node: obj, key });
    }
  });
  return out;
}

/** Island-platform pitch and extents of the schematic Shinjuku yard backdrop (hero-local metres). */
export const SHINJUKU_YARD_BACKDROP = Object.freeze({
  platform14CenterX: 14.9,
  platformTopY: 6.8,
  islandPitchM: 16,
  islandWidthM: 7.2,
  islandOffsets: [-3, -2, -1, 1, 2, 3] as readonly number[],
  zStart: 150,
  zEnd: 300,
});

/**
 * P3.5-3D-V2-W4 P1-5 · lightweight schematic station-yard backdrop behind Platform 14: neighbouring
 * island platforms, ballast beds, rails and a few canopies (4 instanced meshes) so the platform
 * view carries real depth instead of a grey void. Purely contextual geometry — no platform
 * numbering, signage or timetable facts are implied.
 */
export function buildShinjukuYardBackdrop(registry: GpuResourceRegistry): {
  readonly group: THREE.Group;
  readonly instanceCount: number;
  dispose(): void;
} {
  const y = SHINJUKU_YARD_BACKDROP;
  const group = new THREE.Group();
  group.name = 'v2_hero_shinjuku_yard_backdrop';
  const box = registry.trackGeometry(new THREE.BoxGeometry(1, 1, 1));
  const mats = {
    concrete: new THREE.MeshStandardMaterial({
      name: 'yard_concrete',
      color: 0x8f8c86,
      roughness: 0.9,
    }),
    ballast: new THREE.MeshStandardMaterial({
      name: 'yard_ballast',
      color: 0x45413d,
      roughness: 1,
    }),
    steel: new THREE.MeshStandardMaterial({
      name: 'yard_steel',
      color: 0x7b8187,
      roughness: 0.42,
      metalness: 0.7,
    }),
    roof: new THREE.MeshStandardMaterial({
      name: 'yard_roof',
      color: 0xa3a8ad,
      roughness: 0.6,
      metalness: 0.35,
    }),
  };
  for (const m of Object.values(mats)) {
    registry.trackMaterial(m);
  }
  const boxes: Record<keyof typeof mats, THREE.Matrix4[]> = {
    concrete: [],
    ballast: [],
    steel: [],
    roof: [],
  };
  const push = (
    kind: keyof typeof mats,
    cx: number,
    cy: number,
    cz: number,
    sx: number,
    sy: number,
    sz: number,
  ) => {
    boxes[kind].push(new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(cx, cy, cz));
  };
  const length = y.zEnd - y.zStart;
  const zMid = (y.zStart + y.zEnd) / 2;
  const railTop = y.platformTopY - 1.1;
  const minX = y.platform14CenterX + (Math.min(...y.islandOffsets) - 0.5) * y.islandPitchM;
  const maxX = y.platform14CenterX + (Math.max(...y.islandOffsets) + 0.5) * y.islandPitchM;
  // Continuous ballast bed across the whole yard
  push('ballast', (minX + maxX) / 2, railTop - 0.45, zMid, maxX - minX, 0.5, length);
  for (let k = Math.min(...y.islandOffsets); k <= Math.max(...y.islandOffsets) + 1; k += 1) {
    // Two tracks in each gap between island k-1 and k
    const gapCenter = y.platform14CenterX + (k - 0.5) * y.islandPitchM;
    for (const dx of [-2.25, 2.25]) {
      for (const rail of [-0.5335, 0.5335]) {
        push('steel', gapCenter + dx + rail, railTop - 0.08, zMid, 0.07, 0.16, length);
      }
    }
  }
  y.islandOffsets.forEach((k, index) => {
    const cx = y.platform14CenterX + k * y.islandPitchM;
    push('concrete', cx, y.platformTopY - 0.55, zMid, y.islandWidthM, 1.1, length);
    if (index % 2 === 0) {
      // Canopy: roof slab on a row of slim columns
      push('roof', cx, y.platformTopY + 4.3, zMid, y.islandWidthM + 1.2, 0.25, length * 0.7);
      for (let z = zMid - length * 0.33; z <= zMid + length * 0.33; z += 12) {
        push('steel', cx, y.platformTopY + 2.1, z, 0.3, 4.2, 0.3);
      }
    }
  });
  let instanceCount = 0;
  const meshes: THREE.InstancedMesh[] = [];
  for (const kind of Object.keys(boxes) as (keyof typeof mats)[]) {
    const list = boxes[kind];
    const mesh = new THREE.InstancedMesh(box, mats[kind], list.length);
    mesh.name = `v2_hero_shinjuku_yard:${kind}`;
    list.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = kind !== 'ballast';
    mesh.receiveShadow = true;
    group.add(mesh);
    meshes.push(mesh);
    instanceCount += list.length;
  }
  return {
    group,
    instanceCount,
    dispose() {
      group.removeFromParent();
      for (const mesh of meshes) {
        mesh.dispose();
      }
      for (const m of Object.values(mats)) {
        registry.untrackAndDisposeMaterial(m);
      }
      registry.untrackAndDisposeGeometry(box);
    },
  };
}

export interface V2MountedHeroDiorama extends MountedHeroDiorama {
  readonly anchorId: V2HeroDioramaSpec['anchorId'];
  readonly ground: ResolvedHeroGround;
  readonly hookAttachments: number;
  readonly slotCounts: V2DynamicSlotCounts;
  readonly binding: V2DynamicSlotBinding;
  readonly pbrUpgrade: HeroPbrUpgradeSummary;
  readonly degradedFixtureKeys: ReadonlyMap<V2SharedFleetKey, string>;
}

export interface V2HeroDioramaLoaderOptions {
  /** Loads the hero GLB and the W2-S3 fixtures it hooks; `null` = not present (404). */
  readonly loadGlb: V2GlbLoadFn;
  /**
   * Synchronous asset-graph check (e.g. Vite `import.meta.glob` keys). When it answers `false`
   * the engine never starts a load and stays on `plateau_base_only`.
   */
  readonly isGlbAvailable?: (glbPath: string) => boolean;
  readonly id?: string;
  readonly specs?: Readonly<Record<TokyoV2DioramaId, V2HeroDioramaSpec>>;
}

/** `HeroDioramaLoader` for `TokyoV2SceneEngineOptions.heroDioramaLoader`. */
export function createV2HeroDioramaLoader(options: V2HeroDioramaLoaderOptions): HeroDioramaLoader {
  const specs = options.specs ?? V2_HERO_DIORAMA_SPECS;
  const id = options.id ?? 'v2-w3-s2-hero-dioramas';
  return {
    id,
    supports(dioramaId) {
      const spec = specs[dioramaId];
      return Boolean(spec) && (options.isGlbAvailable?.(spec.glbPath) ?? true);
    },
    async load(ctx: HeroDioramaLoadContext): Promise<V2MountedHeroDiorama | null> {
      const spec = specs[ctx.dioramaId];
      if (!spec || ctx.signal.aborted) {
        return null;
      }
      const hero = await options.loadGlb(spec.glbPath, ctx.signal);
      if (!hero) {
        return null;
      }
      const heroResources: CollectedGlbResources = collectGlbResources(hero);
      if (ctx.signal.aborted) {
        disposeGlbResources(heroResources);
        return null;
      }
      for (const g of heroResources.geometries) {
        ctx.registry.trackGeometry(g);
      }
      for (const m of heroResources.materials) {
        ctx.registry.trackMaterial(m);
      }
      for (const t of heroResources.textures) {
        ctx.registry.trackTexture(t);
      }

      const library = new V2SharedFixtureLibrary(
        options.loadGlb,
        ctx.registry,
        `${id}:${spec.dioramaId}`,
      );
      const releaseHero = (): void => {
        library.dispose();
        hero.removeFromParent();
        for (const t of heroResources.textures) {
          ctx.registry.untrackAndDisposeTexture(t);
        }
        for (const m of heroResources.materials) {
          ctx.registry.untrackAndDisposeMaterial(m);
        }
        for (const g of heroResources.geometries) {
          ctx.registry.untrackAndDisposeGeometry(g);
        }
      };

      // Hooks are collected before attaching so attached fixtures never chain further hooks.
      const hooks = findHeroHooks(hero);
      const neededKeys = new Set<V2SharedFleetKey>(hooks.map((h) => h.key));
      if (hooks.some((h) => h.key === 'streetMast')) {
        neededKeys.add('luminaire');
      }
      const onAbort = () => library.dispose();
      ctx.signal.addEventListener('abort', onAbort, { once: true });
      await Promise.all([...neededKeys].map((key) => library.acquire(key)));
      ctx.signal.removeEventListener('abort', onAbort);
      if (ctx.signal.aborted) {
        releaseHero();
        return null;
      }

      let hookAttachments = 0;
      for (const { node, key } of hooks) {
        const fixture = library.instantiate(key);
        if (!fixture) {
          continue;
        }
        node.add(fixture);
        hookAttachments += 1;
        if (key === 'streetMast') {
          hookAttachments += mountLuminairesOnSockets(fixture, library);
        }
      }

      const ground = resolveHeroGroundElevation(spec, ctx.sampleGroundElevationTpM);
      const anchor = heroAnchorLocalPosition(spec, ground.elevationTpM);
      hero.name = `v2_hero_diorama:${spec.dioramaId}`;
      hero.position.set(anchor.x, anchor.y, anchor.z);
      hero.userData.anchorId = spec.anchorId;
      hero.userData.groundSource = ground.source;
      hero.updateMatrixWorld(true);

      const pbrUpgrade = upgradeHeroDioramaMaterials(hero, {
        dioramaId: spec.dioramaId,
        qualityTier: ctx.qualityTier,
        registry: ctx.registry,
      });

      const binding = bindV2DynamicSlots(hero, {
        registry: ctx.registry,
        platformId: spec.boardPlatformId,
      });
      const yard = spec.dioramaId === 'shinjuku' ? buildShinjukuYardBackdrop(ctx.registry) : null;
      if (yard) {
        hero.add(yard.group);
      }
      let disposed = false;

      return {
        dioramaId: spec.dioramaId,
        root: hero,
        label: spec.labelZh,
        shots: createAuthoredHeroShots(spec.dioramaId, anchor, spec.shotHeadingDeg),
        boardPlatformId: spec.boardPlatformId,
        anchorId: spec.anchorId,
        ground,
        hookAttachments,
        slotCounts: binding.counts,
        binding,
        pbrUpgrade: pbrUpgrade.summary,
        degradedFixtureKeys: library.degradedKeys,
        updateBoard: (snapshot) => binding.updateBoard(snapshot),
        updateSolarMinutesJst: (minutes) => binding.updateSolarMinutesJst(minutes),
        updateSolarAltitude: (altitude) => {
          binding.updateSolarAltitude(altitude);
          pbrUpgrade.updateSolarAltitude(altitude);
        },
        update: (dtSec) => binding.update(dtSec),
        dispose() {
          if (disposed) {
            return;
          }
          disposed = true;
          binding.dispose();
          pbrUpgrade.dispose();
          yard?.dispose();
          releaseHero();
          hero.clear();
        },
      };
    },
  };
}
