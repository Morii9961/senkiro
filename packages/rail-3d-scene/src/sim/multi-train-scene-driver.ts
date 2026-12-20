/**
 * V2-W1-S3 · Drives every simulated consist along its cleaned corridor as instanced car bodies.
 *
 * One `InstancedMesh` pair (body + line-colour band) per service keeps draw calls flat no matter
 * how many trains run. Car poses use the chord between front and rear bogie positions, so cars
 * follow curves instead of sliding as rigid sticks.
 *
 * V2-W3-S2 · Real W2-S3 fleet GLB consists (`E235-0` / `E233-0` / `N700S`) can be injected per
 * series with `setSeriesGlbTemplate()`. Injection is non-destructive: the schematic proxy bodies
 * stay in the scene graph as hidden pick hulls (raycasts ignore `visible`), so click-to-follow,
 * chord alignment and anchors are unchanged, and passing `null` (or a 404 upstream that never
 * injects) keeps the proxy appearance. The driver takes ownership of injected template GPU
 * resources and releases them on replacement or `dispose()`.
 */
import {
  type CleanedCorridor,
  type MultiTrainSchedule,
  type SimTrainState,
  sampleCorridor,
} from '@senkiro/rail-3d-core/v2';
import * as THREE from 'three';

import { GpuResourceRegistry } from '../gpu/lifecycle.ts';
import type { GpuResourceCounts } from '../types.ts';

export interface TrainLivery {
  readonly bodyColor: number;
  readonly bandColor: number;
  readonly bodyWidthM: number;
  readonly bodyHeightM: number;
}

/** Schematic proxy liveries keyed by `vehicleSeriesLabel`. */
export const SANDBOX_TRAIN_LIVERIES: Readonly<Record<string, TrainLivery>> = Object.freeze({
  'E235-0': { bodyColor: 0xc9ced3, bandColor: 0x9acd32, bodyWidthM: 2.95, bodyHeightM: 3.6 },
  'E233-0': { bodyColor: 0xd9dde0, bandColor: 0xf15a22, bodyWidthM: 2.95, bodyHeightM: 3.6 },
  N700S: { bodyColor: 0xf4f6f8, bandColor: 0x1f4ea3, bodyWidthM: 3.38, bodyHeightM: 3.6 },
});

const FALLBACK_LIVERY: TrainLivery = {
  bodyColor: 0xbfc4c8,
  bandColor: 0x888888,
  bodyWidthM: 2.95,
  bodyHeightM: 3.6,
};

/** Gap between car bodies at the couplers (visual only). */
const CAR_GAP_M = 0.6;
/** Body floor above the (schematic) rail line. */
const BODY_CLEARANCE_M = 0.45;

export interface TrainAnchor {
  readonly trainId: string;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly headingDeg: number;
  readonly speedMps: number;
  readonly state: SimTrainState;
}

/** Rolling stock series that W2-S3 ships real sandbox consist GLBs for. */
export const SANDBOX_FLEET_SERIES = ['E235-0', 'E233-0', 'N700S'] as const;
export type SandboxFleetSeries = (typeof SANDBOX_FLEET_SERIES)[number];
export type TrainSeriesAppearance = 'glb' | 'proxy';

export interface SeriesGlbTemplateResult {
  readonly series: string;
  /** `true` when at least one service now renders the injected GLB consist. */
  readonly applied: boolean;
  readonly upgradedServiceIds: readonly string[];
  readonly templateCarCount: number;
  /** Why the template was not (fully) applied, or `null`. */
  readonly reason: string | null;
}

/** GPU resources owned by one injected GLB template. */
export interface CollectedGlbResources {
  readonly geometries: Set<THREE.BufferGeometry>;
  readonly materials: Set<THREE.Material>;
  readonly textures: Set<THREE.Texture>;
}

const MATERIAL_TEXTURE_KEYS = [
  'map',
  'alphaMap',
  'aoMap',
  'bumpMap',
  'displacementMap',
  'emissiveMap',
  'envMap',
  'lightMap',
  'metalnessMap',
  'normalMap',
  'roughnessMap',
  'clearcoatMap',
  'clearcoatNormalMap',
  'clearcoatRoughnessMap',
  'sheenColorMap',
  'sheenRoughnessMap',
  'specularColorMap',
  'specularIntensityMap',
  'transmissionMap',
  'thicknessMap',
  'iridescenceMap',
  'iridescenceThicknessMap',
  'anisotropyMap',
] as const;

/** Every geometry, material and texture referenced below `root` (shared ones counted once). */
export function collectGlbResources(root: THREE.Object3D): CollectedGlbResources {
  const out: CollectedGlbResources = {
    geometries: new Set(),
    materials: new Set(),
    textures: new Set(),
  };
  root.traverse((obj) => {
    const mesh = obj as Partial<THREE.Mesh>;
    if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
      out.geometries.add(mesh.geometry);
    }
    if (!mesh.material) {
      return;
    }
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      out.materials.add(material);
      const record = material as unknown as Record<string, unknown>;
      for (const key of MATERIAL_TEXTURE_KEYS) {
        const candidate = record[key] as { isTexture?: unknown } | null | undefined;
        if (candidate && candidate.isTexture === true) {
          out.textures.add(candidate as unknown as THREE.Texture);
        }
      }
    }
  });
  return out;
}

/** Dispose resources that were never tracked by a registry (e.g. a template arriving too late). */
export function disposeGlbResources(res: CollectedGlbResources): void {
  for (const t of res.textures) {
    t.dispose();
  }
  for (const m of res.materials) {
    m.dispose();
  }
  for (const g of res.geometries) {
    g.dispose();
  }
}

function trackCollected(registry: GpuResourceRegistry, res: CollectedGlbResources): void {
  for (const g of res.geometries) {
    registry.trackGeometry(g);
  }
  for (const m of res.materials) {
    registry.trackMaterial(m);
  }
  for (const t of res.textures) {
    registry.trackTexture(t);
  }
}

function untrackAndDisposeCollected(
  registry: GpuResourceRegistry,
  res: CollectedGlbResources,
): void {
  for (const t of res.textures) {
    registry.untrackAndDisposeTexture(t);
  }
  for (const m of res.materials) {
    registry.untrackAndDisposeMaterial(m);
  }
  for (const g of res.geometries) {
    registry.untrackAndDisposeGeometry(g);
  }
}

/** One (geometry, material) pair of a GLB consist, instanced over every train of a service. */
interface GlbConsistPart {
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.Material | THREE.Material[];
  /** Cars (0 = template car_1) that draw this part, with the part's car-local matrix. */
  readonly entries: { readonly carIndex: number; readonly local: THREE.Matrix4 }[];
}

/** Parsed `car_N` layout of an injected consist template. */
interface GlbConsistTemplate {
  readonly series: string;
  readonly carCount: number;
  /** `+1` when template car_1 sits at +X (E233 / N700S), `-1` when it sits at −X (E235 LOD2). */
  readonly forwardSign: 1 | -1;
  readonly parts: readonly GlbConsistPart[];
  readonly resources: CollectedGlbResources;
}

interface ServiceGlbLayer {
  readonly series: string;
  readonly root: THREE.Group;
  readonly yawOffset: number;
  readonly instanced: readonly {
    readonly mesh: THREE.InstancedMesh;
    readonly part: GlbConsistPart;
  }[];
}

interface ServiceMeshes {
  readonly serviceId: string;
  readonly seriesLabel: string;
  readonly corridor: CleanedCorridor;
  readonly carCount: number;
  readonly trainCount: number;
  readonly carLengthM: number;
  readonly livery: TrainLivery;
  readonly bodies: THREE.InstancedMesh;
  readonly bands: THREE.InstancedMesh;
  glb: ServiceGlbLayer | null;
}

export interface MultiTrainSceneDriverOptions {
  readonly liveries?: Readonly<Record<string, TrainLivery>>;
  /** Optional GLB consist templates keyed by `vehicleSeriesLabel`, applied at construction. */
  readonly seriesTemplates?: Readonly<Partial<Record<string, THREE.Object3D>>>;
}

const CAR_NODE_PATTERN = /^car_(\d+)$/;

/** Parse a W2-S3 style consist GLB (`<root>/car_1 … car_N`) into instanceable parts. */
function parseConsistTemplate(series: string, template: THREE.Object3D): GlbConsistTemplate {
  const resources = collectGlbResources(template);
  template.updateWorldMatrix(true, true);
  const matched = new Map<THREE.Object3D, number>();
  template.traverse((obj) => {
    const match = CAR_NODE_PATTERN.exec(obj.name);
    if (match?.[1]) {
      matched.set(obj, Number.parseInt(match[1], 10));
    }
  });
  const hasMatchedAncestor = (obj: THREE.Object3D): boolean => {
    for (let p = obj.parent; p; p = p.parent) {
      if (matched.has(p)) {
        return true;
      }
    }
    return false;
  };
  // Keep only outermost `car_N` nodes (GLTFLoader may reuse names on multi-primitive children).
  const seenIndices = new Set<number>();
  const cars: { readonly index: number; readonly node: THREE.Object3D }[] = [];
  for (const [node, index] of matched) {
    if (!hasMatchedAncestor(node) && !seenIndices.has(index)) {
      seenIndices.add(index);
      cars.push({ index, node });
    }
  }
  cars.sort((a, b) => a.index - b.index);
  const first = cars[0];
  const last = cars[cars.length - 1];
  if (!first || !last) {
    return { series, carCount: 0, forwardSign: 1, parts: [], resources };
  }

  const rootInverse = new THREE.Matrix4().copy(template.matrixWorld).invert();
  const carX = (node: THREE.Object3D) =>
    new THREE.Vector3().setFromMatrixPosition(
      new THREE.Matrix4().multiplyMatrices(rootInverse, node.matrixWorld),
    ).x;
  const forwardSign: 1 | -1 = carX(first.node) >= carX(last.node) ? 1 : -1;

  const partsByKey = new Map<string, GlbConsistPart>();
  for (const [carIndex, car] of cars.entries()) {
    const carRel = new THREE.Matrix4().multiplyMatrices(rootInverse, car.node.matrixWorld);
    // Drop the along-consist offset; the driver places every car on its own corridor chord.
    carRel.elements[12] = 0;
    const carInverse = new THREE.Matrix4().copy(car.node.matrixWorld).invert();
    car.node.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry || !mesh.material) {
        return;
      }
      const meshRel = new THREE.Matrix4().multiplyMatrices(carInverse, mesh.matrixWorld);
      const local = new THREE.Matrix4().multiplyMatrices(carRel, meshRel);
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const key = `${mesh.geometry.uuid}|${materials.map((m) => m.uuid).join(',')}`;
      const existing = partsByKey.get(key);
      if (existing) {
        existing.entries.push({ carIndex, local });
      } else {
        partsByKey.set(key, {
          geometry: mesh.geometry,
          material: mesh.material,
          entries: [{ carIndex, local }],
        });
      }
    });
  }
  return {
    series,
    carCount: cars.length,
    forwardSign,
    parts: [...partsByKey.values()],
    resources,
  };
}

/** Sample a corridor, linearly extrapolating past the ends of open lines. */
export function sampleCorridorExtended(corridor: CleanedCorridor, arcSM: number) {
  if (corridor.topology === 'loop' || (arcSM >= 0 && arcSM <= corridor.lengthM)) {
    return sampleCorridor(corridor, arcSM);
  }
  const end = arcSM < 0 ? 0 : corridor.lengthM;
  const base = sampleCorridor(corridor, end);
  const over = arcSM - end;
  return { ...base, x: base.x + base.tangentX * over, z: base.z + base.tangentZ * over, arcSM };
}

export class MultiTrainSceneDriver {
  readonly root = new THREE.Group();
  private readonly registry = new GpuResourceRegistry();
  private readonly services: ServiceMeshes[] = [];
  private readonly anchors = new Map<string, TrainAnchor>();
  private readonly templates = new Map<string, GlbConsistTemplate>();
  private disposed = false;
  private readonly matrix = new THREE.Matrix4();
  private readonly carPose = new THREE.Matrix4();
  private readonly glbQuaternion = new THREE.Quaternion();
  private readonly quaternion = new THREE.Quaternion();
  private readonly scaleOne = new THREE.Vector3(1, 1, 1);
  private readonly yAxis = new THREE.Vector3(0, 1, 0);

  constructor(
    readonly schedule: MultiTrainSchedule,
    options: MultiTrainSceneDriverOptions = {},
  ) {
    this.root.name = 'v2-multi-train-sim';
    const liveries = options.liveries ?? SANDBOX_TRAIN_LIVERIES;
    for (const service of schedule.services) {
      const { spec } = service;
      const livery = liveries[spec.vehicleSeriesLabel] ?? FALLBACK_LIVERY;
      const carLengthM = spec.consistLengthM / spec.carCount;
      const count = spec.trainCount * spec.carCount;
      const bodyGeometry = this.registry.trackGeometry(
        new THREE.BoxGeometry(carLengthM - CAR_GAP_M, livery.bodyHeightM, livery.bodyWidthM),
      );
      const bandGeometry = this.registry.trackGeometry(
        new THREE.BoxGeometry(carLengthM - CAR_GAP_M, 0.35, livery.bodyWidthM + 0.04),
      );
      const bodyMaterial = this.registry.trackMaterial(
        new THREE.MeshStandardMaterial({
          color: livery.bodyColor,
          metalness: 0.55,
          roughness: 0.4,
        }),
      );
      const bandMaterial = this.registry.trackMaterial(
        new THREE.MeshStandardMaterial({ color: livery.bandColor, metalness: 0.2, roughness: 0.5 }),
      );
      const bodies = new THREE.InstancedMesh(bodyGeometry, bodyMaterial, count);
      const bands = new THREE.InstancedMesh(bandGeometry, bandMaterial, count);
      for (const mesh of [bodies, bands]) {
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.userData.serviceId = spec.serviceId;
        mesh.userData.carCount = spec.carCount;
        this.root.add(mesh);
      }
      bodies.name = `${spec.serviceId}:bodies`;
      bands.name = `${spec.serviceId}:bands`;
      this.services.push({
        serviceId: spec.serviceId,
        seriesLabel: spec.vehicleSeriesLabel,
        corridor: service.corridor,
        carCount: spec.carCount,
        trainCount: spec.trainCount,
        carLengthM,
        livery,
        bodies,
        bands,
        glb: null,
      });
    }
    for (const [series, template] of Object.entries(options.seriesTemplates ?? {})) {
      if (template) {
        this.setSeriesGlbTemplate(series, template);
      }
    }
  }

  /**
   * Swap every service of `series` to a real GLB consist (`null` reverts to the proxy massing).
   * The template must expose `car_1 … car_N` nodes with N equal to the service car count;
   * otherwise that service keeps its proxy appearance. Ownership of the template's geometries,
   * materials and textures transfers to the driver in every case.
   */
  setSeriesGlbTemplate(series: string, template: THREE.Object3D | null): SeriesGlbTemplateResult {
    if (this.disposed) {
      if (template) {
        disposeGlbResources(collectGlbResources(template));
      }
      return {
        series,
        applied: false,
        upgradedServiceIds: [],
        templateCarCount: 0,
        reason: 'driver disposed',
      };
    }
    for (const meshes of this.services) {
      if (meshes.seriesLabel === series) {
        this.removeGlbLayer(meshes);
      }
    }
    const previous = this.templates.get(series);
    if (previous) {
      this.templates.delete(series);
      untrackAndDisposeCollected(this.registry, previous.resources);
    }
    if (!template) {
      return {
        series,
        applied: false,
        upgradedServiceIds: [],
        templateCarCount: 0,
        reason: null,
      };
    }

    const parsed = parseConsistTemplate(series, template);
    trackCollected(this.registry, parsed.resources);
    this.templates.set(series, parsed);
    if (parsed.carCount === 0 || parsed.parts.length === 0) {
      return {
        series,
        applied: false,
        upgradedServiceIds: [],
        templateCarCount: parsed.carCount,
        reason: 'template has no car_N mesh nodes',
      };
    }

    const upgraded: string[] = [];
    const mismatched: string[] = [];
    for (const meshes of this.services) {
      if (meshes.seriesLabel !== series) {
        continue;
      }
      if (meshes.carCount !== parsed.carCount) {
        mismatched.push(`${meshes.serviceId} (${meshes.carCount} cars)`);
        continue;
      }
      this.attachGlbLayer(meshes, parsed);
      upgraded.push(meshes.serviceId);
    }
    return {
      series,
      applied: upgraded.length > 0,
      upgradedServiceIds: upgraded,
      templateCarCount: parsed.carCount,
      reason:
        mismatched.length > 0
          ? `template has ${parsed.carCount} cars; kept proxy for ${mismatched.join(', ')}`
          : upgraded.length === 0
            ? `no service runs ${series}`
            : null,
    };
  }

  /** Current appearance per `vehicleSeriesLabel` present in the schedule. */
  getFleetAppearance(): Readonly<Record<string, TrainSeriesAppearance>> {
    const out: Record<string, TrainSeriesAppearance> = {};
    for (const meshes of this.services) {
      const current = out[meshes.seriesLabel];
      out[meshes.seriesLabel] = meshes.glb || current === 'glb' ? 'glb' : 'proxy';
    }
    return out;
  }

  private attachGlbLayer(meshes: ServiceMeshes, template: GlbConsistTemplate): void {
    const root = new THREE.Group();
    root.name = `${meshes.serviceId}:glb:${template.series}`;
    const instanced = template.parts.map((part) => {
      const mesh = new THREE.InstancedMesh(
        part.geometry,
        part.material,
        Math.max(1, meshes.trainCount * part.entries.length),
      );
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      mesh.userData.serviceId = meshes.serviceId;
      mesh.userData.glbSeries = template.series;
      root.add(mesh);
      return { mesh, part };
    });
    meshes.glb = {
      series: template.series,
      root,
      yawOffset: template.forwardSign > 0 ? 0 : Math.PI,
      instanced,
    };
    // Proxy bodies stay as invisible pick hulls; the line band is purely visual.
    meshes.bodies.visible = false;
    meshes.bands.visible = false;
    this.root.add(root);
  }

  private removeGlbLayer(meshes: ServiceMeshes): void {
    const layer = meshes.glb;
    if (!layer) {
      return;
    }
    for (const { mesh } of layer.instanced) {
      mesh.dispose();
    }
    layer.root.removeFromParent();
    layer.root.clear();
    meshes.glb = null;
    meshes.bodies.visible = true;
    meshes.bands.visible = true;
  }

  /** Meshes that `pickTrainAt` raycasts against. */
  get pickables(): readonly THREE.InstancedMesh[] {
    return this.services.map((s) => s.bodies);
  }

  get trainIds(): readonly string[] {
    return [...this.anchors.keys()];
  }

  update(simS: number): readonly SimTrainState[] {
    if (this.disposed) {
      throw new Error('MultiTrainSceneDriver is disposed');
    }
    const states: SimTrainState[] = [];
    for (const [serviceIndex, meshes] of this.services.entries()) {
      const service = this.schedule.services[serviceIndex];
      if (!service) {
        continue;
      }
      const trains = service.sampleAll(simS);
      for (const [trainIndex, state] of trains.entries()) {
        states.push(state);
        this.placeTrain(meshes, trainIndex, state);
      }
      meshes.bodies.instanceMatrix.needsUpdate = true;
      meshes.bands.instanceMatrix.needsUpdate = true;
      for (const { mesh } of meshes.glb?.instanced ?? []) {
        mesh.instanceMatrix.needsUpdate = true;
      }
      // Instance poses changed: let raycasts recompute the bounds lazily.
      meshes.bodies.boundingSphere = null;
      meshes.bodies.boundingBox = null;
    }
    return states;
  }

  private placeTrain(meshes: ServiceMeshes, trainIndex: number, state: SimTrainState): void {
    const { corridor, carCount, carLengthM, livery } = meshes;
    const half = state.consistLengthM / 2;
    const sign = state.travelSign;
    const centre = sampleCorridorExtended(corridor, state.arcSM);
    for (let car = 0; car < carCount; car++) {
      const carCentreArc = state.arcSM + sign * (half - (car + 0.5) * carLengthM);
      const front = sampleCorridorExtended(corridor, carCentreArc + sign * (carLengthM / 2 - 1));
      const rear = sampleCorridorExtended(corridor, carCentreArc - sign * (carLengthM / 2 - 1));
      const dx = front.x - rear.x;
      const dz = front.z - rear.z;
      const yaw = Math.atan2(-dz, dx);
      this.quaternion.setFromAxisAngle(this.yAxis, yaw);
      const y = (front.y + rear.y) / 2 + BODY_CLEARANCE_M;
      const position = new THREE.Vector3(
        (front.x + rear.x) / 2,
        y + livery.bodyHeightM / 2,
        (front.z + rear.z) / 2,
      );
      const index = trainIndex * carCount + car;
      meshes.bodies.setMatrixAt(
        index,
        this.matrix.compose(position, this.quaternion, this.scaleOne),
      );
      position.y = y + 0.9;
      meshes.bands.setMatrixAt(
        index,
        this.matrix.compose(position, this.quaternion, this.scaleOne),
      );
      const glb = meshes.glb;
      if (glb) {
        // GLB consists are anchored at rail top (`anchorPlane: 'railTop'`).
        position.y = (front.y + rear.y) / 2;
        this.glbQuaternion.setFromAxisAngle(this.yAxis, yaw + glb.yawOffset);
        this.carPose.compose(position, this.glbQuaternion, this.scaleOne);
        for (const { mesh, part } of glb.instanced) {
          for (const [slot, entry] of part.entries.entries()) {
            if (entry.carIndex !== car) {
              continue;
            }
            mesh.setMatrixAt(
              trainIndex * part.entries.length + slot,
              this.matrix.multiplyMatrices(this.carPose, entry.local),
            );
          }
        }
      }
    }
    const heading = sign > 0 ? centre.headingDeg : (centre.headingDeg + 180) % 360;
    this.anchors.set(state.trainId, {
      trainId: state.trainId,
      x: centre.x,
      y: centre.y + BODY_CLEARANCE_M + livery.bodyHeightM / 2,
      z: centre.z,
      headingDeg: heading,
      speedMps: state.speedMps,
      state,
    });
  }

  /** Latest anchor (consist centre) for camera follow; `null` once the train is gone. */
  getTrainAnchor(trainId: string): TrainAnchor | null {
    return this.disposed ? null : (this.anchors.get(trainId) ?? null);
  }

  /** Map a raycast hit (mesh + instance id) back to its train id. */
  trainIdForInstance(mesh: THREE.Object3D, instanceId: number | undefined): string | null {
    const meshes = this.services.find((s) => s.bodies === mesh || s.bands === mesh);
    if (!meshes || instanceId === undefined) {
      return null;
    }
    return `${meshes.serviceId}#${Math.floor(instanceId / meshes.carCount)}`;
  }

  getGpuCounts(): GpuResourceCounts {
    return this.registry.getCounts();
  }

  dispose(): void {
    if (this.disposed) {
      return;
    }
    this.disposed = true;
    for (const meshes of this.services) {
      this.removeGlbLayer(meshes);
      meshes.bodies.dispose();
      meshes.bands.dispose();
    }
    this.root.removeFromParent();
    this.root.clear();
    this.services.length = 0;
    this.anchors.clear();
    this.templates.clear();
    this.registry.disposeAll();
  }
}
