/**
 * V2-W1-S3 · Drives every simulated consist along its cleaned corridor as instanced car bodies.
 *
 * One `InstancedMesh` pair (body + line-colour band) per service keeps draw calls flat no matter
 * how many trains run. Car poses use the chord between front and rear bogie positions, so cars
 * follow curves instead of sliding as rigid sticks. Geometry is schematic proxy massing, not the
 * Blender fleet (that lands in V2-W2-S3).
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

interface ServiceMeshes {
  readonly serviceId: string;
  readonly corridor: CleanedCorridor;
  readonly carCount: number;
  readonly carLengthM: number;
  readonly livery: TrainLivery;
  readonly bodies: THREE.InstancedMesh;
  readonly bands: THREE.InstancedMesh;
}

export interface MultiTrainSceneDriverOptions {
  readonly liveries?: Readonly<Record<string, TrainLivery>>;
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
  private disposed = false;
  private readonly matrix = new THREE.Matrix4();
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
        corridor: service.corridor,
        carCount: spec.carCount,
        carLengthM,
        livery,
        bodies,
        bands,
      });
    }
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
      meshes.bodies.dispose();
      meshes.bands.dispose();
    }
    this.root.removeFromParent();
    this.root.clear();
    this.services.length = 0;
    this.anchors.clear();
    this.registry.disposeAll();
  }
}
