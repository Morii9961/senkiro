import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import {
  computeRealHdriWeights,
  createClearcoatPaint,
  evaluateAerialPerspectiveParams,
  keepClearcoatOffMetal,
  skyPaletteAt,
} from '../src/index.ts';

const luminance = ([r, g, b]: readonly [number, number, number]) =>
  0.2126 * r + 0.7152 * g + 0.0722 * b;

describe('sky palette', () => {
  it('is a deep blue zenith over a light horizon at noon', () => {
    const { zenith, horizon } = skyPaletteAt(42);
    expect(zenith[2] / zenith[0]).toBeGreaterThan(8);
    expect(zenith[2] / zenith[1]).toBeGreaterThan(4);
    expect(luminance(horizon)).toBeGreaterThan(5 * luminance(zenith));
    expect(horizon[2]).toBeGreaterThan(horizon[1]);
  });

  it('keeps the blue hour blue all around, with one rose side', () => {
    const { zenith, horizon, glow } = skyPaletteAt(-5.5);
    for (const c of [zenith, horizon]) {
      expect(c[2]).toBeGreaterThan(2 * c[0]);
      expect(c[2]).toBeGreaterThan(2 * c[1]);
    }
    expect(glow[0]).toBeGreaterThan(2 * glow[1]);
    // Restrained: rose, not the orange of a sunset.
    expect(glow[2]).toBeGreaterThan(0.5 * glow[1]);
  });

  it('darkens steadily and never jumps while the sun goes down', () => {
    let last = skyPaletteAt(40);
    for (let alt = 39.5; alt >= -18; alt -= 0.5) {
      const now = skyPaletteAt(alt);
      const ratio = luminance(now.zenith) / luminance(last.zenith);
      expect(ratio).toBeGreaterThan(0.75);
      expect(ratio).toBeLessThan(1.06);
      last = now;
    }
  });

  it('gives the haze the colour of the horizon it stands in front of', () => {
    for (const alt of [40, 10, 0, -5.5, -12]) {
      const p = evaluateAerialPerspectiveParams(alt);
      expect(p.hazeColorLinear).toEqual(skyPaletteAt(alt).horizon);
      expect(p.extinctionDensity * 1000).toBeLessThan(0.25);
      expect(computeRealHdriWeights(alt)).toBeDefined();
    }
  });
});

describe('clearcoat paint', () => {
  it('keeps the surface under the coat and leaves the source alone', () => {
    const map = new THREE.Texture();
    const source = new THREE.MeshStandardMaterial({
      name: 'paint',
      color: 0x80c241,
      roughness: 0.4,
      metalness: 0.3,
      map,
    });
    const paint = createClearcoatPaint(source, { clearcoat: 0.7 });
    keepClearcoatOffMetal(paint);
    expect(paint.isMeshPhysicalMaterial).toBe(true);
    expect(paint.defines).toEqual({ STANDARD: '', PHYSICAL: '' });
    expect(paint.map).toBe(map);
    expect(paint.color.equals(source.color)).toBe(true);
    expect([paint.name, paint.roughness, paint.clearcoat]).toEqual(['paint', 0.4, 0.7]);
    expect(source.defines).toEqual({ STANDARD: '' });
    const shader = { fragmentShader: '#include <lights_physical_fragment>' };
    paint.onBeforeCompile(shader as never, null as never);
    expect(shader.fragmentShader).toContain('material.clearcoat *= 1.0 - 0.85 * metalnessFactor');
  });
});
