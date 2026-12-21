import type { LocalMetricPosition, SpatialFrameSpec } from '@senkiro/contracts';
import { TOKYO_CORRIDOR_FRAME } from '@senkiro/rail-3d-core';
import * as THREE from 'three';

import { ZERO_RENDER_ORIGIN, zone9ToFloatingLocal } from './coordinates.ts';
import {
  DEFAULT_HERO_BOX_SPECS,
  type HeroBoxId,
  type HeroBoxRegistryEntry,
  type Zone9Extent,
} from './registry.ts';
import { RAW_HERO_CUTOUT_LOBES } from './registry-data.ts';

export const MAX_ACTIVE_HERO_CUTOUTS = 4 as const;
/** 6–8 m smooth feather around the tight lobes (W4 P1-5; was 12 m around 300 m boxes). */
export const DEFAULT_HERO_CUTOUT_FEATHER_M = 7.0;

export interface HeroCutoutVolume {
  readonly id: string;
  readonly labelZh: string;
  readonly extent6677: Zone9Extent;
  readonly minHeightTpM: number;
  readonly maxHeightTpM: number;
  readonly featherM: number;
  readonly enabled: boolean;
  /** Secondary lobe of a hero: follows the enable state of the volume with this id. */
  readonly parentId?: string;
}

export interface LocalHeroCutoutBox {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
  readonly minY: number;
  readonly maxY: number;
  readonly featherM: number;
}

export type HeroCutoutClassification = 'outside' | 'straddling' | 'inside';

export interface HeroCutoutUniformValues {
  readonly count: number;
  /** Each vec4 is `(minX, minZ, maxX, maxZ)` in current floating-origin local coordinates. */
  readonly boxes: readonly [THREE.Vector4, THREE.Vector4, THREE.Vector4, THREE.Vector4];
  readonly featherM: number;
}

export function createHeroCutoutVolumeFromSpec(
  spec: HeroBoxRegistryEntry,
  options?: {
    readonly enabled?: boolean;
    readonly featherM?: number;
    readonly minHeightTpM?: number;
    readonly maxHeightTpM?: number;
  },
): HeroCutoutVolume {
  return {
    id: spec.id,
    labelZh: spec.labelZh,
    extent6677: { ...spec.extent6677 },
    minHeightTpM: options?.minHeightTpM ?? -50,
    maxHeightTpM: options?.maxHeightTpM ?? 450,
    featherM: Math.max(0, options?.featherM ?? DEFAULT_HERO_CUTOUT_FEATHER_M),
    enabled: options?.enabled ?? false,
  };
}

export function createDefaultHeroCutoutVolumes(options?: {
  readonly activeIds?: readonly HeroBoxId[];
  readonly featherM?: number;
}): HeroCutoutVolume[] {
  const active = new Set<string>(options?.activeIds ?? []);
  const out: HeroCutoutVolume[] = [];
  for (const spec of DEFAULT_HERO_BOX_SPECS) {
    const base = createHeroCutoutVolumeFromSpec(spec, {
      enabled: active.has(spec.id),
      ...(options?.featherM !== undefined ? { featherM: options.featherM } : {}),
    });
    const lobes = (
      RAW_HERO_CUTOUT_LOBES as Record<string, readonly { key: string; extent6677: Zone9Extent }[]>
    )[spec.id];
    if (!lobes || lobes.length === 0) {
      out.push(base);
      continue;
    }
    lobes.forEach((lobe, index) => {
      out.push({
        ...base,
        id: index === 0 ? spec.id : `${spec.id}:${lobe.key}`,
        extent6677: { ...lobe.extent6677 },
        ...(index === 0 ? {} : { parentId: spec.id }),
      });
    });
  }
  return out;
}

/**
 * Converts a `Zone9Extent` hero box in `EPSG:6677` into floating-origin local coordinates (`+X East, +Z South`).
 */
export function heroCutoutVolumeToLocalBox(
  volume: HeroCutoutVolume,
  renderOrigin: LocalMetricPosition = ZERO_RENDER_ORIGIN,
  frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
): LocalHeroCutoutBox {
  const sw = zone9ToFloatingLocal(
    { eastM: volume.extent6677.eastMin, northM: volume.extent6677.northMin },
    { heightKind: 'orthometric_tp', heightM: volume.minHeightTpM, geoidModelApplied: null },
    renderOrigin,
    frame,
  );
  const ne = zone9ToFloatingLocal(
    { eastM: volume.extent6677.eastMax, northM: volume.extent6677.northMax },
    { heightKind: 'orthometric_tp', heightM: volume.maxHeightTpM, geoidModelApplied: null },
    renderOrigin,
    frame,
  );

  return {
    id: volume.id,
    minX: Math.min(sw.x, ne.x),
    maxX: Math.max(sw.x, ne.x),
    minZ: Math.min(sw.z, ne.z),
    maxZ: Math.max(sw.z, ne.z),
    minY: Math.min(sw.y, ne.y),
    maxY: Math.max(sw.y, ne.y),
    featherM: volume.featherM,
  };
}

/**
 * Tests whether a local-space point lies inside a hero cutout volume.
 */
export function isPointInsideHeroCutout(
  point: LocalMetricPosition,
  box: LocalHeroCutoutBox,
): boolean {
  return (
    point.x >= box.minX &&
    point.x <= box.maxX &&
    point.z >= box.minZ &&
    point.z <= box.maxZ &&
    point.y >= box.minY &&
    point.y <= box.maxY
  );
}

/**
 * Computes smooth fade factor (`0.0` = clipped inside hero box, `1.0` = full skyline outside)
 * mirroring the fragment shader cutout logic for deterministic CPU tests.
 */
export function evaluateHeroCutoutVisibilityFactor(
  worldXZ: { readonly x: number; readonly z: number },
  activeBoxes: readonly LocalHeroCutoutBox[],
): number {
  let visibility = 1.0;
  for (const box of activeBoxes) {
    const dx = Math.max(box.minX - worldXZ.x, 0, worldXZ.x - box.maxX);
    const dz = Math.max(box.minZ - worldXZ.z, 0, worldXZ.z - box.maxZ);
    const outsideDist = Math.hypot(dx, dz);
    if (outsideDist <= 0) {
      return 0.0;
    }
    if (box.featherM > 1e-4 && outsideDist < box.featherM) {
      const t = outsideDist / box.featherM;
      const smooth = t * t * (3 - 2 * t);
      visibility = Math.min(visibility, smooth);
    }
  }
  return visibility;
}

/**
 * Classifies a 3D bounding box (in floating-origin local space) against active hero cutouts:
 * - `'inside'`: completely contained within an active hero box -> CPU-hide entire mesh (zero z-fight/interpenetration)
 * - `'straddling'`: partially overlaps -> keep mesh visible so fragment cutout trims exact border seamlessly
 * - `'outside'`: outside all active hero boxes -> render normally as real Tokyo skyline
 */
export function classifyBoxAgainstHeroCutouts(
  bounds: THREE.Box3,
  activeBoxes: readonly LocalHeroCutoutBox[],
): HeroCutoutClassification {
  if (bounds.isEmpty() || activeBoxes.length === 0) {
    return 'outside';
  }
  let anyOverlap = false;
  for (const box of activeBoxes) {
    const contained =
      bounds.min.x >= box.minX &&
      bounds.max.x <= box.maxX &&
      bounds.min.z >= box.minZ &&
      bounds.max.z <= box.maxZ &&
      bounds.min.y >= box.minY &&
      bounds.max.y <= box.maxY;
    if (contained) {
      return 'inside';
    }
    const overlaps =
      bounds.max.x >= box.minX &&
      bounds.min.x <= box.maxX &&
      bounds.max.z >= box.minZ &&
      bounds.min.z <= box.maxZ &&
      bounds.max.y >= box.minY &&
      bounds.min.y <= box.maxY;
    if (overlaps) {
      anyOverlap = true;
    }
  }
  return anyOverlap ? 'straddling' : 'outside';
}

/**
 * Manages deterministic Shinjuku/Shibuya 300 m hero cutout volumes and syncs GPU shader uniforms.
 */
export class HeroCutoutManager {
  private readonly volumes = new Map<string, HeroCutoutVolume>();
  private readonly uniformVectors: [THREE.Vector4, THREE.Vector4, THREE.Vector4, THREE.Vector4] = [
    new THREE.Vector4(0, 0, 0, 0),
    new THREE.Vector4(0, 0, 0, 0),
    new THREE.Vector4(0, 0, 0, 0),
    new THREE.Vector4(0, 0, 0, 0),
  ];

  constructor(initialVolumes: readonly HeroCutoutVolume[] = createDefaultHeroCutoutVolumes()) {
    for (const vol of initialVolumes) {
      this.volumes.set(vol.id, vol);
    }
  }

  upsertVolume(volume: HeroCutoutVolume): void {
    this.volumes.set(volume.id, volume);
  }

  removeVolume(id: string): boolean {
    return this.volumes.delete(id);
  }

  setVolumeEnabled(id: string, enabled: boolean): boolean {
    const existing = this.volumes.get(id);
    if (!existing) {
      return false;
    }
    this.volumes.set(id, { ...existing, enabled });
    for (const vol of this.volumes.values()) {
      if (vol.parentId === id) {
        this.volumes.set(vol.id, { ...vol, enabled });
      }
    }
    return true;
  }

  getVolumes(): readonly HeroCutoutVolume[] {
    return [...this.volumes.values()];
  }

  getActiveLocalBoxes(
    renderOrigin: LocalMetricPosition = ZERO_RENDER_ORIGIN,
    frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
  ): LocalHeroCutoutBox[] {
    const active: LocalHeroCutoutBox[] = [];
    for (const volume of this.volumes.values()) {
      if (!volume.enabled) {
        continue;
      }
      active.push(heroCutoutVolumeToLocalBox(volume, renderOrigin, frame));
      if (active.length >= MAX_ACTIVE_HERO_CUTOUTS) {
        break;
      }
    }
    return active;
  }

  buildUniformValues(
    renderOrigin: LocalMetricPosition = ZERO_RENDER_ORIGIN,
    frame: SpatialFrameSpec = TOKYO_CORRIDOR_FRAME,
  ): HeroCutoutUniformValues {
    const active = this.getActiveLocalBoxes(renderOrigin, frame);
    let maxFeather = DEFAULT_HERO_CUTOUT_FEATHER_M;
    for (let i = 0; i < MAX_ACTIVE_HERO_CUTOUTS; i += 1) {
      const box = active[i];
      const vec = this.uniformVectors[i];
      if (!vec) {
        continue;
      }
      if (box) {
        vec.set(box.minX, box.minZ, box.maxX, box.maxZ);
        maxFeather = box.featherM;
      } else {
        vec.set(0, 0, 0, 0);
      }
    }
    return {
      count: active.length,
      boxes: this.uniformVectors,
      featherM: active.length > 0 ? maxFeather : 0,
    };
  }
}
