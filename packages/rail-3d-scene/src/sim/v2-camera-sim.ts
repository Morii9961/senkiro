/**
 * `@senkiro/rail-3d-scene/v2-camera-sim` — V2-W1-S3 free camera, multi-train scene driver,
 * click-to-follow picking and platform live-board broadcasting. Kept off the main entry so the
 * v1 bundle and `engine.ts` stay untouched.
 */
export * from '../camera/free-camera-rig.ts';
export * from './multi-train-scene-driver.ts';
export * from './station-board-broadcaster.ts';
export * from './train-picker.ts';
