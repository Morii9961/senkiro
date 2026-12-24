import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  MOTION_BLUR_EXPOSURE_S,
  MotionBlurPass,
  motionSteps,
  WORLD_POSTFX_POLICIES,
} from '../src/index.ts';

const box = { halfLengthM: 10, halfWidthM: 1.5, bottomM: 0, topM: 4 };
const fast = new THREE.Vector3(25, 0, 0);

describe('motion blur', () => {
  it('belongs to the high tier only', () => {
    expect(WORLD_POSTFX_POLICIES.high.motionBlur.enabled).toBe(true);
    expect(WORLD_POSTFX_POLICIES.default.motionBlur.enabled).toBe(false);
    expect(WORLD_POSTFX_POLICIES.compat.motionBlur.enabled).toBe(false);
  });

  it('smears the world for an eye on board and the train for an eye beside it', () => {
    const aboard = motionSteps(fast, true);
    expect(aboard.world.x).toBeCloseTo(25 * MOTION_BLUR_EXPOSURE_S);
    expect(aboard.mover.length()).toBe(0);
    const beside = motionSteps(fast, false);
    expect(beside.world.length()).toBe(0);
    expect(beside.mover.x).toBeCloseTo(-25 * MOTION_BLUR_EXPOSURE_S);
  });

  it('costs nothing at a standstill, at walking pace or when it is switched off', () => {
    const pass = new MotionBlurPass(new THREE.PerspectiveCamera(), 4);
    const at = (speed: number) =>
      pass.setMotion({
        velocity: new THREE.Vector3(speed, 0, 0),
        riding: true,
        movers: [new THREE.Matrix4()],
        box,
      });
    expect(pass.enabled).toBe(false);
    at(25);
    expect(pass.enabled).toBe(true);
    at(1);
    expect(pass.enabled).toBe(false);
    at(25);
    pass.setMotion(null);
    expect(pass.enabled).toBe(false);
    pass.dispose();
  });

  it('hands the step over in the space of the camera', () => {
    const camera = new THREE.PerspectiveCamera();
    // Looking along +x: what comes from ahead moves along the view axis.
    camera.lookAt(1, 0, 0);
    camera.updateMatrixWorld();
    const pass = new MotionBlurPass(camera, 4);
    pass.setMotion({ velocity: fast, riding: true, movers: [], box });
    const step = pass.uniforms.uWorldStep.value;
    expect(step.z).toBeCloseTo(-25 * MOTION_BLUR_EXPOSURE_S);
    expect(Math.hypot(step.x, step.y)).toBeCloseTo(0);
    pass.dispose();
  });
});
