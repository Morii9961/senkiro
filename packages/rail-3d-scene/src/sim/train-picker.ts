/**
 * V2-W1-S3 · Click-to-follow: raycast the instanced consists and lock the free camera on a hit.
 */
import * as THREE from 'three';

import type { FreeCameraRig } from '../camera/free-camera-rig.ts';
import type { MultiTrainSceneDriver } from './multi-train-scene-driver.ts';

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

export interface TrainPickResult {
  readonly trainId: string;
  readonly distanceM: number;
}

/** Nearest train under normalised device coordinates, or `null`. */
export function pickTrainAt(
  driver: MultiTrainSceneDriver,
  camera: THREE.Camera,
  ndcX: number,
  ndcY: number,
): TrainPickResult | null {
  if (!(Math.abs(ndcX) <= 1 && Math.abs(ndcY) <= 1)) {
    return null;
  }
  camera.updateMatrixWorld();
  raycaster.setFromCamera(ndc.set(ndcX, ndcY), camera);
  driver.root.updateMatrixWorld(true);
  const hits = raycaster.intersectObjects([...driver.pickables], false);
  for (const hit of hits) {
    const trainId = driver.trainIdForInstance(hit.object, hit.instanceId);
    if (trainId) {
      return { trainId, distanceM: hit.distance };
    }
  }
  return null;
}

/**
 * Pick and, on a hit, start a smooth follow. Returns the followed train id. The follow lock
 * keeps 360° orbit and dolly free; panning away releases it (see `FreeCameraRig.pan`).
 */
export function pickAndFollowTrain(
  rig: FreeCameraRig,
  driver: MultiTrainSceneDriver,
  camera: THREE.Camera,
  ndcX: number,
  ndcY: number,
): string | null {
  const hit = pickTrainAt(driver, camera, ndcX, ndcY);
  if (!hit) {
    return null;
  }
  const followed = rig.followTrain(hit.trainId, () => driver.getTrainAnchor(hit.trainId));
  return followed ? hit.trainId : null;
}
