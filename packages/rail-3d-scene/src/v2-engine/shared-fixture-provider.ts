/**
 * P3.5-3D-V2-W3-S2 · Runtime assembly of the W2-S3 shared platform fixtures.
 *
 * - `V2SharedFixtureLibrary` lazily loads each `@senkiro/rail-3d-assets/v2-shared` GLB once per
 *   mount, clones it per placement (geometry/material shared) and keeps every GPU resource in the
 *   engine `GpuResourceRegistry` so 10× mount/dispose returns to exact zero.
 * - `bindV2DynamicSlots()` turns the frozen dynamic slots into live state, never static props:
 *   `ATOS_window_off` → W1-S2 `AtosDisplayController` LED dot-matrix shader fed by
 *   `StationBoardBroadcaster` (JA/EN rotation, `< 250 m` approach flash); `clock_hour|minute|
 *   second` → continuous `00:00–24:00 JST` solar axis; `signal_lamp_*`, `timing_window_off` and
 *   `repeater_lamp_active` → the platform's starting-signal / departure-timing / repeater state.
 * - `createV2SharedFixtureProvider()` stands one fixture cluster beside each hero platform's real
 *   sandbox stop point. Cluster layout is schematic (side, offsets and canopy height are not
 *   surveyed) and is hidden for a diorama once that diorama's own hero GLB is mounted.
 */
import { e235Assets } from '@senkiro/rail-3d-assets';
import {
  AtosDisplayController,
  type AtosHardwareSpecId,
  createDemoAtosPlatformState,
} from '@senkiro/rail-3d-assets/materials-v2';
import {
  type V2SharedFixtureKey,
  type V2SharedFleetKey,
  v2AllSharedFleetAssets,
  v2FleetConsistAssets,
} from '@senkiro/rail-3d-assets/v2-shared';
import { TOKYO_CORRIDOR_FRAME } from '@senkiro/rail-3d-core';
import {
  clockHandAngles,
  HERO_PLATFORMS,
  type HeroPlatformSpec,
  type MultiTrainSchedule,
  type StationLiveBoardSnapshot,
  sampleCorridor,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';

import type { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import {
  type CollectedGlbResources,
  collectGlbResources,
  disposeGlbResources,
  type SandboxFleetSeries,
} from '../sim/multi-train-scene-driver.ts';
import { boardSnapshotToAtosState } from './tokyo-v2-scene-engine.ts';
import type {
  MountedSharedFixtures,
  SharedFixtureMountContext,
  SharedFixtureProvider,
  TokyoV2DioramaId,
} from './types.ts';

/**
 * Loads a GLB by its package-relative path (`assets/glb/...`). Resolve `null` when the file is not
 * in the asset graph (404); reject on decode/network errors.
 */
export type V2GlbLoadFn = (glbPath: string, signal: AbortSignal) => Promise<THREE.Object3D | null>;

/** W2-S3 sandbox consist GLBs per rolling stock series (E235 reuses the merged W1-S3 LOD2). */
export const V2_FLEET_CONSIST_GLB_PATHS: Readonly<Record<SandboxFleetSeries, string>> =
  Object.freeze({
    'E235-0': e235Assets.consistLod2.glbPath,
    'E233-0': v2FleetConsistAssets.e2330Consist.glbPath,
    N700S: v2FleetConsistAssets.n700sSandboxConsist.glbPath,
  });

/**
 * Load every sandbox consist template. A missing/failed series resolves to `null` so the driver
 * keeps its proxy for that series only.
 */
export async function loadV2FleetConsistTemplates(
  loadGlb: V2GlbLoadFn,
  signal: AbortSignal,
): Promise<Readonly<Record<SandboxFleetSeries, THREE.Object3D | null>>> {
  const entries = await Promise.all(
    (Object.entries(V2_FLEET_CONSIST_GLB_PATHS) as [SandboxFleetSeries, string][]).map(
      async ([series, glbPath]) => {
        try {
          return [series, await loadGlb(glbPath, signal)] as const;
        } catch {
          return [series, null] as const;
        }
      },
    ),
  );
  return Object.fromEntries(entries) as Record<SandboxFleetSeries, THREE.Object3D | null>;
}

// ---------------------------------------------------------------------------------------------
// Shared GLB library
// ---------------------------------------------------------------------------------------------

export const V2_FIXTURE_KEY_DATA = 'v2FixtureKey';
export const V2_ATOS_SPEC_DATA = 'v2AtosSpecId';

interface LibraryEntry {
  readonly promise: Promise<THREE.Object3D | null>;
  template: THREE.Object3D | null;
  resources: CollectedGlbResources | null;
}

/**
 * Per-mount cache of W2-S3 shared fixture templates. Templates are tracked in the registry the
 * moment they arrive; instances are cheap `clone()`s that share geometry and materials.
 */
export class V2SharedFixtureLibrary {
  private readonly entries = new Map<V2SharedFleetKey, LibraryEntry>();
  private readonly controller = new AbortController();
  private readonly degraded = new Map<V2SharedFleetKey, string>();
  private disposed = false;

  constructor(
    private readonly loadGlb: V2GlbLoadFn,
    private readonly registry: GpuResourceRegistry,
    private readonly jobPrefix = 'v2-shared-fixture',
  ) {}

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  /** Fixture keys whose GLB was missing or failed to load, with the reason. */
  get degradedKeys(): ReadonlyMap<V2SharedFleetKey, string> {
    return this.degraded;
  }

  /** Load (once) and return the template, or `null` when unavailable. */
  acquire(key: V2SharedFleetKey): Promise<THREE.Object3D | null> {
    const existing = this.entries.get(key);
    if (existing) {
      return existing.promise;
    }
    const asset = v2AllSharedFleetAssets[key];
    const release = this.registry.trackInFlightJob(`${this.jobPrefix}:${asset.id}`, () =>
      this.controller.abort(),
    );
    const entry: LibraryEntry = {
      template: null,
      resources: null,
      promise: Promise.resolve()
        .then(() => this.loadGlb(asset.glbPath, this.controller.signal))
        .then(
          (template) => {
            release();
            if (!template) {
              this.degraded.set(key, `HTTP 404 Not Found: ${asset.glbPath}`);
              return null;
            }
            const resources = collectGlbResources(template);
            if (this.disposed) {
              disposeGlbResources(resources);
              return null;
            }
            for (const g of resources.geometries) {
              this.registry.trackGeometry(g);
            }
            for (const m of resources.materials) {
              this.registry.trackMaterial(m);
            }
            for (const t of resources.textures) {
              this.registry.trackTexture(t);
            }
            template.name ||= asset.id;
            entry.template = template;
            entry.resources = resources;
            return template;
          },
          (error: unknown) => {
            release();
            if (!this.disposed) {
              this.degraded.set(key, error instanceof Error ? error.message : String(error));
            }
            return null;
          },
        ),
    };
    this.entries.set(key, entry);
    return entry.promise;
  }

  /** Clone a loaded template and tag it with its fixture key (and ATOS spec where relevant). */
  instantiate(key: V2SharedFleetKey): THREE.Object3D | null {
    const template = this.entries.get(key)?.template;
    if (!template || this.disposed) {
      return null;
    }
    const asset = v2AllSharedFleetAssets[key];
    const instance = template.clone(true);
    instance.name = asset.id;
    instance.userData[V2_FIXTURE_KEY_DATA] = key;
    if ('atosSpecId' in asset && asset.atosSpecId) {
      instance.userData[V2_ATOS_SPEC_DATA] = asset.atosSpecId;
    }
    return instance;
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    this.controller.abort();
    for (const entry of this.entries.values()) {
      const res = entry.resources;
      if (!res) {
        continue;
      }
      for (const t of res.textures) {
        this.registry.untrackAndDisposeTexture(t);
      }
      for (const m of res.materials) {
        this.registry.untrackAndDisposeMaterial(m);
      }
      for (const g of res.geometries) {
        this.registry.untrackAndDisposeGeometry(g);
      }
      entry.template = null;
      entry.resources = null;
    }
    this.entries.clear();
  }
}

// ---------------------------------------------------------------------------------------------
// Dynamic slot binding
// ---------------------------------------------------------------------------------------------

/** Matches `slot`, `slot.001`, `slot_2`, `slot001` (Blender / GLTFLoader duplicate suffixes). */
export function matchesSlotName(name: string, slot: string): boolean {
  if (name === slot) {
    return true;
  }
  if (!name.startsWith(slot)) {
    return false;
  }
  return /^[._-]?\d+$/.test(name.slice(slot.length));
}

const CLOCK_HAND_PATTERN = /^clock_(hour|minute|second)(?:[._-]?\d+)?$/;

function materialsOf(mesh: THREE.Mesh): THREE.Material[] {
  return Array.isArray(mesh.material) ? mesh.material : [mesh.material];
}

function inferAtosSpec(mesh: THREE.Object3D): AtosHardwareSpecId {
  for (let node: THREE.Object3D | null = mesh; node; node = node.parent) {
    const tagged = node.userData[V2_ATOS_SPEC_DATA] as AtosHardwareSpecId | undefined;
    if (tagged) {
      return tagged;
    }
    const name = node.name.toLowerCase();
    if (/16[_-]?3color/.test(name)) {
      return '16dot-3color';
    }
    if (/16[_-]?full/.test(name)) {
      return '16dot-fullcolor';
    }
    if (/fpd|lcd/.test(name)) {
      return 'fpd-stretch-lcd';
    }
    if (/24[_-]?full/.test(name)) {
      return '24dot-fullcolor';
    }
  }
  return '24dot-fullcolor';
}

/** Nearest ancestor that is a tagged fixture root, else the mesh's parent (one ATOS per unit). */
function atosUnitOf(mesh: THREE.Object3D): THREE.Object3D {
  for (let node: THREE.Object3D | null = mesh; node; node = node.parent) {
    if (node.userData[V2_FIXTURE_KEY_DATA]) {
      return node;
    }
  }
  return mesh.parent ?? mesh;
}

type LampRole = 'signal_red' | 'signal_green' | 'signal_amber' | 'timing' | 'repeater';
type EmitterRole = 'luminaire' | 'vending';

interface LampHandle {
  readonly role: LampRole;
  readonly material: THREE.MeshStandardMaterial;
  readonly litColor: THREE.Color;
  readonly litIntensity: number;
  level: number;
}

interface EmitterHandle {
  readonly role: EmitterRole;
  readonly material: THREE.MeshStandardMaterial;
  readonly baseIntensity: number;
}

interface ClockHand {
  readonly node: THREE.Object3D;
  readonly kind: 'hour' | 'minute' | 'second';
  readonly rest: THREE.Quaternion;
}

export interface V2DynamicSlotCounts {
  readonly atosUnits: number;
  readonly clockHands: number;
  readonly signalLamps: number;
  readonly timingWindows: number;
  readonly repeaterLamps: number;
  readonly nightEmitters: number;
}

export interface V2DynamicSlotBinding {
  readonly counts: V2DynamicSlotCounts;
  readonly atosControllers: readonly AtosDisplayController[];
  updateBoard(snapshot: StationLiveBoardSnapshot): void;
  updateSolarMinutesJst(minutes: number): void;
  updateSolarAltitude(solarAltitudeDeg: number): void;
  update(dtSec: number): void;
  /** Current lit level (0..1) per lamp role, for diagnostics/tests. */
  lampLevels(): Readonly<Record<LampRole, readonly number[]>>;
  dispose(): void;
}

export interface BindV2DynamicSlotsOptions {
  readonly registry: GpuResourceRegistry;
  /** Only boards for this platform drive the slots; `null` accepts every board. */
  readonly platformId: string | null;
}

const LAMP_ROLE_BY_SLOT: readonly (readonly [string, LampRole])[] = [
  ['signal_lamp_red', 'signal_red'],
  ['signal_lamp_green', 'signal_green'],
  ['signal_lamp_amber', 'signal_amber'],
  ['timing_window_off', 'timing'],
  ['repeater_lamp_active', 'repeater'],
];
const EMITTER_ROLE_BY_SLOT: readonly (readonly [string, EmitterRole])[] = [
  ['luminaire_emitter', 'luminaire'],
  ['vending_display_emissive', 'vending'],
];
/** 出発時機表示器 has no authored emissive; it lights white when the indicator is on. */
const TIMING_LIT_COLOR = 0xf4f1e6;
const TIMING_LIT_INTENSITY = 3.2;
/** Faint residual glow of an unlit lamp lens. */
const LAMP_OFF_LEVEL = 0.03;

function isStandardMaterial(material: THREE.Material): material is THREE.MeshStandardMaterial {
  return (material as THREE.MeshStandardMaterial).isMeshStandardMaterial === true;
}

/**
 * Scan `root` for the frozen dynamic slots and bind them to live engine state. Safe to call on
 * a single fixture instance or a whole hero diorama.
 */
export function bindV2DynamicSlots(
  root: THREE.Object3D,
  options: BindV2DynamicSlotsOptions,
): V2DynamicSlotBinding {
  const { registry, platformId } = options;
  const atosByUnit = new Map<THREE.Object3D, AtosDisplayController>();
  const restoredMaterials: { mesh: THREE.Mesh; original: THREE.Mesh['material'] }[] = [];
  const lamps: LampHandle[] = [];
  const emitters: EmitterHandle[] = [];
  const hands: ClockHand[] = [];
  const lampClones = new Map<THREE.Material, LampHandle>();

  const meshes: THREE.Mesh[] = [];
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material) {
      meshes.push(mesh);
    }
    const hand = CLOCK_HAND_PATTERN.exec(obj.name);
    if (hand?.[1]) {
      hands.push({
        node: obj,
        kind: hand[1] as ClockHand['kind'],
        rest: obj.quaternion.clone(),
      });
    }
  });

  for (const mesh of meshes) {
    const original = mesh.material;
    let changed = false;
    const next = materialsOf(mesh).map((material) => {
      if (matchesSlotName(material.name, 'ATOS_window_off')) {
        const unit = atosUnitOf(mesh);
        let controller = atosByUnit.get(unit);
        if (!controller) {
          // GLB display quads: glTF UVs (origin top-left) spanning only the lit aperture — the
          // cabinet/bezel meshes already frame it (P3.5-3D-V2-W4 P0-1: no upside-down ghosting).
          controller = new AtosDisplayController({
            specId: inferAtosSpec(mesh),
            initialState: createDemoAtosPlatformState(),
            uvOrigin: 'top_left',
            materialOptions: { apertureOnlyUv: true },
          });
          registry.trackTexture(controller.texture);
          registry.trackMaterial(controller.material);
          atosByUnit.set(unit, controller);
        }
        changed = true;
        return controller.material;
      }
      const lampRole = LAMP_ROLE_BY_SLOT.find(([slot]) => matchesSlotName(material.name, slot));
      if (lampRole && isStandardMaterial(material)) {
        let handle = lampClones.get(material);
        if (!handle) {
          const clone = registry.trackMaterial(material.clone());
          clone.name = `${material.name}#live`;
          const authored = material.emissive.clone();
          const hasAuthored = authored.r + authored.g + authored.b > 1e-4;
          handle = {
            role: lampRole[1],
            material: clone,
            litColor: hasAuthored ? authored : new THREE.Color(TIMING_LIT_COLOR),
            litIntensity: hasAuthored
              ? Math.max(1, material.emissiveIntensity)
              : TIMING_LIT_INTENSITY,
            level: -1,
          };
          lampClones.set(material, handle);
          lamps.push(handle);
        }
        changed = true;
        return handle.material;
      }
      const emitterRole = EMITTER_ROLE_BY_SLOT.find(([slot]) =>
        matchesSlotName(material.name, slot),
      );
      if (
        emitterRole &&
        isStandardMaterial(material) &&
        !emitters.some((e) => e.material === material)
      ) {
        emitters.push({
          role: emitterRole[1],
          material,
          baseIntensity: Math.max(0.5, material.emissiveIntensity),
        });
      }
      return material;
    });
    if (changed) {
      restoredMaterials.push({ mesh, original });
      mesh.material = Array.isArray(original) ? next : (next[0] as THREE.Material);
    }
  }

  const setLamp = (handle: LampHandle, level: number): void => {
    const clamped = Math.max(0, Math.min(1, level));
    if (handle.level === clamped) {
      return;
    }
    handle.level = clamped;
    const effective = Math.max(LAMP_OFF_LEVEL, clamped);
    handle.material.emissive.copy(handle.litColor);
    handle.material.emissiveIntensity = handle.litIntensity * effective;
  };
  for (const lamp of lamps) {
    // Until the first board arrives: signal at danger, everything else dark.
    setLamp(lamp, lamp.role === 'signal_red' ? 1 : 0);
  }

  const atosControllers = [...atosByUnit.values()];
  let disposed = false;

  return {
    counts: {
      atosUnits: atosControllers.length,
      clockHands: hands.length,
      signalLamps: lamps.filter((l) => l.role.startsWith('signal_')).length,
      timingWindows: lamps.filter((l) => l.role === 'timing').length,
      repeaterLamps: lamps.filter((l) => l.role === 'repeater').length,
      nightEmitters: emitters.length,
    },
    atosControllers,

    updateBoard(snapshot) {
      if (disposed || (platformId !== null && snapshot.platformId !== platformId)) {
        return;
      }
      const atosState = boardSnapshotToAtosState(snapshot);
      for (const controller of atosControllers) {
        controller.setState(atosState);
      }
      const repeaterLevel =
        snapshot.conductorRepeater === 'proceed'
          ? 1
          : snapshot.conductorRepeater === 'stop'
            ? 0.35
            : 0;
      for (const lamp of lamps) {
        switch (lamp.role) {
          case 'signal_red':
            setLamp(lamp, snapshot.departureSignal === 'red' ? 1 : 0);
            break;
          case 'signal_green':
            setLamp(lamp, snapshot.departureSignal === 'green' ? 1 : 0);
            break;
          case 'signal_amber':
            // The sandbox starting signal only shows R / G; amber is never fabricated.
            setLamp(lamp, 0);
            break;
          case 'timing':
            setLamp(lamp, snapshot.departureTimingIndicator.state === 'lit' ? 1 : 0);
            break;
          case 'repeater':
            setLamp(lamp, repeaterLevel);
            break;
        }
      }
    },

    updateSolarMinutesJst(minutes) {
      if (disposed || !Number.isFinite(minutes)) {
        return;
      }
      const angles = clockHandAngles(minutes * 60);
      const axis = new THREE.Vector3(0, 0, 1);
      const spin = new THREE.Quaternion();
      for (const hand of hands) {
        const deg =
          hand.kind === 'hour'
            ? angles.hourDeg
            : hand.kind === 'minute'
              ? angles.minuteDeg
              : angles.secondDeg;
        // Dial faces +Z: clockwise seen from the front is a negative turn about +Z.
        spin.setFromAxisAngle(axis, -THREE.MathUtils.degToRad(deg));
        hand.node.quaternion.copy(hand.rest).multiply(spin);
      }
    },

    updateSolarAltitude(solarAltitudeDeg) {
      if (disposed || !Number.isFinite(solarAltitudeDeg)) {
        return;
      }
      // 0 by day (> 6°), 1 at night (< −2°), smooth through civil twilight.
      const night = THREE.MathUtils.clamp((6 - solarAltitudeDeg) / 8, 0, 1);
      for (const emitter of emitters) {
        const level = emitter.role === 'vending' ? 0.45 + 0.55 * night : 0.05 + 0.95 * night;
        emitter.material.emissiveIntensity = emitter.baseIntensity * level;
      }
    },

    update(dtSec) {
      if (disposed) {
        return;
      }
      for (const controller of atosControllers) {
        controller.update(dtSec);
      }
    },

    lampLevels() {
      const out: Record<LampRole, number[]> = {
        signal_red: [],
        signal_green: [],
        signal_amber: [],
        timing: [],
        repeater: [],
      };
      for (const lamp of lamps) {
        out[lamp.role].push(lamp.level);
      }
      return out;
    },

    dispose() {
      if (disposed) {
        return;
      }
      disposed = true;
      for (const { mesh, original } of restoredMaterials) {
        mesh.material = original;
      }
      for (const controller of atosControllers) {
        registry.untrackAndDisposeTexture(controller.texture);
        registry.untrackAndDisposeMaterial(controller.material);
        controller.dispose();
      }
      for (const lamp of lamps) {
        registry.untrackAndDisposeMaterial(lamp.material);
      }
      for (const hand of hands) {
        hand.node.quaternion.copy(hand.rest);
      }
      atosByUnit.clear();
      lampClones.clear();
    },
  };
}

// ---------------------------------------------------------------------------------------------
// Platform fixture clusters
// ---------------------------------------------------------------------------------------------

/** Schematic platform section (not surveyed): rail-top relative heights and lateral offsets. */
export const V2_PLATFORM_CLUSTER_LAYOUT = Object.freeze({
  platformHeightM: 1.1,
  canopyHangerHeightM: 4.7,
  /** Fixture line on the platform, metres to the left of the direction of travel. */
  fixtureLineOffsetM: 4.2,
  trackSideSignalOffsetM: 2.4,
  streetOffsetM: 14,
});

interface ClusterItem {
  readonly key: V2SharedFixtureKey;
  /** Along travel (+ = towards the departure end), from the stop point. */
  readonly x: number;
  readonly y: number;
  /** + = right of travel (track side), − = platform side. */
  readonly z: number;
  readonly yawDeg: number;
  /** Mount a luminaire on this instance's `lamp_socket`. */
  readonly withLuminaire?: boolean;
  /** Snap Y to sampled GSI ground instead of rail top. */
  readonly onGround?: boolean;
}

const ATOS_BY_PLATFORM: Readonly<Record<string, readonly V2SharedFixtureKey[]>> = Object.freeze({
  'hero:shinjuku:jy-track-14': ['atos24Full', 'atosFpdLcd'],
  'hero:shibuya:jy-inner': ['atos16Full'],
  'hero:shibuya:jy-outer': ['atos16ThreeColor'],
});

function clusterItems(platformId: string, consistLengthM: number): ClusterItem[] {
  const L = V2_PLATFORM_CLUSTER_LAYOUT;
  const half = consistLengthM / 2;
  const line = -L.fixtureLineOffsetM;
  const hang = L.canopyHangerHeightM;
  const deck = L.platformHeightM;
  const atos = ATOS_BY_PLATFORM[platformId] ?? ['atos24Full'];
  const items: ClusterItem[] = atos.map((key, index) => ({
    key,
    x: index === 0 ? 20 : -30,
    y: hang,
    z: line + 1.2,
    yawDeg: 90,
  }));
  const rackStart = -12;
  items.push(
    { key: 'stationClock', x: 5, y: hang, z: line, yawDeg: 90 },
    { key: 'timingDisplay', x: -half + 12, y: hang, z: line + 1.6, yawDeg: -90 },
    { key: 'conductorRepeater', x: -half + 6, y: hang, z: line + 1.6, yawDeg: -90 },
    { key: 'signalMast', x: half + 15, y: 0, z: -L.trackSideSignalOffsetM, yawDeg: -90 },
    { key: 'cableRack', x: rackStart, y: hang + 0.25, z: line + 2.3, yawDeg: 0 },
    { key: 'cableRack', x: rackStart + 2, y: hang + 0.25, z: line + 2.3, yawDeg: 0 },
    { key: 'cableRack', x: rackStart + 4, y: hang + 0.25, z: line + 2.3, yawDeg: 0 },
    { key: 'telespiBox', x: 32, y: deck + 1.2, z: line - 1.2, yawDeg: 0 },
    { key: 'stopButton', x: 44, y: deck + 1.1, z: line - 1.2, yawDeg: 0 },
    { key: 'vendingMachine', x: -18, y: deck, z: line - 2, yawDeg: 0 },
    { key: 'trashBins', x: -14, y: deck, z: line - 1.8, yawDeg: 0 },
    {
      key: 'streetMast',
      x: 0,
      y: 0,
      z: -L.streetOffsetM,
      yawDeg: 180,
      withLuminaire: true,
      onGround: true,
    },
  );
  return items;
}

export interface V2PlatformClusterFrame {
  readonly platformId: string;
  readonly dioramaId: TokyoV2DioramaId | null;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Yaw aligning local +X with the direction of travel at the stop. */
  readonly yaw: number;
  readonly consistLengthM: number;
}

function dioramaForStation(stationId: string): TokyoV2DioramaId | null {
  if (stationId.includes('shinjuku')) {
    return 'shinjuku';
  }
  if (stationId.includes('shibuya')) {
    return 'shibuya';
  }
  return null;
}

/** Stop point of `platform` on its sandbox service (where consist centres dwell), or `null`. */
export function computePlatformClusterFrame(
  schedule: MultiTrainSchedule,
  platform: HeroPlatformSpec,
): V2PlatformClusterFrame | null {
  let service: ReturnType<MultiTrainSchedule['service']>;
  try {
    service = schedule.service(platform.serviceId);
  } catch {
    return null;
  }
  const stop = service.path.stops.find(
    (s) => s.stationId === platform.stationId && s.travelSign === platform.travelSign,
  );
  if (!stop) {
    return null;
  }
  const sample = sampleCorridor(service.corridor, stop.corridorArcSM);
  const tx = sample.tangentX * stop.travelSign;
  const tz = sample.tangentZ * stop.travelSign;
  return {
    platformId: platform.platformId,
    dioramaId: dioramaForStation(platform.stationId),
    x: sample.x,
    y: sample.y,
    z: sample.z,
    yaw: Math.atan2(-tz, tx),
    consistLengthM: service.spec.consistLengthM,
  };
}

export interface V2SharedFixtureProviderOptions {
  readonly loadGlb: V2GlbLoadFn;
  readonly id?: string;
  /** Called once per fixture GLB that is missing or failed; the rest of the cluster still mounts. */
  readonly onFixtureDegraded?: (key: V2SharedFixtureKey, reason: string) => void;
}

export interface V2MountedSharedFixtures extends MountedSharedFixtures {
  readonly clusterCount: number;
  readonly degradedKeys: ReadonlyMap<V2SharedFleetKey, string>;
  /** Resolves once every requested fixture GLB has mounted or degraded. */
  whenSettled(): Promise<void>;
  /** Aggregated dynamic slot counts across mounted fixtures. */
  slotCounts(): V2DynamicSlotCounts;
  /** Live slot bindings (diagnostics/tests). */
  bindings(): readonly { readonly platformId: string; readonly binding: V2DynamicSlotBinding }[];
}

function sumSlotCounts(items: readonly V2DynamicSlotCounts[]): V2DynamicSlotCounts {
  const out = {
    atosUnits: 0,
    clockHands: 0,
    signalLamps: 0,
    timingWindows: 0,
    repeaterLamps: 0,
    nightEmitters: 0,
  };
  for (const c of items) {
    out.atosUnits += c.atosUnits;
    out.clockHands += c.clockHands;
    out.signalLamps += c.signalLamps;
    out.timingWindows += c.timingWindows;
    out.repeaterLamps += c.repeaterLamps;
    out.nightEmitters += c.nightEmitters;
  }
  return out;
}

/** Attach `luminaire.glb` to every empty `lamp_socket` below `host`. Returns attached count. */
export function mountLuminairesOnSockets(
  host: THREE.Object3D,
  library: V2SharedFixtureLibrary,
): number {
  const sockets: THREE.Object3D[] = [];
  host.traverse((obj) => {
    if (matchesSlotName(obj.name, 'lamp_socket') && obj.children.length === 0) {
      sockets.push(obj);
    }
  });
  let attached = 0;
  for (const socket of sockets) {
    const luminaire = library.instantiate('luminaire');
    if (luminaire) {
      socket.add(luminaire);
      attached += 1;
    }
  }
  return attached;
}

/**
 * `SharedFixtureProvider` for `TokyoV2SceneEngineOptions.sharedFixtureProvider`: one live W2-S3
 * fixture cluster per hero platform, positioned at the sandbox stop point of that platform.
 */
export function createV2SharedFixtureProvider(
  options: V2SharedFixtureProviderOptions,
): SharedFixtureProvider {
  const id = options.id ?? 'v2-w2-s3-shared-fixtures';
  return {
    id,
    mount(ctx: SharedFixtureMountContext): V2MountedSharedFixtures {
      const root = new THREE.Group();
      root.name = `v2_shared_fixtures:${id}`;
      const library = new V2SharedFixtureLibrary(options.loadGlb, ctx.registry, `${id}`);
      const latestBoards = new Map<string, StationLiveBoardSnapshot>();
      const bindings: { platformId: string; binding: V2DynamicSlotBinding }[] = [];
      const clusterRoots = new Map<THREE.Object3D, TokyoV2DioramaId | null>();
      let fixtureCount = 0;
      let solarMinutes: number | null = null;
      let solarAltitude: number | null = null;
      let activeHero: TokyoV2DioramaId | null = null;
      let disposed = false;
      const reported = new Set<V2SharedFixtureKey>();

      const frames: V2PlatformClusterFrame[] = [];
      if (ctx.schedule) {
        for (const platform of ctx.platforms ?? HERO_PLATFORMS) {
          const frame = computePlatformClusterFrame(ctx.schedule, platform);
          if (frame) {
            frames.push(frame);
          }
        }
      }

      const groundY = (local: THREE.Vector3, fallback: number): number => {
        const sampled = ctx.sampleGroundElevationTpM?.(
          local.x + TOKYO_CORRIDOR_FRAME.origin.eastM,
          TOKYO_CORRIDOR_FRAME.origin.northM - local.z,
        );
        return typeof sampled === 'number' && Number.isFinite(sampled) ? sampled : fallback;
      };

      const pending: Promise<void>[] = [];
      for (const frame of frames) {
        const cluster = new THREE.Group();
        cluster.name = `v2_fixture_cluster:${frame.platformId}`;
        cluster.position.set(frame.x, frame.y, frame.z);
        cluster.rotation.y = frame.yaw;
        cluster.userData.platformId = frame.platformId;
        clusterRoots.set(cluster, frame.dioramaId);
        root.add(cluster);

        for (const item of clusterItems(frame.platformId, frame.consistLengthM)) {
          const keys: V2SharedFixtureKey[] = item.withLuminaire
            ? [item.key, 'luminaire']
            : [item.key];
          pending.push(
            Promise.all(keys.map((key) => library.acquire(key))).then(() => {
              if (disposed) {
                return;
              }
              const instance = library.instantiate(item.key);
              if (!instance) {
                const reason = library.degradedKeys.get(item.key) ?? 'unavailable';
                if (!reported.has(item.key)) {
                  reported.add(item.key);
                  options.onFixtureDegraded?.(item.key, reason);
                }
                return;
              }
              instance.position.set(item.x, item.y, item.z);
              instance.rotation.y = THREE.MathUtils.degToRad(item.yawDeg);
              cluster.add(instance);
              if (item.onGround) {
                cluster.updateWorldMatrix(true, false);
                const world = instance.getWorldPosition(new THREE.Vector3());
                instance.position.y += groundY(world, world.y) - world.y;
              }
              if (item.withLuminaire) {
                mountLuminairesOnSockets(instance, library);
              }
              const binding = bindV2DynamicSlots(instance, {
                registry: ctx.registry,
                platformId: frame.platformId,
              });
              const board = latestBoards.get(frame.platformId);
              if (board) {
                binding.updateBoard(board);
              }
              if (solarMinutes !== null) {
                binding.updateSolarMinutesJst(solarMinutes);
              }
              if (solarAltitude !== null) {
                binding.updateSolarAltitude(solarAltitude);
              }
              bindings.push({ platformId: frame.platformId, binding });
              fixtureCount += 1;
            }),
          );
        }
      }
      const settled = Promise.all(pending).then(() => undefined);

      const applyHeroVisibility = (): void => {
        for (const [cluster, dioramaId] of clusterRoots) {
          cluster.visible = activeHero === null || dioramaId !== activeHero;
        }
      };

      return {
        root,
        get fixtureCount() {
          return fixtureCount;
        },
        clusterCount: frames.length,
        degradedKeys: library.degradedKeys,
        whenSettled: () => settled,
        slotCounts: () => sumSlotCounts(bindings.map((b) => b.binding.counts)),
        bindings: () => bindings,
        updateBoard(snapshot) {
          latestBoards.set(snapshot.platformId, snapshot);
          for (const { binding } of bindings) {
            binding.updateBoard(snapshot);
          }
        },
        updateSolarMinutesJst(minutes) {
          solarMinutes = minutes;
          for (const { binding } of bindings) {
            binding.updateSolarMinutesJst(minutes);
          }
        },
        updateSolarAltitude(altitude) {
          solarAltitude = altitude;
          for (const { binding } of bindings) {
            binding.updateSolarAltitude(altitude);
          }
        },
        update(dtSec) {
          for (const { binding } of bindings) {
            binding.update(dtSec);
          }
        },
        setHeroDioramaActive(dioramaId) {
          activeHero = dioramaId;
          applyHeroVisibility();
        },
        dispose() {
          if (disposed) {
            return;
          }
          disposed = true;
          for (const { binding } of bindings) {
            binding.dispose();
          }
          bindings.length = 0;
          library.dispose();
          root.removeFromParent();
          root.clear();
          clusterRoots.clear();
          latestBoards.clear();
          fixtureCount = 0;
        },
      };
    },
  };
}
