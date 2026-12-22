import { MeshBasicMaterial, MeshStandardMaterial, ShaderChunk, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  applyRailV4SunOcclusion,
  buildSmoothTrack,
  ConsistKinematics,
  createSunOcclusionUniforms,
  patchedLightsFragmentBegin,
  RAIL_V4_MAX_CARS,
  SunOcclusionShaderError,
  SunOcclusionTracker,
  trackSpanOccluders,
} from '../src/index.ts';

const DT = 1 / 60;
const track = buildSmoothTrack([
  { east: 0, north: 0, up: 20 },
  { east: 1500, north: 0, up: 20 },
]);
/** A 12 m wide platform canopy roof 4.5–5.0 m above rail top over chainage 700–800. */
const canopy = trackSpanOccluders(track, {
  id: 'canopy-fixture',
  kind: 'canopy',
  fromM: 700,
  toM: 800,
  bottomAboveRailM: 4.5,
  topAboveRailM: 5.0,
  widthM: 12,
});
const highSun = new Vector3(0.15, 0.95, 0.2).normalize();

function consistAt(head: number) {
  const k = new ConsistKinematics(track);
  k.update({ headChainageM: head, speedMps: 0, accelMps2: 0 }, DT);
  return k;
}

describe('rail-v4 per-car sun occlusion', () => {
  it('shades exactly the cars under the canopy and leaves the rest in full sun', () => {
    const k = consistAt(800);
    const tracker = new SunOcclusionTracker(11, canopy);
    const values = tracker.update(k.cars, highSun, DT);
    expect(values).toBeInstanceOf(Float32Array);
    expect(values.length).toBe(RAIL_V4_MAX_CARS);
    // Cars 0–3 (nose at 800 m, 20 m per car) sit fully under 700–800 m.
    for (let i = 0; i <= 3; i += 1) {
      expect(tracker.rawCoverage(i)).toBe(1);
      expect(values[i]).toBe(1);
    }
    for (let i = 6; i < 11; i += 1) {
      expect(tracker.rawCoverage(i)).toBe(0);
      expect(values[i]).toBe(0);
    }
  });

  it('darkens smoothly when entering and recovers smoothly when leaving', () => {
    const k = new ConsistKinematics(track);
    const tracker = new SunOcclusionTracker(11, canopy);
    let head = 600;
    let prev = -1;
    let maxStep = 0;
    let peak = 0;
    const history: number[] = [];
    for (let f = 0; f < 60 * 40; f += 1) {
      head += 8 * DT;
      k.update({ headChainageM: head, speedMps: 8, accelMps2: 0 }, DT);
      const v = tracker.update(k.cars, highSun, DT)[0] as number;
      if (prev >= 0) {
        maxStep = Math.max(maxStep, Math.abs(v - prev));
      }
      prev = v;
      peak = Math.max(peak, v);
      history.push(v);
    }
    expect(peak).toBeGreaterThan(0.99);
    expect(maxStep).toBeLessThan(0.08);
    // Lead car left the canopy (head ≈ 920 m) and is back in the sun.
    expect(history[history.length - 1]).toBeLessThan(0.01);
  });

  it('lets low side sun under a narrow canopy instead of using chainage alone', () => {
    const narrow = trackSpanOccluders(track, {
      id: 'narrow',
      kind: 'canopy',
      fromM: 700,
      toM: 800,
      bottomAboveRailM: 4.5,
      topAboveRailM: 5.0,
      widthM: 3,
    });
    const cars = consistAt(800).cars;
    const overhead = new SunOcclusionTracker(11, narrow);
    overhead.update(cars, new Vector3(0, 1, 0), DT);
    expect(overhead.rawCoverage(1)).toBe(1);
    // A 19° sun from the side slips under the 3 m roof onto the windows and the roof line.
    const lowSide = new SunOcclusionTracker(11, narrow);
    lowSide.update(cars, new Vector3(0, 0.35, 1).normalize(), DT);
    expect(lowSide.rawCoverage(1)).toBe(0);
  });

  it('treats a sun below the horizon as no direct sun at all', () => {
    const tracker = new SunOcclusionTracker(11, []);
    const v = tracker.update(consistAt(300).cars, new Vector3(0.3, -0.1, 0.9).normalize(), DT);
    for (let i = 0; i < 11; i += 1) {
      expect(v[i]).toBe(1);
    }
    expect(() => new SunOcclusionTracker(17, [])).toThrow(RangeError);
  });
});

describe('rail-v4 shader patch', () => {
  it('scales every directional and sun light by the car visibility', () => {
    const patched = patchedLightsFragmentBegin();
    const hooks = patched.split('directLight.color *= railV4SunVisibility();').length - 1;
    const expected = ['getDirectionalLightInfo(', 'getSunLightInfo('].filter((h) =>
      ShaderChunk.lights_fragment_begin.includes(h),
    ).length;
    expect(hooks).toBe(expected);
    expect(hooks).toBeGreaterThanOrEqual(1);
    expect(() => patchedLightsFragmentBegin('void main() {}')).toThrow(SunOcclusionShaderError);
  });

  it('injects the shared uSunOcclusion array and a per-material car index', () => {
    const tracker = new SunOcclusionTracker(11, []);
    const uniforms = createSunOcclusionUniforms(tracker);
    expect(uniforms.uSunOcclusion.value).toBe(tracker.values);
    const body = new MeshStandardMaterial();
    applyRailV4SunOcclusion(body, uniforms, 4);
    const shader = {
      uniforms: {} as Record<string, { value: unknown }>,
      vertexShader: '',
      fragmentShader: '#include <common>\nvoid main() {\n#include <lights_fragment_begin>\n}',
    };
    body.onBeforeCompile(shader as never, undefined as never);
    expect(shader.uniforms.uSunOcclusion).toBe(uniforms.uSunOcclusion);
    expect(shader.uniforms.uRailV4CarIndex?.value).toBe(4);
    expect(shader.fragmentShader).toContain(`uniform float uSunOcclusion[${RAIL_V4_MAX_CARS}];`);
    expect(shader.fragmentShader).toContain('railV4SunVisibility()');
    expect(shader.fragmentShader).not.toContain('#include <lights_fragment_begin>');
    expect(body.customProgramCacheKey()).toBe('rail-v4-sun-occlusion');
    const unlit = new MeshBasicMaterial();
    applyRailV4SunOcclusion(unlit, uniforms, 0);
    expect(() =>
      unlit.onBeforeCompile(
        { uniforms: {}, vertexShader: '', fragmentShader: 'void main() {}' } as never,
        undefined as never,
      ),
    ).toThrow(SunOcclusionShaderError);
    expect(() => applyRailV4SunOcclusion(body, uniforms, 16)).toThrow(RangeError);
  });
});
